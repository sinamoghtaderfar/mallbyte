from django.test import SimpleTestCase

from config import operational_settings


class OperationalLimitsTests(SimpleTestCase):
    def test_default_and_bounded_audit_policy(self):
        attempts = "FINANCIAL_AUDIT_MAX_ATTEMPTS"
        lease = "FINANCIAL_AUDIT_LEASE_SECONDS"
        self.assertEqual(operational_settings.audit_settings({}), {attempts: 4, lease: 1800})
        self.assertEqual(operational_settings.audit_settings({attempts: "6", lease: "7200"}), {attempts: 6, lease: 7200})
        for key, values in ((attempts, ("0", "-1", "11", "2.0", "all")), (lease, ("59", "86401", "0", ""))):
            for value in values:
                with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                    operational_settings.audit_settings({key: value})

    def test_distinct_redis_servers_can_all_use_database_zero(self):
        operational_settings.validate_redis("redis://cache/0", "redis://broker/0", "redis://results/0")
        for collision in ("redis://CACHE:6379/0", "redis://cache/00", "redis://cache/2?db=0"):
            with self.assertRaises(ValueError):
                operational_settings.validate_redis("redis://cache/0", "redis://broker/0", collision)
