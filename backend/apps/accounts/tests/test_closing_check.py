"""The check before a store is closed finds and locks everything of this seller, and works on nothing else."""
import re
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.db import connection, transaction
from django.test import TestCase, TransactionTestCase, skipUnlessDBFeature
from django.test.utils import CaptureQueriesContext

from apps.accounts.models import Seller
from apps.accounts.offboarding_readiness import assess, lock_final_evidence
from apps.inventory.models import Stock, Warehouse
from apps.orders.models import SellerOrderFulfillment
from apps.payments.models import Payment
from apps.settlements.models import ConfirmedPayout, ConfirmedRefund, ItemAllocation, SellerLedgerEntry
from apps.settlements.reconciliation import reconciliation_report
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder
from apps.shipping.models import Shipment
from apps.support.models import SupportTicket

PAID_AT = datetime(2026, 3, 10, 10, tzinfo=UTC)
CREDITS = "sale_credit_snapshot_mismatch"


def statements(call):
    with CaptureQueriesContext(connection) as queries:
        result = call()
    return result, [query["sql"] for query in queries]


class SellerCheckTests(TestCase):
    def setUp(self):
        self.builder = RefundEvidenceBuilder()
        self.sellers = [self.builder.seller(), self.builder.seller()]
        self.products = [self.builder.product(seller, price=100) for seller in self.sellers]

    def sale(self, *stores):
        order, lines = self.builder.order([(self.products[store], 100) for store in stores])
        return order, lines, self.builder.capture(order, paid_at=PAID_AT)

    def credit(self, line):
        return SellerLedgerEntry.objects.get(kind="sale", allocation__order_item=line)

    def test_each_seller_report_finds_the_wrong_credits_of_the_platform_report(self):
        (_, shared, _), (_, own, _), (_, moved, _), (_, _, unpaid) = self.sale(0, 1), self.sale(0), self.sale(0), self.sale(1)
        self.sale(0)
        self.sale(1)
        wrong = [self.credit(shared[1]), self.credit(own[0]), self.credit(moved[0])]
        SellerLedgerEntry.objects.filter(pk__in=[entry.pk for entry in wrong[:2]]).update(amount=Decimal("89.99"))
        # Credited to another seller than the line belongs to: both reports must show it.
        SellerLedgerEntry.objects.filter(pk=wrong[2].pk).update(seller=self.sellers[1])
        Payment.objects.filter(pk=unpaid.pk).update(status="failed")
        wrong.append(SellerLedgerEntry.objects.get(source_key__startswith=f"capture:{unpaid.pk}:"))
        by_place = [entry.pk for entry in wrong]
        platform = reconciliation_report(sample_limit=20)["findings"][CREDITS]
        self.assertEqual(platform, {"count": 4, "sample_ids": sorted(by_place)})
        for seller, places in zip(self.sellers, ((1, 2), (0, 2, 3)), strict=True):
            with self.subTest(seller=seller.pk):
                finding = reconciliation_report(seller_id=seller.pk, sample_limit=20)["findings"][CREDITS]
                self.assertEqual(finding, {"count": len(places), "sample_ids": sorted(by_place[place] for place in places)})

    def test_a_seller_report_does_not_verify_the_credits_of_other_sellers(self):
        self.sale(0, 1)
        _, queries = statements(lambda: reconciliation_report(seller_id=self.sellers[0].pk, sample_limit=0))
        verified = [sql for sql in queries if "capture:" in sql]
        self.assertTrue(verified)
        for sql in verified:
            # Only a subquery uses aliases such as V0. Without this condition it reads every credit of the platform.
            self.assertRegex(sql, rf'\b[A-Z]\d+\."seller_id" = {self.sellers[0].pk}\b')

    def test_a_report_without_samples_sends_one_statement_per_finding(self):
        # The refund evidence is expensive to classify. Its count and its reasons come from one statement.
        for seller_id in (None, self.sellers[0].pk):
            with self.subTest(seller=seller_id):
                report, queries = statements(lambda seller_id=seller_id: reconciliation_report(seller_id=seller_id, sample_limit=0))
                self.assertEqual(len(queries), len(report["findings"]))

    def test_no_condition_goes_through_the_orders_of_the_platform(self):
        """Expected to read the ids of a few lines, PostgreSQL compared each order with each line of the seller."""
        self.sale(0, 1)
        seller = Seller.objects.get(user=self.sellers[0])

        def locks():
            with transaction.atomic():
                lock_final_evidence(seller)

        for check in (lambda: assess(seller), locks):
            _, queries = statements(check)
            self.assertEqual([sql for sql in queries if re.search(r'FROM "orders_order" [A-Z]\d+', sql)], [])

    def test_sales_without_a_captured_payment_are_found(self):
        seller = Seller.objects.get(user=self.sellers[0])
        for payments, expected in (((), 1), (("pending",), 1), (("failed", "success"), 0), (("refunded",), 0)):
            with self.subTest(payments=payments), transaction.atomic():
                order, _lines = self.builder.order([(self.products[0], 100)])
                for number, status in enumerate(payments):
                    Payment.objects.create(
                        order=order, user=order.user, provider="mock", status=status, amount=100, currency="IRR",
                        paid_at=PAID_AT if status in ("success", "refunded") else None, gateway_reference=f"check-{number}",
                    )
                self.assertEqual(assess(seller)[1]["Sales lacking capture evidence"], expected)
                transaction.set_rollback(True)


