"""Registry of every periodic Celery task (ARCH-008, ADR-0106).

Each job is still installed by its owner (names and installers are unchanged,
so existing ``django_celery_beat`` rows are matched, never duplicated). This
module is the one place that lists them all, and ``schedule_problems`` is what
``verify_platform_runtime schedules`` reports after ``initialize_platform``.
"""
from dataclasses import dataclass

ANALYTICS_DISPATCHER = ("Run due analytics report schedules", "apps.analytics.tasks.run_due_analytics_report_schedules")
FINANCIAL_AUDIT = (
    ("MallByte financial reconciliation daily", "apps.settlements.tasks.run_daily_financial_audit"),
    ("MallByte financial reconciliation recovery", "apps.settlements.tasks.recover_financial_audits"),
)


@dataclass(frozen=True)
class ScheduledJob:
    name: str
    task: str
    installer: str
    # required: must exist after initialize_platform; optional: opt-in or operator-managed.
    required: bool
    # The row identity the installer maintains. setup_observability_scheduler matches
    # by task and preserves an operator-renamed row; the other installers match by name.
    match_task_only: bool = False


def registry():
    from django.conf import settings

    from apps.mediaopt.runtime import schedules as media_schedules
    from apps.observability.management.commands.setup_observability_scheduler import SCHEDULES

    jobs = [ScheduledJob(name, entry["task"], "CELERY_BEAT_SCHEDULE (synced when Beat starts)", False)
            for name, entry in settings.CELERY_BEAT_SCHEDULE.items()]
    jobs += [ScheduledJob(name, task, "initialize_platform: setup_observability_scheduler", True, match_task_only=True)
             for name, task, _every, _period in SCHEDULES]
    jobs.append(ScheduledJob(*ANALYTICS_DISPATCHER, "initialize_platform: setup_analytics_report_scheduler", True))
    jobs += [ScheduledJob(name, task, "initialize_platform: mediaopt reconcile_schedules", bool(enabled))
             for name, task, enabled, _seconds in media_schedules()]
    jobs += [ScheduledJob(name, task, "manual opt-in: install_financial_audit_schedule", False)
             for name, task in FINANCIAL_AUDIT]
    return jobs


def schedule_problems():
    """Report missing required jobs and multiple enabled rows per registered task.

    A required job is present when a row (enabled or disabled) has the identity its
    installer maintains: its task for task-matched jobs, otherwise its name and task.
    """
    from django_celery_beat.models import PeriodicTask

    problems = []
    for job in registry():
        enabled = PeriodicTask.objects.filter(task=job.task, enabled=True)
        if enabled.count() > 1:
            problems.append(f"{job.task} has {enabled.count()} enabled schedules")
        identity = {"task": job.task} if job.match_task_only else {"name": job.name, "task": job.task}
        if job.required and not PeriodicTask.objects.filter(**identity).exists():
            problems.append(f"missing schedule: {job.name}")
    return sorted(set(problems))
