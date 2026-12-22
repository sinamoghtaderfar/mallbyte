"""Seller settlement integrity, operational controls and alert completeness."""

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from threading import Barrier
from unittest import skipUnless

from django.core.exceptions import ValidationError
from django.db import close_old_connections, connection
from django.db.models import Sum
from django.test import TestCase, TransactionTestCase
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.analytics.financial import get_financial_cashflow
from apps.analytics.seller_services import get_seller_analytics
from apps.payments.models import Payment
from apps.products.models import Product
from apps.rbac.models import Role
from apps.rbac.utils import assign_role
from apps.returns.models import ReturnRequest
from apps.settlements.models import (
    ConfirmedRefund,
    ItemAllocation,
    RefundAllocation,
    SellerLedgerEntry,
)
from apps.settlements.reconciliation import reconciliation_report
from apps.settlements.services import post_confirmed_payout, seller_balance
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder
from apps.settlements.views import statement

PAID_AT = datetime(2026, 3, 10, 10, tzinfo=UTC)
MARCH = (date(2026, 3, 1), date(2026, 3, 31))


def seller_currency(seller, start=MARCH[0], end=MARCH[1]):
    report = get_seller_analytics(seller_id=seller.pk, start_date=start, end_date=end)
    return report["currencies"][0] if report["currencies"] else None


