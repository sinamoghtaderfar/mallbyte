"""Retention of the Celery task log.

Approved periods: 30 days after a successful end, 90 days after a failure. Every other status stays.
Started, retry and unknown rows can belong to a task that still runs, and revoked rows are not part
of the approved policy. Deletion is off until OBSERVABILITY_TASK_LOG_RETENTION_ENABLED is true.
"""
import logging
import math
from contextlib import contextmanager, suppress
from datetime import timedelta

from django.conf import settings
from django.db import Error, connection, transaction
from django.db.models import Count, Min, Q
from django.utils import timezone

from apps.observability.models import CeleryTaskLog

logger = logging.getLogger(__name__)

BATCH_SIZE = 5000
LOCK_KEY = 746925137
Status = CeleryTaskLog.StatusChoices
# These rows show that a financial audit ran, or why it did not. There is about one a day.
PROTECTED_TASKS = (
    "apps.settlements.tasks.run_daily_financial_audit",
    "apps.settlements.tasks.run_manual_financial_audit",
)


def periods(success_days=None, failure_days=None):
    """Days that a row stays after its task ended, for each status the policy covers."""
    days = {
        Status.SUCCESS: settings.OBSERVABILITY_TASK_LOG_RETENTION_DAYS if success_days is None else success_days,
        Status.FAILURE: settings.OBSERVABILITY_FAILED_TASK_LOG_RETENTION_DAYS if failure_days is None else failure_days,
    }
    if min(days.values()) < 1:
        raise ValueError("Retention days must be positive")
    return days


def expired(status, days, now):
    """The condition for a deletion. A row without an end never meets it."""
    cutoff = now - timedelta(days=days)
    # The end of the task decides. created_at is never later and lets PostgreSQL use its index.
    return Q(status=status, finished_at__lt=cutoff, created_at__lt=cutoff) & ~Q(task_name__in=PROTECTED_TASKS)


def lock_batch(rows):
    # A row that another session is changing now is skipped. The next run looks at it again.
    return list(rows.select_for_update(skip_locked=True).order_by("created_at").values_list("pk", flat=True)[:BATCH_SIZE])


def delete_batch(rows):
    """Delete at most BATCH_SIZE rows in a transaction of their own, and check each of them again."""
    with transaction.atomic():
        deleted, _ = rows.filter(pk__in=lock_batch(rows)).delete()
    return deleted


@contextmanager
def single_run():
    """Yield whether this is the only run. The lock belongs to a session of its own, so it also ends with its process."""
    session = connection.copy(alias="task_log_retention")
    try:
        with session.cursor() as cursor:
            cursor.execute("SELECT pg_try_advisory_lock(%s)", [LOCK_KEY])
            alone = cursor.fetchone()[0]
            try:
                yield alone
            finally:
                if alone:
                    # PostgreSQL ends a closed session a moment later, and until then the next run would find the lock.
                    # A session that is gone holds none.
                    with suppress(Error):
                        cursor.execute("SELECT pg_advisory_unlock(%s)", [LOCK_KEY])
    finally:
        session.close()


def cleanup_task_logs():
    """Delete expired rows, oldest first. An interrupted run keeps its finished batches, and the next one continues."""
    if not settings.OBSERVABILITY_TASK_LOG_RETENTION_ENABLED:
        return {"status": "disabled"}
    now, days = timezone.now(), periods()
    deleted = {status.value: 0 for status in days}
    with single_run() as alone:
        if not alone:
            logger.warning("Task log retention skipped: another run is active")
            return {"status": "already running"}
        try:
            for status, period in days.items():
                rows = CeleryTaskLog.objects.filter(expired(status, period, now))
                while count := delete_batch(rows):
                    deleted[status.value] += count
        finally:
            # Production does not store task results, so this line is the record of a run.
            logger.info("Task log retention deleted %(success)s successful and %(failure)s failed rows", deleted)
    return {"status": "completed", **deleted}


def report(success_days=None, failure_days=None):
    """What a run would delete now. It only reads."""
    now, days = timezone.now(), periods(success_days, failure_days)
    due = Q()
    for status, period in days.items():
        due |= expired(status, period, now)
    found = {row["status"]: row for row in CeleryTaskLog.objects.order_by().values("status").annotate(
        rows=Count("pk"), expired=Count("pk", filter=due), oldest=Min("created_at"),
    )}
    statuses = []
    for status in Status.values:
        row = found.get(status, {"rows": 0, "expired": 0, "oldest": None})
        statuses.append({
            "status": status, "days": days.get(status), "rows": row["rows"], "expired": row["expired"],
            "batches": math.ceil(row["expired"] / BATCH_SIZE), "oldest": row["oldest"],
        })
    ended = CeleryTaskLog.objects.filter(status__in=days)
    return {
        "enabled": settings.OBSERVABILITY_TASK_LOG_RETENTION_ENABLED,
        "statuses": statuses,
        "protected": ended.filter(task_name__in=PROTECTED_TASKS).count(),
        "without_end": ended.filter(finished_at=None).count(),
    }
