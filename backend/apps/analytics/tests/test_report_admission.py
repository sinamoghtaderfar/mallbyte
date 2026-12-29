"""Purchases and public pages keep a web worker: every report needs a slot, and an account gets one at a time."""
import re
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from itertools import count
from pathlib import Path
from threading import Event
from unittest import skipUnless
from unittest.mock import patch

import yaml
from django.conf import settings
from django.core.cache import cache
from django.db import close_old_connections, connection, connections
from django.test import SimpleTestCase, TestCase, TransactionTestCase, override_settings
from django.test.utils import CaptureQueriesContext
from django.urls import get_resolver, reverse
from rest_framework.test import APIClient

from apps.accounts.auth_tokens import issue_user_tokens
from apps.accounts.models import Seller, User
from apps.rbac.models import Permission, Role, RolePermission
from apps.rbac.utils import assign_role

SELLER_REPORTS = ("analytics-seller-dashboard", "analytics-seller-timeseries", "analytics-seller-products")
CALCULATION = "apps.analytics.seller_views.get_seller_analytics"
BUSY = {
    "en": "The server is still working on other reports. Please try again in a few seconds.",
    "fa": "سرور هنوز در حال تهیهٔ گزارش‌های دیگر است. لطفاً چند ثانیهٔ دیگر دوباره تلاش کنید.",
    "de": "Der Server erstellt gerade noch andere Berichte. Bitte versuchen Sie es in einigen Sekunden erneut.",
    "tr": "Sunucu hâlâ başka raporlar hazırlıyor. Lütfen birkaç saniye sonra yeniden deneyin.",
}


def approved_seller(name):
    user = User.objects.create_user(email=f"{name}@example.test", is_seller=True, email_verified=True)
    Seller.objects.create(user=user, store_name=f"Store {name}", store_slug=f"store-{name}", status=Seller.StatusChoices.APPROVED)
    # A flushed test database has no seeded roles.
    role, _ = Role.objects.get_or_create(name="vendor")
    permission, _ = Permission.objects.get_or_create(codename="view_seller_analytics", defaults={"name": "View seller analytics", "module": "analytics"})
    RolePermission.objects.get_or_create(role=role, permission=permission)
    assign_role(user, role)
    return user


@skipUnless(connection.vendor == "postgresql", "PostgreSQL advisory locks required")
class ReportSlotTests(TestCase):
    def setUp(self):
        cache.clear()
        self.seller = approved_seller("a")
        self.staff = User.objects.create_user(email="finance@example.test", is_superuser=True)

    def get(self, user, name, language="en"):
        api = APIClient()
        api.force_authenticate(user)
        return api.get(reverse(name), HTTP_ACCEPT_LANGUAGE=language)

    @contextmanager
    def every_slot_taken(self):
        other = connection.copy()
        try:
            with other.cursor() as cursor:
                cursor.execute("BEGIN")
                cursor.execute("SELECT pg_advisory_xact_lock(%s, slot) FROM generate_series(0, 1) slot", [0x4D425250])
            yield
        finally:
            other.close()

    def test_each_report_of_the_seller_page_needs_a_slot(self):
        with patch(CALCULATION, return_value={}) as calculate, self.every_slot_taken():
            for name in SELLER_REPORTS:
                with self.subTest(report=name):
                    response = self.get(self.seller, name)
                    self.assertEqual((response.status_code, response.data.get("code")), (503, "report_busy"))
            calculate.assert_not_called()

    def test_only_the_balance_list_works_without_a_slot(self):
        """Each exemption is a worker that reports can take from purchases, so a new one needs a decision."""
        exempt = set()

        def collect(patterns):
            for pattern in patterns:
                if hasattr(pattern, "url_patterns"):
                    collect(pattern.url_patterns)
                elif not getattr(getattr(pattern.callback, "cls", None), "reserve_report_slot", True):
                    exempt.add(pattern.name)

        collect(get_resolver().url_patterns)
        self.assertEqual(exempt, {"settlement-admin-balances"})

    def test_the_balance_list_answers_beside_the_reconciliation(self):
        # The finance page loads both at once. The list is one short page.
        with self.every_slot_taken():
            self.assertEqual(self.get(self.staff, "settlement-reconciliation").data["code"], "report_busy")
            self.assertEqual(self.get(self.staff, "settlement-admin-balances").status_code, 200)

    def test_a_refusal_says_in_the_language_of_the_reader_when_to_try_again(self):
        with self.every_slot_taken():
            for language, detail in BUSY.items():
                with self.subTest(language=language):
                    response = self.get(self.seller, SELLER_REPORTS[0], language)
                    self.assertEqual(response.data, {"code": "report_busy", "detail": detail})
                    self.assertEqual(response.headers.get("Retry-After"), "5")

    @override_settings(REPORT_READ_MS=200)
    def test_a_report_that_is_too_slow_does_not_ask_for_a_repetition(self):
        def slow(**kwargs):
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_sleep(1)")

        with patch(CALCULATION, slow):
            response = self.get(self.seller, SELLER_REPORTS[0])
        self.assertEqual((response.status_code, response.data["code"]), (503, "report_timeout"))
        self.assertNotIn("Retry-After", response.headers)

    @override_settings(REPORT_SLOTS=1)
    def test_admission_adds_one_statement_to_a_report(self):
        # The platform dashboard may use 40 statements for a whole request (PERF-15) and needs all of them.
        with patch(CALCULATION, return_value={}), CaptureQueriesContext(connection) as queries:
            self.assertEqual(self.get(self.seller, SELLER_REPORTS[0]).status_code, 200)
        self.assertEqual(sum("advisory" in query["sql"] for query in queries), 1)

    def test_access_is_decided_before_capacity(self):
        customer = User.objects.create_user(email="customer@example.test")
        with self.every_slot_taken():
            for user, status in ((None, 401), (customer, 403)):
                for name in (*SELLER_REPORTS, "analytics-financial", "settlement-admin-balances"):
                    with self.subTest(report=name, status=status):
                        self.assertEqual(self.get(user, name).status_code, status)


