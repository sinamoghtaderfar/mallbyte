"""Shared building blocks for content translations.

Each translatable record (product, category, CMS page, ...) keeps its original
text in its own columns, records the language of that text in
``original_language`` and gets one dedicated ``<Model>Translation`` table with
one row per additional language. Nothing about the source rows changes, so
existing content stays readable exactly as before.
"""

from __future__ import annotations

from typing import ClassVar

from django.conf import settings
from django.db import models
from django.utils import timezone

from .languages import LANGUAGE_CHOICES


def original_language_field():
    """Column for the language a record's own text is written in (blank = not recorded)."""
    return models.CharField(
        max_length=8,
        choices=LANGUAGE_CHOICES,
        blank=True,
        default="",
        # Kept in the database too, so older application code that does not know the
        # column can still insert rows after a code-only rollback.
        db_default="",
        verbose_name="Original Language",
        help_text="Language of this record's own text. Blank for records created before translations existed.",
    )


class TranslationStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    PUBLISHED = "published", "Published"


class ContentTranslation(models.Model):
    """One language version of one source record. Only published rows are ever public."""

    # Name of the ForeignKey to the source record, e.g. "product".
    SOURCE_FIELD: ClassVar[str] = ""
    # Translatable fields, named exactly like the source record's fields.
    TRANSLATED_FIELDS: ClassVar[tuple[str, ...]] = ()
    # Fields a published translation must always contain. Any other translated field
    # is required too whenever the source record has text in it, unless it is listed
    # in OPTIONAL_FIELDS (for example brand names, which usually stay untranslated).
    REQUIRED_FIELDS: ClassVar[tuple[str, ...]] = ()
    OPTIONAL_FIELDS: ClassVar[tuple[str, ...]] = ()

    language = models.CharField(max_length=8, choices=LANGUAGE_CHOICES)
    status = models.CharField(
        max_length=16, choices=TranslationStatus.choices, default=TranslationStatus.DRAFT,
    )
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+",
    )
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+",
    )

    class Meta:
        abstract = True

    @property
    def source(self):
        return getattr(self, self.SOURCE_FIELD)

    @property
    def is_published(self) -> bool:
        return self.status == TranslationStatus.PUBLISHED

    def mark_status(self, status: str) -> None:
        self.status = status
        if status == TranslationStatus.PUBLISHED and self.published_at is None:
            self.published_at = timezone.now()

    def __str__(self):
        return f"{self.source} [{self.language}, {self.status}]"


def translation_constraints(source_field: str, prefix: str):
    """One row per language per source record."""
    return [models.UniqueConstraint(fields=[source_field, "language"], name=f"{prefix}_one_per_language")]


def translation_indexes(source_field: str, prefix: str):
    """Public reads look up published rows by language for a page of source records."""
    return [models.Index(fields=["language", "status", source_field], name=f"{prefix}_lang_status")]