class MultiSellerRefundIntegrityTests(TestCase):
    """Order: seller A 100 at 10%, seller B 200 at 20%, discount 30, shipping 20, tax 10."""

    def setUp(self):
        self.b = RefundEvidenceBuilder()
        self.seller_a = self.b.seller(commission_rate="10")
        self.seller_b = self.b.seller(commission_rate="20")
        self.product_a = self.b.product(self.seller_a, price=100)
        self.product_b = self.b.product(self.seller_b, price=200)
        self.order, (self.item_a, self.item_b) = self.b.order(
            [(self.product_a, 100), (self.product_b, 200)], discount=30, shipping=20, tax=10,
        )
        self.payment = self.b.capture(self.order, paid_at=PAID_AT)
        self.alloc_a = ItemAllocation.objects.get(order_item=self.item_a)
        self.alloc_b = ItemAllocation.objects.get(order_item=self.item_b)
        self.request = self.b.approved_return(self.order, [(self.item_a, 100), (self.item_b, 210)])

    def refund(self, lines, *, days, key):
        return self.b.refund(
            self.payment, self.request, lines, confirmed_at=PAID_AT + timedelta(days=days), key=key,
        )

    # 11 and 12
    def test_partial_refund_reverses_only_the_owning_sellers_credit_and_commission(self):
        self.assertEqual(
            (self.alloc_a.merchandise_net, self.alloc_a.commission, self.alloc_a.seller_payable),
            (Decimal("90.00"), Decimal("9.00"), Decimal("81.00")),
        )
        refund = self.refund([(self.item_a, 45, 0, 0)], days=1, key="half-a")
        line = RefundAllocation.objects.get(refund=refund)
        self.assertEqual((line.seller_reversal, line.commission_reversal), (Decimal("40.50"), Decimal("4.50")))
        self.assertEqual(seller_balance(self.seller_a.pk, "IRR"), Decimal("40.50"))
        self.assertEqual(seller_balance(self.seller_b.pk, "IRR"), Decimal("144.00"))
        a, b = seller_currency(self.seller_a), seller_currency(self.seller_b)
        self.assertEqual((a["refunded_merchandise_value"], a["net_merchandise_value"]), ("45.00", "45.00"))
        self.assertEqual((b["refunded_merchandise_value"], b["net_merchandise_value"]), ("0.00", "180.00"))
        irr = {r["currency"]: r for r in get_financial_cashflow(start_date=MARCH[0], end_date=MARCH[1])["currencies"]}["IRR"]
        self.assertEqual(irr["refunded_amount"], "45.00")
        self.assertEqual(Decimal(irr["refunded_amount"]),
                         Decimal(a["refunded_merchandise_value"]) + Decimal(b["refunded_merchandise_value"]))

    # 13 and 14
    def test_full_refund_exhausts_commission_and_seller_credit_and_reconciles(self):
        self.refund([(self.item_a, 45, 0, 0)], days=1, key="a1")
        self.refund([(self.item_a, 45, "6.67", "3.33")], days=2, key="a2")
        self.refund([(self.item_b, 180, "13.33", "6.67")], days=3, key="b1")
        payment = Payment.objects.get(pk=self.payment.pk)
        self.assertEqual(payment.status, Payment.StatusChoices.REFUNDED)
        for alloc in (self.alloc_a, self.alloc_b):
            totals = RefundAllocation.objects.filter(allocation=alloc).aggregate(
                seller=Sum("seller_reversal"), commission=Sum("commission_reversal"),
            )
            self.assertEqual(totals["commission"], alloc.commission)
            self.assertEqual(totals["seller"], alloc.seller_payable)
        self.assertEqual(seller_balance(self.seller_a.pk, "IRR"), Decimal("0.00"))
        self.assertEqual(seller_balance(self.seller_b.pk, "IRR"), Decimal("0.00"))
        report = reconciliation_report()
        self.assertEqual(report["total_findings"], 0, report["findings"])
        irr = {r["currency"]: r for r in get_financial_cashflow(start_date=MARCH[0], end_date=MARCH[1])["currencies"]}["IRR"]
        # Three confirmations fully reverse one payment: one payment, three events.
        self.assertEqual((irr["refunded_amount"], irr["refunded_payments_count"]), ("300.00", 1))
        self.assertEqual(irr["refund_events_count"], 3)
        self.assertEqual(irr["legacy_refunded_amount"], "0.00")

    # 14
    def test_seller_statement_balance_equals_snapshot_events_less_payouts(self):
        self.refund([(self.item_a, 45, 0, 0)], days=1, key="stmt")
        post_confirmed_payout(
            seller_id=self.seller_b.pk, currency="IRR", amount="44.00", external_reference="stmt-payout",
            idempotency_key="stmt-payout", confirmed_at=PAID_AT + timedelta(days=2),
        )
        for seller, alloc, payout in ((self.seller_a, self.alloc_a, 0), (self.seller_b, self.alloc_b, 44)):
            reversed_credit = RefundAllocation.objects.filter(allocation=alloc).aggregate(v=Sum("seller_reversal"))["v"] or 0
            expected = alloc.seller_payable - reversed_credit - payout
            balance = Decimal(statement(seller.pk)["currencies"][0]["balance"])
            self.assertEqual(balance, expected)
        self.assertEqual(reconciliation_report()["total_findings"], 0)

    # 16
    def test_refund_after_ownership_change_debits_the_original_seller(self):
        Product.objects.filter(pk=self.product_a.pk).update(seller=self.seller_b)
        self.refund([(self.item_a, 90, 0, 0)], days=1, key="owner")
        self.assertEqual(seller_balance(self.seller_a.pk, "IRR"), Decimal("0.00"))
        self.assertEqual(seller_balance(self.seller_b.pk, "IRR"), Decimal("144.00"))
        self.assertEqual(seller_currency(self.seller_a)["refunded_merchandise_value"], "90.00")
        self.assertEqual(seller_currency(self.seller_b)["refunded_merchandise_value"], "0.00")

    # 18
    def test_cent_level_partial_refunds_reverse_commission_without_drift(self):
        for index, amount in enumerate(("33.33", "33.33", "23.34"), start=1):
            self.refund([(self.item_a, amount, 0, 0)], days=index, key=f"cent{index}")
        totals = RefundAllocation.objects.filter(allocation=self.alloc_a).aggregate(
            seller=Sum("seller_reversal"), commission=Sum("commission_reversal"),
        )
        self.assertEqual(totals, {"seller": Decimal("81.00"), "commission": Decimal("9.00")})

    # 19
    def test_refund_replay_is_idempotent_and_conflicting_replay_is_rejected(self):
        lines = [(self.item_a, 45, 0, 0)]
        first = self.refund(lines, days=1, key="idem")
        ledger_count = SellerLedgerEntry.objects.count()
        self.assertEqual(self.refund(lines, days=1, key="idem").pk, first.pk)
        with self.assertRaises(ValidationError):
            self.refund([(self.item_a, 40, 0, 0)], days=1, key="idem")
        self.assertEqual(ConfirmedRefund.objects.count(), 1)
        self.assertEqual(SellerLedgerEntry.objects.count(), ledger_count)