@skipUnless(connection.vendor == "postgresql", "PostgreSQL advisory locks required")
class OneReportPerAccountTests(TransactionTestCase):
    """Bearer requests in sessions of their own, as three web workers would run them."""

    def setUp(self):
        cache.clear()
        self.first, self.second = approved_seller("a"), approved_seller("b")

    def get(self, user, name=SELLER_REPORTS[0]):
        close_old_connections()
        try:
            api = APIClient(raise_request_exception=False)
            api.credentials(HTTP_AUTHORIZATION=f"Bearer {issue_user_tokens(user).access_token}")
            response = api.get(reverse(name))
            return response.status_code, (getattr(response, "data", None) or {}).get("code")
        finally:
            connections.close_all()

    @contextmanager
    def running_report(self, pool, end=lambda: None):
        """The first report runs until the test lets it end. Later ones answer at once."""
        started, finish, number = Event(), Event(), count()

        def calculate(**kwargs):
            if next(number) == 0:
                started.set()
                finish.wait(20)
                end()
            return {}

        with patch(CALCULATION, calculate):
            report = pool.submit(self.get, self.first)
            try:
                self.assertTrue(started.wait(10))
                yield report, finish
            finally:
                finish.set()

    @override_settings(REPORT_SLOTS=2)
    def test_one_account_cannot_take_the_slot_of_the_others(self):
        with ThreadPoolExecutor(1) as pool, self.running_report(pool) as (report, finish):
            for name in SELLER_REPORTS:
                with self.subTest(report=name):
                    self.assertEqual(self.get(self.first, name), (503, "report_busy"))
            self.assertEqual(self.get(self.second), (200, None))
            finish.set()
            self.assertEqual(report.result(timeout=10), (200, None))
            self.assertEqual(self.get(self.first), (200, None))

    def test_a_report_gives_its_slot_back_however_it_ends(self):
        def fail():
            raise RuntimeError("synthetic failure")

        def exceed_the_deadline():
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_sleep(10)")

        def lose_the_session():
            # What PostgreSQL sees when a web worker is killed.
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_terminate_backend(pg_backend_pid())")

        for end, answer in ((fail, (500, None)), (exceed_the_deadline, (503, "report_timeout")), (lose_the_session, (500, None))):
            with self.subTest(end=end.__name__), override_settings(REPORT_SLOTS=1, REPORT_READ_MS=2500):
                with ThreadPoolExecutor(1) as pool, self.running_report(pool, end) as (report, finish):
                    self.assertEqual(self.get(self.second), (503, "report_busy"))
                    finish.set()
                    self.assertEqual(report.result(timeout=10), answer)
                    self.assertEqual(self.get(self.first), (200, None))
                    self.assertEqual(self.get(self.second), (200, None))
                with connection.cursor() as cursor:
                    cursor.execute("SELECT count(*) FROM pg_locks WHERE locktype = 'advisory' AND database = (SELECT oid FROM pg_database WHERE datname = current_database())")
                    self.assertEqual(cursor.fetchone()[0], 0)


class WebWorkerTests(SimpleTestCase):
    def test_reports_cannot_take_the_last_worker_of_a_delivered_configuration(self):
        root = Path(settings.BASE_DIR)
        production = re.search(r'"--workers", "(\d+)"', (root / "Dockerfile.production").read_text(encoding="utf-8"))
        self.assertLess(settings.REPORT_SLOTS, int(production[1]))
        staging = yaml.safe_load((root / "compose.staging.yaml").read_text(encoding="utf-8"))["services"]["web"]
        workers = int(staging["command"][staging["command"].index("--workers") + 1])
        slots = re.search(r"\d+", str(staging["environment"].get("REPORT_SLOTS", settings.REPORT_SLOTS)))
        self.assertLess(int(slots[0]), workers)
