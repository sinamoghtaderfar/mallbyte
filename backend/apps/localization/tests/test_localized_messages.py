"""Notifications and transactional emails in the recipient's or reader's language."""

from django.core import mail
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import translation
from rest_framework.test import APIClient

from apps.accounts.mfa_models import SecurityNotice
from apps.accounts.models import User
from apps.accounts.security_mail import deliver, queue_notice
from apps.notifications.models import Notification
from apps.notifications.services import create_notification
from apps.notifications.templates import render_notification_template
from apps.orders.models import Order

EMAIL_SETTINGS = {
    "EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend",
    "EMAIL_HOST_USER": "test-user",
    "EMAIL_HOST_PASSWORD": "test-password",
    "DEFAULT_FROM_EMAIL": "MallByte <no-reply@mallbyte.test>",
    "OTP_CODE_EXPIRY_SECONDS": 600,
    "OTP_EMAIL_SUBJECT": "Your MallByte verification code",
    "FRONTEND_URL": "http://localhost:3000",
}
FSI, PDI = "\u2068", "\u2069"


def translated(language, text):
    with translation.override(language):
        return translation.gettext(text)


class CatalogSanityTests(TestCase):
    def test_messages_used_here_are_translated(self):
        for language in ("fa", "de", "tr"):
            for text in ("Order created", "Mallbyte account security update", "Your MallByte verification code", "Paid"):
                with self.subTest(language=language, text=text):
                    self.assertNotEqual(translated(language, text), text)


class NotificationLanguageTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(email="reader@example.com", preferred_language="de")

    def test_template_notification_is_stored_in_the_recipient_language(self):
        notification = create_notification(
            user=self.user, title="", message="",
            template_key="order_created", template_context={"order_id": "MB-1001"},
        )
        self.assertEqual(notification.language, "de")
        self.assertEqual(notification.template_key, "order_created")
        self.assertEqual(notification.template_context, {"order_id": "MB-1001"})
        self.assertEqual(notification.title, translated("de", "Order created"))
        self.assertIn("MB-1001", notification.message)

    def test_without_preference_the_request_language_is_used(self):
        self.user.preferred_language = ""
        self.user.save(update_fields=["preferred_language"])
        with translation.override("tr"):
            notification = create_notification(
                user=self.user, title="", message="",
                template_key="order_created", template_context={"order_id": "MB-1"},
            )
        self.assertEqual(notification.language, "tr")
        self.assertEqual(notification.title, translated("tr", "Order created"))

    def test_status_labels_are_stored_in_english_and_shown_in_the_reader_language(self):
        notification = create_notification(
            user=self.user, title="", message="", template_key="order_status_updated",
            template_context={"order_id": "MB-7", "status_display": Order.StatusChoices.PAID.label},
        )
        self.assertEqual(notification.template_context["status_display"], "Paid")
        self.assertIn(translated("de", "Paid"), notification.message)

        client = APIClient()
        client.force_authenticate(self.user)
        response = client.get(reverse("notification-list"), HTTP_ACCEPT_LANGUAGE="fa")
        row = next(item for item in response.data["results"] if item["id"] == notification.pk)
        self.assertEqual(row["title"], translated("fa", "Order status updated"))
        self.assertIn(translated("fa", "Paid"), row["message"])

    def test_legacy_notifications_keep_their_stored_text(self):
        legacy = Notification.objects.create(user=self.user, title="Old title", message="Old message")
        client = APIClient()
        client.force_authenticate(self.user)
        response = client.get(reverse("notification-list"), HTTP_ACCEPT_LANGUAGE="fa")
        row = next(item for item in response.data["results"] if item["id"] == legacy.pk)
        self.assertEqual((row["title"], row["message"]), ("Old title", "Old message"))

    def test_creation_still_requires_every_placeholder(self):
        with self.assertRaises(KeyError):
            render_notification_template("order_created")
        self.assertIn("#", render_notification_template("order_created", strict=False)["message"])


