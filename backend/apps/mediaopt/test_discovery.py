from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from io import StringIO
from unittest.mock import patch

from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import close_old_connections, connection
from django.test import TransactionTestCase, override_settings
from django.utils import timezone
from django_celery_beat.models import PeriodicTask

from apps.products.models import Category

from .discovery import discover
from .models import DiscoveryState, ImageJob
from .runtime import policy, reconcile_schedules, status, verify_schedules
from .tasks import optimize_image


@override_settings(
    MEDIA_OPTIMIZATION_ENABLED=True,
    MEDIA_AUTO_BACKFILL_ENABLED=True,
    MEDIA_BACKFILL_BATCH_SIZE=2,
    MEDIA_BACKFILL_MAX_PENDING_JOBS=3,
)
class DiscoveryTests(TransactionTestCase):
    def setUp(self):
        self.items = [
            Category.objects.create(name=f"Sample {i}", image=f"categories/{i}.jpg")
            for i in range(6)
        ]

    def tick(self):
        DiscoveryState.objects.update(last_success=None)
        return discover()

    def test_bounds_and_recovery(self):
        self.assertEqual(discover(), 2)
        self.assertEqual(discover(), 0)
        self.assertEqual(self.tick(), 1)
        self.assertEqual(self.tick(), 0)
        self.assertTrue(status()["backlog_paused"])
        first = ImageJob.objects.first()
        first.state = "failed"
        first.save()
        self.assertEqual(self.tick(), 1)
        self.assertEqual(status()["status"], "degraded")
        ImageJob.objects.exclude(pk=first.pk).update(state="completed")
        self.assertEqual(self.tick(), 2)
        self.assertEqual(self.tick(), 0)
        self.assertEqual(ImageJob.objects.count(), 6)
        self.assertEqual(ImageJob.objects.get(pk=first.pk).attempts, 0)

    def test_cursor_skips_invalid_paths_and_revisits_existing_ids(self):
        Category.objects.update(image="private/never.png")
        self.assertEqual(discover(), 0)
        self.assertEqual(self.tick(), 0)
        cat = self.items[0]
        Category.objects.filter(pk=cat.pk).update(image="categories/restored.jpg")
        self.assertEqual(self.tick(), 0)
        DiscoveryState.objects.update(rescan_after=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.tick(), 1)
        self.assertEqual(ImageJob.objects.get().source, "categories/restored.jpg")

    def test_disabled_discovery_leaves_registry_untouched(self):
        for setting in ("MEDIA_OPTIMIZATION_ENABLED", "MEDIA_AUTO_BACKFILL_ENABLED"):
            with override_settings(**{setting: False}):
                self.assertEqual(discover(), 0)
                self.assertFalse(DiscoveryState.objects.exists())
                self.assertFalse(ImageJob.objects.exists())

    def test_concurrent_manual_and_automatic_admission(self):
        def run(fn):
            try:
                fn()
            finally:
                close_old_connections()

        def manual():
            call_command("optimize_existing_media", "--limit", "6", stdout=StringIO())

        with patch("apps.mediaopt.tasks.optimize_image.apply_async"), ThreadPoolExecutor(3) as pool:
            futures = [pool.submit(run, fn) for fn in (manual, discover, discover)]
            for future in futures:
                future.result(timeout=12)
        self.assertEqual(ImageJob.objects.count(), 3)
        self.assertEqual(ImageJob.objects.values("object_id").distinct().count(), 3)

    def test_busy_background_encoder_does_not_consume_a_second_worker_slot(self):
        discover()
        job = ImageJob.objects.first()
        with connection.cursor() as cursor, patch("apps.mediaopt.tasks.process") as process:
            cursor.execute("SELECT pg_advisory_lock(746925136)")
            try:
                optimize_image(str(job.pk), background=True)
                process.assert_not_called()
            finally:
                cursor.execute("SELECT pg_advisory_unlock(746925136)")
            optimize_image(str(job.pk), background=True)
            process.assert_called_once_with(str(job.pk))

    def test_cold_beat_waits_for_media_schema(self):
        with patch("apps.mediaopt.runtime.verify_media_schema", side_effect=CommandError("schema unavailable")):
            with self.assertRaisesMessage(CommandError, "schema unavailable"):
                reconcile_schedules()
        self.assertFalse(PeriodicTask.objects.exists())

    def test_manual_candidate_already_admitted_by_another_client(self):
        discover()
        registered = Category.objects.filter(pk__in=ImageJob.objects.values("object_id"))
        output = StringIO()
        with (
            patch("apps.mediaopt.management.commands.optimize_existing_media.missing_sources", return_value=registered),
            patch("apps.mediaopt.tasks.optimize_image.apply_async") as publish,
        ):
            call_command("optimize_existing_media", "--media-type", "products.category.image", stdout=output)
        self.assertIn("Selected 0", output.getvalue())
        publish.assert_not_called()
        self.assertEqual(ImageJob.objects.count(), 2)

    def test_schedule_upgrade_disable_and_conflict(self):
        reconcile_schedules()
        original = list(PeriodicTask.objects.order_by("pk").values())
        reconcile_schedules()
        self.assertEqual(original, list(PeriodicTask.objects.order_by("pk").values()))
        verify_schedules()
        with override_settings(MEDIA_AUTO_BACKFILL_ENABLED=False):
            reconcile_schedules()
            verify_schedules()
            self.assertEqual(
                PeriodicTask.objects.filter(enabled=True).get().name, "drain-public-images"
            )
        with override_settings(MEDIA_OPTIMIZATION_ENABLED=False):
            reconcile_schedules()
            verify_schedules()
            self.assertFalse(PeriodicTask.objects.filter(enabled=True).exists())
        row = PeriodicTask.objects.get(name="discover-public-images")
        PeriodicTask.objects.create(name="foreign", task=row.task, interval=row.interval)
        with self.assertRaises(CommandError):
            reconcile_schedules()

    def test_media_probe_distinguishes_degraded_and_unavailable(self):
        reconcile_schedules()
        discover()
        ImageJob.objects.update(state="failed")
        with (
            patch("apps.mediaopt.tasks.probe_media_worker.apply_async") as probe,
            patch("apps.observability.management.commands.verify_platform_runtime.verify_storage"),
        ):
            probe.return_value.get.return_value = policy()
            output = StringIO()
            call_command("verify_platform_runtime", "media", stdout=output)
            self.assertIn("degraded", output.getvalue())
            probe.return_value.get.return_value = None
            with self.assertRaises(CommandError):
                call_command("verify_platform_runtime", "media")
