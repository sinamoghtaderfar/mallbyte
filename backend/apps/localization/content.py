"""Deterministic language fallback for translated content.

For a requested language the public text of a record is, in order:

1. the record's own text when it is written in that language;
2. the published translation for that language (empty optional fields of that
   translation fall back to the record's own text, field by field);
3. the record's own text (its original language, or the existing content of
   records created before translations existed).

Drafts are never used here. ``content_language`` reports the language of the
returned text, or ``None`` when the original language was never recorded.
"""

from __future__ import annotations

from django.db.models import Prefetch
from django.utils import translation

from .languages import DEFAULT_LANGUAGE, normalize_language
from .models import TranslationStatus

RELATED_NAME = "translations"
_MISSING = object()


def active_language() -> str:
    return normalize_language(translation.get_language()) or DEFAULT_LANGUAGE


def _cache_attribute(language: str) -> str:
    # ``language`` is always a validated code from SUPPORTED_LANGUAGES.
    return f"_published_translations_{language}"


def published_translations_prefetch(model, lookup: str = RELATED_NAME, language: str | None = None) -> Prefetch:
    """Prefetches only the published row for ``language`` (default: the active language).

    ``lookup`` may traverse relations, for example ``category__translations``.
    """
    language = normalize_language(language) or active_language()
    queryset = model.objects.filter(language=language, status=TranslationStatus.PUBLISHED)
    return Prefetch(lookup, queryset=queryset, to_attr=_cache_attribute(language))


def published_translation(instance, language: str | None = None):
    """The published translation of ``instance`` for ``language``, or ``None``."""
    if instance is None or getattr(instance, "pk", None) is None:
        return None
    language = normalize_language(language) or active_language()
    if getattr(instance, "original_language", "") == language:
        return None
    attribute = _cache_attribute(language)
    cached = getattr(instance, attribute, _MISSING)
    if cached is _MISSING:
        manager = getattr(instance, RELATED_NAME)
        cached = list(manager.filter(language=language, status=TranslationStatus.PUBLISHED)[:1])
        setattr(instance, attribute, cached)
    return cached[0] if cached else None


def localized_value(instance, field: str, language: str | None = None):
    """``field`` of ``instance`` in the requested language, following the fallback order."""
    if instance is None:
        return None
    found = published_translation(instance, language)
    if found is not None:
        value = getattr(found, field, None)
        if value:
            return value
    return getattr(instance, field)


def content_language(instance, language: str | None = None) -> str | None:
    """Language of the text ``localized_value`` returns for the record's main field."""
    if instance is None:
        return None
    language = normalize_language(language) or active_language()
    if published_translation(instance, language) is not None:
        return language
    return getattr(instance, "original_language", "") or None


def translation_overview(instance, translations) -> list[dict]:
    """Per-language state for management screens: original, published, draft or missing."""
    from .languages import SUPPORTED_LANGUAGES

    by_language = {row.language: row for row in translations}
    original = getattr(instance, "original_language", "") or None
    overview = []
    for code in SUPPORTED_LANGUAGES:
        row = by_language.get(code)
        if code == original:
            state = "original"
        elif row is None:
            state = "missing"
        else:
            state = row.status
        overview.append({
            "language": code,
            "state": state,
            "updated_at": row.updated_at if row is not None else None,
        })
    return overview
