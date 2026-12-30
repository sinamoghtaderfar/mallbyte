"""A report whose worker process was killed is started again, but not for ever (PERF-13)."""

from datetime import timedelta
from unittest.mock import patch

from django.db import OperationalError, connection
from django.test import TestCase
from django.utils import timezone

from apps.analytics.models import AnalyticsGeneratedReport
from apps.analytics.tasks import generate_analytics_report, run_due_analytics_report_schedules

BUILD = "apps.analytics.tasks.build_csv_export_data"
FINISHED = {"headers": ["title"], "rows": [["done"]], "filename": "done.csv"}


class Killed(BaseException):
    """SIGKILL from the time limit or the kernel. No handler of the task runs, so the row stays "processing"."""


class ReportRestartLimitTests(TestCase):
    def setUp(self):
        self.report = AnalyticsGeneratedReport.objects.create(report_type="payments", period="all")

    def worker_dies(self):
        """One delivery of the task. Returns whether the worker began to build the report."""
        with patch(BUILD, side_effect=Killed) as build:
            try:
                generate_analytics_report(str(self.report.pk))
            except Killed:
                pass
        return build.called

    def dispatch(self):
        """The minute dispatcher, 36 minutes after the last start. Returns the reports it sends to the queue."""
        AnalyticsGeneratedReport.objects.filter(pk=self.report.pk, started_at__isnull=False).update(started_at=timezone.now() - timedelta(minutes=36))
        with patch("apps.analytics.tasks.generate_analytics_report.delay") as delay, self.captureOnCommitCallbacks(execute=True):
            run_due_analytics_report_schedules()
        return [call.args[0] for call in delay.call_args_list]

    def test_a_report_that_always_kills_its_worker_is_given_up_after_three_attempts(self):
        starts = 0
        for _ in range(8):
            starts += self.worker_dies()
            if not self.dispatch():
                break
        self.report.refresh_from_db()
        self.assertEqual(starts, 3)
        self.assertEqual(self.report.status, "failed")
        self.assertIsNotNone(self.report.completed_at)
        self.assertIn("3 attempts", self.report.error_message)
        self.assertEqual(self.dispatch(), [])

    def test_the_third_attempt_may_still_succeed(self):
        for _ in range(2):
            self.assertTrue(self.worker_dies())
            self.assertEqual(self.dispatch(), [str(self.report.pk)])
        with patch(BUILD, return_value=FINISHED):
            generate_analytics_report(str(self.report.pk))
        self.report.refresh_from_db()
        self.assertEqual((self.report.status, self.report.rows_count, self.report.error_message), ("success", 1, ""))

    def test_messages_that_still_wait_do_not_start_a_report_that_was_given_up(self):
        """The dispatcher sends an abandoned report every minute until a worker is free, so several messages may wait."""
        for _ in range(3):
            self.assertTrue(self.worker_dies())
            self.dispatch()
        self.assertEqual([self.worker_dies() for _message in range(3)], [False, False, False])
        self.report.refresh_from_db()
        self.assertEqual((self.report.status, self.report.attempts), ("failed", 3))

    def test_a_retry_after_a_failed_lookup_cannot_start_a_fourth_attempt(self):
        for _ in range(3):
            self.worker_dies()
            self.dispatch()
        manager = AnalyticsGeneratedReport.objects
        # The recovery message cannot even read the claim. Its Celery retry
        # should retire the expired claim, without rebuilding the report.
        query = manager.select_for_update()
        with patch.object(manager, "select_for_update", side_effect=[OperationalError("brief outage"), query, query]), patch(BUILD, return_value=FINISHED) as build:
            result = generate_analytics_report.apply(args=[str(self.report.pk)])
        self.assertEqual(result.get()["status"], "failed")
        build.assert_not_called()
        self.report.refresh_from_db()
        self.assertEqual((self.report.status, self.report.attempts, bool(self.report.file)), ("failed", 3, False))
        self.assertIn("WorkerInterrupted", self.report.error_message)

    def test_delayed_retries_must_own_a_retryable_failure(self):
        for task_id, error in (
            ("other", "OSError: report generation failed."),
            ("original", "WorkerInterrupted: report generation failed after 3 attempts."),
        ):
            with self.subTest(task_id=task_id):
                AnalyticsGeneratedReport.objects.filter(pk=self.report.pk).update(
                    status="failed", attempts=3, task_id="original", error_message=error,
                )
                with patch(BUILD, return_value=FINISHED) as build:
                    generate_analytics_report.apply(args=[str(self.report.pk)], retries=1, task_id=task_id).get()
                build.assert_not_called()
                self.report.refresh_from_db()
                self.assertEqual((self.report.status, self.report.attempts, self.report.error_message), ("failed", 3, error))

    def test_a_late_worker_cannot_publish_a_report_that_was_given_up(self):
        for _ in range(2):
            self.worker_dies()
            self.dispatch()
        deliveries = []

        def outlive_the_lease(**kwargs):
            deliveries.append("third attempt" if not deliveries else "one more")
            if len(deliveries) == 1:
                self.dispatch()
                generate_analytics_report(str(self.report.pk))
            return FINISHED

        with patch(BUILD, side_effect=outlive_the_lease):
            result = generate_analytics_report(str(self.report.pk))
        self.report.refresh_from_db()
        self.assertEqual(deliveries, ["third attempt"])
        self.assertEqual((result["status"], self.report.status, bool(self.report.file)), ("failed", "failed", False))

    def test_transient_errors_keep_the_three_retries_of_celery(self):
        """These attempts end in order and leave "failed", so the limit for killed workers does not apply."""
        with patch(BUILD, side_effect=OSError("storage")) as build:
            generate_analytics_report.apply(args=[str(self.report.pk)])
        self.assertEqual(build.call_count, 4)
        self.assertEqual(self.dispatch(), [])

    def test_a_report_that_never_started_is_sent_again_without_a_limit(self):
        for _ in range(5):
            AnalyticsGeneratedReport.objects.filter(pk=self.report.pk).update(updated_at=timezone.now() - timedelta(minutes=6))
            self.assertEqual(self.dispatch(), [str(self.report.pk)])

    def test_a_release_without_the_counter_can_still_create_reports(self):
        """While a new release starts, and after the code is reverted, inserts do not name the new column."""
        with connection.cursor() as cursor:
            cursor.execute("SELECT column_default FROM information_schema.columns WHERE table_name = 'analytics_analyticsgeneratedreport' AND column_name = 'attempts'")
            self.assertEqual(cursor.fetchone(), ("0",))
