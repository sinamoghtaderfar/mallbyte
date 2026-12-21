"""Platform cash-flow contract version 2 and the live all-time payments CSV.

Invalid confirmations are recorded events, not refunds: they are excluded
from refunded and net amounts, counted in diagnostic ``invalid_*`` fields and
make their row ``invalid``. Every consumer classifies the same record the
same way.

Fixture: one 100 IRR payment captured on 10 March 2026 (seller commission
10 %, so merchandise 100, commission 10, seller credit 90).
"""

import csv
import io
from datetime import UTC, date, datetime, timedelta
from unittest.mock import patch

from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.analytics.financial import get_financial_cashflow
from apps.analytics.financial_reporting import get_reporting_financial
from apps.analytics.services.exports import build_csv_export_data
from apps.payments.models import Payment
from apps.returns.models import ReturnRequest
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder

MARCH = (date(2026, 3, 1), date(2026, 3, 31))
PAID_AT = datetime(2026, 3, 10, 10, 0, tzinfo=UTC)
DAY_1 = PAID_AT + timedelta(days=1)
DAY_2 = PAID_AT + timedelta(days=2)
TICK = timedelta(microseconds=1)


def march(**extra):
    return get_reporting_financial(start_date=MARCH[0], end_date=MARCH[1], **extra)


def row_for(rows, currency="IRR"):
    return next(row for row in rows if row["currency"] == currency)


class EvidenceFixture(TestCase):
    def setUp(self):
        self.b = RefundEvidenceBuilder()
        self.product = self.b.product(self.b.seller(), price=100)
        self.order, (self.item,) = self.b.order([(self.product, 100)])
        self.allocation = self.item.financial_allocation
        self.payment = self.b.capture(self.order, paid_at=PAID_AT)
        self.request = self.b.approved_return(self.order, [(self.item, 100)], status=ReturnRequest.Status.ITEM_RECEIVED)

    def valid(self, amount, confirmed_at, key):
        return self.b.refund(self.payment, self.request, [(self.item, amount, 0, 0)], confirmed_at=confirmed_at, key=key)

    def invalid_rejected(self, amount, confirmed_at, key):
        """Internally consistent except that its return was rejected."""
        rejected = self.b.approved_return(self.order, [(self.item, amount)], status=ReturnRequest.Status.REJECTED)
        reversal = amount * 9 / 10
        return self.b.historical_confirmation(
            self.payment, rejected, [(self.allocation, amount, 0, 0, reversal, amount - reversal)],
            confirmed_at=confirmed_at, key=key,
        )


