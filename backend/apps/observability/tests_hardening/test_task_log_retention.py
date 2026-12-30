"""Retention of the Celery task log: what is deleted, what always stays, and what happens when a run is disturbed."""
import time
import tracemalloc
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from io import StringIO
from threading import Event
from unittest.mock import patch

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import OperationalError, connection, connections
from django.test import SimpleTestCase, TestCase, TransactionTestCase, override_settings
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from apps.observability import task_log_retention as retention
from apps.observability.models import AuditLog, CeleryTaskLog, RequestLog
from apps.observability.signals import log_task_finished, log_task_started
from apps.observability.tasks import cleanup_observability_logs

Status = CeleryTaskLog.StatusChoices
ACTIVE = override_settings(OBSERVABILITY_TASK_LOG_RETENTION_ENABLED=True)
MICROSECOND = timedelta(microseconds=1)
# The sessions that hold the lock of a run in this database. Other databases on the same server are left alone.
HOLDERS = "FROM pg_locks WHERE locktype = 'advisory' AND objid = %s AND database = (SELECT oid FROM pg_database WHERE datname = current_database())"


def add(status, age_days, count=1, name="apps.orders.tasks.expire_pending_orders", created=None, **fields):
    """Rows of tasks that started and ended `age_days` ago."""
    at = timezone.now() - timedelta(days=age_days)
    values = {"finished_at": at, "started_at": at, **fields}
    rows = CeleryTaskLog.objects.bulk_create(CeleryTaskLog(task_id=str(uuid.uuid4()), task_name=name, status=status, **values) for _ in range(count))
    CeleryTaskLog.objects.filter(pk__in=[row.pk for row in rows]).update(created_at=created or at)
    return rows[0] if count == 1 else rows


class TaskLogRetentionDefaultTests(SimpleTestCase):
    def test_retention_is_off_and_has_the_approved_periods(self):
        self.assertIs(settings.OBSERVABILITY_TASK_LOG_RETENTION_ENABLED, False)
        self.assertEqual(retention.periods(), {Status.SUCCESS: 30, Status.FAILURE: 90})
        self.assertEqual(retention.BATCH_SIZE, 5000)


