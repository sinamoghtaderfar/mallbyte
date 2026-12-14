"""Regression tests for the rolling report window's upper bound.

Rolling periods ("today", "week", "month", "year", "all") are snapshots as of
the request's ``timezone.now()``. The window used to end *exclusively* at that
instant, so an event stamped in the same clock tick as the request was dropped.
On coarse clocks (about 15.6 ms on Windows before Python 3.13) that made the
financial analytics tests fail intermittently. These tests freeze the clock so
the event and the request always share one instant, which reproduces the
failure deterministically on every platform.
"""

from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.analytics.financial import (
    CLOCK_TICK,
    filter_event_window,
    get_financial_window,
    local_midnight,
)
from apps.analytics.tests import test_financial_hardening as hardening
from apps.orders.models import Order
from apps.payments.models import Payment

# A fixed instant with sub-second precision, so equality is exact.
FROZEN_NOW = datetime(2026, 6, 15, 10, 30, 0, 123456, tzinfo=UTC)
ROLLING_PERIODS = ("today", "week", "month", "year", "all")


class FrozenClockMixin:
    """Make every ``timezone.now()`` call return the same instant.

    This is the worst case of a coarse clock: test data and the report
    request read the same tick.
    """

    frozen_now = FROZEN_NOW

    def setUp(self):
        clock = patch("django.utils.timezone.now", return_value=self.frozen_now)
        clock.start()
        self.addCleanup(clock.stop)
        super().setUp()


class FinancialWindowBoundaryTests(FrozenClockMixin, TestCase):
    def test_rolling_windows_include_the_snapshot_instant(self):
        for period in ROLLING_PERIODS:
            with self.subTest(period=period):
                window = get_financial_window(period=period)

                self.assertEqual(window.end_exclusive_at, FROZEN_NOW + CLOCK_TICK)
                self.assertLess(FROZEN_NOW, window.end_exclusive_at)
                # Anything later than the snapshot instant stays excluded.
                self.assertFalse(FROZEN_NOW + CLOCK_TICK < window.end_exclusive_at)

    def test_rolling_window_start_is_unchanged(self):
        today = timezone.localdate(FROZEN_NOW)
        expected_days = {"today": 1, "week": 7, "month": 30, "year": 365}

        for period, days in expected_days.items():
            with self.subTest(period=period):
                window = get_financial_window(period=period)
                self.assertEqual(
                    window.start_at,
                    local_midnight(today - timedelta(days=days - 1)),
                )

        self.assertIsNone(get_financial_window(period="all").start_at)

    def test_custom_range_still_covers_whole_local_days(self):
        window = get_financial_window(
            start_date=date(2026, 6, 1),
            end_date=date(2026, 6, 15),
        )

        self.assertEqual(window.period, "custom")
        self.assertEqual(window.start_at, local_midnight(date(2026, 6, 1)))
        self.assertEqual(window.end_exclusive_at, local_midnight(date(2026, 6, 16)))

    def test_today_window_at_local_midnight_is_not_empty(self):
        for zone in ("UTC", "Asia/Tehran", "America/New_York"):
            with self.subTest(zone=zone), timezone.override(zone):
                midnight = local_midnight(date(2026, 6, 15))

                with patch("django.utils.timezone.now", return_value=midnight):
                    window = get_financial_window(period="today")

                self.assertEqual(window.start_at, midnight)
                self.assertLess(window.start_at, window.end_exclusive_at)
                # The reporting series derives its last day this way.
                last_day = timezone.localtime(window.end_exclusive_at - CLOCK_TICK).date()
                self.assertEqual(last_day, date(2026, 6, 15))


class FrozenClockFinancialAPITests(FrozenClockMixin, APITestCase):
    def setUp(self):
        super().setUp()
        self.admin = User.objects.create_user(
            email="boundary-admin@example.com",
            full_name="Boundary Admin",
            password="testpass123",
            is_staff=True,
            is_superuser=True,
        )
        self.customer = User.objects.create_user(
            email="boundary-buyer@example.com",
            full_name="Boundary Buyer",
            password="testpass123",
        )
        self.client.force_authenticate(user=self.admin)

    def create_payment(self, *, amount, paid_at, refunded_at=None, currency="IRR"):
        amount = Decimal(amount)
        order = Order.objects.create(
            user=self.customer,
            status=Order.StatusChoices.PAID,
            payment_status=Order.PaymentStatusChoices.PAID,
            subtotal=amount,
            receiver_name="Boundary Buyer",
            receiver_phone="09120000000",
            province="Tehran",
            city="Tehran",
            address="Boundary test address",
            postal_code="1234567890",
        )
        return Payment.objects.create(
            order=order,
            user=self.customer,
            provider=Payment.ProviderChoices.MOCK,
            status=(Payment.StatusChoices.REFUNDED if refunded_at else Payment.StatusChoices.SUCCESS),
            amount=amount,
            currency=currency,
            paid_at=paid_at,
            refunded_at=refunded_at,
        )

    def irr(self, response):
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        return next(row for row in response.data["currencies"] if row["currency"] == "IRR")

    def test_filter_event_window_is_half_open_around_the_snapshot(self):
        window = get_financial_window(period="today")
        at_start = self.create_payment(amount="1", paid_at=window.start_at)
        at_now = self.create_payment(amount="2", paid_at=FROZEN_NOW)
        self.create_payment(amount="4", paid_at=FROZEN_NOW + CLOCK_TICK)
        self.create_payment(amount="8", paid_at=window.start_at - CLOCK_TICK)

        included = filter_event_window(Payment.objects.all(), field_name="paid_at", window=window)

        self.assertCountEqual(included.values_list("pk", flat=True), [at_start.pk, at_now.pk])

    def test_payment_captured_at_request_instant_is_counted(self):
        self.create_payment(amount="125", paid_at=FROZEN_NOW)

        for period in ROLLING_PERIODS:
            with self.subTest(period=period):
                irr = self.irr(self.client.get(reverse("analytics-financial"), {"period": period}))
                self.assertEqual(irr["captured_amount"], "125.00")
                self.assertEqual(irr["captured_payments_count"], 1)

    def test_refund_at_request_instant_is_counted(self):
        self.create_payment(
            amount="70",
            paid_at=FROZEN_NOW - timedelta(days=2),
            refunded_at=FROZEN_NOW,
        )

        irr = self.irr(self.client.get(reverse("analytics-financial"), {"period": "today"}))

        self.assertEqual(irr["refunded_amount"], "70.00")
        self.assertEqual(irr["refunded_payments_count"], 1)

    def test_daily_series_at_local_midnight_has_todays_point(self):
        midnight = local_midnight(timezone.localdate(FROZEN_NOW))
        self.create_payment(amount="40", paid_at=midnight)

        with patch("django.utils.timezone.now", return_value=midnight):
            response = self.client.get(reverse("analytics-timeseries"), {"period": "today"})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        series = next(row for row in response.data["financial"]["series"] if row["currency"] == "IRR")
        self.assertEqual(len(series["points"]), 1)
        self.assertEqual(series["points"][0]["date"], midnight.date().isoformat())
        self.assertEqual(series["points"][0]["captured_amount"], "40.00")


class FrozenClockSellerSnapshotTests(FrozenClockMixin, hardening.FinancialSnapshotAnalyticsTests):
    """Seller analytics shares the window; rerun its snapshot tests frozen.

    The parent's fixtures stamp the capture and refund with ``timezone.now()``,
    so under a frozen clock both land exactly on the snapshot instant.
    """
