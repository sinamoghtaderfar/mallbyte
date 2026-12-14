from datetime import timedelta

from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TestCase, TransactionTestCase, override_settings
from django.utils import timezone

from apps.accounts.models import OTP
from apps.accounts.otp_security import hash_otp_code


class OTPKeyedHashTests(TestCase):
    def test_database_row_holds_no_plaintext_code(self):
        otp = OTP.generate_otp("hash-owner@example.test")
        self.assertEqual(len(otp.code), 6)
        with connection.cursor() as cursor:
            cursor.execute("SELECT * FROM accounts_otp WHERE id = %s", [otp.pk])
            columns = [col.name for col in cursor.description]
            row = cursor.fetchone()
        self.assertNotIn("code", columns)
        self.assertNotIn(otp.code, [str(value) for value in row if value is not None and value != otp.code_hash])
        self.assertEqual(row[columns.index("code_hash")], hash_otp_code("hash-owner@example.test", otp.code))
        self.assertIsNone(OTP.objects.get(pk=otp.pk).code)

    def test_hash_is_bound_to_email_and_key(self):
        self.assertNotEqual(hash_otp_code("a@example.test", "123456"), hash_otp_code("b@example.test", "123456"))
        self.assertEqual(hash_otp_code(" A@Example.test ", "123456"), hash_otp_code("a@example.test", "123456"))
        with override_settings(OTP_HASH_KEY="dedicated-test-key"):
            dedicated = hash_otp_code("a@example.test", "123456")
        self.assertNotEqual(dedicated, hash_otp_code("a@example.test", "123456"))

    def test_verification_is_single_use_and_rejects_wrong_code(self):
        otp = OTP.generate_otp("single-use@example.test")
        wrong = "000000" if otp.code != "000000" else "111111"
        self.assertEqual(OTP.verify_otp("single-use@example.test", wrong), (False, "Invalid OTP code"))
        self.assertTrue(OTP.verify_otp("SINGLE-USE@example.test", otp.code)[0])
        self.assertFalse(OTP.verify_otp("single-use@example.test", otp.code)[0])

    def test_code_from_another_email_is_rejected(self):
        first = OTP.generate_otp("first@example.test")
        OTP.generate_otp("second@example.test")
        self.assertFalse(OTP.verify_otp("second@example.test", first.code)[0])

    def test_expired_code_reports_expiry_and_stays_unusable(self):
        otp = OTP.generate_otp("expired@example.test")
        OTP.objects.filter(pk=otp.pk).update(expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(OTP.verify_otp("expired@example.test", otp.code), (False, "OTP has expired"))
        self.assertFalse(OTP.objects.get(pk=otp.pk).is_used)

    def test_key_rotation_invalidates_outstanding_codes(self):
        otp = OTP.generate_otp("rotation@example.test")
        with override_settings(OTP_HASH_KEY="rotated-test-key"):
            self.assertFalse(OTP.verify_otp("rotation@example.test", otp.code)[0])

    def test_reissue_retires_previous_code(self):
        first = OTP.generate_otp("reissue@example.test")
        second = OTP.generate_otp("reissue@example.test")
        if first.code != second.code:
            self.assertFalse(OTP.verify_otp("reissue@example.test", first.code)[0])
        self.assertTrue(OTP.verify_otp("reissue@example.test", second.code)[0])


class OTPPlaintextMigrationTests(TransactionTestCase):
    before = [("accounts", "0025_localized_messages")]
    after = [("accounts", "0026_otp_code_hash")]

    def tearDown(self):
        MigrationExecutor(connection).migrate(self.after)

    def test_existing_plaintext_codes_are_hashed_and_dropped(self):
        executor = MigrationExecutor(connection)
        executor.migrate(self.before)
        old_apps = executor.loader.project_state(self.before).apps
        LegacyOTP = old_apps.get_model("accounts", "OTP")
        expires = timezone.now() + timedelta(minutes=2)
        live = LegacyOTP.objects.create(email="legacy@example.test", code="482913", expires_at=expires)
        LegacyOTP.objects.create(email="legacy-used@example.test", code="111222", expires_at=expires, is_used=True)

        executor = MigrationExecutor(connection)
        executor.loader.build_graph()
        executor.migrate(self.after)

        with connection.cursor() as cursor:
            cursor.execute("SELECT column_name FROM information_schema.columns WHERE table_name = 'accounts_otp'")
            columns = {row[0] for row in cursor.fetchall()}
        self.assertNotIn("code", columns)
        # A code that was valid during the deployment keeps working exactly once.
        self.assertTrue(OTP.verify_otp("legacy@example.test", "482913")[0])
        self.assertFalse(OTP.verify_otp("legacy@example.test", "482913")[0])
        self.assertFalse(OTP.verify_otp("legacy-used@example.test", "111222")[0])
        self.assertTrue(OTP.objects.get(pk=live.pk).code_hash.startswith("v1$"))

    def test_rollback_retires_codes_it_cannot_restore(self):
        otp = OTP.generate_otp("rollback@example.test")
        executor = MigrationExecutor(connection)
        executor.migrate(self.before)
        old_apps = executor.loader.project_state(self.before).apps
        legacy = old_apps.get_model("accounts", "OTP").objects.get(pk=otp.pk)
        self.assertTrue(legacy.is_used)
        self.assertEqual(legacy.code, "")
