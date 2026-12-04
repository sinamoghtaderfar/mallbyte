from uuid import UUID

from django.apps import apps
from django.conf import settings
from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Count, Exists, OuterRef

from apps.mediaopt.discovery import admission_lock, capacity, missing_sources
from apps.mediaopt.models import ImageJob
from apps.mediaopt.policy import PROFILES, VERSION, eligible
from apps.mediaopt.services import clean, get_or_create_job
from apps.mediaopt.tasks import optimize_image


class Command(BaseCommand):
    help = "Queue a bounded batch of missing public image registrations. Rerun to resume."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true")
        parser.add_argument("--limit", type=int, default=20)
        parser.add_argument("--batch-size", type=int, default=20)
        parser.add_argument(
            "--media-type", choices=[f"{label}.{field}" for label, field in PROFILES]
        )
        modes = parser.add_mutually_exclusive_group()
        modes.add_argument("--only-failed", action="store_true")
        modes.add_argument("--cleanup-obsolete", action="store_true")
        modes.add_argument(
            "--repair-job",
            type=UUID,
            help="Restore missing derivatives for one known registration.",
        )
        modes.add_argument("--status", action="store_true")

    def handle(self, *args, **opts):
        if not 1 <= opts["limit"] <= 200 or not 1 <= opts["batch_size"] <= 200:
            raise CommandError("limit and batch-size must be between 1 and 200")
        dry = opts["dry_run"]
        jobs = ImageJob.objects.all()
        if opts["media_type"]:
            label, field = opts["media_type"].rsplit(".", 1)
            jobs = jobs.filter(owner=label, field=field)
        if opts["status"]:
            for row in jobs.values("state").annotate(total=Count("pk")).order_by("state"):
                self.stdout.write(f"{row['state']} {row['total']}")
            return
        if not dry and not settings.MEDIA_OPTIMIZATION_ENABLED:
            raise CommandError("Enable MEDIA_OPTIMIZATION_ENABLED before making changes.")
        if opts["repair_job"]:
            self.repair(jobs, opts["repair_job"], dry)
            return
        count = 0
        for key in PROFILES:
            if opts["media_type"] and ".".join(key) != opts["media_type"]:
                continue
            label, field = key
            sources = apps.get_model(label).objects
            group = jobs.filter(owner=label, field=field)
            if opts["only_failed"] or opts["cleanup_obsolete"]:
                if opts["only_failed"]:
                    candidates = group.filter(state="failed", version=VERSION)
                else:
                    live = sources.filter(pk=OuterRef("object_id"), **{field: OuterRef("source")})
                    candidates = group.exclude(
                        version=VERSION, pk__in=group.filter(Exists(live)).values("pk")
                    )
                for candidate in candidates.order_by("pk")[: opts["limit"] - count]:
                    if not dry:
                        with transaction.atomic():
                            job = (
                                ImageJob.objects.select_for_update().filter(pk=candidate.pk).first()
                            )
                            if not job:
                                continue
                            if opts["cleanup_obsolete"]:
                                if not clean(job):
                                    continue
                            elif job.state == "failed":
                                self.requeue(job)
                            else:
                                continue
                    count += 1
            else:
                rows = missing_sources(key)
                for obj in rows.iterator(chunk_size=opts["batch_size"]):
                    if not eligible(key, getattr(obj, field).name):
                        continue
                    if not dry:
                        with transaction.atomic():
                            if settings.MEDIA_AUTO_BACKFILL_ENABLED:
                                admission_lock()
                                if capacity() == 0:
                                    self.stdout.write(f"Backlog limit reached. Selected {count} image registrations")
                                    return
                            job, created = get_or_create_job(obj, field)
                            if not created:
                                continue
                            self.dispatch(job)
                    count += 1
                    if count >= opts["limit"]:
                        break
            if count >= opts["limit"]:
                break
        self.stdout.write(f"{'Would select' if dry else 'Selected'} {count} image registrations")

    def repair(self, jobs, pk, dry):
        with transaction.atomic():
            if not dry:
                jobs = jobs.select_for_update()
            job = jobs.filter(pk=pk, version=VERSION, state="completed").first()
            if not job:
                raise CommandError("Choose a completed registration from the current policy.")
            live = apps.get_model(job.owner).objects.filter(
                pk=job.object_id, **{job.field: job.source}
            )
            missing = live.exists() and any(
                not default_storage.exists(v["path"]) for v in job.variants
            )
            if missing and not dry:
                self.requeue(job)
            self.stdout.write(
                f"{'Would select' if dry else 'Selected'} {int(missing)} image registrations"
            )

    def requeue(self, job):
        job.state, job.error, job.attempts, job.retry_at = "pending", "", 0, None
        job.save()
        self.dispatch(job)

    @staticmethod
    def dispatch(job):
        transaction.on_commit(
            lambda: optimize_image.apply_async(args=[str(job.pk)], retry=False), robust=True
        )