class CashFlowContractVersionTwoTests(EvidenceFixture):
    def test_platform_financial_contract_is_version_two(self):
        self.assertEqual(get_financial_cashflow(period="all")["metric_contract_version"], 2)
        self.assertEqual(march(include_series=True, include_providers=True)["metric_contract_version"], 2)

    def test_certification_is_never_claimed(self):
        notes = get_financial_cashflow(period="all")["accounting_notes"]
        self.assertFalse(notes["independently_certified"])
        self.assertEqual(notes["refund_evidence_validation"], "database_consistency_checks")

    def test_invalid_confirmation_is_reported_apart_from_refunds(self):
        self.valid(40, DAY_1, "valid")
        self.invalid_rejected(30, DAY_2, "rejected")
        for enabled in (False, True):
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                irr = row_for(march()["currencies"])
                # 100 captured, 40 validly refunded; the rejected-return 30 is not a refund.
                self.assertEqual(irr["refunded_amount"], "40.00")
                self.assertEqual(irr["net_cash_flow"], "60.00")
                self.assertEqual(irr["verified_refunded_amount"], "40.00")
                self.assertEqual((irr["refund_events_count"], irr["refunded_payments_count"]), (1, 1))
                self.assertEqual(irr["invalid_refund_evidence_amount"], "30.00")
                self.assertEqual((irr["invalid_refund_events_count"], irr["invalid_refund_payments_count"]), (1, 1))
                self.assertEqual(irr["refund_evidence"], "invalid")

    def test_data_quality_names_the_reasons(self):
        self.invalid_rejected(30, DAY_2, "rejected")
        quality = get_financial_cashflow(period="all")["data_quality"]
        self.assertTrue(quality["has_warnings"])
        self.assertEqual(quality["invalid_confirmed_refund_evidence"], 1)
        self.assertEqual(quality["invalid_refund_evidence_reasons"]["return_not_eligible"], 1)
        self.assertEqual(sum(quality["invalid_refund_evidence_reasons"].values()), 1)

    def test_series_and_provider_rows_classify_invalid_evidence_like_the_total(self):
        self.valid(40, DAY_1, "valid")
        self.invalid_rejected(30, DAY_2, "rejected")
        data = march(include_series=True, include_providers=True)
        points = {p["date"]: p for p in row_for(data["series"])["points"]}
        self.assertEqual(points[DAY_1.date().isoformat()]["refund_evidence"], "verified")
        self.assertEqual(points[DAY_1.date().isoformat()]["refunded_amount"], "40.00")
        day_2 = points[DAY_2.date().isoformat()]
        self.assertEqual((day_2["refund_evidence"], day_2["refunded_amount"], day_2["invalid_refund_evidence_amount"]), ("invalid", "0.00", "30.00"))
        provider = row_for(data["by_provider"])
        self.assertEqual(provider["provider"], Payment.ProviderChoices.MOCK)
        self.assertEqual((provider["refunded_amount"], provider["invalid_refund_evidence_amount"], provider["refund_evidence"]), ("40.00", "30.00", "invalid"))

    def test_confirmation_in_another_currency_stays_in_its_recorded_currency_as_invalid(self):
        self.b.historical_confirmation(self.payment, self.request, [(self.allocation, 10, 0, 0, 9, 1)], confirmed_at=DAY_1, key="usd", currency="USD")
        usd = row_for(march()["currencies"], "USD")
        self.assertEqual((usd["captured_amount"], usd["refunded_amount"], usd["net_cash_flow"]), ("0.00", "0.00", "0.00"))
        self.assertEqual((usd["invalid_refund_evidence_amount"], usd["refund_evidence"]), ("10.00", "invalid"))
        self.assertEqual(row_for(march()["currencies"])["refunded_amount"], "0.00")

    def test_refunded_header_with_only_invalid_evidence_is_neither_legacy_nor_refunded(self):
        self.invalid_rejected(100, DAY_1, "rejected-full")
        Payment.objects.filter(pk=self.payment.pk).update(status=Payment.StatusChoices.REFUNDED, refunded_at=DAY_1)
        irr = row_for(march()["currencies"])
        self.assertEqual((irr["refunded_amount"], irr["legacy_refunded_amount"]), ("0.00", "0.00"))
        self.assertEqual(irr["invalid_refund_evidence_amount"], "100.00")
        quality = get_financial_cashflow(period="all")["data_quality"]
        self.assertEqual(quality["refunded_payments_with_incomplete_verified_refund"], 1)
        self.assertEqual(quality["refunded_payments_without_verified_refund"], 0)

    def test_report_query_count_does_not_grow_with_invalid_records(self):
        self.invalid_rejected(10, DAY_1, "q1")
        with_one = _queries(march, include_series=True, include_providers=True)
        for n in range(4):
            self.invalid_rejected(5, DAY_2 + timedelta(hours=n), f"q{n + 2}")
        self.assertEqual(_queries(march, include_series=True, include_providers=True), with_one)


def _queries(fn, **kwargs):
    from django.db import connection
    from django.test.utils import CaptureQueriesContext

    with CaptureQueriesContext(connection) as ctx:
        fn(**kwargs)
    return len(ctx.captured_queries)


