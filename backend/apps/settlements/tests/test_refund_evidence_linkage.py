"""Confirmed refunds whose linkage contradicts their payment.

post_verified_refund rejects these, so they can only come from direct writes,
restores or imports. Diagnostics must flag them and must not let them make a
payment or return look more (or less) refunded than its consistent evidence.
"""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

from django.test import TestCase

from apps.analytics.financial import get_financial_data_quality
from apps.payments.models import Payment
from apps.returns.models import ReturnRequest
from apps.settlements.models import ConfirmedRefund
from apps.settlements.reconciliation import (
    payments_with_verified_refunds_exceeding_capture,
    reconciliation_report,
    refunded_payments_with_incomplete_verified_refund,
)
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder
from apps.settlements.views import returns_awaiting_verified_refund

PAID_AT = datetime(2026, 3, 10, 10, 0, tzinfo=UTC)
FINDING = "confirmed_refunds_with_inconsistent_linkage"


class RefundEvidenceLinkageTests(TestCase):
    def setUp(self):
        self.b = RefundEvidenceBuilder()
        seller = self.b.seller()
        self.product = self.b.product(seller, price=100)
        self.order, items = self.b.order([(self.product, 100)])
        self.item = items[0]
        self.payment = self.b.capture(self.order, paid_at=PAID_AT)
        self.request = self.b.approved_return(self.order, [(self.item, 100)])

    def raw_confirmation(self, key, amount, **fields):
        values = {
            "payment": self.payment, "return_request": self.request, "currency": "IRR",
            "gateway_reference": key, "idempotency_key": key, "amount": Decimal(amount),
            "confirmed_at": PAID_AT + timedelta(days=1),
        }
        values.update(fields)
        return ConfirmedRefund.objects.create(**values)

    def finding_count(self):
        return reconciliation_report()["findings"][FINDING]["count"]

    def test_consistent_history_reports_no_linkage_finding(self):
        self.b.refund(self.payment, self.request, [(self.item, 40, 0, 0)], confirmed_at=PAID_AT + timedelta(days=1), key="ok")
        self.assertEqual(self.finding_count(), 0)
        quality = get_financial_data_quality()
        self.assertEqual(quality[FINDING], 0)
        self.assertFalse(quality["has_warnings"])

    def test_other_currency_confirmation_is_flagged_and_not_compared_with_the_capture(self):
        self.b.refund(self.payment, self.request, [(self.item, 60, 0, 0)], confirmed_at=PAID_AT + timedelta(days=1), key="irr")
        self.raw_confirmation("usd", "60", currency="USD")
        # 60 IRR + 60 USD is not "120 refunded against a 100 IRR capture".
        self.assertFalse(payments_with_verified_refunds_exceeding_capture().exists())
        self.assertEqual(self.finding_count(), 1)
        quality = get_financial_data_quality()
        self.assertEqual(quality[FINDING], 1)
        self.assertTrue(quality["has_warnings"])

    def test_confirmation_for_a_return_of_another_order_is_flagged(self):
        other_order, other_items = self.b.order([(self.product, 100)])
        other_request = self.b.approved_return(other_order, [(other_items[0], 100)])
        self.raw_confirmation("cross", "100", return_request=other_request)
        self.assertEqual(self.finding_count(), 1)
        # The other order's return is not covered by a payment from this order.
        self.assertIn(other_request.pk, returns_awaiting_verified_refund().values_list("pk", flat=True))

    def test_confirmation_on_an_uncaptured_payment_is_flagged(self):
        failed_order, failed_items = self.b.order([(self.product, 100)])
        failed = Payment.objects.create(
            order=failed_order, user=self.b.customer, provider=Payment.ProviderChoices.MOCK,
            amount=Decimal("100"), currency="IRR", status=Payment.StatusChoices.FAILED,
        )
        failed_request = self.b.approved_return(failed_order, [(failed_items[0], 100)])
        self.raw_confirmation("failed", "100", payment=failed, return_request=failed_request)
        self.assertEqual(self.finding_count(), 1)

    def test_refunded_header_with_only_inconsistent_evidence_is_incomplete(self):
        self.raw_confirmation("usd-only", "100", currency="USD")
        Payment.objects.filter(pk=self.payment.pk).update(
            status=Payment.StatusChoices.REFUNDED, refunded_at=PAID_AT + timedelta(days=1),
        )
        # No consistent IRR evidence supports the full reversal of 100 IRR.
        self.assertIn(self.payment.pk, refunded_payments_with_incomplete_verified_refund().values_list("pk", flat=True))
        self.assertEqual(self.finding_count(), 1)

    def test_seller_scoped_report_only_counts_the_sellers_orders(self):
        self.raw_confirmation("usd", "10", currency="USD")
        other = self.b.seller()
        self.assertEqual(reconciliation_report(seller_id=other.pk)["findings"][FINDING]["count"], 0)
        owner = self.order.items.first().financial_allocation.seller_id
        self.assertEqual(reconciliation_report(seller_id=owner)["findings"][FINDING]["count"], 1)

    def test_return_backlog_ignores_confirmations_in_another_currency(self):
        self.request.status = ReturnRequest.Status.ITEM_RECEIVED
        self.request.save(update_fields=["status"])
        self.raw_confirmation("usd-backlog", "100", currency="USD")
        self.assertIn(self.request.pk, returns_awaiting_verified_refund().values_list("pk", flat=True))
