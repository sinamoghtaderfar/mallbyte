"""CMS translations follow the editorial workflow and never expose drafts."""

from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.models import Seller, User
from apps.accounts.translation_models import SellerTranslation
from apps.content.models import ContentPage, ContentPageTranslation, FAQCategory, FAQItem, FAQItemTranslation
from apps.rbac.models import Role
from apps.rbac.utils import assign_role


class CMSTranslationTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.editor = User.objects.create_user(email="tr-editor@example.com", full_name="Editor")
        cls.publisher = User.objects.create_user(email="tr-publisher@example.com", full_name="Publisher")
        cls.manager = User.objects.create_user(email="tr-manager@example.com", full_name="Manager")
        cls.viewer = User.objects.create_user(email="tr-viewer@example.com", full_name="Viewer")
        cls.customer = User.objects.create_user(email="tr-customer@example.com", full_name="Customer")
        for user, role in ((cls.editor, "content_editor"), (cls.publisher, "content_publisher"),
                           (cls.manager, "content_manager"), (cls.viewer, "content_viewer")):
            assign_role(user, Role.objects.get(name=role))
        cls.page = ContentPage.objects.create(
            title="About us", slug="about-us", content="We sell tea.", status="published", original_language="en",
        )

    def url(self, language="fa", page=None):
        return reverse("content-page-translation", kwargs={"pk": (page or self.page).pk, "language": language})

    def put(self, user, language="fa", **data):
        self.client.force_authenticate(user)
        response = self.client.put(self.url(language), data, format="json")
        self.client.force_authenticate(None)
        return response

    def public_page(self, language, **params):
        return self.client.get(reverse("content-page-detail", args=[self.page.slug]), params,
                               HTTP_ACCEPT_LANGUAGE=language)

    def test_editor_drafts_and_publisher_publishes(self):
        draft = self.put(self.editor, title="درباره ما", content="ما چای می\u200cفروشیم.")
        self.assertEqual(draft.status_code, 201, draft.data)
        self.assertEqual(draft.data["status"], "draft")
        self.assertEqual(self.public_page("fa").data["title"], "About us")

        self.assertEqual(self.put(self.editor, status="published").status_code, 403)
        published = self.put(self.publisher, status="published")
        self.assertEqual(published.status_code, 200, published.data)
        self.assertIsNotNone(published.data["published_at"])

        page = self.public_page("fa")
        self.assertEqual(page.data["title"], "درباره ما")
        self.assertEqual(page.data["content"], "ما چای می\u200cفروشیم.")
        self.assertEqual(page.data["content_language"], "fa")
        self.assertEqual(self.public_page("de").data["title"], "About us")

    def test_changing_published_text_requires_edit_and_publish(self):
        ContentPageTranslation.objects.create(page=self.page, language="de", title="Über uns",
                                              content="Wir verkaufen Tee.", status="published")
        self.assertEqual(self.put(self.editor, language="de", title="Über uns!").status_code, 403)
        self.assertEqual(self.put(self.publisher, language="de", title="Über uns!").status_code, 403)
        response = self.put(self.manager, language="de", title="Über uns!")
        self.assertEqual(response.status_code, 200, response.data)

    def test_viewers_read_and_customers_are_refused(self):
        list_url = reverse("content-page-translations", kwargs={"pk": self.page.pk})
        self.client.force_authenticate(self.viewer)
        self.assertEqual(self.client.get(list_url).status_code, 200)
        self.assertEqual(self.client.put(self.url(), {"title": "x"}, format="json").status_code, 403)
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.get(list_url).status_code, 403)

    def test_translated_bodies_get_the_same_plain_text_validation(self):
        response = self.put(self.editor, title="Hallo", content="<script>alert(1)</script>", language="de")
        self.assertEqual(response.status_code, 400)
        self.assertIn("content", response.data)

    def test_cms_editors_load_original_text_with_source_mode(self):
        ContentPageTranslation.objects.create(page=self.page, language="de", title="Über uns",
                                              content="Wir verkaufen Tee.", status="published")
        self.assertEqual(self.public_page("de", content="source").data["title"], "About us")

    def test_faq_answers_are_localized_inside_categories(self):
        category = FAQCategory.objects.create(name="Shipping", slug="shipping", original_language="en")
        item = FAQItem.objects.create(category=category, question="How long?", answer="Two days.",
                                      original_language="en")
        FAQItemTranslation.objects.create(item=item, language="tr", question="Ne kadar sürer?",
                                          answer="İki gün.", status="published")
        response = self.client.get(reverse("faq-category-list"), HTTP_ACCEPT_LANGUAGE="tr")
        items = response.data["results"][0]["items"] if "results" in response.data else response.data[0]["items"]
        self.assertEqual(items[0]["question"], "Ne kadar sürer?")
        self.assertEqual(items[0]["content_language"], "tr")


class SellerStoreTranslationTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.seller_user = User.objects.create_user(email="store-tr@example.com", full_name="Store", is_seller=True)
        cls.seller = Seller.objects.create(
            user=cls.seller_user, store_name="Tea Store", store_slug="tea-store", description="Fine tea.",
            business_email="tea@example.com", business_phone="123456789", status=Seller.StatusChoices.APPROVED,
            original_language="en",
        )
        cls.pending_user = User.objects.create_user(email="store-pending@example.com", full_name="Pending")
        Seller.objects.create(
            user=cls.pending_user, store_name="Pending Store", store_slug="pending-store",
            business_email="pending@example.com", business_phone="123456789",
        )

    def test_verified_sellers_translate_their_own_store_description(self):
        self.client.force_authenticate(self.seller_user)
        url = reverse("seller_store_translation", kwargs={"language": "de"})
        response = self.client.put(url, {"description": "Feiner Tee.", "status": "published"}, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertTrue(SellerTranslation.objects.filter(seller=self.seller, language="de", status="published").exists())
        overview = self.client.get(reverse("seller_store_translations"))
        self.assertEqual({row["language"]: row["state"] for row in overview.data["languages"]},
                         {"en": "original", "de": "published", "fa": "missing", "tr": "missing"})

    def test_unverified_and_anonymous_users_are_refused(self):
        url = reverse("seller_store_translations")
        self.assertEqual(self.client.get(url).status_code, 401)
        self.client.force_authenticate(self.pending_user)
        self.assertEqual(self.client.get(url).status_code, 403)
