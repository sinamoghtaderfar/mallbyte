from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from apps.accounts.tests.test_accounts import AccountsTestMixin
from apps.accounts.utils import generate_email_verification_token


EMAIL_TEST_SETTINGS = {
    "EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend",
    "DEFAULT_FROM_EMAIL": "MallByte <no-reply@mallbyte.test>",
    "FRONTEND_URL": "http://localhost:3000",
}


class EmailVerificationFlowTests(AccountsTestMixin, APITestCase):
    def setUp(self):
        self.client = APIClient()
        mail.outbox = []
        cache.clear()

    @override_settings(**EMAIL_TEST_SETTINGS)
    def test_verification_email_uses_valid_localized_frontend_route(self):
        for locale in ("en", "de", "fa", "tr"):
            with self.subTest(locale=locale):
                mail.outbox = []
                user = self.create_user(
                    email=f"{locale}-verification@example.test",
                    email_verified=False,
                )
                self.authenticate(user)

                response = self.client.post(
                    "/api/auth/email/verify-request/",
                    {"email": f"new-{locale}@example.test"},
                    format="json",
                    HTTP_ACCEPT_LANGUAGE=locale,
                )

                self.assertEqual(response.status_code, status.HTTP_200_OK)
                self.assertEqual(len(mail.outbox), 1)
                self.assertIn(
                    f"http://localhost:3000/{locale}/verify-email?token=",
                    mail.outbox[0].body,
                )

    @override_settings(**EMAIL_TEST_SETTINGS)
    def test_signed_out_confirmation_is_rejected(self):
        response = APIClient().post(
            "/api/auth/email/verify-confirm/",
            {"token": "signed-out-token"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    @override_settings(**EMAIL_TEST_SETTINGS)
    def test_valid_token_succeeds_and_reuse_is_rejected(self):
        user = self.create_user(email="reuse@example.test", email_verified=False)
        self.authenticate(user)
        token = generate_email_verification_token(user)

        first = self.client.post(
            "/api/auth/email/verify-confirm/",
            {"token": token},
            format="json",
        )
        second = self.client.post(
            "/api/auth/email/verify-confirm/",
            {"token": token},
            format="json",
        )

        self.assertEqual(first.status_code, status.HTTP_200_OK)
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("token", second.data)

    @override_settings(**EMAIL_TEST_SETTINGS)
    def test_invalid_expired_and_security_epoch_tokens_are_rejected(self):
        user = self.create_user(email="invalid@example.test", email_verified=False)
        self.authenticate(user)

        invalid = self.client.post(
            "/api/auth/email/verify-confirm/",
            {"token": "invalid-token"},
            format="json",
        )
        self.assertEqual(invalid.status_code, status.HTTP_400_BAD_REQUEST)

        expired_token = generate_email_verification_token(user)
        cache.delete(f"email_verify_{user.pk}")
        expired = self.client.post(
            "/api/auth/email/verify-confirm/",
            {"token": expired_token},
            format="json",
        )
        self.assertEqual(expired.status_code, status.HTTP_400_BAD_REQUEST)

        epoch_token = generate_email_verification_token(user)
        user.invalidate_sessions()
        epoch_changed = self.client.post(
            "/api/auth/email/verify-confirm/",
            {"token": epoch_token},
            format="json",
        )
        self.assertEqual(epoch_changed.status_code, status.HTTP_400_BAD_REQUEST)