class MissingSnapshotTests(TestCase):
    # 15
    def test_captured_order_without_snapshots_is_reported_and_cannot_post_refunds(self):
        b = RefundEvidenceBuilder()
        seller = b.seller()
        order, items = b.order([(b.product(seller, price=100), 100)], snapshot=False)
        payment = b.capture(order, paid_at=PAID_AT, post_ledger=False)
        request = b.approved_return(order, [(items[0], 50)])
        with self.assertRaises(ValidationError):
            b.refund(payment, request, [(items[0], 50, 0, 0)], confirmed_at=PAID_AT + timedelta(days=1), key="nosnap")
        self.assertFalse(ConfirmedRefund.objects.exists())
        findings = reconciliation_report()["findings"]
        self.assertEqual(findings["captured_items_missing_snapshot"]["count"], 1)
        viewer = User.objects.create_user(email="snap-viewer@example.test", password="test", full_name="Viewer")
        assign_role(viewer, Role.objects.get(name="analytics_viewer"))
        client = APIClient()
        client.force_authenticate(viewer)
        alerts = client.get(reverse("settlement-alerts")).data
        self.assertEqual(alerts["paid_orders_missing_item_snapshots"], 1)


class SettlementAlertsCompletenessTests(TestCase):
    def setUp(self):
        self.viewer = User.objects.create_user(email="alerts-viewer@example.test", password="test", full_name="Viewer")
        assign_role(self.viewer, Role.objects.get(name="analytics_viewer"))
        self.client = APIClient()

    def alerts(self, user=None):
        self.client.force_authenticate(user or self.viewer)
        return self.client.get(reverse("settlement-alerts"))

    def negative_groups(self, total):
        sellers = [
            User(email=f"neg{i}@example.test", full_name=f"Neg {i}", is_seller=True)
            for i in range(total)
        ]
        User.objects.bulk_create(sellers)
        sellers = list(User.objects.filter(email__startswith="neg").order_by("pk"))
        SellerLedgerEntry.objects.bulk_create(
            SellerLedgerEntry(
                seller=s, currency="IRR", kind=SellerLedgerEntry.Kind.REFUND,
                amount=Decimal("-1.00") - Decimal(i), source_key=f"neg:{s.pk}", occurred_at=PAID_AT,
            )
            for i, s in enumerate(sellers)
        )
        return sellers

    # 20
    def test_more_than_100_negative_groups_report_total_and_truncation(self):
        sellers = self.negative_groups(101)
        SellerLedgerEntry.objects.create(
            seller=sellers[0], currency="USD", kind=SellerLedgerEntry.Kind.SALE,
            amount=Decimal("5.00"), source_key="pos:usd", occurred_at=PAID_AT,
        )
        response = self.alerts()
        self.assertEqual(response.status_code, 200)
        data = response.data
        self.assertEqual(data["seller_balances_below_zero_count"], 101)
        self.assertEqual(len(data["seller_balances_below_zero"]), 100)
        self.assertEqual(data["seller_balances_below_zero_limit"], 100)
        self.assertTrue(data["seller_balances_below_zero_truncated"])
        balances = [Decimal(row["balance"]) for row in data["seller_balances_below_zero"]]
        self.assertEqual(balances, sorted(balances))
        self.assertEqual(balances[0], Decimal("-101.00"))
        # The least negative group is the one outside the returned detail rows.
        self.assertNotIn(sellers[0].pk, {row["seller_id"] for row in data["seller_balances_below_zero"]})

    def test_complete_negative_balance_list_is_not_marked_truncated(self):
        self.negative_groups(2)
        data = self.alerts().data
        self.assertEqual(data["seller_balances_below_zero_count"], 2)
        self.assertEqual(len(data["seller_balances_below_zero"]), 2)
        self.assertFalse(data["seller_balances_below_zero_truncated"])

    # 21
    def test_refund_backlog_distinguishes_approval_receipt_and_partial_evidence(self):
        b = RefundEvidenceBuilder()
        seller = b.seller()
        product = b.product(seller, price=100)

        def paid():
            order, items = b.order([(product, 100)])
            return order, items[0], b.capture(order, paid_at=PAID_AT)

        order, item, _payment = paid()
        b.approved_return(order, [(item, 50)])  # approved, no evidence
        order, item, _payment = paid()
        b.approved_return(order, [(item, 50)], status=ReturnRequest.Status.ITEM_RECEIVED)
        order, item, payment = paid()
        partial = b.approved_return(order, [(item, 50)])
        b.refund(payment, partial, [(item, 25, 0, 0)], confirmed_at=PAID_AT + timedelta(days=1), key="bpart")
        order, item, payment = paid()
        complete = b.approved_return(order, [(item, 50)], status=ReturnRequest.Status.ITEM_RECEIVED)
        b.refund(payment, complete, [(item, 50, 0, 0)], confirmed_at=PAID_AT + timedelta(days=1), key="bfull")
        order, item, _payment = paid()
        b.approved_return(order, [(item, 50)], status=ReturnRequest.Status.REJECTED)

        data = self.alerts().data
        # Documented K32 contract: approved, without any linked confirmation.
        self.assertEqual(data["approved_returns_waiting_for_confirmed_refund"], 1)
        self.assertEqual(data["returns_awaiting_verified_refund"], 3)
        self.assertEqual(
            data["returns_awaiting_verified_refund_by_status"],
            {"approved": 2, "waiting_for_item": 0, "item_received": 1, "inspecting": 0, "refund_pending": 0},
        )
        self.assertEqual(data["returns_marked_refunded_without_verified_payment"], 0)

    def test_refunded_payment_with_partial_evidence_is_counted_separately(self):
        b = RefundEvidenceBuilder()
        seller = b.seller()
        order, items = b.order([(b.product(seller, price=100), 100)])
        payment = b.capture(order, paid_at=PAID_AT)
        request = b.approved_return(order, [(items[0], 25)])
        b.refund(payment, request, [(items[0], 25, 0, 0)], confirmed_at=PAID_AT + timedelta(days=1), key="hdr")
        Payment.objects.filter(pk=payment.pk).update(status=Payment.StatusChoices.REFUNDED, refunded_at=PAID_AT)
        data = self.alerts().data
        self.assertEqual(data["legacy_refunded_payments_without_verified_refund"], 0)
        self.assertEqual(data["refunded_payments_with_incomplete_verified_refund"], 1)
        findings = reconciliation_report()["findings"]
        self.assertEqual(findings["refunded_payment_incomplete_verified_evidence"]["count"], 1)
        self.assertEqual(findings["verified_refunds_exceed_captured_amount"]["count"], 0)

    # 22
    def test_financial_controls_deny_unauthorised_callers(self):
        customer = User.objects.create_user(email="alerts-customer@example.test", password="test", full_name="Customer")
        seller = User.objects.create_user(email="alerts-seller@example.test", password="test", full_name="Seller", is_seller=True)
        assign_role(seller, Role.objects.get(name="vendor"))
        staff = User.objects.create_user(email="alerts-staff@example.test", password="test", full_name="Staff", is_staff=True)
        for name in ("settlement-alerts", "analytics-financial", "settlement-reconciliation"):
            with self.subTest(endpoint=name, actor="anonymous"):
                self.client.force_authenticate(None)
                self.assertIn(self.client.get(reverse(name)).status_code, (401, 403))
            for actor in (customer, seller, staff):
                with self.subTest(endpoint=name, actor=actor.email):
                    self.client.force_authenticate(actor)
                    self.assertEqual(self.client.get(reverse(name)).status_code, 403)
        self.assertEqual(self.alerts().status_code, 200)