class TaskLogRetentionTests(TestCase):
    def left(self):
        return set(CeleryTaskLog.objects.values_list("pk", flat=True))

    def test_nothing_is_deleted_while_retention_is_off(self):
        old = {add(Status.SUCCESS, 400).pk, add(Status.FAILURE, 400).pk}
        self.assertEqual(retention.cleanup_task_logs(), {"status": "disabled"})
        self.assertEqual(cleanup_observability_logs()["task_logs"], {"status": "disabled"})
        with self.assertRaisesMessage(CommandError, "OBSERVABILITY_TASK_LOG_RETENTION_ENABLED"):
            call_command("cleanup_task_logs")
        self.assertEqual(self.left(), old)

    @ACTIVE
    def test_each_status_has_its_own_period(self):
        gone = [add(Status.SUCCESS, 31), add(Status.SUCCESS, 91), add(Status.FAILURE, 91)]
        kept = {add(Status.SUCCESS, 29).pk, add(Status.FAILURE, 31).pk, add(Status.FAILURE, 89).pk}
        self.assertEqual(retention.cleanup_task_logs(), {"status": "completed", "success": 2, "failure": 1})
        self.assertEqual(self.left(), kept)
        self.assertFalse(CeleryTaskLog.objects.filter(pk__in=[row.pk for row in gone]).exists())

    @ACTIVE
    def test_a_row_is_deleted_only_after_its_whole_period(self):
        now = timezone.now()
        for status, days in retention.periods().items():
            exact, older = now - timedelta(days=days), now - timedelta(days=days) - MICROSECOND
            kept = add(status, 0, created=exact, started_at=exact, finished_at=exact)
            gone = add(status, 0, created=older, started_at=older, finished_at=older)
            with self.subTest(status=status), patch("apps.observability.task_log_retention.timezone.now", return_value=now):
                self.assertEqual(retention.cleanup_task_logs()[status], 1)
                self.assertTrue(CeleryTaskLog.objects.filter(pk=kept.pk).exists())
                self.assertFalse(CeleryTaskLog.objects.filter(pk=gone.pk).exists())

    @ACTIVE
    def test_unfinished_and_uncovered_rows_stay_at_any_age(self):
        kept = {add(status, 4000).pk for status in Status.values if status not in (Status.SUCCESS, Status.FAILURE)}
        self.assertEqual(len(kept), 4)
        # A success without an end is not proof that the task ended.
        kept.add(add(Status.SUCCESS, 4000, finished_at=None).pk)
        self.assertEqual(retention.cleanup_task_logs(), {"status": "completed", "success": 0, "failure": 0})
        self.assertEqual(self.left(), kept)

    @ACTIVE
    def test_the_end_of_a_task_starts_its_period(self):
        # Created long ago, delivered again and finished yesterday.
        row = add(Status.SUCCESS, 1, created=timezone.now() - timedelta(days=400))
        self.assertEqual(retention.cleanup_task_logs()["success"], 0)
        self.assertEqual(self.left(), {row.pk})

    @ACTIVE
    def test_financial_audit_runs_keep_their_rows(self):
        from apps.settlements.tasks import run_daily_financial_audit, run_manual_financial_audit

        names = (run_daily_financial_audit.name, run_manual_financial_audit.name)
        self.assertEqual(set(retention.PROTECTED_TASKS), set(names))
        kept = {add(status, 4000, name=name).pk for name in names for status in (Status.SUCCESS, Status.FAILURE)}
        self.assertEqual(retention.cleanup_task_logs(), {"status": "completed", "success": 0, "failure": 0})
        self.assertEqual(self.left(), kept)

    @ACTIVE
    def test_no_other_table_is_written(self):
        add(Status.SUCCESS, 400, 3)
        audit = AuditLog.objects.create(action="system", description="Kept", object_type="System")
        request = RequestLog.objects.create(method="GET", path="/", status_code=200)
        AuditLog.objects.update(created_at=timezone.now() - timedelta(days=4000))
        RequestLog.objects.update(created_at=timezone.now() - timedelta(days=4000))
        with CaptureQueriesContext(connection) as queries:
            self.assertEqual(retention.cleanup_task_logs()["success"], 3)
        writes = [q["sql"] for q in queries if not q["sql"].startswith(("SELECT", "SAVEPOINT", "RELEASE"))]
        self.assertTrue(writes)
        for sql in writes:
            self.assertTrue(sql.startswith(f'DELETE FROM "{CeleryTaskLog._meta.db_table}"'), sql)
        self.assertTrue(AuditLog.objects.filter(pk=audit.pk).exists() and RequestLog.objects.filter(pk=request.pk).exists())

    @ACTIVE
    def test_the_daily_task_also_applies_the_task_log_periods(self):
        add(Status.SUCCESS, 31, 2)
        with self.assertLogs("apps.observability.task_log_retention", "INFO") as logs:
            result = cleanup_observability_logs()
        self.assertEqual(result["task_logs"], {"status": "completed", "success": 2, "failure": 0})
        self.assertIn("deleted_request_logs", result)
        # Production does not store task results, so the numbers have to be in the log.
        self.assertIn("2 successful and 0 failed", logs.output[-1])

    @ACTIVE
    def test_repeated_runs_delete_nothing_more(self):
        add(Status.SUCCESS, 31, 5)
        kept = {add(Status.SUCCESS, 1).pk}
        with patch.object(retention, "BATCH_SIZE", 2):
            self.assertEqual(retention.cleanup_task_logs()["success"], 5)
            for _ in range(2):
                self.assertEqual(retention.cleanup_task_logs(), {"status": "completed", "success": 0, "failure": 0})
        self.assertEqual(self.left(), kept)

    @ACTIVE
    def test_batches_are_bounded_and_start_with_the_oldest(self):
        ages = {add(Status.SUCCESS, days).pk: days for days in (40, 80, 50, 70, 60)}
        seen, real = [], retention.delete_batch

        def batch(rows):
            before = self.left()
            count = real(rows)
            seen.append(sorted(ages[pk] for pk in before - self.left()))
            return count

        with patch.object(retention, "BATCH_SIZE", 2), patch.object(retention, "delete_batch", batch):
            retention.cleanup_task_logs()
        self.assertEqual([days for days in seen if days], [[70, 80], [50, 60], [40]])

    @override_settings(OBSERVABILITY_TASK_LOG_RETENTION_ENABLED=True)
    def test_periods_must_be_positive(self):
        row = add(Status.SUCCESS, 400)
        for name in ("OBSERVABILITY_TASK_LOG_RETENTION_DAYS", "OBSERVABILITY_FAILED_TASK_LOG_RETENTION_DAYS"):
            for days in (0, -1):
                with self.subTest(name=name, days=days), override_settings(**{name: days}):
                    with self.assertRaises(ValueError):
                        retention.cleanup_task_logs()
                    with self.assertRaises(CommandError):
                        call_command("cleanup_task_logs", "--dry-run", stdout=StringIO())
        self.assertEqual(self.left(), {row.pk})

    @override_settings(OBSERVABILITY_TASK_LOG_RETENTION_ENABLED=True, OBSERVABILITY_TASK_LOG_RETENTION_DAYS=5, OBSERVABILITY_FAILED_TASK_LOG_RETENTION_DAYS=10)
    def test_periods_are_configurable(self):
        add(Status.SUCCESS, 6)
        add(Status.FAILURE, 11)
        kept = {add(Status.SUCCESS, 4).pk, add(Status.FAILURE, 9).pk}
        self.assertEqual(retention.cleanup_task_logs(), {"status": "completed", "success": 1, "failure": 1})
        self.assertEqual(self.left(), kept)


