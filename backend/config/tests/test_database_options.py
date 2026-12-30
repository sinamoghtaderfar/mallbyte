import os
from unittest.mock import patch

from django.core.exceptions import ImproperlyConfigured
from django.db import connection
from django.test import SimpleTestCase, TestCase

from config.settings.database import configure_jit


class PostgresOptionsTests(SimpleTestCase):
    def test_application_jit_option(self):
        if connection.vendor != "postgresql":
            self.skipTest("PostgreSQL connection policy")
        policy = os.getenv("DB_JIT", "off")
        if policy != "default":
            self.assertIn(f"-c jit={policy}", connection.settings_dict["OPTIONS"].get("options", ""))

    @patch.dict(os.environ, DB_JIT="on", PGOPTIONS="-c application_name=worker")
    def test_existing_options_and_tls(self):
        db = {"ENGINE": "django.db.backends.postgresql", "OPTIONS": {"sslmode": "verify-full"}}
        configure_jit(db)
        self.assertEqual(db["OPTIONS"], {"sslmode": "verify-full", "options": "-c application_name=worker -c jit=on"})
        db["OPTIONS"]["options"] = "-c application_name=web"
        configure_jit(db)
        self.assertEqual(db["OPTIONS"]["options"], "-c application_name=web -c jit=on")

    def test_server_default_other_backends_and_invalid_policy(self):
        db = {"ENGINE": "django.db.backends.postgresql"}
        with patch.dict(os.environ, DB_JIT="default"):
            configure_jit(db)
        self.assertNotIn("OPTIONS", db)
        with patch.dict(os.environ, DB_JIT="invalid"):
            with self.assertRaises(ImproperlyConfigured):
                configure_jit(db)
            other = {"ENGINE": "django.db.backends.sqlite3"}
            configure_jit(other)
            self.assertNotIn("OPTIONS", other)


class PostgresSessionTests(TestCase):
    def test_effective_jit(self):
        policy = os.getenv("DB_JIT", "off")
        if connection.vendor != "postgresql" or policy == "default":
            self.skipTest("No explicit PostgreSQL JIT policy")
        with connection.cursor() as cursor:
            cursor.execute("SHOW jit")
            self.assertEqual(cursor.fetchone()[0], policy)
