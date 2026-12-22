"""Refund evidence reconciliation in platform cash-flow reporting.

Refund recognition must follow the financial evidence that exists in the
database, not the current value of SETTLEMENTS_LEDGER_ENABLED. Each verified
confirmation counts once on confirmed_at. A legacy full reversal recorded only
on the payment header counts on refunded_at and is labelled as unverified.
"""

import csv
import io
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.analytics.financial import get_financial_cashflow
from apps.analytics.financial_reporting import get_reporting_financial
from apps.payments.models import Payment
from apps.rbac.models import Role
from apps.rbac.utils import assign_role
from apps.returns.models import ReturnRequest
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder

MARCH = (date(2026, 3, 1), date(2026, 3, 31))
PAID_AT = datetime(2026, 3, 10, 10, 0, tzinfo=UTC)
BOTH_FLAGS = (False, True)


def currencies(report):
    return {row["currency"]: row for row in report["currencies"]}


def cashflow(start, end):
    return currencies(get_financial_cashflow(start_date=start, end_date=end))


class RefundCashflowEvidenceTests(TestCase):
    def setUp(self):
        self.b = RefundEvidenceBuilder()
        self.seller = self.b.seller()
        self.product = self.b.product(self.seller, price=100)

    def paid_order(self, *, price=100, paid_at=PAID_AT, currency="IRR"):
        order, items = self.b.order([(self.product, price)], currency=currency)
        payment = self.b.capture(order, paid_at=paid_at, currency=currency)
        return order, items[0], payment

    def partial_refund(self, order, item, payment, amount, *, confirmed_at, key, approved=None):
        request = self.b.approved_return(order, [(item, approved or amount)])
        return self.b.refund(
            payment, request, [(item, amount, 0, 0)], confirmed_at=confirmed_at, key=key,
        )

    # 1
    def test_payment_without_refund_reports_no_refund_evidence(self):
        self.paid_order()
        for enabled in BOTH_FLAGS:
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                irr = cashflow(*MARCH)["IRR"]
                self.assertEqual(irr["captured_amount"], "100.00")
                self.assertEqual(irr["refunded_amount"], "0.00")
                self.assertEqual(irr["net_cash_flow"], "100.00")
                self.assertEqual(irr["refund_evidence"], "none")

    # 2 and 3
    def test_confirmed_partial_refund_is_reported_whatever_the_ledger_flag(self):
        order, item, payment = self.paid_order()
        self.partial_refund(order, item, payment, 25, confirmed_at=PAID_AT + timedelta(days=1), key="p1")
        self.assertEqual(Payment.objects.get(pk=payment.pk).status, Payment.StatusChoices.SUCCESS)
        for enabled in BOTH_FLAGS:
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                irr = cashflow(*MARCH)["IRR"]
                self.assertEqual(irr["captured_amount"], "100.00")
                self.assertEqual(irr["refunded_amount"], "25.00")
                self.assertEqual(irr["net_cash_flow"], "75.00")
                self.assertEqual(irr["refunded_payments_count"], 1)
                self.assertEqual(irr["verified_refunded_amount"], "25.00")
                self.assertEqual(irr["verified_refund_events_count"], 1)
                self.assertEqual(irr["legacy_refunded_amount"], "0.00")
                self.assertEqual(irr["refund_evidence"], "verified")

    # 4
    def test_multiple_partial_refunds_are_recognised_on_their_own_confirmation_days(self):
        order, item, payment = self.paid_order()
        request = self.b.approved_return(order, [(item, 100)])
        first_at, second_at = PAID_AT + timedelta(days=2), PAID_AT + timedelta(days=5)
        self.b.refund(payment, request, [(item, 25, 0, 0)], confirmed_at=first_at, key="m1")
        self.b.refund(payment, request, [(item, 75, 0, 0)], confirmed_at=second_at, key="m2")
        self.assertEqual(Payment.objects.get(pk=payment.pk).status, Payment.StatusChoices.REFUNDED)
        for enabled in BOTH_FLAGS:
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                self.assertEqual(cashflow(first_at.date(), first_at.date())["IRR"]["refunded_amount"], "25.00")
                self.assertEqual(cashflow(second_at.date(), second_at.date())["IRR"]["refunded_amount"], "75.00")
                month = cashflow(*MARCH)["IRR"]
                self.assertEqual(month["refunded_amount"], "100.00")
                # Two confirmations of one payment: one payment, two events.
                self.assertEqual(month["refunded_payments_count"], 1)
                self.assertEqual(month["refund_events_count"], 2)
                self.assertEqual(month["net_cash_flow"], "0.00")

    # 5 and 8
    def test_confirmed_full_refund_counts_once_although_the_payment_is_marked_refunded(self):
        order, item, payment = self.paid_order()
        self.partial_refund(order, item, payment, 100, confirmed_at=PAID_AT + timedelta(days=1), key="full")
        self.assertEqual(Payment.objects.get(pk=payment.pk).status, Payment.StatusChoices.REFUNDED)
        for enabled in BOTH_FLAGS:
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                irr = cashflow(*MARCH)["IRR"]
                self.assertEqual(irr["refunded_amount"], "100.00")
                self.assertEqual(irr["refunded_payments_count"], 1)
                self.assertEqual(irr["verified_refunded_amount"], "100.00")
                self.assertEqual(irr["legacy_refunded_amount"], "0.00")
                self.assertEqual(irr["legacy_refunded_payments_count"], 0)
                self.assertEqual(irr["net_cash_flow"], "0.00")

    # 6
    def test_legacy_full_reversal_is_kept_and_labelled_unverified(self):
        order, _items = self.b.order([(self.product, 100)], snapshot=False)
        self.b.legacy_refunded_payment(order, paid_at=PAID_AT, refunded_at=PAID_AT + timedelta(days=3))
        for enabled in BOTH_FLAGS:
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                report = get_financial_cashflow(start_date=MARCH[0], end_date=MARCH[1])
                irr = currencies(report)["IRR"]
                self.assertEqual(irr["refunded_amount"], "100.00")
                self.assertEqual(irr["legacy_refunded_amount"], "100.00")
                self.assertEqual(irr["legacy_refunded_payments_count"], 1)
                self.assertEqual(irr["verified_refunded_amount"], "0.00")
                self.assertEqual(irr["refund_evidence"], "legacy")
                quality = report["data_quality"]
                self.assertEqual(quality["refunded_payments_without_verified_refund"], 1)
                self.assertTrue(quality["has_warnings"])

    # 7
    def test_mixed_legacy_and_confirmed_evidence_is_separated_and_never_double_counted(self):
        legacy_order, _items = self.b.order([(self.product, 100)], snapshot=False)
        self.b.legacy_refunded_payment(legacy_order, paid_at=PAID_AT, refunded_at=PAID_AT + timedelta(days=1))
        order, item, payment = self.paid_order()
        self.partial_refund(order, item, payment, 25, confirmed_at=PAID_AT + timedelta(days=1), key="mx1")
        full_order, full_item, full_payment = self.paid_order()
        self.partial_refund(full_order, full_item, full_payment, 100, confirmed_at=PAID_AT + timedelta(days=2), key="mx2")
        for enabled in BOTH_FLAGS:
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                irr = cashflow(*MARCH)["IRR"]
                self.assertEqual(irr["captured_amount"], "300.00")
                self.assertEqual(irr["refunded_amount"], "225.00")
                self.assertEqual(irr["verified_refunded_amount"], "125.00")
                self.assertEqual(irr["verified_refund_events_count"], 2)
                self.assertEqual(irr["legacy_refunded_amount"], "100.00")
                self.assertEqual(irr["legacy_refunded_payments_count"], 1)
                self.assertEqual(irr["refunded_payments_count"], 3)
                self.assertEqual(irr["refund_events_count"], 3)
                self.assertEqual(irr["refund_evidence"], "mixed")
                self.assertEqual(irr["net_cash_flow"], "75.00")

    # 9
    def test_refund_after_the_capture_period_belongs_to_its_confirmation_period(self):
        order, item, payment = self.paid_order()
        self.partial_refund(order, item, payment, 25, confirmed_at=datetime(2026, 4, 5, 9, tzinfo=UTC), key="late")
        for enabled in BOTH_FLAGS:
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                march = cashflow(*MARCH)["IRR"]
                self.assertEqual((march["captured_amount"], march["refunded_amount"]), ("100.00", "0.00"))
                april = cashflow(date(2026, 4, 1), date(2026, 4, 30))["IRR"]
                self.assertEqual(april["captured_amount"], "0.00")
                self.assertEqual(april["refunded_amount"], "25.00")
                self.assertEqual(april["net_cash_flow"], "-25.00")

    # 10
    def test_refunds_split_exactly_at_month_and_year_boundaries(self):
        order, item, payment = self.paid_order(paid_at=datetime(2025, 12, 30, 12, tzinfo=UTC))
        request = self.b.approved_return(order, [(item, 50)])
        last_instant = datetime(2026, 1, 1, tzinfo=UTC) - timedelta(microseconds=1)
        self.b.refund(payment, request, [(item, 20, 0, 0)], confirmed_at=last_instant, key="dec")
        self.b.refund(payment, request, [(item, 30, 0, 0)], confirmed_at=datetime(2026, 1, 1, tzinfo=UTC), key="jan")
        for enabled in BOTH_FLAGS:
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                self.assertEqual(cashflow(date(2025, 12, 1), date(2025, 12, 31))["IRR"]["refunded_amount"], "20.00")
                self.assertEqual(cashflow(date(2026, 1, 1), date(2026, 1, 31))["IRR"]["refunded_amount"], "30.00")
                year = cashflow(date(2025, 1, 1), date(2025, 12, 31))["IRR"]
                self.assertEqual((year["captured_amount"], year["refunded_amount"]), ("100.00", "20.00"))

    # 17
    def test_currencies_are_reported_and_classified_independently(self):
        order, item, payment = self.paid_order()
        self.partial_refund(order, item, payment, 25, confirmed_at=PAID_AT + timedelta(days=1), key="irr")
        usd_order, _items = self.b.order([(self.product, 40)], snapshot=False)
        self.b.legacy_refunded_payment(usd_order, paid_at=PAID_AT, refunded_at=PAID_AT + timedelta(days=1), currency="usd")
        rows = cashflow(*MARCH)
        self.assertEqual(sorted(rows), ["IRR", "USD"])
        self.assertEqual((rows["IRR"]["refunded_amount"], rows["IRR"]["refund_evidence"]), ("25.00", "verified"))
        self.assertEqual((rows["USD"]["refunded_amount"], rows["USD"]["refund_evidence"]), ("40.00", "legacy"))
        self.assertEqual(rows["USD"]["net_cash_flow"], "0.00")

    # 18
    def test_three_partial_refunds_preserve_decimal_precision(self):
        order, item, payment = self.paid_order()
        request = self.b.approved_return(order, [(item, 100)])
        for index, amount in enumerate(("33.33", "33.33", "33.34"), start=1):
            self.b.refund(
                payment, request, [(item, amount, 0, 0)],
                confirmed_at=PAID_AT + timedelta(days=index), key=f"cent{index}",
            )
        with override_settings(SETTLEMENTS_LEDGER_ENABLED=False):
            irr = cashflow(*MARCH)["IRR"]
        self.assertEqual(irr["refunded_amount"], "100.00")
        self.assertEqual(irr["net_cash_flow"], "0.00")
        self.assertEqual(irr["refunded_payments_count"], 1)
        self.assertEqual(irr["refund_events_count"], 3)
        self.assertEqual(Payment.objects.get(pk=payment.pk).status, Payment.StatusChoices.REFUNDED)

    # 19
    def test_replayed_refund_confirmation_does_not_change_reported_amounts(self):
        order, item, payment = self.paid_order()
        request = self.b.approved_return(order, [(item, 25)])
        args = (payment, request, [(item, 25, 0, 0)])
        first = self.b.refund(*args, confirmed_at=PAID_AT + timedelta(days=1), key="replay")
        second = self.b.refund(*args, confirmed_at=PAID_AT + timedelta(days=1), key="replay")
        self.assertEqual(first.pk, second.pk)
        self.assertEqual(cashflow(*MARCH)["IRR"]["refunded_amount"], "25.00")

    # 23
    def test_turning_the_ledger_flag_off_keeps_recorded_history_identical(self):
        order, item, payment = self.paid_order()
        with override_settings(SETTLEMENTS_LEDGER_ENABLED=True):
            self.partial_refund(order, item, payment, 25, confirmed_at=PAID_AT + timedelta(days=1), key="hist")
            enabled = get_reporting_financial(
                start_date=MARCH[0], end_date=MARCH[1], include_series=True, include_providers=True,
            )
        with override_settings(SETTLEMENTS_LEDGER_ENABLED=False):
            disabled = get_reporting_financial(
                start_date=MARCH[0], end_date=MARCH[1], include_series=True, include_providers=True,
            )
        for key in ("currencies", "series", "by_provider"):
            with self.subTest(section=key):
                self.assertEqual(disabled[key], enabled[key])

    def test_daily_series_and_provider_breakdown_reconcile_with_currency_totals(self):
        order, item, payment = self.paid_order()
        self.partial_refund(order, item, payment, 25, confirmed_at=PAID_AT + timedelta(days=1), key="series")
        legacy_order, _items = self.b.order([(self.product, 100)], snapshot=False)
        self.b.legacy_refunded_payment(legacy_order, paid_at=PAID_AT, refunded_at=PAID_AT + timedelta(days=2))
        for enabled in BOTH_FLAGS:
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                report = get_reporting_financial(
                    start_date=MARCH[0], end_date=MARCH[1], include_series=True, include_providers=True,
                )
                total = currencies(report)["IRR"]["refunded_amount"]
                self.assertEqual(total, "125.00")
                points = report["series"][0]["points"]
                self.assertEqual(sum(Decimal(p["refunded_amount"]) for p in points), Decimal(total))
                self.assertEqual(sum(Decimal(r["refunded_amount"]) for r in report["by_provider"]), Decimal(total))
                day = {p["date"]: p for p in points}
                self.assertEqual(day["2026-03-11"]["refunded_amount"], "25.00")
                self.assertEqual(day["2026-03-12"]["refunded_amount"], "100.00")

    def test_incomplete_or_excessive_verified_evidence_is_flagged_and_never_invented(self):
        order, item, payment = self.paid_order()
        request = self.b.approved_return(order, [(item, 25)])
        allocation = item.financial_allocation
        # Contradictory history: the header claims a full reversal, but only
        # 25 of 100 has (otherwise complete) verified evidence.
        self.b.historical_confirmation(
            payment, request, [(allocation, 25, 0, 0, Decimal("22.50"), Decimal("2.50"))],
            confirmed_at=PAID_AT + timedelta(days=1), key="inc-1",
        )
        Payment.objects.filter(pk=payment.pk).update(
            status=Payment.StatusChoices.REFUNDED, refunded_at=PAID_AT + timedelta(days=1),
        )
        over_order, over_item, over_payment = self.paid_order()
        over_request = self.b.approved_return(over_order, [(over_item, 100)])
        for index in (1, 2):
            self.b.historical_confirmation(
                over_payment, over_request, [(over_item.financial_allocation, 60, 0, 0, 54, 6)],
                confirmed_at=PAID_AT + timedelta(days=1), key=f"over-{index}",
            )
        report = get_financial_cashflow(start_date=MARCH[0], end_date=MARCH[1])
        irr = currencies(report)["IRR"]
        # Only the valid 25 is a refund. 60 + 60 against a 100 capture cannot
        # both be right, so neither counts; the 120 stays visible as invalid.
        self.assertEqual(irr["refunded_amount"], "25.00")
        self.assertEqual(irr["legacy_refunded_amount"], "0.00")
        self.assertEqual(irr["invalid_refund_evidence_amount"], "120.00")
        self.assertEqual(irr["refund_evidence"], "invalid")
        quality = report["data_quality"]
        self.assertEqual(quality["refunded_payments_with_incomplete_verified_refund"], 1)
        self.assertEqual(quality["payments_with_verified_refunds_exceeding_capture"], 1)
        self.assertEqual(quality["refunded_payments_without_verified_refund"], 0)
        self.assertTrue(quality["has_warnings"])

    def test_accounting_notes_describe_evidence_based_recognition(self):
        for enabled in BOTH_FLAGS:
            with self.subTest(ledger=enabled), override_settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                notes = get_financial_cashflow(period="month")["accounting_notes"]
                self.assertTrue(notes["partial_refunds_supported"])
                self.assertIs(notes["settlement_ledger_enabled"], enabled)
                self.assertEqual(notes["refund_date_field"], "confirmed_refund.confirmed_at")
                self.assertEqual(notes["legacy_refund_date_field"], "payment.refunded_at")


