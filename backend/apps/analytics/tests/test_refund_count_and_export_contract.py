"""Refund count semantics and the payments CSV refund cutoff.

`refunded_payments_count` counts distinct payments with qualifying refund
evidence; `refund_events_count` counts verified confirmations plus legacy
full reversals. Distinct payment counts are scoped to their row and are not
additive across dates or providers; event counts and amounts are.

The payments CSV keeps its payment creation cohort and adds the cumulative
amount of confirmed refunds recognised before the export's exclusive cutoff.
"""

import csv
import io
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.analytics.financial_reporting import get_reporting_financial
from apps.analytics.services.exports import build_csv_export_data
from apps.payments.models import Payment
from apps.settlements.models import ConfirmedRefund
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder

MARCH = (date(2026, 3, 1), date(2026, 3, 31))
PAID_AT = datetime(2026, 3, 10, 10, 0, tzinfo=UTC)
BOTH_FLAGS = (False, True)

# Columns of the payments export before refund evidence was added. Consumers
# that read by position must keep working.
LEGACY_PAYMENT_HEADERS = [
    "payment_number", "order_number", "customer_id", "customer_email", "provider", "status",
    "amount", "currency", "gateway_reference", "failure_reason", "paid_at", "failed_at",
    "cancelled_at", "refunded_at", "created_at",
]
REFUND_COLUMNS = ["cumulative_confirmed_refund_amount", "confirmed_refund_cutoff_exclusive_at", "invalid_refund_evidence_events"]


def report(**extra):
    return get_reporting_financial(start_date=MARCH[0], end_date=MARCH[1], **extra)


def currency_row(data, currency="IRR"):
    return next(row for row in data["currencies"] if row["currency"] == currency)


class RefundCountBase(TestCase):
    def setUp(self):
        self.b = RefundEvidenceBuilder()
        self.seller = self.b.seller()
        self.product = self.b.product(self.seller, price=100)

    def paid(self, *, price=100, paid_at=PAID_AT, currency="IRR"):
        order, items = self.b.order([(self.product, price)], currency=currency)
        return order, items[0], self.b.capture(order, paid_at=paid_at, currency=currency)

    def two_partials(self, *, first_day=2, second_day=5):
        order, item, payment = self.paid()
        request = self.b.approved_return(order, [(item, 100)])
        first = PAID_AT + timedelta(days=first_day)
        second = PAID_AT + timedelta(days=second_day)
        self.b.refund(payment, request, [(item, 25, 0, 0)], confirmed_at=first, key="c1")
        self.b.refund(payment, request, [(item, 30, 0, 0)], confirmed_at=second, key="c2")
        return payment, first, second


class RefundCountContractTests(RefundCountBase):
    def test_one_payment_with_two_confirmations_is_one_payment_and_two_events(self):
        self.two_partials()
        for enabled in BOTH_FLAGS:
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                irr = currency_row(report())
                self.assertEqual(irr["refunded_amount"], "55.00")
                self.assertEqual(irr["refunded_payments_count"], 1)
                self.assertEqual(irr["refund_events_count"], 2)
                self.assertEqual(irr["verified_refunded_payments_count"], 1)
                self.assertEqual(irr["verified_refund_events_count"], 2)
                self.assertEqual(irr["legacy_refunded_payments_count"], 0)

    def test_distinct_payment_counts_are_per_row_and_not_additive_across_days(self):
        _payment, first, second = self.two_partials()
        for enabled in BOTH_FLAGS:
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                data = report(include_series=True)
                days = {p["date"]: p for p in data["series"][0]["points"]}
                for at in (first, second):
                    day = days[at.date().isoformat()]
                    self.assertEqual(day["refunded_payments_count"], 1)
                    self.assertEqual(day["refund_events_count"], 1)
                points = days.values()
                self.assertEqual(sum(p["refund_events_count"] for p in points), 2)
                # The same payment refunded on two days is one payment for the month.
                self.assertEqual(sum(p["refunded_payments_count"] for p in points), 2)
                self.assertEqual(currency_row(data)["refunded_payments_count"], 1)

    def test_provider_rows_count_distinct_payments_and_events(self):
        self.two_partials()
        legacy_order, _items = self.b.order([(self.product, 100)], snapshot=False)
        self.b.legacy_refunded_payment(legacy_order, paid_at=PAID_AT, refunded_at=PAID_AT + timedelta(days=1))
        for enabled in BOTH_FLAGS:
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                row = report(include_providers=True)["by_provider"][0]
                self.assertEqual(row["refunded_amount"], "155.00")
                self.assertEqual(row["refunded_payments_count"], 2)
                self.assertEqual(row["refund_events_count"], 3)
                self.assertEqual(row["verified_refunded_amount"], "55.00")
                self.assertEqual(row["legacy_refunded_amount"], "100.00")
                self.assertEqual(row["refund_evidence"], "mixed")

    def test_series_points_carry_their_own_evidence_classification(self):
        _payment, first, _second = self.two_partials()
        legacy_order, _items = self.b.order([(self.product, 100)], snapshot=False)
        legacy_day = PAID_AT + timedelta(days=7)
        self.b.legacy_refunded_payment(legacy_order, paid_at=PAID_AT, refunded_at=legacy_day)
        days = {p["date"]: p for p in report(include_series=True)["series"][0]["points"]}
        self.assertEqual(days[first.date().isoformat()]["refund_evidence"], "verified")
        self.assertEqual(days[legacy_day.date().isoformat()]["refund_evidence"], "legacy")
        self.assertEqual(days[legacy_day.date().isoformat()]["legacy_refunded_payments_count"], 1)
        self.assertEqual(days[PAID_AT.date().isoformat()]["refund_evidence"], "none")

    def test_mixed_evidence_counts_each_payment_once(self):
        self.two_partials()
        full_order, full_item, full_payment = self.paid()
        request = self.b.approved_return(full_order, [(full_item, 100)])
        self.b.refund(full_payment, request, [(full_item, 100, 0, 0)], confirmed_at=PAID_AT + timedelta(days=1), key="f")
        legacy_order, _items = self.b.order([(self.product, 100)], snapshot=False)
        self.b.legacy_refunded_payment(legacy_order, paid_at=PAID_AT, refunded_at=PAID_AT + timedelta(days=1))
        irr = currency_row(report())
        self.assertEqual(irr["refunded_payments_count"], 3)
        self.assertEqual(irr["refund_events_count"], 4)
        self.assertEqual(
            irr["refunded_payments_count"],
            irr["verified_refunded_payments_count"] + irr["legacy_refunded_payments_count"],
        )
        self.assertEqual(
            irr["refund_events_count"],
            irr["verified_refund_events_count"] + irr["legacy_refunded_payments_count"],
        )


