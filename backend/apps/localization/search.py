"""Language-aware text folding for catalog search.

Both the stored text (in SQL) and the search term (in Python) are folded with
the same rules, so a search matches regardless of how the text was typed:

- Persian and Arabic: Arabic yeh and kaf become Persian ی and ک, alef, heh and
  waw variants are unified, diacritics, tatweel and the zero-width non-joiner
  are removed;
- Persian (۰-۹) and Arabic-Indic (٠-٩) digits become ASCII digits;
- Turkish: İ, I and ı all fold to i (the dotted/dotless distinction is the most
  common reason Turkish searches miss), ç ş ğ fold to c s g;
- German: ä ö ü fold to a o u and ß to ss;
- everything is lower-cased.

The SQL expression only uses ``translate``, ``lower`` and ``replace``, which
are immutable, so it can back expression indexes and the stored
``description_folded`` columns (see migration
``products.0014_catalog_search_indexes``). Changing the folding rules needs a
new migration that recreates those indexes and columns.
"""

from __future__ import annotations

from django.db.models import CharField, Func, Value

# Character-for-character replacements. Uppercase forms are listed explicitly so the
# result never depends on the database's case-mapping rules for special letters.
_PAIRS = (
    # Arabic and Persian letter variants
    ("ي", "ی"), ("ى", "ی"), ("ئ", "ی"), ("ك", "ک"), ("أ", "ا"), ("إ", "ا"), ("آ", "ا"), ("ٱ", "ا"),
    ("ة", "ه"), ("ۀ", "ه"), ("ؤ", "و"),
    # Persian and Arabic-Indic digits
    *zip("۰۱۲۳۴۵۶۷۸۹", "0123456789"),
    *zip("٠١٢٣٤٥٦٧٨٩", "0123456789"),
    # Turkish
    ("İ", "i"), ("I", "i"), ("ı", "i"), ("Ç", "c"), ("ç", "c"), ("Ş", "s"), ("ş", "s"), ("Ğ", "g"), ("ğ", "g"),
    # German and other common Latin diacritics
    ("Ä", "a"), ("ä", "a"), ("Ö", "o"), ("ö", "o"), ("Ü", "u"), ("ü", "u"), ("ẞ", "ß"),
    ("Â", "a"), ("â", "a"), ("Î", "i"), ("î", "i"), ("Û", "u"), ("û", "u"),
    ("É", "e"), ("é", "e"), ("È", "e"), ("è", "e"), ("Ê", "e"), ("ê", "e"),
    ("Á", "a"), ("á", "a"), ("À", "a"), ("à", "a"), ("Ó", "o"), ("ó", "o"), ("Ú", "u"), ("ú", "u"),
    ("Í", "i"), ("í", "i"), ("Ñ", "n"), ("ñ", "n"),
)
# Removed entirely: Arabic diacritics, tatweel, zero-width non-joiner/joiner, combining dot above.
_DELETED = "\u064b\u064c\u064d\u064e\u064f\u0650\u0651\u0652\u0670\u0640\u200c\u200d\u0307"

TRANSLATE_FROM = "".join(source for source, _target in _PAIRS) + _DELETED
TRANSLATE_TO = "".join(target for _source, target in _PAIRS)
_TABLE = str.maketrans(
    {source: target for source, target in _PAIRS} | {character: None for character in _DELETED},
)
_MAX_TERM_LENGTH = 200


def fold_search_text(value: str | None) -> str:
    """Python twin of :class:`SearchFold`. Also trims and collapses whitespace."""
    if not value:
        return ""
    folded = value.translate(_TABLE).lower().replace("ß", "ss").replace("ẞ", "ss")
    return " ".join(folded.split())[:_MAX_TERM_LENGTH]


class SearchFold(Func):
    """``replace(lower(translate(expr, from, to)), 'ß', 'ss')``."""

    output_field = CharField()

    def __init__(self, expression, **extra):
        translated = Func(expression, Value(TRANSLATE_FROM), Value(TRANSLATE_TO), function="translate")
        lowered = Func(translated, function="lower")
        super().__init__(lowered, Value("ß"), Value("ss"), function="replace", **extra)