class LiveAllTimePaymentsExportTests(EvidenceFixture):
    """One generation instant bounds the cohort, the refunds and the exported cutoff."""

    GENERATED_AT = datetime(2026, 4, 15, 9, 30, tzinfo=UTC)

    def cohort_payment(self, created_at):
        order, (item,) = self.b.order([(self.product, 100)])
        payment = self.b.capture(order, paid_at=PAID_AT)
        Payment.objects.filter(pk=payment.pk).update(created_at=created_at)
        return order, item, payment

    def endpoint_rows(self):
        user = User.objects.create_user(email=f"{self.b.prefix}-exporter@example.test", password="test", full_name="Exporter", is_superuser=True)
        client = APIClient()
        client.force_authenticate(user)
        with patch("apps.analytics.services.exports.timezone.now", return_value=self.GENERATED_AT):
            response = client.get(reverse("analytics-export"), {"report": "payments", "period": "all"})
        self.assertEqual(response.status_code, 200)
        content = b"".join(response.streaming_content) if response.streaming else response.content
        lines = list(csv.reader(io.StringIO(content.decode("utf-8-sig"))))
        return {line[0]: dict(zip(lines[0], line, strict=True)) for line in lines[1:]}

    def test_cohort_is_bounded_by_the_generation_instant(self):
        _o, _i, before = self.cohort_payment(self.GENERATED_AT - timedelta(days=1))
        _o, _i, exact = self.cohort_payment(self.GENERATED_AT)
        _o, _i, after = self.cohort_payment(self.GENERATED_AT + TICK)
        rows = self.endpoint_rows()
        self.assertIn(before.payment_number, rows)
        self.assertIn(exact.payment_number, rows)
        self.assertNotIn(after.payment_number, rows)

    def test_refunds_before_and_at_the_generation_instant_are_included(self):
        order, item, payment = self.cohort_payment(self.GENERATED_AT - timedelta(days=30))
        request = self.b.approved_return(order, [(item, 100)], status=ReturnRequest.Status.ITEM_RECEIVED)
        for amount, at, key in (
            (10, PAID_AT + timedelta(days=3), "p1"),
            (15, self.GENERATED_AT - TICK, "p2"),
            (20, self.GENERATED_AT, "p3"),
            (25, self.GENERATED_AT + TICK, "p4"),
            (5, self.GENERATED_AT + timedelta(days=1), "p5"),
        ):
            self.b.refund(payment, request, [(item, amount, 0, 0)], confirmed_at=at, key=key)
        row = self.endpoint_rows()[payment.payment_number]
        # 10 + 15 + 20 = 45: the cutoff is exclusive and one microsecond after generation.
        self.assertEqual(row["cumulative_confirmed_refund_amount"], "45.00")
        self.assertEqual(row["confirmed_refund_cutoff_exclusive_at"], (self.GENERATED_AT + TICK).isoformat())

    def test_invalid_evidence_is_not_a_validated_csv_amount(self):
        Payment.objects.filter(pk=self.payment.pk).update(created_at=PAID_AT)
        self.valid(25, DAY_1, "csv-valid")
        self.invalid_rejected(30, DAY_2, "csv-invalid")
        row = self.endpoint_rows()[self.payment.payment_number]
        self.assertEqual(row["cumulative_confirmed_refund_amount"], "25.00")
        self.assertEqual(row["invalid_refund_evidence_events"], "1")

    def test_scheduled_all_time_export_uses_the_report_creation_instant(self):
        _o, _i, inside = self.cohort_payment(self.GENERATED_AT)
        _o, _i, later = self.cohort_payment(self.GENERATED_AT + timedelta(minutes=5))
        data = build_csv_export_data(report="payments", period="all", scheduled=True, at=self.GENERATED_AT)
        numbers = [line[0] for line in data["rows"]]
        self.assertIn(inside.payment_number, numbers)
        self.assertNotIn(later.payment_number, numbers)
        self.assertEqual(data["rows"][0][data["headers"].index("confirmed_refund_cutoff_exclusive_at")], (self.GENERATED_AT + TICK).isoformat())

    def test_regeneration_includes_late_arriving_evidence_dated_before_the_cutoff(self):
        # The file is a view of the current records, not an immutable snapshot.
        def amount():
            data = build_csv_export_data(report="payments", period="all", scheduled=True, at=self.GENERATED_AT)
            index = data["headers"].index("cumulative_confirmed_refund_amount")
            return next(line[index] for line in data["rows"] if line[0] == self.payment.payment_number)

        Payment.objects.filter(pk=self.payment.pk).update(created_at=PAID_AT)
        self.valid(10, DAY_1, "first")
        self.assertEqual(amount(), "10.00")
        self.valid(20, self.GENERATED_AT - timedelta(days=1), "late-backdated")
        self.valid(30, self.GENERATED_AT + timedelta(days=1), "late-after-cutoff")
        self.assertEqual(amount(), "30.00")
