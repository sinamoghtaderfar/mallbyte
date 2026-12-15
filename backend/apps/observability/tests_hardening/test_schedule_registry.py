"""ARCH-008 / ARCH-010: one schedule registry, explicit task names, idempotent initialization."""
import ast
import io
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase
from django_celery_beat.models import IntervalSchedule, PeriodicTask

from apps.mediaopt.runtime import reconcile_schedules
from apps.observability.management.commands.setup_observability_scheduler import HEALTH_TASK
from apps.observability.schedules import ANALYTICS_DISPATCHER, registry, schedule_problems
from config.celery import app

BACKEND = Path(settings.BASE_DIR)


def initialize_schedules():
    # The schedule steps of initialize_platform, without migrate/collectstatic.
    call_command("setup_observability_scheduler", stdout=io.StringIO())
    call_command("setup_analytics_report_scheduler", stdout=io.StringIO())
    reconcile_schedules()


class ScheduleRegistryTests(TestCase):
    def test_registry_names_are_unique_and_tasks_are_registered(self):
        app.loader.import_default_modules()
        jobs = registry()
        self.assertEqual(len({job.name for job in jobs}), len(jobs))
        for job in jobs:
            self.assertIn(job.task, app.tasks, job.name)

    def test_initialization_installs_each_required_job_once_and_is_idempotent(self):
        PeriodicTask.objects.all().delete()
        self.assertTrue(schedule_problems())
        initialize_schedules()
        initialize_schedules()
        self.assertEqual(schedule_problems(), [])
        for job in registry():
            if job.required:
                self.assertEqual(PeriodicTask.objects.filter(name=job.name).count(), 1, job.name)
        call_command("verify_platform_runtime", "schedules", stdout=io.StringIO())

    def test_probe_reports_duplicate_enabled_schedule(self):
        initialize_schedules()
        interval = IntervalSchedule.objects.create(every=7, period=IntervalSchedule.MINUTES)
        PeriodicTask.objects.create(name="Duplicate dispatcher", interval=interval,
                                    task="apps.analytics.tasks.run_due_analytics_report_schedules")
        self.assertIn("apps.analytics.tasks.run_due_analytics_report_schedules has 2 enabled schedules",
                      schedule_problems())
        with self.assertRaises(CommandError):
            call_command("verify_platform_runtime", "schedules", stdout=io.StringIO(), stderr=io.StringIO())

    def test_operator_disabled_observability_job_is_preserved(self):
        initialize_schedules()
        PeriodicTask.objects.filter(task="apps.observability.tasks.cleanup_observability_logs").update(enabled=False)
        initialize_schedules()
        self.assertFalse(PeriodicTask.objects.get(task="apps.observability.tasks.cleanup_observability_logs").enabled)

    def test_operator_renamed_observability_job_is_preserved_and_not_reported_missing(self):
        # R5: the installer matches its rows by task, so the probe must accept the same row.
        initialize_schedules()
        PeriodicTask.objects.filter(task=HEALTH_TASK).update(name="Ops: health snapshot")
        output = io.StringIO()
        call_command("setup_observability_scheduler", stdout=output)
        self.assertIn(f"Preserved {HEALTH_TASK}", output.getvalue())
        self.assertEqual(list(PeriodicTask.objects.filter(task=HEALTH_TASK).values_list("name", flat=True)),
                         ["Ops: health snapshot"])
        self.assertEqual(schedule_problems(), [])
        call_command("verify_platform_runtime", "schedules", stdout=io.StringIO())

    def test_operator_disabled_canonical_observability_job_is_present(self):
        initialize_schedules()
        PeriodicTask.objects.filter(task=HEALTH_TASK).update(enabled=False)
        initialize_schedules()
        self.assertFalse(PeriodicTask.objects.get(task=HEALTH_TASK).enabled)
        self.assertEqual(schedule_problems(), [])

    def test_absent_observability_job_is_still_reported(self):
        initialize_schedules()
        PeriodicTask.objects.filter(task=HEALTH_TASK).delete()
        self.assertEqual(schedule_problems(), ["missing schedule: Collect observability health snapshot"])

    def test_name_matched_installer_keeps_requiring_its_canonical_name(self):
        # setup_analytics_report_scheduler upserts by name: a renamed row is not what it maintains.
        initialize_schedules()
        PeriodicTask.objects.filter(task=ANALYTICS_DISPATCHER[1]).update(name="Ops: analytics dispatcher")
        self.assertEqual(schedule_problems(), [f"missing schedule: {ANALYTICS_DISPATCHER[0]}"])


class ExplicitTaskNameTests(TestCase):
    """Names equal the former implicit ones, so persisted schedules and queued messages still resolve."""

    def decorated_tasks(self):
        for path in [*BACKEND.glob("apps/*/tasks.py"), *BACKEND.glob("apps/*/workflow_tasks.py"), BACKEND / "config/celery.py"]:
            tree = ast.parse(path.read_text(encoding="utf-8"))
            for node in ast.walk(tree):
                if not isinstance(node, ast.FunctionDef):
                    continue
                for decorator in node.decorator_list:
                    target = decorator.func if isinstance(decorator, ast.Call) else decorator
                    label = ast.unparse(target)
                    if label in ("shared_task", "app.task"):
                        yield path, node.name, decorator

    def test_every_task_declares_its_name(self):
        found = list(self.decorated_tasks())
        self.assertGreaterEqual(len(found), 16)
        for path, function, decorator in found:
            keywords = {kw.arg: kw.value for kw in getattr(decorator, "keywords", [])}
            self.assertIn("name", keywords, f"{path.name}:{function}")
            name = ast.literal_eval(keywords["name"])
            self.assertTrue(name.startswith(("apps.", "config.")), name)
            self.assertTrue(name.endswith("." + function), name)

    def test_names_resolve_in_the_worker_registry(self):
        app.loader.import_default_modules()
        for _path, _function, decorator in self.decorated_tasks():
            name = ast.literal_eval({kw.arg: kw.value for kw in decorator.keywords}["name"])
            self.assertIn(name, app.tasks)
