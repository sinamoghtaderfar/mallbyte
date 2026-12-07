"""Account, notification and review API messages follow Accept-Language and stay English by default."""

from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.models import User

ZWNJ = "\N{ZERO WIDTH NON-JOINER}"


def persian(text):
    """Persian test strings write the half-space (U+200C) as "~" to keep it visible."""
    return text.replace("~", ZWNJ)


def language_headers(language):
    return {"HTTP_ACCEPT_LANGUAGE": language} if language else {}


class LocalizedAccountMessageTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.customer = User(email="localized-customer@example.com", full_name="Customer", email_verified=True)
        cls.customer.set_password("OldPass123!")
        cls.customer.save()
        cls.staff = User(email="localized-staff@example.com", full_name="Staff", is_staff=True, email_verified=True)
        cls.staff.set_password("StaffPass123!")
        cls.staff.save()

    def setUp(self):
        cache.clear()

    def test_serializer_validation_error_follows_accept_language(self):
        self.client.force_authenticate(self.customer)
        payload = {"old_password": "OldPass123!", "new_password": "NewPass456!x", "confirm_password": "Different789!x"}
        expected = {
            None: "Passwords don't match",
            "fa": "رمزهای عبور یکسان نیستند",
            "de": "Die Passwörter stimmen nicht überein",
        }
        for language, message in expected.items():
            with self.subTest(language=language):
                response = self.client.post(reverse("change_password"), payload, format="json", **language_headers(language))
                self.assertEqual(response.status_code, 400, response.data)
                self.assertEqual(response.data["new_password"], [message])
                self.assertEqual(response.data["new_password"][0].code, "invalid")

    def test_field_validation_error_follows_accept_language(self):
        expected = {
            None: "Code must be 6 digits",
            "fa": "کد باید ۶ رقمی باشد",
            "de": "Der Code muss aus 6 Ziffern bestehen",
        }
        for language, message in expected.items():
            with self.subTest(language=language):
                response = self.client.post(
                    reverse("otp_verify"), {"email": "nobody@example.com", "code": "12"}, format="json",
                    **language_headers(language),
                )
                self.assertEqual(response.status_code, 400, response.data)
                self.assertEqual(response.data["code"], [message])

    def test_error_body_from_model_follows_accept_language(self):
        expected = {
            None: "Invalid OTP code",
            "fa": "کد تأیید نامعتبر است",
            "de": "Ungültiger Bestätigungscode",
        }
        for language, message in expected.items():
            with self.subTest(language=language):
                response = self.client.post(
                    reverse("otp_verify"), {"email": "nobody@example.com", "code": "123456"}, format="json",
                    **language_headers(language),
                )
                self.assertEqual(response.status_code, 400, response.data)
                self.assertEqual(response.data, {"error": message})

    def test_permission_detail_follows_accept_language(self):
        self.client.force_authenticate(self.staff)
        expected = {
            None: "Privileged accounts require independent administrative review.",
            "fa": persian("حساب~های دارای دسترسی ویژه به بررسی مستقل مدیریتی نیاز دارند."),
            "de": "Privilegierte Konten erfordern eine unabhängige administrative Prüfung.",
        }
        for language, message in expected.items():
            with self.subTest(language=language):
                response = self.client.delete(
                    reverse("delete_account"), {"confirm": True}, format="json", **language_headers(language),
                )
                self.assertEqual(response.status_code, 403, response.data)
                self.assertEqual(response.data, {"detail": message})
        self.staff.refresh_from_db()
        self.assertFalse(self.staff.is_deleted)

    def test_success_message_follows_accept_language(self):
        self.client.force_authenticate(self.customer)
        payload = {"old_password": "OldPass123!", "new_password": "NewPass456!x", "confirm_password": "NewPass456!x"}
        response = self.client.post(reverse("change_password"), payload, format="json", HTTP_ACCEPT_LANGUAGE="tr")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data, {"message": "Şifre başarıyla değiştirildi"})
        self.assertEqual(response["Content-Language"], "tr")

    def test_placeholder_keeps_interpolated_data_untranslated(self):
        admin = User.objects.create_superuser(
            email="localized-admin@example.com", full_name="Admin", password="AdminPass123!",
        )
        self.client.force_authenticate(admin)
        expected = {
            None: "Users with IDs [987654] do not exist",
            "fa": persian("کاربرانی با شناسه~های [987654] وجود ندارند"),
            "de": "Benutzer mit den IDs [987654] existieren nicht",
        }
        for language, message in expected.items():
            with self.subTest(language=language):
                response = self.client.post(
                    "/api/rbac/bulk-assign/", {"user_ids": [987654], "role_ids": [987654]}, format="json",
                    **language_headers(language),
                )
                self.assertEqual(response.status_code, 400, response.data)
                self.assertEqual(response.data["user_ids"], [message])

    def test_other_apps_follow_accept_language(self):
        reviews = {
            None: "product query parameter is required.",
            "fa": persian("پارامتر جست~وجوی product الزامی است."),
            "de": "Der Abfrageparameter product ist erforderlich.",
        }
        for language, message in reviews.items():
            with self.subTest(app="reviews", language=language):
                response = self.client.get("/api/reviews/product-reviews/summary/", **language_headers(language))
                self.assertEqual(response.status_code, 400, response.data)
                self.assertEqual(response.data, {"detail": message})

        self.client.force_authenticate(self.customer)
        notifications = {
            None: "ids cannot be empty.",
            "fa": persian("فهرست ids نمی~تواند خالی باشد."),
            "de": "ids darf nicht leer sein.",
        }
        for language, message in notifications.items():
            with self.subTest(app="notifications", language=language):
                response = self.client.post(
                    "/api/notifications/mark-selected-read/", {"ids": []}, format="json", **language_headers(language),
                )
                self.assertEqual(response.status_code, 400, response.data)
                self.assertEqual(response.data, {"detail": message})