@override_settings(**EMAIL_SETTINGS)
class SecurityNoticeLanguageTests(TestCase):
    def test_notice_is_written_and_resent_in_the_language_captured_when_queued(self):
        user = User.objects.create_user(email="secure@example.com", preferred_language="fa", email_verified=True)
        with self.captureOnCommitCallbacks(execute=True):
            queue_notice(user, "Authenticator enrollment completed.")
        notice = SecurityNotice.objects.get(recipient="secure@example.com")
        self.assertEqual(notice.language, "fa")
        self.assertEqual(len(mail.outbox), 1)
        email = mail.outbox[0]
        self.assertEqual(email.subject, translated("fa", "Mallbyte account security update"))
        self.assertIn(translated("fa", "Authenticator enrollment completed."), email.body)
        self.assertEqual(email.extra_headers["Content-Language"], "fa")
        self.assertIn(FSI, email.body)
        self.assertIn(PDI, email.body)

        user.preferred_language = "de"
        user.save(update_fields=["preferred_language"])
        deliver(notice.pk)  # already sent: retries never send twice
        self.assertEqual(len(mail.outbox), 1)

    def test_english_notice_has_no_isolation_marks(self):
        user = User.objects.create_user(email="plain@example.com", email_verified=True)
        with self.captureOnCommitCallbacks(execute=True):
            queue_notice(user, "Authenticator enrollment completed.")
        body = mail.outbox[0].body
        self.assertIn("Authenticator enrollment completed.", body)
        self.assertNotIn(FSI, body)


@override_settings(**EMAIL_SETTINGS)
class SignInEmailLanguageTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_sign_in_code_follows_the_page_language(self):
        response = self.client.post(reverse("otp_request"), {"email": "guest@example.com"}, format="json", HTTP_ACCEPT_LANGUAGE="fa")
        self.assertEqual(response.status_code, 200, response.data)
        email = mail.outbox[0]
        self.assertEqual(email.subject, translated("fa", "Your MallByte verification code"))
        html = email.alternatives[0][0]
        self.assertIn('lang="fa"', html)
        self.assertIn('dir="rtl"', html)
        # The code stays ASCII and left-to-right; the minute count uses Persian digits.
        self.assertRegex(email.body, r"\b\d{6}\b")
        self.assertIn('<div dir="ltr"', html)
        self.assertIn("\u06f1\u06f0", email.body)
        self.assertEqual(email.extra_headers["Content-Language"], "fa")

    def test_page_language_wins_over_the_account_language(self):
        User.objects.create_user(email="known@example.com", preferred_language="de")
        self.client.post(reverse("otp_request"), {"email": "known@example.com"}, format="json", HTTP_ACCEPT_LANGUAGE="tr")
        self.assertEqual(mail.outbox[0].subject, translated("tr", "Your MallByte verification code"))

    def test_account_language_applies_without_a_page_language(self):
        User.objects.create_user(email="known@example.com", preferred_language="de")
        self.client.post(reverse("otp_request"), {"email": "known@example.com"}, format="json")
        self.assertEqual(mail.outbox[0].subject, translated("de", "Your MallByte verification code"))

    @override_settings(OTP_EMAIL_SUBJECT="Custom operator subject")
    def test_customised_subject_is_sent_as_written(self):
        self.client.post(reverse("otp_request"), {"email": "guest@example.com"}, format="json", HTTP_ACCEPT_LANGUAGE="de")
        self.assertEqual(mail.outbox[0].subject, "Custom operator subject")

    def test_verification_link_opens_the_storefront_in_the_email_language(self):
        user = User.objects.create_user(email="old@example.com")
        self.client.force_authenticate(user)
        response = self.client.post(reverse("email_verify_request"), {"email": "new@example.com"}, format="json", HTTP_ACCEPT_LANGUAGE="de")
        self.assertEqual(response.status_code, 200, response.data)
        email = mail.outbox[0]
        self.assertIn("http://localhost:3000/de/verify-email?token=", email.body)
        self.assertEqual(email.subject, translated("de", "Verify your email - MallByte"))
