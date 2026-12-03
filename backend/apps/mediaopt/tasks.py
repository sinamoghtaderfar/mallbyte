from celery import shared_task
from django.conf import settings
from django.db.models import Q
from django.utils import timezone

from .models import ImageJob
from .policy import VERSION
from .services import process


@shared_task(acks_late=True, reject_on_worker_lost=True, soft_time_limit=100, time_limit=120)
def optimize_image(pk):
    if settings.MEDIA_OPTIMIZATION_ENABLED:
        process(pk)


@shared_task
def drain_pending_images():
    if settings.MEDIA_OPTIMIZATION_ENABLED:
        ready = ImageJob.objects.filter(
            version=VERSION, state__in=["pending", "retry", "processing"]
        ).filter(Q(retry_at=None) | Q(retry_at__lte=timezone.now()))
        for pk in ready.order_by("created_at").values_list("pk", flat=True)[:8]:
            optimize_image.delay(str(pk))