class TaskLogReportTests(TestCase):
    """The dry run shows exactly what a run would delete, and changes nothing."""

    def setUp(self):
        self.oldest = add(Status.SUCCESS, 400)
        add(Status.SUCCESS, 31, 4)
        add(Status.SUCCESS, 1, 2)
        add(Status.FAILURE, 91)
        add(Status.FAILURE, 31)
        add(Status.STARTED, 400)
        add(Status.REVOKED, 400)
        add(Status.SUCCESS, 400, finished_at=None)
        add(Status.SUCCESS, 400, name=retention.PROTECTED_TASKS[0])

    def test_report_counts_match_the_deletion(self):
        with patch.object(retention, "BATCH_SIZE", 2):
            report = retention.report()
        rows = {row["status"]: row for row in report["statuses"]}
        self.assertEqual(set(rows), set(Status.values))
        self.assertEqual((rows["success"]["rows"], rows["success"]["expired"], rows["success"]["batches"]), (9, 5, 3))
        self.assertEqual((rows["failure"]["rows"], rows["failure"]["expired"], rows["failure"]["batches"]), (2, 1, 1))
        self.assertEqual(rows["success"]["oldest"].date(), (timezone.now() - timedelta(days=400)).date())
        for status in ("started", "retry", "revoked", "unknown"):
            self.assertEqual((rows[status]["days"], rows[status]["expired"]), (None, 0))
        self.assertEqual((report["enabled"], report["protected"], report["without_end"]), (False, 1, 1))
        with ACTIVE:
            self.assertEqual(retention.cleanup_task_logs(), {"status": "completed", "success": 5, "failure": 1})

    def test_dry_run_only_reads(self):
        for active in (False, True):
            out = StringIO()
            with self.subTest(active=active), override_settings(OBSERVABILITY_TASK_LOG_RETENTION_ENABLED=active), CaptureQueriesContext(connection) as queries:
                call_command("cleanup_task_logs", "--dry-run", stdout=out)
                self.assertTrue(queries.captured_queries)
                for query in queries:
                    self.assertTrue(query["sql"].startswith("SELECT"), query["sql"])
                    self.assertNotIn("FOR UPDATE", query["sql"])
                self.assertEqual(CeleryTaskLog.objects.count(), 13)
            self.assertIn("6 rows", out.getvalue())
            self.assertIn(f"Retention is {'on' if active else 'off'}.", out.getvalue())

    def test_other_periods_can_be_previewed_but_not_applied(self):
        out = StringIO()
        call_command("cleanup_task_logs", "--dry-run", "--success-days", "500", "--failure-days", "30", stdout=out)
        self.assertIn("2 rows", out.getvalue())
        with ACTIVE, self.assertRaises(CommandError):
            call_command("cleanup_task_logs", "--success-days", "1")
        self.assertEqual(CeleryTaskLog.objects.count(), 13)

    @ACTIVE
    def test_command_deletes_when_retention_is_active(self):
        out = StringIO()
        call_command("cleanup_task_logs", stdout=out)
        self.assertIn("success: 5", out.getvalue())
        self.assertIn("failure: 1", out.getvalue())
        self.assertEqual(CeleryTaskLog.objects.count(), 7)


