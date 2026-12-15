"""ARCH-004: SMTP never runs inside the request transaction or under the user-row lock."""
from unittest.mock import patch

from django.core.cache import cache
from django.db import connection
from django.test import TransactionTestCase, override_settings
from rest_framework.test import APIClient

from apps.accounts.auth_tokens import issue_user_tokens
from apps.accounts.models import OTP, User
from apps.accounts.utils import pending_email_for_token

MAIL = {"EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend",
        "DEFAULT_FROM_EMAIL": "MallByte <no-reply@mallbyte.test>"}


@override_settings(**MAIL)
class MailOutsideTransactionTests(TransactionTestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(email="mail-scope@example.test", email_verified=True)
        self.client = APIClient()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {issue_user_tokens(self.user).access_token}")
        self.observed = []

    def recorder(self, result=None, error=None):
        def send(*args, **kwargs):
            # Outside every transaction, and the work it reports is already committed.
            self.observed.append({
                "in_atomic": connection.in_atomic_block,
                "committed_otps": OTP.objects.count(),
            })
            if error:
                raise error
            return result
        return send

    def test_email_verification_mail_is_sent_after_commit(self):
        with patch("apps.accounts.views.send_mail", side_effect=self.recorder(1)):
            response = self.client.post("/api/auth/email/verify-request/", {"email": "next@example.test"}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(self.observed, [{"in_atomic": False, "committed_otps": 0}])

    def test_email_verification_send_failure_keeps_503_and_clears_pending_address(self):
        with patch("apps.accounts.views.send_mail", side_effect=self.recorder(error=OSError("smtp down"))), \
             patch("apps.accounts.views.clear_email_verification_token") as clear:
            response = self.client.post("/api/auth/email/verify-request/", {"email": "next@example.test"}, format="json")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.data, {"error": "Verification email could not be sent."})
        clear.assert_called_once()
        self.assertEqual(clear.call_args.args[0].pk, self.user.pk)
        self.assertTrue(clear.call_args.args[1], "cleanup must be limited to this request's proof")
        self.assertFalse(self.observed[0]["in_atomic"])

    def test_revoked_session_is_refused_before_any_mail(self):
        with patch("apps.accounts.views.send_mail", side_effect=self.recorder(1)) as send, \
             patch("apps.accounts.views.generate_email_verification_token") as generate:
            self.user.invalidate_sessions()
            response = self.client.post("/api/auth/email/verify-request/", {"email": "next@example.test"}, format="json")
        self.assertEqual(response.status_code, 401)
        send.assert_not_called()
        generate.assert_not_called()

    def test_pending_address_is_recorded_before_mail(self):
        def send(*args, **kwargs):
            link = kwargs["message"].split("token=", 1)[1].split()[0]
            self.observed.append(pending_email_for_token(User.objects.get(pk=self.user.pk), link))
            return 1
        with patch("apps.accounts.views.send_mail", side_effect=send):
            self.client.post("/api/auth/email/verify-request/", {"email": "next@example.test"}, format="json")
        self.assertEqual(self.observed, ["next@example.test"])

    def test_otp_request_with_bearer_commits_code_before_smtp(self):
        with patch("apps.accounts.views.send_otp_email", side_effect=self.recorder()):
            response = self.client.post("/api/auth/otp/request/", {"email": "mail-scope@example.test"}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(self.observed, [{"in_atomic": False, "committed_otps": 1}])

    def test_otp_send_failure_keeps_503_and_retires_code(self):
        from apps.accounts.otp_delivery import OTPDeliveryError
        with patch("apps.accounts.views.send_otp_email", side_effect=self.recorder(error=OTPDeliveryError())):
            response = self.client.post("/api/auth/otp/request/", {"email": "mail-scope@example.test"}, format="json")
        self.assertEqual(response.status_code, 503)
        self.assertFalse(OTP.objects.filter(email="mail-scope@example.test", is_used=False).exists())

    def test_password_reset_request_with_bearer_sends_outside_transaction(self):
        with patch("apps.accounts.views.send_otp_email", side_effect=self.recorder()):
            response = self.client.post("/api/auth/password-reset/request/", {"email": "mail-scope@example.test"},
                                        format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(self.observed, [{"in_atomic": False, "committed_otps": 1}])

    def test_other_bearer_writes_still_run_in_the_request_transaction(self):
        seen = []
        from apps.accounts import views

        original = views.ProfileView.patch if hasattr(views, "ProfileView") else None
        if original is None:
            self.skipTest("ProfileView not present")

        def wrapped(view, request, *args, **kwargs):
            seen.append(connection.in_atomic_block)
            return original(view, request, *args, **kwargs)
        with patch.object(views.ProfileView, "patch", wrapped):
            self.client.patch("/api/auth/profile/", {"full_name": "Scoped"}, format="json")
        self.assertEqual(seen, [True])
