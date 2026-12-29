import importlib

from django.db import connection
from django.db.models import Value
from django.test import SimpleTestCase, TestCase
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.models import Seller, User
from apps.localization.search import TRANSLATE_FROM, TRANSLATE_TO, SearchFold, fold_search_text
from apps.products.models import Brand, Category, Product, ProductTranslation


class FoldSearchTextTests(SimpleTestCase):
    def test_persian_and_arabic_variants_fold_together(self):
        self.assertEqual(fold_search_text("كتاب عربي"), fold_search_text("کتاب عربی"))
        self.assertEqual(fold_search_text("می\u200cفروشیم"), "میفروشیم")
        self.assertEqual(fold_search_text("مُحَمَّد"), "محمد")
        self.assertEqual(fold_search_text("آب"), fold_search_text("اب"))

    def test_digits_fold_to_ascii(self):
        self.assertEqual(fold_search_text("۱۲۳ ٤٥٦"), "123 456")

    def test_turkish_dotted_and_dotless_i_fold_together(self):
        for value in ("İstanbul", "istanbul", "ISTANBUL", "ıstanbul"):
            with self.subTest(value=value):
                self.assertEqual(fold_search_text(value), "istanbul")
        self.assertEqual(fold_search_text("Çay Şeker Dağ"), "cay seker dag")

    def test_german_umlauts_and_sharp_s(self):
        self.assertEqual(fold_search_text("Straße"), "strasse")
        self.assertEqual(fold_search_text("GROẞ"), "gross")
        self.assertEqual(fold_search_text("Müller Öl Äpfel"), "muller ol apfel")

    def test_whitespace_is_collapsed_and_long_terms_are_bounded(self):
        self.assertEqual(fold_search_text("  red \t shirt "), "red shirt")
        self.assertEqual(len(fold_search_text("a" * 1000)), 200)
        self.assertEqual(fold_search_text(None), "")

    def test_index_migration_freezes_the_same_folding_rules(self):
        migration = importlib.import_module("apps.products.migrations.0014_catalog_search_indexes")
        self.assertEqual((migration.TRANSLATE_FROM, migration.TRANSLATE_TO), (TRANSLATE_FROM, TRANSLATE_TO))


class SearchFoldDatabaseTests(TestCase):
    def test_sql_folding_matches_python_folding(self):
        Category.objects.create(name="fold", slug="fold")
        samples = ["İstanbul Çay", "كتاب عربي ۱۲۳", "Straße Müller", "می\u200cفروشیم", "ÜBER ẞ"]
        for sample in samples:
            with self.subTest(sample=sample):
                folded = Category.objects.annotate(folded=SearchFold(Value(sample))).values_list("folded", flat=True)
                self.assertEqual(folded.first(), fold_search_text(sample))


class MultilingualCatalogSearchTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        seller = User.objects.create_user(email="search-seller@example.com", full_name="Seller", is_seller=True)
        Seller.objects.create(
            user=seller, store_name="Search Store", store_slug="search-store", business_email="s@example.com",
            business_phone="123456789", status=Seller.StatusChoices.APPROVED,
        )
        category = Category.objects.create(name="Search", slug="search")
        brand = Brand.objects.create(name="Kayseri Bakır", slug="kayseri")

        def product(name, sku, description="", **extra):
            return Product.objects.create(seller=seller, category=category, name=name, sku=sku, price=10,
                                          description=description or name, status="approved", is_active=True, **extra)

        cls.persian = product("کتاب آشپزی", "fa-book")
        cls.turkish = product("İstanbul Çayı", "tr-tea")
        cls.german = product("Straßenkarte", "de-map")
        cls.copper = product("Cezve", "tr-cezve", brand=brand)
        cls.translated = product("Teapot", "en-teapot", original_language="en")
        ProductTranslation.objects.create(product=cls.translated, language="de", name="Teekanne",
                                          description="Keramik", status="published")
        ProductTranslation.objects.create(product=cls.translated, language="fa", name="قوری مخفی",
                                          description="پیش\u200cنویس", status="draft")

    def search(self, term, language="en"):
        response = self.client.get(reverse("product-list"), {"search": term}, HTTP_ACCEPT_LANGUAGE=language)
        self.assertEqual(response.status_code, 200)
        return {item["id"] for item in response.data["results"]}

    def test_arabic_keyboard_letters_find_persian_text(self):
        self.assertEqual(self.search("كتاب"), {self.persian.pk})

    def test_turkish_casing_variants_find_the_same_product(self):
        for term in ("istanbul", "ISTANBUL", "İSTANBUL", "cayi"):
            with self.subTest(term=term):
                self.assertEqual(self.search(term), {self.turkish.pk})

    def test_sharp_s_and_ss_are_equivalent(self):
        self.assertEqual(self.search("strassenkarte"), {self.german.pk})

    def test_brand_names_are_searched_with_folding(self):
        self.assertEqual(self.search("bakir"), {self.copper.pk})

    def test_published_translations_are_searchable_in_every_language(self):
        self.assertEqual(self.search("teekanne", "de"), {self.translated.pk})
        self.assertEqual(self.search("teekanne", "en"), {self.translated.pk})

    def test_draft_translations_are_never_searchable(self):
        self.assertEqual(self.search("مخفی", "fa"), set())

    def test_terms_that_fold_to_nothing_return_the_unfiltered_catalog(self):
        self.assertEqual(len(self.search("\u200c")), 5)

    def test_request_does_not_refold_candidates_or_parse_each_name(self):
        with CaptureQueriesContext(connection) as queries:
            self.assertEqual(self.search("tea"), {self.turkish.pk, self.translated.pk})
        sql = " ".join(query["sql"] for query in queries).lower()
        self.assertNotIn("translate(", sql)
        self.assertNotIn("to_tsvector(", sql)
        self.assertIn("ts_rank(", sql)
        # One match per count/page query. Ranking joins the unique published
        # row rather than looking it up in a per-product subquery.
        ranking = [q["sql"].lower() for q in queries if "ts_rank(" in q["sql"].lower()]
        self.assertEqual(len(ranking), 1)
        self.assertEqual(ranking[0].replace("::text", "").count('"sku_folded" like'), 1)
        self.assertIn('left outer join "products_producttranslation"', ranking[0])

    def test_bulk_edits_refresh_matches_and_relevance(self):
        self.turkish.name = "Öl Çay"
        self.turkish.sku = "Yeni-۱۲۳"
        Product.objects.bulk_update([self.turkish], ["name", "sku"])
        self.assertEqual(self.search("istanbul"), {self.turkish.pk})  # original description
        self.assertEqual(self.search("yeni-123"), {self.turkish.pk})
        Product.objects.filter(pk=self.turkish.pk).update(description="Example")
        self.assertEqual(self.search("istanbul"), set())
        self.assertEqual(self.search("ol cay"), {self.turkish.pk})
        Brand.objects.filter(pk=self.copper.brand_id).update(name="Große Marke")
        self.assertEqual(self.search("bakir"), set())
        self.assertEqual(self.search("grosse"), {self.copper.pk})
        ProductTranslation.objects.filter(product=self.translated, language="de").update(
            name="Neue Straße", description="Neu",
        )
        self.assertEqual(self.search("teekanne"), set())
        self.assertEqual(self.search("neue strasse", "tr"), {self.translated.pk})
        ProductTranslation.objects.filter(product=self.translated, language="de").update(status="draft")
        self.assertEqual(self.search("neue strasse", "de"), set())

    def test_only_active_published_translation_contributes_to_rank(self):
        Product.objects.filter(pk=self.german.pk).update(description="Teekanne", created_at=self.translated.created_at)
        # Make the translated product older so only the German ranking can lift it.
        Product.objects.filter(pk=self.translated.pk).update(created_at=self.persian.created_at)

        def ordered(language):
            result = self.client.get(reverse("product-list"), {"search": "teekanne"}, HTTP_ACCEPT_LANGUAGE=language)
            self.assertEqual(result.data["count"], 2)
            return [item["id"] for item in result.data["results"]]

        self.assertEqual(ordered("de"), [self.translated.pk, self.german.pk])
        self.assertEqual(ordered("en"), [self.german.pk, self.translated.pk])
