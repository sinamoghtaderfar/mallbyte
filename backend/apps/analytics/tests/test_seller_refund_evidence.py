"""Cross-check merchandise reports against the platform's canonical refund evidence."""
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.analytics.financial import get_financial_cashflow
from apps.analytics.seller_services import get_seller_analytics
from apps.analytics.services.exports import build_csv_export_data
from apps.rbac.models import Role
from apps.rbac.utils import assign_role
from apps.returns.models import ReturnRequest, ReturnStatusHistory
from apps.settlements.models import SellerLedgerEntry
from apps.settlements.refund_evidence import valid_confirmed_refunds
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder


class SellerRefundEvidenceTests(TestCase):
    def setUp(self):
        self.b = RefundEvidenceBuilder()
        self.a, self.other = self.b.seller(), self.b.seller()
        self.now = timezone.now() - timedelta(minutes=1)
        self.order, (self.item, self.sibling) = self.b.order([
            (self.b.product(self.a, price=101), 101), (self.b.product(self.other, price=50), 50)
        ])
        self.payment = self.b.capture(self.order, paid_at=self.now - timedelta(hours=1))
        self.allocation = self.item.financial_allocation

    def summary(self, seller):
        data = get_seller_analytics(seller_id=seller.pk, period="all")
        data.pop("filters")  # Each all-time request has its own end instant.
        return data

    def test_missing_history_disagrees_with_neither_platform_nor_csv(self):
        before = self.summary(self.other)
        request = self.b.approved_return(self.order, [(self.item, 100)], history=False)
        self.b.historical_confirmation(
            self.payment, request, [(self.allocation, 100, 0, 0, 90, 10)], confirmed_at=self.now, key="missing"
        )
        self.assertEqual(self.summary(self.other), before)
        cash = get_financial_cashflow(period="all")["currencies"][0]
        self.assertEqual((cash["refunded_amount"], cash["invalid_refund_evidence_amount"]), ("0.00", "100.00"))
        export = build_csv_export_data(report="payments", period="all", scheduled=True, at=self.now + timedelta(days=1))
        row = dict(zip(export["headers"], next(r for r in export["rows"] if r[0] == self.payment.payment_number), strict=True))
        self.assertEqual((row["cumulative_confirmed_refund_amount"], row["invalid_refund_evidence_events"]), ("0.00", 1))
        assign_role(self.a, Role.objects.get(name="vendor"))
        api = APIClient()
        api.force_authenticate(self.a)
        self.assertEqual(api.get(reverse("seller-financial-export")).status_code, 409)
        for dimension in ("dashboard", "timeseries", "products"):
            with self.subTest(dimension=dimension):
                response = api.get(reverse("analytics-seller-" + dimension), {"period": "month"})
                self.assertEqual(response.status_code, 200)
                data = response.data
                self.assertEqual(data["currencies"][0]["refunded_merchandise_value"], "0.00")
                self.assertEqual(data["accounting_notes"]["financial_coverage"], "allocated")
                self.assertEqual(data["accounting_notes"]["refund_evidence"], "incomplete")
                self.assertNotIn("return_not_eligible", str(data))
                if dimension == "timeseries":
                    self.assertTrue(all(p["refunded_merchandise_value"] == "0.00" for p in data["series"][0]["points"]))
                if dimension == "products":
                    self.assertEqual(data["products_by_currency"][0]["products"][0]["refunded_merchandise_value"], "0.00")

    def test_invalid_refunds_never_count_and_do_not_change_other_seller(self):
        other = self.summary(self.other)
        for problem in ("history", "proportion", "commission", "debit", "currency", "payment", "cumulative"):
            with self.subTest(problem=problem), transaction.atomic():
                request = self.b.approved_return(self.order, [(self.item, 101)])
                if problem == "history":
                    ReturnStatusHistory.objects.filter(return_request=request, new_status="approved").update(
                        new_status=ReturnRequest.Status.WAITING_FOR_ITEM
                    )
                payment = self.payment
                if problem == "payment":
                    order, _ = self.b.order([(self.b.product(self.a, price=100), 100)])
                    payment = self.b.capture(order, paid_at=self.now - timedelta(hours=1))
                line = (self.allocation, 80, 0, 0, 71 if problem == "proportion" else 72, 9 if problem == "commission" else 8)
                refund = self.b.historical_confirmation(
                    payment, request, [line], key="one", confirmed_at=self.now,
                    currency="USD" if problem == "currency" else "IRR",
                )
                if problem == "debit":
                    SellerLedgerEntry.objects.filter(refund=refund).update(amount=-71)
                if problem == "cumulative":
                    self.b.historical_confirmation(payment, request, [line], key="two", confirmed_at=self.now)
                self.assertFalse(valid_confirmed_refunds().exists())
                result = self.summary(self.a)
                self.assertEqual(result["currencies"][0]["refunded_merchandise_value"], "0.00")
                self.assertEqual(result["accounting_notes"]["refund_evidence"], "incomplete")
                self.assertEqual(self.summary(self.other), other)
                transaction.set_rollback(True)

    def test_valid_zero_is_distinct_from_verified_subtotal_with_incomplete_evidence(self):
        baseline = self.summary(self.a)
        self.assertEqual(baseline["accounting_notes"]["refund_evidence"], "validated")
        self.assertEqual(baseline["currencies"][0]["refunded_merchandise_value"], "0.00")
        request = self.b.approved_return(self.order, [(self.item, 101)])
        self.b.refund(self.payment, request, [(self.item, 20, 0, 0)], confirmed_at=self.now, key="valid")
        self.b.historical_confirmation(
            self.payment, request, [(self.allocation, 10, 0, 0, 8, 2)], confirmed_at=self.now, key="bad"
        )
        result = self.summary(self.a)
        self.assertEqual(result["accounting_notes"]["refund_evidence"], "incomplete")
        self.assertEqual(result["currencies"][0]["refunded_merchandise_value"], "20.00")

    def test_verified_partial_final_remainder_and_mixed_full_refund(self):
        request = self.b.approved_return(self.order, [(self.item, 101), (self.sibling, 50)])
        for i, amount in enumerate(("33.67", "33.67", "33.66")):
            lines = [(self.item, amount, 0, 0)]
            if i == 2:
                lines.append((self.sibling, 50, 0, 0))
            self.b.refund(self.payment, request, lines, confirmed_at=self.now, key=f"part-{i}")
            if i == 0:
                self.assertEqual(self.summary(self.a)["currencies"][0]["refunded_merchandise_value"], "33.67")
                self.assertEqual(self.summary(self.other)["currencies"][0]["refunded_merchandise_value"], "0.00")
        self.assertEqual(valid_confirmed_refunds().count(), 3)
        for seller, total in ((self.a, "101.00"), (self.other, "50.00")):
            data = self.summary(seller)
            self.assertEqual(data["accounting_notes"]["refund_evidence"], "validated")
            self.assertEqual(data["currencies"][0]["refunded_merchandise_value"], total)
            self.assertEqual(Decimal(data["currencies"][0]["net_merchandise_value"]), 0)
