"""R4: a failed verification delivery removes only its own pending proof.

The request view records the proof, commits, then sends mail outside the transaction
(ARCH-004). When an older delivery fails after a newer request for the same account has
recorded its proof, the cleanup must not delete the newer proof.
"""
from concurrent.futures import ThreadPoolExecutor
from unittest import skipUnless
from unittest.mock import patch

from django.core.cache import cache
from django.db import OperationalError, close_old_connections, connection, connections, transaction
from django.test import TransactionTestCase, override_settings
from rest_framework.test import APIClient

from apps.accounts.auth_tokens import issue_user_tokens
from apps.accounts.models import User
from apps.accounts.utils import (
    clear_email_verification_token,
    generate_email_verification_token,
    pending_email_for_token,
)

MAIL = {"EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend",
        "DEFAULT_FROM_EMAIL": "MallByte <no-reply@mallbyte.test>"}
REQUEST = "/api/auth/email/verify-request/"
CONFIRM = "/api/auth/email/verify-confirm/"


def link_token(message):
    return message.split("token=", 1)[1].split()[0]


@override_settings(**MAIL)
class EmailVerificationDeliveryRaceTests(TransactionTestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(email="race-owner@example.test", email_verified=True)
        self.client = self.signed_in_client()

    def signed_in_client(self):
        client = APIClient()
        user = User.objects.get(pk=self.user.pk)
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {issue_user_tokens(user).access_token}")
        return client

    def test_older_failed_delivery_keeps_the_newer_proof_usable_exactly_once(self):
        delivered = []

        def send(*args, **kwargs):
            if not delivered:
                # The older delivery is slow: a newer request records and sends its proof first.
                delivered.append(link_token(kwargs["message"]))
                newer = self.signed_in_client().post(REQUEST, {"email": "newer@example.test"}, format="json")
                self.assertEqual(newer.status_code, 200, newer.data)
                raise OSError("smtp down")
            delivered.append(link_token(kwargs["message"]))
            return 1

        with patch("apps.accounts.views.send_mail", side_effect=send):
            older = self.client.post(REQUEST, {"email": "older@example.test"}, format="json")

        self.assertEqual(older.status_code, 503)
        older_token, newer_token = delivered
        user = User.objects.get(pk=self.user.pk)
        self.assertIsNone(pending_email_for_token(user, older_token))
        self.assertEqual(pending_email_for_token(user, newer_token), "newer@example.test")

        first = self.client.post(CONFIRM, {"token": newer_token}, format="json")
        self.assertEqual(first.status_code, 200, first.data)
        self.assertEqual(User.objects.get(pk=self.user.pk).email, "newer@example.test")
        # The confirmed address changes the security epoch, so retry with a fresh session.
        second = self.signed_in_client().post(CONFIRM, {"token": newer_token}, format="json")
        self.assertEqual(second.status_code, 400)
        self.assertIn("token", second.data)

    def test_failed_delivery_still_clears_its_own_proof(self):
        delivered = []

        def send(*args, **kwargs):
            delivered.append(link_token(kwargs["message"]))
            raise OSError("smtp down")

        with patch("apps.accounts.views.send_mail", side_effect=send):
            response = self.client.post(REQUEST, {"email": "only@example.test"}, format="json")

        self.assertEqual(response.status_code, 503)
        self.assertIsNone(cache.get(f"email_verify_{self.user.pk}"))
        refused = self.client.post(CONFIRM, {"token": delivered[0]}, format="json")
        self.assertEqual(refused.status_code, 400)


@skipUnless(connection.vendor == "postgresql", "PostgreSQL row-lock semantics required")
class ProofCleanupLockTests(TransactionTestCase):
    def test_conditional_cleanup_waits_for_the_user_row_lock_held_while_proofs_are_written(self):
        cache.clear()
        user = User.objects.create_user(email="lock-owner@example.test", email_verified=True)
        token = generate_email_verification_token(user, email="older@example.test")

        def cleanup_from_another_connection():
            close_old_connections()
            try:
                with transaction.atomic():
                    with connection.cursor() as cursor:
                        cursor.execute("SET LOCAL lock_timeout = '200ms'")
                    clear_email_verification_token(user, token)
            except OperationalError as exc:
                return getattr(exc.__cause__, "pgcode", None)
            finally:
                connections.close_all()
            return "completed"

        # A newer request holds the user-row lock while it records its proof.
        with transaction.atomic():
            User.objects.select_for_update(no_key=True).get(pk=user.pk)
            with ThreadPoolExecutor(max_workers=1) as executor:
                outcome = executor.submit(cleanup_from_another_connection).result(timeout=15)

        self.assertEqual(outcome, "55P03")  # lock_not_available: the cleanup could not interleave
        self.assertEqual(pending_email_for_token(User.objects.get(pk=user.pk), token), "older@example.test")
