import uuid

from django.db import models


class ImageJob(models.Model):
    """One immutable source registration and its derivative namespace."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.CharField(max_length=48)
    object_id = models.PositiveBigIntegerField()
    field = models.CharField(max_length=32)
    source = models.CharField(max_length=255)
    version = models.PositiveSmallIntegerField()
    state = models.CharField(max_length=16, default="pending", db_index=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    retry_at = models.DateTimeField(null=True)
    checksum = models.CharField(max_length=64, blank=True)
    source_bytes = models.PositiveIntegerField(default=0)
    width = models.PositiveIntegerField(default=0)
    height = models.PositiveIntegerField(default=0)
    variants = models.JSONField(default=list)
    duration_ms = models.PositiveIntegerField(default=0)
    error = models.CharField(max_length=32, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["owner", "object_id", "field", "source", "version"],
                name="unique_public_image_job",
            )
        ]


class DiscoveryState(models.Model):
    """Single resumable scan and admission lock for historical work."""
    cursors = models.JSONField(default=dict)
    next_profile = models.PositiveSmallIntegerField(default=0)
    rescan_after = models.DateTimeField(null=True)
    last_success = models.DateTimeField(null=True)
    last_registered = models.PositiveSmallIntegerField(default=0)
    backlog_paused = models.BooleanField(default=False)