class PaymentsExportRefundCutoffTests(RefundCountBase):
    # Scheduled `previous_month` run on 1 April: cohort is March, cutoff is
    # 2026-04-01T00:00:00Z (exclusive).
    AT = datetime(2026, 4, 1, 6, 0, tzinfo=UTC)
    CUTOFF = datetime(2026, 4, 1, tzinfo=UTC)

    def export(self, **kwargs):
        kwargs.setdefault("scheduled", True)
        kwargs.setdefault("period", "previous_month")
        kwargs.setdefault("at", self.AT)
        data = build_csv_export_data(report="payments", **kwargs)
        rows = {row[0]: dict(zip(data["headers"], row, strict=True)) for row in data["rows"]}
        return data["headers"], rows

    def created_in_march(self, payment):
        Payment.objects.filter(pk=payment.pk).update(created_at=PAID_AT)

    def test_existing_columns_are_unchanged_and_refund_columns_are_appended(self):
        headers, _rows = self.export()
        self.assertEqual(headers[: len(LEGACY_PAYMENT_HEADERS)], LEGACY_PAYMENT_HEADERS)
        self.assertEqual(headers[len(LEGACY_PAYMENT_HEADERS):], REFUND_COLUMNS)

    def test_confirmations_before_at_and_after_the_cutoff(self):
        order, item, payment = self.paid()
        self.created_in_march(payment)
        request = self.b.approved_return(order, [(item, 100)])
        before = self.CUTOFF - timedelta(microseconds=1)
        self.b.refund(payment, request, [(item, 10, 0, 0)], confirmed_at=PAID_AT + timedelta(days=1), key="e1")
        self.b.refund(payment, request, [(item, 15, 0, 0)], confirmed_at=before, key="e2")
        self.b.refund(payment, request, [(item, 20, 0, 0)], confirmed_at=self.CUTOFF, key="e3")
        self.b.refund(payment, request, [(item, 30, 0, 0)], confirmed_at=self.CUTOFF + timedelta(days=3), key="e4")
        _headers, rows = self.export()
        row = rows[payment.payment_number]
        # Multiple partials before the cutoff accumulate; the cutoff instant and later are excluded.
        self.assertEqual(row["cumulative_confirmed_refund_amount"], "25.00")
        self.assertEqual(row["confirmed_refund_cutoff_exclusive_at"], self.CUTOFF.isoformat())

    def test_refund_before_cohort_start_is_cumulative_not_period_cash_flow(self):
        order, item, payment = self.paid(paid_at=datetime(2026, 3, 1, 0, 5, tzinfo=UTC))
        Payment.objects.filter(pk=payment.pk).update(created_at=datetime(2026, 3, 1, 0, 1, tzinfo=UTC))
        request = self.b.approved_return(order, [(item, 100)])
        self.b.refund(payment, request, [(item, 40, 0, 0)], confirmed_at=datetime(2026, 3, 2, tzinfo=UTC), key="c")
        late_order, late_item, late_payment = self.paid(paid_at=datetime(2026, 2, 27, tzinfo=UTC))
        Payment.objects.filter(pk=late_payment.pk).update(created_at=datetime(2026, 2, 27, tzinfo=UTC))
        late_request = self.b.approved_return(late_order, [(late_item, 100)])
        self.b.refund(late_payment, late_request, [(late_item, 50, 0, 0)], confirmed_at=PAID_AT, key="l")
        _headers, rows = self.export()
        self.assertEqual(rows[payment.payment_number]["cumulative_confirmed_refund_amount"], "40.00")
        # The cohort is payment creation; a March refund of a February payment is not in the March file.
        self.assertNotIn(late_payment.payment_number, rows)

    def test_currency_isolation_ignores_confirmations_in_another_currency(self):
        order, item, payment = self.paid()
        self.created_in_march(payment)
        request = self.b.approved_return(order, [(item, 100)])
        self.b.refund(payment, request, [(item, 25, 0, 0)], confirmed_at=PAID_AT + timedelta(days=1), key="cur")
        ConfirmedRefund.objects.create(
            payment=payment, return_request=request, gateway_reference="usd-1", idempotency_key="usd-1",
            currency="USD", amount=Decimal("60"), confirmed_at=PAID_AT + timedelta(days=2),
        )
        _headers, rows = self.export()
        self.assertEqual(rows[payment.payment_number]["cumulative_confirmed_refund_amount"], "25.00")
        # The USD record is invalid evidence for an IRR payment and is reported as such.
        self.assertEqual(rows[payment.payment_number]["invalid_refund_evidence_events"], 1)

    def test_payment_without_confirmations_reports_zero(self):
        _order, _item, payment = self.paid()
        self.created_in_march(payment)
        _headers, rows = self.export()
        self.assertEqual(rows[payment.payment_number]["cumulative_confirmed_refund_amount"], "0.00")

    def test_manual_date_range_cutoff_is_the_next_local_midnight(self):
        order, item, payment = self.paid()
        self.created_in_march(payment)
        request = self.b.approved_return(order, [(item, 100)])
        self.b.refund(payment, request, [(item, 10, 0, 0)], confirmed_at=datetime(2026, 3, 31, 23, 59, tzinfo=UTC), key="m1")
        self.b.refund(payment, request, [(item, 20, 0, 0)], confirmed_at=self.CUTOFF, key="m2")
        _headers, rows = self.export(scheduled=False, period="month", start_date=MARCH[0], end_date=MARCH[1], at=None)
        row = rows[payment.payment_number]
        self.assertEqual(row["cumulative_confirmed_refund_amount"], "10.00")
        self.assertEqual(row["confirmed_refund_cutoff_exclusive_at"], self.CUTOFF.isoformat())

    def test_all_time_export_uses_one_generation_cutoff(self):
        order, item, payment = self.paid()
        self.created_in_march(payment)
        request = self.b.approved_return(order, [(item, 100)])
        self.b.refund(payment, request, [(item, 10, 0, 0)], confirmed_at=PAID_AT, key="a1")
        self.b.refund(payment, request, [(item, 20, 0, 0)], confirmed_at=self.AT + timedelta(minutes=1), key="a2")
        _headers, rows = self.export(period="all")
        row = rows[payment.payment_number]
        self.assertEqual(row["cumulative_confirmed_refund_amount"], "10.00")
        # The cohort ends inclusively at the generation instant, so the cutoff is the next instant.
        self.assertEqual(row["confirmed_refund_cutoff_exclusive_at"], (self.AT + timedelta(microseconds=1)).isoformat())

    def test_export_endpoint_streams_the_refund_columns(self):
        _order, _item, payment = self.paid()
        Payment.objects.filter(pk=payment.pk).update(created_at=datetime.now(UTC))
        user = User.objects.create_user(
            email="cutoff-exporter@example.test", password="test", full_name="Exporter", is_superuser=True,
        )
        client = APIClient()
        client.force_authenticate(user)
        response = client.get(reverse("analytics-export"), {"report": "payments", "period": "month"})
        self.assertEqual(response.status_code, 200)
        content = b"".join(response.streaming_content) if response.streaming else response.content
        rows = list(csv.reader(io.StringIO(content.decode("utf-8-sig"))))
        self.assertEqual(rows[0][: len(LEGACY_PAYMENT_HEADERS)], LEGACY_PAYMENT_HEADERS)
        self.assertEqual(rows[0][len(LEGACY_PAYMENT_HEADERS):], REFUND_COLUMNS)
        row = next(r for r in rows[1:] if r[0] == payment.payment_number)
        self.assertEqual(row[rows[0].index("cumulative_confirmed_refund_amount")], "0.00")
