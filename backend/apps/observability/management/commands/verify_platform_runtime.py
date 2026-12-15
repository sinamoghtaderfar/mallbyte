"""Readiness probes for the host deployment command."""
import json
from datetime import datetime

from django.conf import settings
from django.core.cache import caches
from django.core.management.base import BaseCommand, CommandError

from apps.mediaopt.runtime import policy, status, verify_media_schema, verify_schedules, verify_storage
from apps.mediaopt.tasks import probe_media_worker
from apps.observability.models import SystemHealthSnapshot
from apps.observability.services import check_database_health, check_redis_health
from config.celery import debug_task


class Command(BaseCommand):
    help = "Verify dependency access, real Celery delivery, or a recent scheduler snapshot."

    def add_arguments(self, parser):
        parser.add_argument("probe", choices=("dependencies", "worker", "media", "snapshot", "schedules"))
        parser.add_argument("--expected-media-policy", help="Normalized deployment policy (media settings only).")
        parser.add_argument("--since", type=datetime.fromisoformat)

    def handle(self, *args, **options):
        probe = options["probe"]
        try:
            if probe == "dependencies":
                healthy = all(check()["status"] == "healthy" for check in (
                    check_database_health, check_redis_health,
                ))
                if healthy and "django_redis" in settings.CACHES["default"]["BACKEND"]:
                    healthy = bool(caches["default"].client.get_client(write=True).ping())
            elif probe == "media":
                expected = options["expected_media_policy"]
                if expected and json.loads(expected) != policy():
                    raise CommandError("Running web media policy differs from deployment configuration. Run deploy.")
                verify_media_schema()
                verify_schedules()
                if settings.MEDIA_OPTIMIZATION_ENABLED:
                    verify_storage()
                result = probe_media_worker.apply_async(expires=15, retry=False)
                try:
                    healthy = result.get(timeout=10) == policy()
                finally:
                    result.forget()
                if not healthy:
                    raise CommandError("Media worker policy or task registration differs from web.")
                self.stdout.write(json.dumps(status(), sort_keys=True))
            elif probe == "schedules":
                from apps.observability.schedules import schedule_problems
                problems = schedule_problems()
                for problem in problems:
                    self.stderr.write(problem)
                healthy = not problems
            elif probe == "worker":
                result = debug_task.delay()
                result.get(timeout=12)
                healthy = result.successful()
                result.forget()
            else:
                if options["since"] is None:
                    raise CommandError("The snapshot probe requires --since.")
                snapshot = SystemHealthSnapshot.objects.filter(
                    created_at__gte=options["since"],
                ).order_by("-created_at").first()
                healthy = snapshot and all(
                    getattr(snapshot, field) == "healthy"
                    for field in ("database_status", "redis_status", "celery_status", "celery_beat_status")
                )
        except CommandError:
            raise
        except Exception:
            healthy = False
        if not healthy:
            raise CommandError(f"{probe} is not ready.")
        self.stdout.write(f"{probe} is ready.")
