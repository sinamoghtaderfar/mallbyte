"""Same-user read requests share the user-row lock; security changes still wait (ADR-0003)."""
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeout

from django.db import close_old_connections, connection, connections, transaction
from django.db.models import F
from django.test import TransactionTestCase, skipUnlessDBFeature
from rest_framework.test import APIClient

from apps.accounts.auth_tokens import issue_user_tokens
from apps.accounts.models import Profile, User

PROFILE = "/api/auth/profile/"


@skipUnlessDBFeature("has_select_for_update")
class BearerLockScopeTests(TransactionTestCase):
    def setUp(self):
        self.user = User.objects.create_user(email="lock-scope@example.invalid", email_verified=True)
        self.client = APIClient()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {issue_user_tokens(self.user).access_token}")

    def call(self, method, **kwargs):
        close_old_connections()
        try:
            return getattr(self.client, method)(PROFILE, **kwargs).status_code
        finally:
            connections.close_all()

    def hold_share_lock(self):
        with connection.cursor() as cursor:
            cursor.execute(f"SELECT 1 FROM {User._meta.db_table} WHERE id = %s FOR SHARE", [self.user.pk])

    def test_safe_request_runs_beside_another_in_flight_read_by_the_same_user(self):
        with ThreadPoolExecutor(max_workers=1) as pool, transaction.atomic():
            self.hold_share_lock()  # an in-flight GET for this user holds the shared lock
            self.assertEqual(pool.submit(self.call, "get").result(timeout=5), 200)

    def test_unsafe_request_still_waits_for_in_flight_reads(self):
        with ThreadPoolExecutor(max_workers=1) as pool:
            with transaction.atomic():
                self.hold_share_lock()
                pending = pool.submit(self.call, "patch", data={}, format="json")
                with self.assertRaises(FutureTimeout):
                    pending.result(timeout=0.5)
            self.assertEqual(pending.result(timeout=5), 200)

    def test_safe_request_waits_for_a_security_change_and_sees_it(self):
        with ThreadPoolExecutor(max_workers=1) as pool:
            with transaction.atomic():
                User.objects.filter(pk=self.user.pk).update(auth_version=F("auth_version") + 1)
                pending = pool.submit(self.call, "get")
                with self.assertRaises(FutureTimeout):
                    pending.result(timeout=0.5)
            self.assertEqual(pending.result(timeout=5), 401)

    def test_security_change_waits_for_an_in_flight_read(self):
        """A revocation cannot commit before a read that already passed authentication."""
        with ThreadPoolExecutor(max_workers=1) as pool:
            with transaction.atomic():
                self.hold_share_lock()

                def revoke():
                    close_old_connections()
                    try:
                        return User.objects.filter(pk=self.user.pk).update(auth_version=F("auth_version") + 1)
                    finally:
                        connections.close_all()

                pending = pool.submit(revoke)
                with self.assertRaises(FutureTimeout):
                    pending.result(timeout=0.5)
            self.assertEqual(pending.result(timeout=5), 1)

    def test_lazy_row_creation_by_parallel_reads_recovers_from_the_unique_conflict(self):
        """Reads no longer queue per user, so a GET that lazily creates a one-to-one row can race."""
        Profile.objects.filter(user=self.user).delete()
        with ThreadPoolExecutor(max_workers=1) as pool:
            with transaction.atomic():
                self.hold_share_lock()
                Profile.objects.create(user=self.user)  # the other read's uncommitted insert
                pending = pool.submit(self.call, "get")
                with self.assertRaises(FutureTimeout):
                    pending.result(timeout=0.5)
            self.assertEqual(pending.result(timeout=5), 200)
        self.assertEqual(Profile.objects.filter(user=self.user).count(), 1)