class RefundEvidenceApiTests(TestCase):
    def setUp(self):
        self.b = RefundEvidenceBuilder()
        seller = self.b.seller()
        product = self.b.product(seller, price=100)
        order, items = self.b.order([(product, 100)])
        self.payment = self.b.capture(order, paid_at=PAID_AT)
        request = self.b.approved_return(order, [(items[0], 25)], status=ReturnRequest.Status.ITEM_RECEIVED)
        self.b.refund(self.payment, request, [(items[0], 25, 0, 0)], confirmed_at=PAID_AT + timedelta(days=1), key="api")
        self.viewer = User.objects.create_user(email="refund-viewer@example.test", password="test", full_name="Viewer")
        assign_role(self.viewer, Role.objects.get(name="analytics_viewer"))
        self.exporter = User.objects.create_user(
            email="refund-exporter@example.test", password="test", full_name="Exporter", is_superuser=True,
        )
        self.client = APIClient()

    @override_settings(SETTLEMENTS_LEDGER_ENABLED=False)
    def test_financial_dashboard_api_reports_partial_refund_with_ledger_disabled(self):
        self.client.force_authenticate(self.viewer)
        for name in ("analytics-financial", "analytics-dashboard", "analytics-timeseries"):
            with self.subTest(endpoint=name):
                response = self.client.get(
                    reverse(name), {"start_date": MARCH[0].isoformat(), "end_date": MARCH[1].isoformat()},
                )
                self.assertEqual(response.status_code, 200)
                data = response.data if name == "analytics-financial" else response.data["financial"]
                irr = currencies(data)["IRR"]
                self.assertEqual(irr["refunded_amount"], "25.00")
                self.assertEqual(irr["net_cash_flow"], "75.00")

    def test_payments_export_includes_cumulative_confirmed_refund_amount(self):
        self.client.force_authenticate(self.exporter)
        Payment.objects.filter(pk=self.payment.pk).update(created_at=datetime.now(UTC))
        response = self.client.get(reverse("analytics-export"), {"report": "payments", "period": "month"})
        self.assertEqual(response.status_code, 200)
        content = b"".join(response.streaming_content) if response.streaming else response.content
        rows = list(csv.reader(io.StringIO(content.decode("utf-8-sig"))))
        headers = rows[0]
        self.assertEqual(headers[-3:], ["cumulative_confirmed_refund_amount", "confirmed_refund_cutoff_exclusive_at", "invalid_refund_evidence_events"])
        row = next(r for r in rows[1:] if r[headers.index("payment_number")] == self.payment.payment_number)
        self.assertEqual(row[headers.index("status")], Payment.StatusChoices.SUCCESS)
        self.assertEqual(row[headers.index("cumulative_confirmed_refund_amount")], "25.00")
