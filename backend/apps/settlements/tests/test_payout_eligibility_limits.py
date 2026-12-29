"""Payout eligibility and readiness read the whole ledger evidence, so they share the limits of the other reports."""
from datetime import UTC, datetime
from unittest.mock import patch

from django.core.cache import cache
from django.db import connection
from django.test import TestCase, override_settings
from django.urls import get_resolver, reverse
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.common import report_deadlines
from apps.orders.models import Order
from apps.rbac.models import Role
from apps.rbac.utils import assign_role
from apps.settlements import settlement_policy
from apps.settlements.settlement_policy import payout_eligibility
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder

# GET handlers under /api/settlements/ that only read stored audit results.
STORED_RESULTS = {"settlement-monitoring-runs", "settlement-monitoring-run-detail", "settlement-monitoring-alerts"}


class PayoutEligibilityLimitTests(TestCase):
    def setUp(self):
        cache.clear()
        builder = RefundEvidenceBuilder()
        self.seller = builder.seller()
        order, _items = builder.order([(builder.product(self.seller, price=100), 100)])
        paid = datetime(2026, 3, 1, 10, tzinfo=UTC)
        builder.capture(order, paid_at=paid)
        Order.objects.filter(pk=order.pk).update(status="delivered", delivered_at=paid)
        assign_role(self.seller, Role.objects.get(name="vendor"))
        self.staff = User.objects.create_user(email="finance@example.test", is_superuser=True)
        self.eligibility = (self.seller, reverse("seller-payout-eligibility"), "apps.settlements.payout_views.payout_eligibility")
        self.readiness = (self.staff, reverse("settlement-readiness"), "apps.settlements.payout_views.financial_readiness")

    def get(self, user, url):
        api = APIClient()
        api.force_authenticate(user)
        return api.get(url, {"currency": "IRR"})

    def limits(self):
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_backend_pid(), current_setting('statement_timeout'), current_setting('lock_timeout')")
            return cursor.fetchone()

    @override_settings(REPORT_READ_MS=300)
    def test_a_slow_check_ends_with_the_read_deadline(self):
        before, check = self.limits(), settlement_policy.checked_statement_entries

        def slow(*args):
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_sleep(1)")
            return check(*args)

        with patch.object(settlement_policy, "checked_statement_entries", slow):
            response = self.get(*self.eligibility[:2])
        self.assertEqual((response.status_code, response.data.get("code")), (503, "report_timeout"))
        self.assertEqual(set(response.data), {"code", "detail"})
        self.assertEqual(self.limits(), before)

    @override_settings(REPORT_READ_MS=300)
    def test_a_slow_readiness_query_ends_with_the_read_deadline(self):
        def slow():
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_sleep(1)")
            return {"incomplete": True}

        with patch(self.readiness[2], slow):
            response = self.get(*self.readiness[:2])
        self.assertEqual((response.status_code, response.data.get("code")), (503, "report_timeout"))

    def test_both_wait_for_no_slot(self):
        other = connection.copy()
        self.addCleanup(other.close)
        with other.cursor() as cursor:
            cursor.execute("BEGIN")
            cursor.execute("SELECT pg_advisory_xact_lock(%s, slot) FROM generate_series(0, 1) slot", [0x4D425250])
            for user, url, calculation in (self.eligibility, self.readiness):
                with self.subTest(url=url), patch(calculation, return_value={}) as calculate:
                    response = self.get(user, url)
                    self.assertEqual((response.status_code, response.data.get("code")), (503, "report_busy"))
                    calculate.assert_not_called()
        # The slots are free again when the other reports end.
        other.close()
        self.assertEqual(self.get(*self.eligibility[:2]).status_code, 200)
        self.assertEqual(self.get(*self.readiness[:2]).status_code, 200)

    def test_amounts_and_access_are_unchanged(self):
        response = self.get(*self.eligibility[:2])
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, payout_eligibility(self.seller.pk, "IRR", as_of=datetime.fromisoformat(response.data["evaluated_at"])))
        self.assertEqual((response.data["ledger_balance"], response.data["withdrawable_amount"]), ("90.00", "90.00"))
        self.assertEqual(self.get(*self.readiness[:2]).data["order_items_missing_snapshots"], 0)
        customer = User.objects.create_user(email="customer@example.test")
        for _user, url, calculation in (self.eligibility, self.readiness):
            for user, status in ((None, 401), (customer, 403)):
                with self.subTest(url=url, status=status), patch(calculation, return_value={}) as calculate:
                    self.assertEqual(self.get(user, url).status_code, status)
                    calculate.assert_not_called()

    def test_every_settlement_report_has_limits(self):
        """A new GET under /api/settlements/ needs a decision: limited, or a read of stored results."""
        views = {}

        def collect(patterns, prefix):
            for pattern in patterns:
                route = prefix + str(pattern.pattern)
                if hasattr(pattern, "url_patterns"):
                    collect(pattern.url_patterns, route)
                elif route.startswith("api/settlements/") and hasattr(pattern.callback, "cls"):
                    views[pattern.name] = getattr(pattern.callback.cls, "get", None)

        collect(get_resolver().url_patterns, "")
        unlimited = {name for name, get in views.items() if get and get.__code__.co_filename != report_deadlines.__file__}
        self.assertEqual(unlimited, STORED_RESULTS)
