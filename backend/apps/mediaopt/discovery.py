"""Incremental discovery. Storage is touched only by the existing encoder."""

from datetime import timedelta

from django.apps import apps
from django.conf import settings
from django.db import connection, transaction
from django.db.models import Exists, OuterRef
from django.utils import timezone

from .models import DiscoveryState, ImageJob
from .policy import PROFILES, VERSION, eligible
from .services import get_or_create_job

ACTIVE = ("pending", "processing", "retry")


def missing_sources(key):
    label, field = key
    known = ImageJob.objects.filter(
        owner=label,
        field=field,
        object_id=OuterRef("pk"),
        source=OuterRef(field),
        version=VERSION,
    )
    return (
        apps.get_model(label)
        .objects.exclude(**{field: ""})
        .filter(~Exists(known))
        .only("pk", field)
        .order_by("pk")
    )


def admission_lock(*, skip_locked=False):
    DiscoveryState.objects.get_or_create(pk=1)
    return DiscoveryState.objects.select_for_update(skip_locked=skip_locked).filter(pk=1).first()


def capacity():
    limit = settings.MEDIA_BACKFILL_MAX_PENDING_JOBS
    active = ImageJob.objects.filter(version=VERSION, state__in=ACTIVE)
    return limit - active.values("pk")[:limit].count()


@transaction.atomic
def discover():
    if not (settings.MEDIA_OPTIMIZATION_ENABLED and settings.MEDIA_AUTO_BACKFILL_ENABLED):
        return 0
    with connection.cursor() as cursor:
        cursor.execute("SET LOCAL statement_timeout = '4s'")
        cursor.execute("SET LOCAL lock_timeout = '1s'")
    state = admission_lock(skip_locked=True)
    now = timezone.now()
    if state is None or (
        state.last_success
        and now < state.last_success + timedelta(seconds=settings.MEDIA_BACKFILL_INTERVAL_SECONDS)
    ):
        return 0
    budget = min(settings.MEDIA_BACKFILL_BATCH_SIZE, capacity())
    state.backlog_paused = budget == 0
    profiles = list(PROFILES)
    scanned = 0
    registered = 0
    # Keep tailing indexed primary keys after catch-up. Periodically revisit
    # older rows to find imports that changed an existing image reference.
    if state.rescan_after and state.rescan_after <= now:
        state.cursors = {}
        state.rescan_after = None
    scan_limit = max(50, settings.MEDIA_BACKFILL_BATCH_SIZE * 4)
    for _ in profiles:
        if registered >= budget or scanned >= scan_limit:
            break
        label, field = key = profiles[state.next_profile]
        state.next_profile = (state.next_profile + 1) % len(profiles)
        marker = ".".join(key)
        # Bound rows examined even when the library contains mostly completed
        # jobs, blanks or disallowed references. Never enumerate a directory.
        ids = list(
            apps.get_model(label)
            .objects.filter(pk__gt=state.cursors.get(marker, 0))
            .order_by("pk")
            .values_list("pk", flat=True)[: scan_limit - scanned]
        )
        if not ids:
            continue
        scanned += len(ids)
        last = ids[-1]
        for obj in missing_sources(key).filter(pk__in=ids):
            if eligible(key, getattr(obj, field).name):
                _, created = get_or_create_job(obj, field)
                if created:
                    registered += 1
                if registered == budget:
                    last = obj.pk
                    break
        state.cursors[marker] = last
    if budget and not scanned and not state.rescan_after:
        state.rescan_after = now + timedelta(hours=24)
    state.last_success = now
    state.last_registered = registered
    state.save()
    return registered
