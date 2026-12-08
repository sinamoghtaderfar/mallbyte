"""Input policy for CMS content consumed by browser storefronts.

Text fields are plain text/Markdown sources, NOT trusted raw HTML.
The frontend must render them as escaped text or sanitized Markdown.
"""
import re
from pathlib import Path
from urllib.parse import urlsplit

from django.utils.translation import gettext as _
from rest_framework import serializers

_HTML_TAG = re.compile(r"<\s*/?\s*[A-Za-z][^>]*>")
_BAD_URL_CHARS = re.compile(r"[\x00-\x20\x7f\\]")
MAX_IMAGE_BYTES = 8 * 1024 * 1024


def validate_plain_text(value):
    if _HTML_TAG.search(value or ""):
        raise serializers.ValidationError(
            _("Raw HTML tags are not accepted. Use plain text or Markdown.")
        )
    return value


def validate_link(value):
    """Allow root-relative internal links or HTTPS links without credentials."""
    if not value:
        return value
    if _BAD_URL_CHARS.search(value) or value.startswith("//"):
        raise serializers.ValidationError(_("Invalid or unsafe URL."))
    if value.startswith("/"):
        return value
    try:
        parts = urlsplit(value)
        valid_port = parts.port is None or 1 <= parts.port <= 65535
    except ValueError as exc:
        raise serializers.ValidationError(_("Invalid or unsafe URL.")) from exc
    if (parts.scheme.lower() != "https" or not parts.hostname
            or parts.username is not None or parts.password is not None
            or not valid_port or parts.fragment):
        raise serializers.ValidationError(
            _("Use an internal /path or a safe HTTPS URL without credentials.")
        )
    return value


def validate_image_upload(value):
    if value is None:
        return value
    if value.size > MAX_IMAGE_BYTES:
        raise serializers.ValidationError(_("Maximum image upload size is 8 MB."))
    # Pillow verifies encoding before this validator runs. Require a matching
    # raster extension so file servers also send the intended media type.
    formats = {"JPEG": {".jpg", ".jpeg"}, "PNG": {".png"}, "WEBP": {".webp"}}
    if Path(value.name).suffix.lower() not in formats.get(value.image.format, set()):
        raise serializers.ValidationError(_("Upload a JPEG, PNG or WebP with a matching file extension."))
    return value


def validate_publication_window(attrs, instance=None):
    start = attrs.get("starts_at", getattr(instance, "starts_at", None))
    end = attrs.get("ends_at", getattr(instance, "ends_at", None))
    if start and end and start >= end:
        raise serializers.ValidationError(
            {"ends_at": _("End time must be later than start time.")}
        )
    return attrs


def reject_direct_publication(initial_data):
    if "status" in initial_data and initial_data["status"] != "draft":
        raise serializers.ValidationError({
            "status": _("Use the dedicated publish/archive action to change status.")
        })
    if "published_at" in initial_data:
        raise serializers.ValidationError({
            "published_at": _("Publication timestamps are managed by the server.")
        })
