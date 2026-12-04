from datetime import timedelta
from hashlib import sha256
from shutil import disk_usage
from time import monotonic

from django.apps import apps
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import FileSystemStorage, default_storage
from django.db import transaction
from django.utils import timezone
from PIL import Image, UnidentifiedImageError

from .models import ImageJob
from .policy import MAX_BYTES, PROFILES, VERSION, eligible, encode


def get_or_create_job(obj, field):
    owner = obj._meta.label_lower
    name = getattr(obj, field).name
    if not eligible((owner, field), name):
        return None, False
    return ImageJob.objects.get_or_create(
        owner=owner, object_id=obj.pk, field=field, source=name, version=VERSION
    )


def register(obj, field):
    job, _ = get_or_create_job(obj, field)
    return job


def prefix(job):
    return f"optimized/v{job.version}/{job.pk.hex}/"


def store_variants(job, key, data):
    variants = []
    if data and isinstance(default_storage, FileSystemStorage):
        required = sum(len(blob) for _, _, blob in data) + 32 * 1024 * 1024
        if disk_usage(default_storage.location).free < required:
            raise OSError("Insufficient free space")
    for width, height, blob in data:
        # An interrupted attempt may have left an unpublished slot.
        slot = next(w for w in PROFILES[key][1] if w >= width)
        path = prefix(job) + str(slot) + ".webp"
        if default_storage.exists(path):
            with default_storage.open(path, "rb") as stored:
                identical = stored.read(len(blob) + 1) == blob
            if not identical:
                default_storage.delete(path)
        if not default_storage.exists(path):
            saved = default_storage.save(path, ContentFile(blob))
            if saved != path:
                if saved.startswith(prefix(job)):
                    default_storage.delete(saved)
                raise OSError("storage collision")
        variants.append({"width": width, "height": height, "path": path, "bytes": len(blob)})
    return variants


def process(pk):
    started = monotonic()
    with transaction.atomic():
        job = (
            ImageJob.objects.select_for_update(skip_locked=True)
            .filter(pk=pk, version=VERSION, state__in=["pending", "retry", "processing"])
            .first()
        )
        if job is None or (job.retry_at and job.retry_at > timezone.now()):
            return
        if job.attempts >= 3:
            job.state = "failed"
            job.error = "worker_interrupted"
            job.save()
            return
        job.attempts += 1
        attempt = job.attempts
        job.state = "processing"
        job.retry_at = timezone.now() + timedelta(minutes=3)
        job.save()
    with transaction.atomic():
        job = (
            ImageJob.objects.select_for_update()
            .filter(pk=pk, state="processing", attempts=attempt)
            .first()
        )
        if job is None:
            return
        model = apps.get_model(job.owner)
        live = model.objects.filter(pk=job.object_id, **{job.field: job.source})
        key = (job.owner, job.field)
        if key not in PROFILES or not eligible(key, job.source) or not live.exists():
            job.state = "obsolete"
        else:
            try:
                with default_storage.open(job.source, "rb") as stream:
                    raw = stream.read(MAX_BYTES + 1)
                checksum = sha256(raw).hexdigest()
                if job.checksum and job.checksum != checksum and job.variants:
                    raise ValueError("Source changed in place")
                job.checksum = checksum
                job.source_bytes = len(raw)
                (job.width, job.height), data = encode(raw, job.source, key)
                variants = store_variants(job, key, data)
                obj = live.select_for_update().first()
                if obj:
                    snapshot = dict(obj.media_manifest)
                    snapshot[job.field] = {
                        "source": job.source,
                        "job": str(job.pk),
                        "variants": variants,
                    }
                    live.update(media_manifest=snapshot)
                job.variants = variants
                job.state = "completed" if obj else "obsolete"
                job.error = ""
            except (ValueError, UnidentifiedImageError, Image.DecompressionBombError, SyntaxError):
                job.state, job.error = "failed", "invalid_image"
            except OSError:
                job.state = "retry" if job.attempts < 3 else "failed"
                job.error = "source_or_storage_error"
                job.retry_at = timezone.now() + timedelta(minutes=2**job.attempts)
        job.duration_ms = round((monotonic() - started) * 1000)
        job.save()


def variants(obj, field):
    if not getattr(settings, "MEDIA_OPTIMIZATION_ENABLED", False) or not obj:
        return []
    value = getattr(obj, "media_manifest", {}).get(field, {})
    if value.get("source") != getattr(obj, field).name:
        return []
    return [
        {"url": default_storage.url(v["path"]), "width": v["width"], "height": v["height"]}
        for v in value.get("variants", [])
    ]


def preferred(obj, field, width):
    choices = variants(obj, field)
    if choices:
        return next((v for v in choices if v["width"] >= width), choices[-1])["url"]
    return getattr(obj, field).url


def clean(job):
    """Call under job lock. Only registered widths inside this job namespace."""
    model = apps.get_model(job.owner)
    obj = model.objects.select_for_update().filter(pk=job.object_id).first()
    if obj and getattr(obj, job.field).name == job.source and job.version == VERSION:
        return False
    if obj and obj.media_manifest.get(job.field, {}).get("job") == str(job.pk):
        snapshot = dict(obj.media_manifest)
        snapshot.pop(job.field)
        model.objects.filter(pk=obj.pk).update(media_manifest=snapshot)
    for width in PROFILES[(job.owner, job.field)][1]:
        default_storage.delete(prefix(job) + str(int(width)) + ".webp")
    job.delete()
    return True
