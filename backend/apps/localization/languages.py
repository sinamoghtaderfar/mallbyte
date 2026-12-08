"""Supported interface and content languages.

The registry mirrors ``frontend/src/i18n/locales.ts``. Adding a language means
adding it in both places, adding its message catalogs and translating them; see
``docs/i18n/README.md``.
"""

from __future__ import annotations

import re
from collections.abc import Iterable

DEFAULT_LANGUAGE = "en"

# (code, native name). Order is the order shown to people.
LANGUAGES: tuple[tuple[str, str], ...] = (
    ("en", "English"),
    ("fa", "فارسی"),
    ("de", "Deutsch"),
    ("tr", "Türkçe"),
)
SUPPORTED_LANGUAGES: tuple[str, ...] = tuple(code for code, _name in LANGUAGES)
RTL_LANGUAGES = frozenset({"fa"})

# Model field choices: the code is stored, the native name is shown.
LANGUAGE_CHOICES = LANGUAGES

_ACCEPT_LANGUAGE_ENTRY = re.compile(r"^\s*([A-Za-z]{1,8}(?:[-_][A-Za-z0-9]{1,8})*|\*)\s*(?:;\s*q\s*=\s*([0-9.]+))?\s*$")
_MAX_ACCEPT_LANGUAGE_ENTRIES = 32


def normalize_language(value: object) -> str | None:
    """Returns the supported language for a code such as ``fa-IR`` or ``de_AT``, else ``None``.

    Only the primary subtag is compared, so regional variants share a catalog.
    Anything that is not a short alphabetic tag is rejected.
    """
    if not isinstance(value, str):
        return None
    candidate = value.strip()
    if not candidate or len(candidate) > 35:
        return None
    primary = re.split(r"[-_]", candidate, maxsplit=1)[0].lower()
    return primary if primary in SUPPORTED_LANGUAGES else None


def is_supported_language(value: object) -> bool:
    return isinstance(value, str) and value in SUPPORTED_LANGUAGES


def is_rtl(language: str | None) -> bool:
    return language in RTL_LANGUAGES


def parse_accept_language(header: str | None) -> list[str]:
    """Supported languages from an ``Accept-Language`` header, best first.

    Entries with ``q=0`` are excluded, malformed entries are ignored and the
    header is bounded so a hostile value cannot cost more than a few entries.
    Ties keep the order in which the client listed them.
    """
    if not header or len(header) > 1024:
        return []
    weighted: list[tuple[float, int, str]] = []
    for position, raw in enumerate(header.split(",")[:_MAX_ACCEPT_LANGUAGE_ENTRIES]):
        match = _ACCEPT_LANGUAGE_ENTRY.match(raw)
        if not match:
            continue
        tag, quality = match.group(1), match.group(2)
        try:
            weight = 1.0 if quality is None else float(quality)
        except ValueError:
            continue
        if not 0 < weight <= 1:
            continue
        language = normalize_language(tag)
        if language:
            weighted.append((-weight, position, language))
    ordered: list[str] = []
    for _weight, _position, language in sorted(weighted):
        if language not in ordered:
            ordered.append(language)
    return ordered


def first_supported(candidates: Iterable[object]) -> str | None:
    for candidate in candidates:
        language = normalize_language(candidate)
        if language:
            return language
    return None
