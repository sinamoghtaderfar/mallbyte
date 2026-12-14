from celery import current_app, shared_task
from django.conf import settings
from django.db import connection
from django.db.models import Q
from django.utils import timezone

from .discovery import discover
from .models import ImageJob
from .policy import VERSION
from .runtime import policy, schedules, verify_storage
from .services import process


@shared_task(name="apps.mediaopt.tasks.optimize_image", acks_late=True, reject_on_worker_lost=True, soft_time_limit=100, time_limit=120)
def optimize_image(pk, background=False):
    if not settings.MEDIA_OPTIMIZATION_ENABLED:
        return
    if not background:
        process(pk)
        return
    # Keep one historical encoder per database. Never wait for another encoder
    # in a worker slot. Its unclaimed job stays eligible for a later drain.
    lock = connection.copy(alias="background_media_encoder")
    try:
        with lock.cursor() as cursor:
            cursor.execute("SELECT pg_try_advisory_lock(746925136)")
            if cursor.fetchone()[0]:
                process(pk)
    finally:
        lock.close()


@shared_task(name="apps.mediaopt.tasks.drain_pending_images")
def drain_pending_images():
    if settings.MEDIA_OPTIMIZATION_ENABLED:
        ready = ImageJob.objects.filter(
            version=VERSION, state__in=["pending", "retry", "processing"]
        ).filter(Q(retry_at=None) | Q(retry_at__lte=timezone.now()))
        for pk in ready.order_by("created_at").values_list("pk", flat=True)[:2]:
            optimize_image.apply_async(args=[str(pk)], kwargs={"background": True}, expires=55, retry=False)


@shared_task(name="apps.mediaopt.tasks.discover_public_images", soft_time_limit=12, time_limit=20)
def discover_public_images():
    return discover()


@shared_task(name="apps.mediaopt.tasks.probe_media_worker", soft_time_limit=8, time_limit=12)
def probe_media_worker():
    if settings.MEDIA_OPTIMIZATION_ENABLED:
        verify_storage()
    required = {task for _, task, _, _ in schedules()} | {optimize_image.name}
    return policy() if required.issubset(current_app.tasks) else None
