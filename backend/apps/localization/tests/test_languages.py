from django.test import SimpleTestCase

from apps.localization.languages import (
    DEFAULT_LANGUAGE,
    SUPPORTED_LANGUAGES,
    is_rtl,
    normalize_language,
    parse_accept_language,
)


class LanguageRegistryTests(SimpleTestCase):
    def test_registry_matches_the_frontend_locales(self):
        self.assertEqual(SUPPORTED_LANGUAGES, ("en", "fa", "de", "tr"))
        self.assertEqual(DEFAULT_LANGUAGE, "en")

    def test_only_persian_is_right_to_left(self):
        self.assertEqual([code for code in SUPPORTED_LANGUAGES if is_rtl(code)], ["fa"])

    def test_normalize_accepts_regional_variants_only_for_supported_languages(self):
        cases = {
            "fa": "fa", "fa-IR": "fa", "de_AT": "de", "TR-tr": "tr", "en-GB": "en",
            "fr": None, "": None, "  ": None, None: None, 42: None,
            "../etc/passwd": None, "fa;DROP": None, "x" * 50: None,
        }
        for value, expected in cases.items():
            with self.subTest(value=value):
                self.assertEqual(normalize_language(value), expected)


class AcceptLanguageTests(SimpleTestCase):
    def test_orders_by_quality_and_keeps_client_order_for_ties(self):
        self.assertEqual(parse_accept_language("de-DE,de;q=0.9,fa;q=0.9,en;q=0.5"), ["de", "fa", "en"])

    def test_skips_unsupported_zero_quality_and_malformed_entries(self):
        self.assertEqual(parse_accept_language("fr-FR, tr;q=0, <script>, de;q=abc, fa;q=0.2"), ["fa"])

    def test_wildcard_and_empty_headers_select_nothing(self):
        for header in ("*", "", None, "fr, es"):
            with self.subTest(header=header):
                self.assertEqual(parse_accept_language(header), [])

    def test_oversized_headers_are_ignored(self):
        self.assertEqual(parse_accept_language("fa," * 600), [])
