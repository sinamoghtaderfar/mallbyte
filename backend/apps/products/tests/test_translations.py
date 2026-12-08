"""Product, category and brand translations: fallback, moderation, ownership and audit."""

from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.models import Seller, User
from apps.observability.models import AuditLog
from apps.products.models import Brand, BrandTranslation, Category, CategoryTranslation, Product, ProductTranslation


class ProductTranslationTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.category = Category.objects.create(name="Kitchen", slug="kitchen", original_language="en")
        cls.brand = Brand.objects.create(name="Acme", slug="acme", original_language="en")
        cls.seller = cls.make_seller("owner")
        cls.other_seller = cls.make_seller("other")
        cls.customer = User.objects.create_user(email="translation-customer@example.com", full_name="Customer")
        cls.admin = User.objects.create_superuser(
            email="translation-admin@example.com", full_name="Admin", password="TestPass123!",
        )

    def setUp(self):
        self.product = Product.objects.create(
            seller=self.seller, category=self.category, brand=self.brand, name="Teapot",
            description="A ceramic teapot.", price=100, sku="teapot-1",
            status=Product.StatusChoices.APPROVED, is_active=True, original_language="en",
        )

    @classmethod
    def make_seller(cls, suffix):
        user = User.objects.create_user(
            email=f"translation-seller-{suffix}@example.com", full_name=f"Seller {suffix}", is_seller=True,
        )
        Seller.objects.create(
            user=user, store_name=f"Translation Store {suffix}", store_slug=f"translation-store-{suffix}",
            business_email=f"translation-{suffix}@example.com", business_phone="123456789",
            status=Seller.StatusChoices.APPROVED,
        )
        return user

    def translation_url(self, language="de", product=None):
        return reverse("product-translation", kwargs={"pk": (product or self.product).pk, "language": language})

    def put_translation(self, user, language="de", **data):
        self.client.force_authenticate(user)
        payload = {"name": "Teekanne", "description": "Eine Teekanne aus Keramik.", **data}
        response = self.client.put(self.translation_url(language), payload, format="json")
        self.client.force_authenticate(None)
        return response

    def public_detail(self, language, **params):
        return self.client.get(
            reverse("product-detail", kwargs={"pk": self.product.pk}), params, HTTP_ACCEPT_LANGUAGE=language,
        )

    def test_draft_translations_stay_private_and_do_not_requeue_the_product(self):
        response = self.put_translation(self.seller, status="draft")
        self.assertEqual(response.status_code, 201, response.data)
        self.product.refresh_from_db()
        self.assertEqual(self.product.status, Product.StatusChoices.APPROVED)
        detail = self.public_detail("de")
        self.assertEqual(detail.data["name"], "Teapot")
        self.assertEqual(detail.data["content_language"], "en")

    def test_seller_publishing_requeues_the_product_like_any_other_edit(self):
        response = self.put_translation(self.seller, status="published")
        self.assertEqual(response.status_code, 201, response.data)
        self.product.refresh_from_db()
        self.assertEqual(self.product.status, Product.StatusChoices.PENDING)
        self.assertEqual(self.public_detail("de").status_code, 404)

        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post(reverse("product-approve", kwargs={"pk": self.product.pk})).status_code, 200)
        self.client.force_authenticate(None)

        german = self.public_detail("de")
        self.assertEqual(german.data["name"], "Teekanne")
        self.assertEqual(german.data["description"], "Eine Teekanne aus Keramik.")
        self.assertEqual(german.data["content_language"], "de")
        english = self.public_detail("en")
        self.assertEqual(english.data["name"], "Teapot")
        self.assertEqual(english.data["content_language"], "en")
        # Persian has no translation: the original text is shown and labelled as English.
        persian = self.public_detail("fa")
        self.assertEqual(persian.data["name"], "Teapot")
        self.assertEqual(persian.data["content_language"], "en")

    def test_product_admin_changes_are_moderation_and_do_not_requeue(self):
        response = self.put_translation(self.admin, status="published")
        self.assertEqual(response.status_code, 201, response.data)
        self.product.refresh_from_db()
        self.assertEqual(self.product.status, Product.StatusChoices.APPROVED)
        self.assertEqual(self.public_detail("de").data["name"], "Teekanne")

    def test_unpublishing_or_deleting_published_text_requeues_seller_products(self):
        ProductTranslation.objects.create(product=self.product, language="de", name="Teekanne",
                                          description="Text", status="published")
        self.client.force_authenticate(self.seller)
        response = self.client.delete(self.translation_url("de"))
        self.assertEqual(response.status_code, 204)
        self.product.refresh_from_db()
        self.assertEqual(self.product.status, Product.StatusChoices.PENDING)
        self.assertFalse(ProductTranslation.objects.filter(product=self.product).exists())

    def test_publishing_requires_every_field_the_original_has(self):
        response = self.put_translation(self.seller, status="published", description="")
        self.assertEqual(response.status_code, 400)
        self.assertIn("description", response.data)
        self.assertEqual(response.data["description"][0].code, "translation_incomplete")
        # The same text may be saved as a draft.
        self.assertEqual(self.put_translation(self.seller, status="draft", description="").status_code, 201)

    def test_original_language_and_unsupported_languages_are_rejected(self):
        response = self.put_translation(self.seller, language="en")
        self.assertEqual(response.status_code, 400)
        self.assertIn("language", response.data)
        self.client.force_authenticate(self.seller)
        for language in ("fr", "DE", "de-DE", "..%2f"):
            with self.subTest(language=language):
                url = f"/api/products/products/{self.product.pk}/translations/{language}/"
                self.assertEqual(self.client.put(url, {"name": "x"}, format="json").status_code, 404)

    def test_other_sellers_and_customers_cannot_see_or_change_translations(self):
        ProductTranslation.objects.create(product=self.product, language="de", name="Entwurf", status="draft")
        list_url = reverse("product-translations", kwargs={"pk": self.product.pk})
        for user in (self.other_seller, self.customer):
            with self.subTest(user=user.email):
                self.client.force_authenticate(user)
                self.assertEqual(self.client.get(list_url).status_code, 404)
                self.assertEqual(self.client.put(self.translation_url("fa"), {"name": "x"}, format="json").status_code, 404)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(list_url).status_code, 401)

    def test_overview_reports_original_published_draft_and_missing_languages(self):
        ProductTranslation.objects.create(product=self.product, language="de", name="Teekanne",
                                          description="Text", status="published")
        ProductTranslation.objects.create(product=self.product, language="fa", name="قوری", status="draft")
        self.client.force_authenticate(self.seller)
        response = self.client.get(reverse("product-translations", kwargs={"pk": self.product.pk}))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Cache-Control"], "private, no-store")
        states = {row["language"]: row["state"] for row in response.data["languages"]}
        self.assertEqual(states, {"en": "original", "de": "published", "fa": "draft", "tr": "missing"})
        self.assertEqual(response.data["original_language"], "en")

    def test_source_mode_and_seller_edits_never_return_translations(self):
        ProductTranslation.objects.create(product=self.product, language="de", name="Teekanne",
                                          description="Text", status="published")
        source = self.public_detail("de", content="source")
        self.assertEqual(source.data["name"], "Teapot")
        self.client.force_authenticate(self.seller)
        response = self.client.patch(
            reverse("product-detail", kwargs={"pk": self.product.pk}), {"price": 120},
            format="json", HTTP_ACCEPT_LANGUAGE="de",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["name"], "Teapot")
        mine = self.client.get(reverse("product-my-products"), HTTP_ACCEPT_LANGUAGE="de")
        self.assertEqual([item["name"] for item in mine.data["results"]], ["Teapot"])

    def test_original_language_cannot_take_a_language_that_has_a_translation(self):
        ProductTranslation.objects.create(product=self.product, language="de", name="Teekanne", status="draft")
        self.client.force_authenticate(self.seller)
        response = self.client.patch(
            reverse("product-detail", kwargs={"pk": self.product.pk}), {"original_language": "de"}, format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("original_language", response.data)

    def test_new_products_record_the_request_language_as_original(self):
        self.client.force_authenticate(self.seller)
        response = self.client.post(reverse("product-list"), {
            "name": "Çaydanlık", "description": "Seramik.", "price": 50, "sku": "caydanlik-1",
            "category": self.category.pk,
        }, format="json", HTTP_ACCEPT_LANGUAGE="tr")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(Product.objects.get(sku="caydanlik-1").original_language, "tr")

    def test_changes_are_audited_without_translated_text(self):
        self.put_translation(self.seller, status="draft")
        self.put_translation(self.seller, status="published")
        logs = list(AuditLog.objects.filter(object_type="products.product.translation", object_id=str(self.product.pk))
                    .order_by("created_at").values("action", "metadata", "description"))
        self.assertEqual([log["action"] for log in logs], ["create", "update"])
        self.assertEqual(logs[1]["metadata"], {"language": "de", "status_before": "draft", "status_after": "published"})
        self.assertNotIn("Teekanne", str(logs))

    def test_catalog_list_translations_cost_a_constant_number_of_queries(self):
        def count_queries():
            with CaptureQueriesContext(connection) as context:
                response = self.client.get(reverse("product-list"), HTTP_ACCEPT_LANGUAGE="de")
            self.assertEqual(response.status_code, 200)
            return len(context.captured_queries), response

        baseline, _response = count_queries()
        for index in range(5):
            product = Product.objects.create(
                seller=self.seller, category=self.category, brand=self.brand, name=f"Cup {index}",
                description="Cup", price=10, sku=f"cup-{index}", status="approved", is_active=True,
            )
            ProductTranslation.objects.create(product=product, language="de", name=f"Tasse {index}",
                                              description="Tasse", status="published")
        CategoryTranslation.objects.create(category=self.category, language="de", name="Küche", status="published")
        BrandTranslation.objects.create(brand=self.brand, language="de", description="Marke", status="published")
        queries, response = count_queries()
        self.assertEqual(queries, baseline)
        names = {item["name"] for item in response.data["results"]}
        self.assertIn("Tasse 3", names)
        self.assertEqual({item["category_name"] for item in response.data["results"]}, {"Küche"})
        # An empty optional brand name falls back to the original name.
        self.assertEqual({item["brand_name"] for item in response.data["results"]}, {"Acme"})


class CategoryAndBrandTranslationTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser(
            email="category-translation-admin@example.com", full_name="Admin", password="TestPass123!",
        )
        cls.customer = User.objects.create_user(email="category-translation-customer@example.com", full_name="Customer")
        cls.category = Category.objects.create(name="Garden", slug="garden", original_language="en")
        cls.brand = Brand.objects.create(name="Sunny", slug="sunny", description="Outdoor", original_language="en")

    def test_admins_translate_categories_and_the_public_tree_is_localized(self):
        self.client.force_authenticate(self.admin)
        url = reverse("category-translation", kwargs={"pk": self.category.pk, "language": "fa"})
        response = self.client.put(url, {"name": "باغ", "status": "published"}, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.client.force_authenticate(None)
        public = self.client.get(reverse("category-list"), HTTP_ACCEPT_LANGUAGE="fa")
        garden = next(item for item in public.data["results"] if item["id"] == self.category.pk)
        self.assertEqual(garden["name"], "باغ")
        self.assertEqual(garden["content_language"], "fa")

    def test_category_management_lists_return_original_text(self):
        CategoryTranslation.objects.create(category=self.category, language="de", name="Garten", status="published")
        self.client.force_authenticate(self.admin)
        response = self.client.get(reverse("category-manage"), HTTP_ACCEPT_LANGUAGE="de")
        self.assertEqual(response.status_code, 200)
        self.assertIn("Garden", {item["name"] for item in response.data["results"]})

    def test_brand_names_are_optional_but_descriptions_are_required_to_publish(self):
        self.client.force_authenticate(self.admin)
        url = reverse("brand-translation", kwargs={"pk": self.brand.pk, "language": "tr"})
        self.assertEqual(self.client.put(url, {"status": "published"}, format="json").status_code, 400)
        response = self.client.put(url, {"description": "Açık hava", "status": "published"}, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        public = self.client.get(reverse("brand-detail", kwargs={"pk": self.brand.pk}), HTTP_ACCEPT_LANGUAGE="tr")
        self.assertEqual((public.data["name"], public.data["description"]), ("Sunny", "Açık hava"))

    def test_customers_cannot_manage_category_or_brand_translations(self):
        self.client.force_authenticate(self.customer)
        for name, pk in (("category-translations", self.category.pk), ("brand-translations", self.brand.pk)):
            with self.subTest(route=name):
                self.assertEqual(self.client.get(reverse(name, kwargs={"pk": pk})).status_code, 403)