@ACTIVE
class TaskLogRetentionDisturbanceTests(TransactionTestCase):
    """Real commits and a second database session."""

    def setUp(self):
        self.other = connection.copy(alias="other_session")
        self.addCleanup(self.other.close)

    def wait_until_the_lock_is_free(self):
        """PostgreSQL ends a closed session a moment after the client."""
        with connection.cursor() as cursor:
            for _ in range(500):
                cursor.execute(f"SELECT count(*) {HOLDERS}", [retention.LOCK_KEY])
                if not cursor.fetchone()[0]:
                    return
                time.sleep(0.01)
        self.fail("The lock of the closed session is still held")

    def test_interrupted_run_keeps_its_batches_and_the_next_run_finishes(self):
        add(Status.SUCCESS, 31, 7)
        calls, real = [], retention.delete_batch

        def interrupted(rows):
            calls.append(1)
            if len(calls) == 3:
                raise OperationalError("connection lost")
            return real(rows)

        with patch.object(retention, "BATCH_SIZE", 2):
            with patch.object(retention, "delete_batch", interrupted), self.assertLogs(retention.logger, "INFO") as logs, self.assertRaises(OperationalError):
                retention.cleanup_task_logs()
            self.assertEqual(CeleryTaskLog.objects.count(), 3)
            self.assertIn("4 successful", logs.output[-1])
            self.assertEqual(retention.cleanup_task_logs(), {"status": "completed", "success": 3, "failure": 0})
        self.assertFalse(CeleryTaskLog.objects.exists())

    def test_a_failed_deletion_rolls_its_batch_back(self):
        add(Status.SUCCESS, 31, 3)
        with patch("django.db.models.query.QuerySet.delete", side_effect=OperationalError("connection lost")), self.assertRaises(OperationalError):
            retention.cleanup_task_logs()
        self.assertEqual(CeleryTaskLog.objects.count(), 3)
        self.assertEqual(retention.cleanup_task_logs()["success"], 3)

    def test_only_one_run_works_at_a_time(self):
        add(Status.SUCCESS, 31, 3)
        with self.other.cursor() as cursor:
            cursor.execute("SELECT pg_advisory_lock(%s)", [retention.LOCK_KEY])
        with self.assertLogs(retention.logger, "WARNING"):
            self.assertEqual(retention.cleanup_task_logs(), {"status": "already running", "success": 0, "failure": 0})
        with self.assertRaisesMessage(CommandError, "already running"):
            call_command("cleanup_task_logs")
        self.assertEqual(CeleryTaskLog.objects.count(), 3)
        self.other.close()  # The other run ended, or its process was killed.
        self.wait_until_the_lock_is_free()
        self.assertEqual(retention.cleanup_task_logs()["success"], 3)

    def test_no_lock_is_left_after_a_run(self):
        # A run that follows at once must not depend on the moment at which PostgreSQL ends a closed session.
        for run in ("first", "second"):
            with self.subTest(run=run):
                add(Status.SUCCESS, 31)
                self.assertEqual(retention.cleanup_task_logs(), {"status": "completed", "success": 1, "failure": 0})
                with connection.cursor() as cursor:
                    cursor.execute(f"SELECT count(*) {HOLDERS}", [retention.LOCK_KEY])
                    self.assertEqual(cursor.fetchone()[0], 0)

    def test_a_run_that_meets_another_one_between_two_batches_stops(self):
        add(Status.SUCCESS, 31, 5)
        real = retention.delete_batch

        def other_run_starts(rows):
            count = real(rows)
            with self.other.cursor() as cursor:
                cursor.execute("SELECT pg_try_advisory_lock(%s)", [retention.LOCK_KEY])
                self.assertTrue(cursor.fetchone()[0])
            return count

        with patch.object(retention, "BATCH_SIZE", 2), patch.object(retention, "delete_batch", other_run_starts):
            with self.assertLogs(retention.logger, "INFO") as logs, self.assertRaisesMessage(CommandError, "This one deleted 2 rows"):
                call_command("cleanup_task_logs")
        self.assertIn("another run is active", logs.output[0])
        self.assertIn("2 successful", logs.output[-1])
        self.assertEqual(CeleryTaskLog.objects.count(), 3)
        with self.other.cursor() as cursor:
            cursor.execute("SELECT pg_advisory_unlock(%s)", [retention.LOCK_KEY])
        self.assertEqual(retention.cleanup_task_logs(), {"status": "completed", "success": 3, "failure": 0})

    def test_no_batch_outlives_the_lock_of_its_run(self):
        """A second run can start when the session of the lock is lost. Then no batch of the first one may be open."""
        add(Status.SUCCESS, 31, 6)
        open_batch, proceed, real, batches = Event(), Event(), retention.lock_batch, []

        def pause_in_the_second_batch(rows):
            keys = real(rows)
            batches.append(keys)
            if len(batches) == 2:
                open_batch.set()
                proceed.wait(10)
            return keys

        def first_run():
            try:
                return retention.cleanup_task_logs()
            except OperationalError:
                return "its batch was rolled back"
            finally:
                connections.close_all()

        with patch.object(retention, "BATCH_SIZE", 2), patch.object(retention, "lock_batch", pause_in_the_second_batch), ThreadPoolExecutor(1) as pool:
            first = pool.submit(first_run)
            self.assertTrue(open_batch.wait(10))
            self.assertEqual(retention.cleanup_task_logs()["status"], "already running")
            with connection.cursor() as cursor:
                cursor.execute(f"SELECT pg_terminate_backend(pid) {HOLDERS}", [retention.LOCK_KEY])
                self.assertEqual(cursor.fetchall(), [(True,)])
            self.wait_until_the_lock_is_free()
            second = retention.cleanup_task_logs()
            proceed.set()
            self.assertEqual(first.result(timeout=10), "its batch was rolled back")
        # The finished batch of the first run stays, and the second run deletes the four other rows.
        self.assertEqual(second, {"status": "completed", "success": 4, "failure": 0})
        self.assertFalse(CeleryTaskLog.objects.exists())

    def test_the_lock_is_free_after_an_error(self):
        add(Status.SUCCESS, 31)
        with patch.object(retention, "delete_batch", side_effect=RuntimeError), self.assertRaises(RuntimeError):
            retention.cleanup_task_logs()
        self.assertEqual(retention.cleanup_task_logs()["success"], 1)

    def test_a_row_that_another_session_is_changing_is_left_alone(self):
        busy, gone = add(Status.SUCCESS, 31), add(Status.SUCCESS, 31)
        with self.other.cursor() as cursor:
            cursor.execute("BEGIN")
            cursor.execute(f"UPDATE {CeleryTaskLog._meta.db_table} SET status = 'started', finished_at = NULL WHERE id = %s", [busy.pk])
            self.assertEqual(retention.cleanup_task_logs()["success"], 1)  # It neither waits nor deletes the row.
            cursor.execute("COMMIT")
        self.assertFalse(CeleryTaskLog.objects.filter(pk=gone.pk).exists())
        self.assertEqual(retention.cleanup_task_logs()["success"], 0)
        self.assertEqual(CeleryTaskLog.objects.get().status, Status.STARTED)

    def test_eligibility_is_checked_again_at_the_deletion(self):
        changed, gone = add(Status.SUCCESS, 31), add(Status.SUCCESS, 31)
        real = retention.lock_batch

        def lock_then_change(rows):
            keys = real(rows)
            CeleryTaskLog.objects.filter(pk=changed.pk).update(status=Status.STARTED)
            return keys

        with patch.object(retention, "lock_batch", lock_then_change):
            self.assertEqual(retention.cleanup_task_logs()["success"], 1)
        self.assertEqual(CeleryTaskLog.objects.get().pk, changed.pk)
        self.assertFalse(CeleryTaskLog.objects.filter(pk=gone.pk).exists())

    def test_a_task_that_is_delivered_again_keeps_its_row(self):
        class Sender:
            name = "apps.mediaopt.tasks.optimize_image"

        row = add(Status.SUCCESS, 400, name=Sender.name)
        log_task_started(sender=Sender, task_id=row.task_id)
        self.assertEqual(retention.cleanup_task_logs()["success"], 0)
        log_task_finished(sender=Sender, task_id=row.task_id, state="SUCCESS")
        self.assertEqual(retention.cleanup_task_logs()["success"], 0)
        row.refresh_from_db()
        self.assertEqual(row.status, Status.SUCCESS)

    def test_memory_follows_the_batch_and_not_the_table(self):
        def peak(batch):
            add(Status.SUCCESS, 31, 2000)
            with patch.object(retention, "BATCH_SIZE", batch):
                tracemalloc.start()
                try:
                    self.assertEqual(retention.cleanup_task_logs()["success"], 2000)
                    return tracemalloc.get_traced_memory()[1]
                finally:
                    tracemalloc.stop()

        peak(100)  # The first run also loads what every later run reuses.
        # Measured: 0.12 MiB in batches, 0.32 MiB if the keys of all batches are kept, 0.7 MiB in one piece.
        self.assertLess(peak(100), peak(2000) / 3)
