"""Settlement disclosure, disbursement and lock-order regressions on PostgreSQL."""
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from queue import Queue
from time import monotonic

from django.core.exceptions import ValidationError
from django.db import close_old_connections, connection, transaction
from django.test import TestCase, TransactionTestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.auth_tokens import issue_user_tokens
from apps.accounts.mfa_authentication import MFAGuardedJWTAuthentication
from apps.accounts.models import User
from apps.orders.models import Order
from apps.rbac.models import Permission, Role, RolePermission
from apps.rbac.utils import assign_role
from apps.settlements.models import ConfirmedPayout, ItemAllocation, SellerLedgerEntry
from apps.settlements.ownership import StatementUnavailable
from apps.settlements.services import post_captured_payment, post_confirmed_payout, seller_balance
from apps.settlements.settlement_policy import payout_eligibility
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder


class PostingFixture:
    def setUp(self):
        self.b = RefundEvidenceBuilder()
        self.seller = self.b.seller()
        self.product = self.b.product(self.seller, price=100)
        self.now = timezone.now()
        self.order, (self.item,) = self.b.order([(self.product, 100)])
        self.payment = self.b.capture(self.order, paid_at=self.now - timedelta(days=30))
        self.entry = SellerLedgerEntry.objects.get(allocation=self.item.financial_allocation)
        Order.objects.filter(pk=self.order.pk).update(status="delivered", delivered_at=self.now - timedelta(days=20))


@override_settings(SETTLEMENTS_LEDGER_ENABLED=True, SETTLEMENTS_PAYOUT_HOLD_DAYS=14)
class PostingEvidenceTests(PostingFixture, TestCase):
    def setUp(self):
        super().setUp()
        assign_role(self.seller, Role.objects.get(name="vendor"))
        self.api = APIClient()
        self.api.force_authenticate(self.seller)

    def test_inconsistent_postings_withhold_statement_and_block_disbursement(self):
        seller = self.seller.pk
        self.assertEqual(payout_eligibility(seller, "IRR")["withdrawable_amount"], "90.00")
        other, (line,) = self.b.order([(self.product, 100)])
        payment = self.b.capture(other, paid_at=self.now)
        for case, changes in (
            ("sale amount", {"amount": 110}), ("currency", {"currency": "USD"}),
            ("capture", {"source_key": f"capture:{payment.pk}:{self.entry.allocation_id}"}),
            ("allocation", {"allocation": line.financial_allocation}),
            ("kind", {"kind": "refund"}), ("payable", {}), ("both amounts", {"amount": 110}),
        ):
            with self.subTest(case=case), transaction.atomic():
                if case in ("payable", "both amounts"):
                    ItemAllocation.objects.filter(pk=self.entry.allocation_id).update(seller_payable=110)
                if changes:
                    SellerLedgerEntry.objects.filter(pk=self.entry.pk).update(**changes)
                currency = changes.get("currency", "IRR")
                before = list(SellerLedgerEntry.objects.order_by("pk").values())
                balance = seller_balance(seller, currency)
                for name in ("seller-financial-statement", "seller-financial-export", "seller-payout-eligibility"):
                    with self.subTest(endpoint=name):
                        response = self.api.get(reverse(name), {"currency": currency})
                        self.assertEqual(response.status_code, 409)
                        self.assertEqual(set(response.data), {"detail"})
                with self.subTest(endpoint="eligibility"):
                    with self.assertRaises(StatementUnavailable):
                        payout_eligibility(seller, currency)
                with self.assertRaises(ValidationError):
                    post_confirmed_payout(
                        seller_id=seller, currency=currency, amount="1", external_reference="hold",
                        idempotency_key="hold", confirmed_at=self.now,
                    )
                self.assertEqual(seller_balance(seller, currency), balance)
                self.assertEqual(list(SellerLedgerEntry.objects.order_by("pk").values()), before)
                self.assertFalse(ConfirmedPayout.objects.exists())
                transaction.set_rollback(True)

    def test_capture_retry_rejects_bad_existing_credit_even_when_ledger_disabled(self):
        SellerLedgerEntry.objects.filter(pk=self.entry.pk).update(amount=110)
        with self.assertRaises(ValidationError):
            post_captured_payment(self.payment)
        with self.settings(SETTLEMENTS_LEDGER_ENABLED=False), self.assertRaises(ValidationError):
            post_confirmed_payout(
                seller_id=self.seller.pk, currency="IRR", amount="1", external_reference="hold",
                idempotency_key="hold", confirmed_at=self.now,
            )
        self.assertEqual(seller_balance(self.seller.pk, "IRR"), 110)

    def test_locking_a_retired_seller_preserves_verified_refunds_without_restoring_access(self):
        request = self.b.approved_return(self.order, [(self.item, 10)])
        User.objects.filter(pk=self.seller.pk).update(is_deleted=True, is_active=False)
        refund = self.b.refund(self.payment, request, [(self.item, 10, 0, 0)], confirmed_at=self.now, key="retired")
        self.assertEqual(SellerLedgerEntry.objects.get(refund=refund).amount, -9)
        self.assertFalse(User.objects.filter(pk=self.seller.pk).exists())
        self.assertEqual(self.api.get(reverse("seller-financial-export")).status_code, 403)

    def test_zeroed_reversal_without_debit_cannot_release_sale(self):
        request = self.b.approved_return(self.order, [(self.item, 10)])
        self.b.historical_confirmation(
            self.payment, request, [(self.item.financial_allocation, 10, 0, 0, 0, 1)],
            key="zeroed", confirmed_at=self.now,
        )
        with self.assertRaises(StatementUnavailable):
            payout_eligibility(self.seller.pk, "IRR")

    def test_missing_debits_hold_only_affected_currency(self):
        for kind in ("payout", "refund"):
            with self.subTest(kind=kind), transaction.atomic():
                if kind == "payout":
                    ConfirmedPayout.objects.create(
                        seller=self.seller, currency="IRR", amount=10, external_reference="bank",
                        idempotency_key="bank", confirmed_at=self.now,
                    )
                else:
                    request = self.b.approved_return(self.order, [(self.item, 10)])
                    self.b.historical_confirmation(
                        self.payment, request, [(self.item.financial_allocation, 10, 0, 0, 9, 1)],
                        key="absent", confirmed_at=self.now, ledger=False,
                    )
                self.assertEqual(payout_eligibility(self.seller.pk, "USD")["withdrawable_amount"], "0.00")
                with self.assertRaises(StatementUnavailable):
                    payout_eligibility(self.seller.pk, "IRR")
                self.assertEqual(self.api.get(reverse("seller-financial-export")).status_code, 409)
                transaction.set_rollback(True)


