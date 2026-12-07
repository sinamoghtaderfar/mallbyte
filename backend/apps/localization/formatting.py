"""Server-side text formatting that matches the frontend's locale conventions.

Only presentation changes here: amounts, codes and identifiers stay exactly as
stored, and no currency is ever converted.
"""

from __future__ import annotations

from .languages import is_rtl

# Persian (extended Arabic-Indic) digits, as the frontend renders them for ``fa``.
_PERSIAN_DIGITS = str.maketrans("0123456789", "\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9")


def localize_digits(value, language: str) -> str:
    """``value`` as text, with Persian digits for ``fa``. Never use it on codes people type."""
    text = str(value)
    return text.translate(_PERSIAN_DIGITS) if language == "fa" else text


def isolate(value, language: str) -> str:
    """Wrap left-to-right values (dates, codes, addresses) so right-to-left text keeps their order."""
    return f"\u2068{value}\u2069" if is_rtl(language) else str(value)


def text_direction(language: str) -> str:
    return "rtl" if is_rtl(language) else "ltr"