class FinalLockTests(TransactionTestCase):
    def evidence(self, builder, warehouse):
        """A store with one row of each kind that its closure depends on."""
        user = builder.seller()
        product = builder.product(user, price=100)
        order, lines = builder.order([(product, 100)])
        payment = builder.capture(order, paid_at=PAID_AT)
        request = builder.approved_return(order, [(lines[0], 100)])
        builder.refund(payment, request, [(lines[0], 100, 0, 0)], confirmed_at=PAID_AT + timedelta(days=1), key=f"{user.pk}")
        fulfillment, _ = SellerOrderFulfillment.objects.get_or_create(order=order, seller=user)
        # Shipments from before the fulfillments belong to the seller through the order.
        shipments = [Shipment.objects.create(order=order, user=order.user, seller_fulfillment=link) for link in (fulfillment, None)]
        tickets = [SupportTicket.objects.create(customer=order.user, subject="Synthetic", **about) for about in ({"order": order}, {"return_request": request}, {"product": product})]
        payout = ConfirmedPayout.objects.create(
            seller=user, currency="IRR", amount=1, external_reference=f"bank-{user.pk}", idempotency_key=f"bank-{user.pk}", confirmed_at=PAID_AT,
        )
        return user, [
            product, Stock.objects.create(product=product, warehouse=warehouse, quantity=1), order, *lines, fulfillment, *shipments, payment, request, *tickets,
            *ItemAllocation.objects.filter(seller=user), *SellerLedgerEntry.objects.filter(seller=user), payout, *ConfirmedRefund.objects.filter(payment=payment),
        ]

    @skipUnlessDBFeature("has_select_for_update_skip_locked")
    def test_every_piece_of_evidence_of_this_seller_is_locked(self):
        builder, warehouse = RefundEvidenceBuilder(), Warehouse.objects.create(name="Local", code="LOCAL")
        (owner, own), (_, foreign) = (self.evidence(builder, warehouse) for _store in range(2))
        self.assertEqual(len({type(row) for row in own}), 13)
        other = connection.copy()
        try:
            # PostgreSQL plans a server-side cursor for its first rows. The complete result then took four times as long.
            with transaction.atomic(), patch.object(connection, "chunked_cursor", side_effect=AssertionError("server-side cursor")):
                lock_final_evidence(Seller.objects.get(user=owner))
                with other.cursor() as cursor:
                    for rows, free in ((own, 0), (foreign, 1)):
                        for row in rows:
                            with self.subTest(row=type(row).__name__, own=rows is own):
                                cursor.execute(f'SELECT count(*) FROM (SELECT id FROM "{row._meta.db_table}" WHERE id = %s FOR UPDATE SKIP LOCKED) free', [row.pk])
                                self.assertEqual(cursor.fetchone()[0], free)
        finally:
            other.close()