class SettlementBoundaryTests(PostingFixture, TransactionTestCase):
    def test_export_excludes_writes_committed_after_authorization_and_revocation(self):
        # A separate transaction revokes access and posts an independently valid sale
        # after the view returns but before the first byte is consumed.
        role = Role.objects.create(name="statement-reader")
        permission, _ = Permission.objects.get_or_create(
            codename="view_seller_analytics", defaults={"module": "analytics", "name": "Read own sales"},
        )
        RolePermission.objects.create(role=role, permission=permission)
        assign_role(self.seller, role)
        self.seller.email_verified = True
        self.seller.save(update_fields=["email_verified"])
        self.seller.refresh_from_db()
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {issue_user_tokens(self.seller).access_token}")
        url = reverse("seller-financial-export")
        response = client.get(url)
        self.assertEqual(response.status_code, 200)

        def revoke_and_post():
            close_old_connections()
            try:
                with transaction.atomic(), connection.cursor() as cursor:
                    cursor.execute("SET LOCAL lock_timeout = '4s'")
                    User.objects.filter(pk=self.seller.pk).update(is_active=False)
                    order, _ = self.b.order([(self.product, 50)])
                    self.b.capture(order, paid_at=self.now)
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=1) as pool:
            pool.submit(revoke_and_post).result(timeout=10)
        data = b"".join(response.streaming_content)
        self.assertIn(b"90.00", data)
        self.assertNotIn(b"45.00", data)
        self.assertEqual(client.get(url).status_code, 401)

    def test_refund_waiting_for_bearer_does_not_hold_order(self):
        request = self.b.approved_return(self.order, [(self.item, 10)])
        pids = Queue()

        def refund():
            close_old_connections()
            try:
                with transaction.atomic(), connection.cursor() as cursor:
                    cursor.execute("SET LOCAL lock_timeout = '6s'")
                    cursor.execute("SELECT pg_backend_pid()")
                    pids.put(cursor.fetchone()[0])
                    return self.b.refund(self.payment, request, [(self.item, 10, 0, 0)], confirmed_at=self.now, key="lock").pk
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=1) as pool:
            with transaction.atomic(), connection.cursor() as cursor:
                MFAGuardedJWTAuthentication().lock_user(self.seller.pk)
                future = pool.submit(refund)
                pid = pids.get(timeout=3)
                deadline = monotonic() + 3
                while monotonic() < deadline:
                    cursor.execute("SELECT pg_backend_pid() = ANY(pg_blocking_pids(%s))", [pid])
                    if cursor.fetchone()[0]:
                        break
                else:
                    self.fail("Refund did not wait for the user lock")
                # NOWAIT detects the second edge without deliberately deadlocking PostgreSQL.
                Order.objects.select_for_update(nowait=True).get(pk=self.order.pk)
            self.assertTrue(future.result(timeout=8))
        self.assertEqual(SellerLedgerEntry.objects.filter(kind="refund").count(), 1)
