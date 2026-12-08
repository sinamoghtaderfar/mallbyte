from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.auth_tokens import issue_user_tokens
from apps.accounts.models import Profile, User


class RequestLanguageTests(APITestCase):
    """The API answers in the route locale the web app sends, never in a guessed language."""

    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(
            email="language-user@example.com", full_name="Language User", email_verified=True,
        )

    def get_categories(self, **extra):
        return self.client.get(reverse("category-list"), **extra)

    def test_defaults_to_english_and_varies_on_accept_language(self):
        response = self.get_categories()
        self.assertEqual(response["Content-Language"], "en")
        self.assertIn("Accept-Language", response["Vary"])

    def test_accept_language_selects_the_best_supported_language(self):
        response = self.get_categories(HTTP_ACCEPT_LANGUAGE="fr-FR,fa-IR;q=0.8,de;q=0.5")
        self.assertEqual(response["Content-Language"], "fa")

    def test_lang_parameter_overrides_the_header_and_invalid_values_are_ignored(self):
        url = reverse("category-list")
        self.assertEqual(self.client.get(url, {"lang": "tr"}, HTTP_ACCEPT_LANGUAGE="de")["Content-Language"], "tr")
        self.assertEqual(self.client.get(url, {"lang": "xx"}, HTTP_ACCEPT_LANGUAGE="de")["Content-Language"], "de")
        self.assertEqual(self.client.get(url, {"lang": "<b>"})["Content-Language"], "en")

    def test_unsupported_header_falls_back_to_english(self):
        self.assertEqual(self.get_categories(HTTP_ACCEPT_LANGUAGE="ja,zh;q=0.9")["Content-Language"], "en")

    def test_token_users_get_their_saved_language_only_without_a_header(self):
        self.user.preferred_language = "de"
        self.user.save(update_fields=["preferred_language"])
        token = str(issue_user_tokens(self.user).access_token)
        url = reverse("profile")
        response = self.client.get(url, HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Language"], "de")
        response = self.client.get(url, HTTP_AUTHORIZATION=f"Bearer {token}", HTTP_ACCEPT_LANGUAGE="fa")
        self.assertEqual(response["Content-Language"], "fa")

    def test_framework_messages_follow_the_request_language(self):
        english = self.client.get(reverse("profile"))
        german = self.client.get(reverse("profile"), HTTP_ACCEPT_LANGUAGE="de")
        self.assertEqual(english.status_code, 401)
        self.assertEqual(german.status_code, 401)
        self.assertEqual(english.data["detail"].code, german.data["detail"].code)
        self.assertNotEqual(str(english.data["detail"]), str(german.data["detail"]))


class PreferredLanguageTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(
            email="preference-user@example.com", full_name="Preference User", email_verified=True,
        )

    def setUp(self):
        self.client.force_authenticate(self.user)

    def test_profile_update_saves_the_language_on_the_account(self):
        response = self.client.patch(reverse("profile"), {"preferred_language": "fa"}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.user.refresh_from_db()
        self.assertEqual(self.user.preferred_language, "fa")
        self.assertEqual(response.data["user"]["preferred_language"], "fa")
        self.assertTrue(Profile.objects.filter(user=self.user).exists())

    def test_blank_clears_and_unsupported_values_are_rejected(self):
        self.client.patch(reverse("profile"), {"preferred_language": "de"}, format="json")
        response = self.client.patch(reverse("profile"), {"preferred_language": ""}, format="json")
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.preferred_language, "")
        for value in ("fr", "fa-IR", "../en", 7):
            with self.subTest(value=value):
                response = self.client.patch(reverse("profile"), {"preferred_language": value}, format="json")
                self.assertEqual(response.status_code, 400)
                self.assertIn("preferred_language", response.data)

    def test_changing_the_language_does_not_revoke_sessions(self):
        version = self.user.auth_version
        self.client.patch(reverse("profile"), {"preferred_language": "tr"}, format="json")
        self.user.refresh_from_db()
        self.assertEqual(self.user.auth_version, version)