@skipUnless(connection.vendor == "postgresql", "Requires PostgreSQL row locking")
class ConcurrentRefundConfirmationTests(TransactionTestCase):
    def test_competing_confirmations_cannot_refund_more_than_the_capture(self):
        b = RefundEvidenceBuilder()
        seller = b.seller()
        order, items = b.order([(b.product(seller, price=100), 100)])
        payment = b.capture(order, paid_at=PAID_AT)
        request = b.approved_return(order, [(items[0], 100)])
        barrier = Barrier(2)

        def confirm(key):
            close_old_connections()
            try:
                barrier.wait(timeout=5)
                b.refund(payment, request, [(items[0], 60, 0, 0)], confirmed_at=PAID_AT + timedelta(days=1), key=key)
                return "posted"
            except ValidationError:
                return "rejected"
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as pool:
            outcomes = sorted(pool.map(confirm, ("race-1", "race-2")))
        self.assertEqual(outcomes, ["posted", "rejected"])
        self.assertEqual(ConfirmedRefund.objects.filter(payment=payment).aggregate(v=Sum("amount"))["v"], Decimal("60.00"))
        self.assertEqual(SellerLedgerEntry.objects.filter(kind=SellerLedgerEntry.Kind.REFUND).count(), 1)
        irr = get_financial_cashflow(start_date=MARCH[0], end_date=MARCH[1])["currencies"][0]
        self.assertEqual((irr["refunded_amount"], irr["refunded_payments_count"]), ("60.00", 1))
