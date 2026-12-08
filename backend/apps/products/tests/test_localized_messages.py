"""API messages follow the request language (Accept-Language) and stay English by default."""

from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.models import Seller, User
from apps.products.models import Category, Product

ZWNJ = "\N{ZERO WIDTH NON-JOINER}"


def persian(text):
    """Persian test strings write the half-space (U+200C) as "~" to keep it visible."""
    return text.replace("~", ZWNJ)


class LocalizedApiMessageTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser(
            email="messages-admin@example.com", full_name="Admin", password="TestPass123!",
        )
        cls.customer = User.objects.create_user(email="messages-customer@example.com", full_name="Customer")
        cls.seller = User.objects.create_user(
            email="messages-seller@example.com", full_name="Seller", is_seller=True,
        )
        Seller.objects.create(
            user=cls.seller, store_name="Messages Store", store_slug="messages-store",
            business_email="messages-store@example.com", business_phone="123456789",
            status=Seller.StatusChoices.APPROVED,
        )
        cls.category = Category.objects.create(name="Kitchen", slug="kitchen", original_language="en")

    def test_validation_error_follows_accept_language(self):
        self.client.force_authenticate(self.admin)
        url = reverse("category-detail", kwargs={"pk": self.category.pk})
        expected = {
            None: "Category hierarchy cannot contain a cycle.",
            "fa": persian("ساختار دسته~بندی~ها نمی~تواند حلقه داشته باشد."),
            "de": "Die Kategoriehierarchie darf keinen Zyklus enthalten.",
        }
        for language, message in expected.items():
            with self.subTest(language=language):
                headers = {"HTTP_ACCEPT_LANGUAGE": language} if language else {}
                response = self.client.patch(url, {"parent": self.category.pk}, format="json", **headers)
                self.assertEqual(response.status_code, 400, response.data)
                self.assertEqual(response.data["parent"], [message])
                self.assertEqual(response.data["parent"][0].code, "invalid")

    def test_permission_detail_follows_accept_language(self):
        self.client.force_authenticate(self.customer)
        url = reverse("category-translations", kwargs={"pk": self.category.pk})
        expected = {
            None: "You do not have permission to manage categories.",
            "fa": persian("مجوز دسترسی برای مدیریت دسته~بندی~ها را ندارید."),
            "de": "Sie haben keine Berechtigung, Kategorien zu verwalten.",
        }
        for language, message in expected.items():
            with self.subTest(language=language):
                headers = {"HTTP_ACCEPT_LANGUAGE": language} if language else {}
                response = self.client.get(url, **headers)
                self.assertEqual(response.status_code, 403)
                self.assertEqual(response.data["detail"], message)
                self.assertEqual(response.data["detail"].code, "permission_denied")

    def test_error_and_message_bodies_follow_accept_language(self):
        compare = reverse("product-compare")
        errors = {
            None: "Provide 1 to 20 distinct positive product IDs.",
            "fa": "بین ۱ تا ۲۰ شناسه محصول مثبت و غیرتکراری وارد کنید.",
            "de": "Geben Sie 1 bis 20 verschiedene positive Produkt-IDs an.",
        }
        for language, message in errors.items():
            with self.subTest(language=language):
                headers = {"HTTP_ACCEPT_LANGUAGE": language} if language else {}
                response = self.client.get(compare, {"ids": "not-a-number"}, **headers)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.data, {"error": message})

        self.client.force_authenticate(self.admin)
        messages = {
            "de": "Produkt erfolgreich genehmigt",
            "fa": "محصول با موفقیت تأیید شد",
            None: "Product approved successfully",
        }
        for language, message in messages.items():
            with self.subTest(language=language):
                product = Product.objects.create(
                    seller=self.seller, category=self.category, name=f"Kettle {language}",
                    price=100, sku=f"kettle-{language}", status=Product.StatusChoices.PENDING,
                    original_language="en",
                )
                headers = {"HTTP_ACCEPT_LANGUAGE": language} if language else {}
                response = self.client.post(reverse("product-approve", kwargs={"pk": product.pk}), **headers)
                self.assertEqual(response.status_code, 200, response.data)
                self.assertEqual(response.data, {"message": message})

    def test_interpolated_values_are_kept_untranslated(self):
        self.client.force_authenticate(self.admin)
        product = Product.objects.create(
            seller=self.seller, category=self.category, name="Kettle", price=100, sku="kettle-reject",
            status=Product.StatusChoices.PENDING, original_language="en",
        )
        response = self.client.post(
            reverse("product-reject", kwargs={"pk": product.pk}), {"reason": "Blurry photos"},
            format="json", HTTP_ACCEPT_LANGUAGE="de",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data, {"message": "Produkt abgelehnt. Grund: Blurry photos"})
