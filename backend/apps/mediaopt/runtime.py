"""Managed Beat schedules and sanitized deployment/observability probes."""

import os
from datetime import timedelta

from django.apps import apps
from django.conf import settings
from django.core.files.storage import FileSystemStorage, default_storage
from django.core.management.base import CommandError
from django.db import DatabaseError, connection, transaction
from django.db.models import Count
from django.utils import timezone
from django_celery_beat.models import IntervalSchedule, PeriodicTask

from config.media_settings import FLAGS, LIMITS

from .discovery import ACTIVE
from .models import DiscoveryState, ImageJob
from .policy import PROFILES, VERSION


def policy():
    return {name: getattr(settings, name) for name in (*FLAGS, *LIMITS)}


def schedules():
    enabled = settings.MEDIA_OPTIMIZATION_ENABLED
    return (
        ("drain-public-images", "apps.mediaopt.tasks.drain_pending_images", enabled, 60),
        (
            "discover-public-images",
            "apps.mediaopt.tasks.discover_public_images",
            enabled and settings.MEDIA_AUTO_BACKFILL_ENABLED,
            settings.MEDIA_BACKFILL_INTERVAL_SECONDS,
        ),
    )


@transaction.atomic
def reconcile_schedules():
    with connection.cursor() as cursor:
        cursor.execute("SELECT pg_advisory_xact_lock(746925135)")
    if settings.MEDIA_OPTIMIZATION_ENABLED:
        # The Engine can restore Beat independently of the host boot unit.
        verify_media_schema()
    for name, task, enabled, seconds in schedules():
        if (
            PeriodicTask.objects.filter(name=name).exclude(task=task).exists()
            or PeriodicTask.objects.filter(task=task, enabled=True).exclude(name=name).exists()
        ):
            raise CommandError(f"Conflicting media schedule for {name}.")
        row = PeriodicTask.objects.filter(name=name).first()
        if not enabled:
            if row and row.enabled:
                row.enabled = False
                row.save()
            continue
        interval = (
            IntervalSchedule.objects.filter(every=seconds, period="seconds").order_by("pk").first()
        )
        if not interval:
            interval = IntervalSchedule.objects.create(every=seconds, period="seconds")
        fields = {
            "task": task,
            "interval": interval,
            "crontab": None,
            "solar": None,
            "clocked": None,
            "enabled": True,
            "args": "[]",
            "kwargs": "{}",
            "one_off": False,
            "expire_seconds": seconds,
            "expires": None,
        }
        if row is None:
            PeriodicTask.objects.create(name=name, **fields)
        elif any(getattr(row, k) != v for k, v in fields.items()):
            for k, v in fields.items():
                setattr(row, k, v)
            row.save()


def verify_storage():
    if isinstance(default_storage, FileSystemStorage):
        if not os.path.isdir(default_storage.location) or not os.access(
            default_storage.location, os.R_OK | os.W_OK | os.X_OK
        ):
            raise CommandError("Public media storage unavailable.")
    else:
        default_storage.exists("optimized/.readiness")


def verify_media_schema():
    # Project actual columns so a partially applied migration fails closed.
    try:
        list(ImageJob.objects.values()[:1])
        list(DiscoveryState.objects.values()[:1])
        for label in {label for label, _ in PROFILES}:
            list(apps.get_model(label).objects.values_list("media_manifest", flat=True)[:1])
    except DatabaseError:
        raise CommandError("Media database or schema unavailable. Verify PostgreSQL and applied migrations.") from None


def verify_schedules():
    for name, task, enabled, seconds in schedules():
        active = PeriodicTask.objects.filter(task=task, enabled=True)
        if active.count() != int(enabled) or (
            enabled
            and not active.filter(
                name=name, interval__every=seconds, interval__period="seconds"
            ).exists()
        ):
            raise CommandError(f"Media schedule unavailable or inconsistent: {name}.")


def status():
    enabled = settings.MEDIA_OPTIMIZATION_ENABLED
    auto = enabled and settings.MEDIA_AUTO_BACKFILL_ENABLED
    result = {"enabled": enabled, "auto_backfill_enabled": auto, "status": "disabled"}
    if not enabled:
        return result
    counts = dict(
        ImageJob.objects.filter(version=VERSION)
        .values("state")
        .annotate(n=Count("pk"))
        .values_list("state", "n")
    )
    state = DiscoveryState.objects.filter(pk=1).first()
    pending = sum(counts.get(key, 0) for key in ACTIVE)
    result.update(
        status="degraded" if counts.get("failed") else "pending" if pending else "healthy",
        counts={key: counts.get(key, 0) for key in (*ACTIVE, "completed", "failed", "obsolete")},
        outstanding=pending,
        max_pending=settings.MEDIA_BACKFILL_MAX_PENDING_JOBS,
        backlog_paused=auto and pending >= settings.MEDIA_BACKFILL_MAX_PENDING_JOBS,
        last_discovery=state.last_success.isoformat() if state and state.last_success else None,
        last_registered=state.last_registered if state else 0,
        last_discovery_paused=bool(state and state.backlog_paused),
    )
    return result


def observed_worker():
    from apps.observability.models import SystemHealthSnapshot

    cutoff = timezone.now() - timedelta(seconds=settings.OBSERVABILITY_SNAPSHOT_STALE_SECONDS)
    return (
        SystemHealthSnapshot.objects.filter(created_at__gte=cutoff)
        .order_by("-created_at")
        .values_list("celery_status", flat=True)
        .first()
        or "unknown"
    )
