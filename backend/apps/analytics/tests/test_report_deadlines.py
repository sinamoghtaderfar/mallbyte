from unittest.mock import patch

from django.db import connection
from django.http import StreamingHttpResponse
from django.test import override_settings
from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.common.report_deadlines import bounded_report


@override_settings(REPORT_READ_MS=160, REPORT_LOCK_MS=60)
class ReportDeadlineTests(APITestCase):
    def setUp(self):
        self.actor = User.objects.create_user(email="budget@example.test", is_superuser=True)
        self.client.force_authenticate(self.actor)
        self.url = reverse("analytics-financial")

    def snapshot(self):
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_backend_pid(), current_setting('statement_timeout'), current_setting('lock_timeout')")
            return cursor.fetchone()

    def test_slow_query_rolls_back_and_releases_the_connection(self):
        before = self.snapshot()

        def slow(**kwargs):
            User.objects.filter(pk=self.actor.pk).update(full_name="should roll back")
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_sleep(0.65)")
            return {"incomplete": True}

        with patch("apps.analytics.financial_views.get_financial_cashflow", slow):
            result = self.client.get(self.url)
        self.assertEqual(result.status_code, 503)
        self.assertEqual(result.data["code"], "report_timeout")
        self.assertNotIn("incomplete", result.data)
        self.assertEqual(self.snapshot(), before)
        self.assertFalse(User.objects.filter(full_name="should roll back").exists())
        with patch("apps.analytics.financial_views.get_financial_cashflow", return_value={"amount": "7.00"}):
            self.assertEqual(self.client.get(self.url).data, {"amount": "7.00"})
        self.assertEqual(self.snapshot(), before)

    def test_several_short_statements_share_one_deadline(self):
        def slow(**kwargs):
            with connection.cursor() as cursor:
                for _ in range(5):
                    cursor.execute("SELECT pg_sleep(0.07)")
            return {}

        with patch("apps.analytics.financial_views.get_financial_cashflow", slow):
            self.assertEqual(self.client.get(self.url).status_code, 503)

    def test_permissions_are_checked_before_report_work(self):
        self.client.force_authenticate(None)
        with patch("apps.analytics.financial_views.get_financial_cashflow") as query:
            self.assertEqual(self.client.get(self.url).status_code, 401)
            query.assert_not_called()

    @override_settings(REPORT_SLOTS=1)
    def test_saturated_pool_is_rejected_without_waiting(self):
        other = connection.copy()
        try:
            with other.cursor() as cursor:
                cursor.execute("BEGIN")
                cursor.execute("SELECT pg_advisory_xact_lock(%s, 0)", [0x4D425250])
                with patch("apps.analytics.financial_views.get_financial_cashflow") as query:
                    result = self.client.get(self.url)
                    self.assertEqual(result.status_code, 503)
                    self.assertEqual(result.data["code"], "report_busy")
                    query.assert_not_called()
        finally:
            other.close()

    @override_settings(REPORT_EXPORT_MS=140)
    def test_late_csv_query_fails_before_headers_or_rows_are_sent(self):
        def rows():
            yield b"header\r\n"
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_sleep(0.5)")
            yield b"unreachable\r\n"

        @bounded_report(export=True)
        def download(view, request):
            return StreamingHttpResponse(rows(), content_type="text/csv")

        before = self.snapshot()
        result = download(None, None)
        self.assertEqual(result.status_code, 503)
        self.assertFalse(result.streaming)
        self.assertEqual(before, self.snapshot())

    def download(self, rows, clock):
        """Stream rows under a clock that only the rows move."""
        @bounded_report(export=True)
        def stream(view, request):
            return StreamingHttpResponse(rows(), content_type="text/csv")

        with patch("apps.common.report_deadlines.monotonic", side_effect=lambda: clock[0]):
            return stream(None, None)

    @override_settings(REPORT_EXPORT_MS=45000)
    def test_each_fetch_gets_only_the_time_that_is_left(self):
        for number in range(3):
            User.objects.create_user(email=f"row-{number}@example.test")
        clock, limits = [0.0], []

        def rows():
            for user in User.objects.order_by("pk").iterator(chunk_size=1):
                # The driver fetches rows without passing through Django, as this cursor does.
                with connection.connection.cursor() as cursor:
                    cursor.execute("SELECT setting::integer FROM pg_settings WHERE name = 'statement_timeout'")
                    limits.append(cursor.fetchone()[0])
                clock[0] += 14
                yield user.email

        before = self.snapshot()
        self.assertEqual(self.download(rows, clock).status_code, 503)
        self.assertEqual(limits, [45000, 31000, 17000, 3000])
        self.assertEqual(self.snapshot(), before)

    @override_settings(REPORT_EXPORT_MS=45000)
    def test_a_deadline_between_two_fetches_closes_the_query_with_its_savepoint(self):
        User.objects.create_user(email="second@example.test")
        clock = [0.0]

        def rows():
            for user in User.objects.order_by("pk").iterator(chunk_size=1):
                clock[0] += 60
                yield user.email

        before = self.snapshot()
        self.assertEqual(self.download(rows, clock).status_code, 503)
        # Closing the cursor after the savepoint is gone would break the transaction of the request.
        self.assertEqual(self.snapshot(), before)

    @override_settings(REPORT_READ_MS=400)
    def test_lock_wait_is_bounded_and_connection_recovers(self):
        def blocked(**kwargs):
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_advisory_xact_lock(12345, 99)")
            return {}

        before = self.snapshot()
        other = connection.copy()
        try:
            with other.cursor() as cursor:
                cursor.execute("BEGIN")
                cursor.execute("SELECT pg_advisory_xact_lock(12345, 99)")
                with patch("apps.analytics.financial_views.get_financial_cashflow", blocked):
                    result = self.client.get(self.url)
                    self.assertEqual(result.status_code, 503)
                    self.assertEqual(result.data["code"], "report_timeout")
        finally:
            other.close()
        self.assertEqual(self.snapshot(), before)
