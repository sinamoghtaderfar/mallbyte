"""Conservative upload policy: safe download-only formats, size and content checks."""

from pathlib import Path
from uuid import uuid4

from django.core.exceptions import ValidationError
from django.db import models
from django.db.models.fields.files import FieldFile
from django.utils.translation import gettext as _

from apps.mediaopt.policy import MAX_BYTES, checked_raster

MAX_SUPPORT_ATTACHMENT_BYTES = MAX_BYTES
SUPPORT_ATTACHMENT_EXTENSIONS = frozenset({".pdf", ".png", ".jpg", ".jpeg", ".txt"})
SUPPORT_ATTACHMENT_MIME_TYPES = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".txt": "text/plain",
}


def validate_support_attachment(upload, *, name=None):
    """Keep accepted private evidence unchanged. Shared by support and returns."""
    extension = Path(name or upload.name).suffix.lower()
    if extension not in SUPPORT_ATTACHMENT_EXTENSIONS:
        raise ValidationError(_("Allowed attachments: PDF, PNG, JPG, JPEG, or TXT."))

    if not upload.size or upload.size > MAX_SUPPORT_ATTACHMENT_BYTES:
        raise ValidationError(_("Attachment must be between 1 byte and 8 MB."))

    if extension in {".png", ".jpg", ".jpeg"}:
        try:
            return checked_raster(upload, name or upload.name, public=False)
        except ValueError as exc:
            raise ValidationError(_("Invalid or corrupted image file.")) from exc

    try:
        upload.seek(0)
        body = upload.read(MAX_SUPPORT_ATTACHMENT_BYTES + 1)
        if not body or len(body) > MAX_SUPPORT_ATTACHMENT_BYTES:
            raise ValidationError(_("Attachment must be between 1 byte and 8 MB."))
        if extension == ".pdf" and not body.startswith(b"%PDF-"):
            raise ValidationError(_("Invalid PDF file."))
        if extension == ".txt":
            if b"\x00" in body:
                raise ValidationError(_("TXT attachment must contain plain UTF-8 text."))
            try:
                body.decode("utf-8")
            except UnicodeDecodeError as exc:
                raise ValidationError(_("TXT attachment must be UTF-8 encoded.")) from exc
    finally:
        upload.seek(0)
    return upload


class _EvidenceFile(FieldFile):
    def save(self, name, content, save=True):
        validate_support_attachment(content, name=name)
        super().save(uuid4().hex + Path(name).suffix.lower(), content, save=save)


def _validate_new_file(value):
    # ModelForm validation must report an error before Django admin saves.
    if not value._committed:
        validate_support_attachment(value.file, name=value.name)


def evidence_field(**kwargs):
    field = models.FileField(**kwargs)
    field.attr_class = _EvidenceFile
    field.validators.append(_validate_new_file)
    return field
