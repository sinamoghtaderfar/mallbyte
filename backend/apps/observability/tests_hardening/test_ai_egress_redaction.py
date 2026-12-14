"""What leaves the system for an external AI provider (synthetic secrets only)."""
import json
from types import SimpleNamespace
from unittest.mock import patch

from django.test import SimpleTestCase, override_settings

from apps.observability import ai_diagnosis
from apps.observability.ai_diagnosis import _scrub_ai_text, build_context

SYNTHETIC = {
    "db_dsn": "postgres://mallbyte:Synthetic-Pass-1@db:5432/mallbyte",
    "env_password": "DB_PASSWORD=synthetic-hunter2",
    "secret_key": "SECRET_KEY='synthetic-django-secret'",
    "client_secret": 'client_secret: "synthetic-client-secret"',
    "refresh_cookie": "mallbyte_refresh_token=synthetic-refresh-value",
    "jwt": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJlLXN5bnRoZXRpYw",
    "provider_key": "sk-synthetic0123456789abcdefABCDEF",
    "aws_key": "AKIAABCDEFGHIJKLMNOP",
    "github_token": "ghp_" + "a1" * 18,
    "pem": "-----BEGIN RSA PRIVATE KEY-----\nMIIsynthetic\n-----END RSA PRIVATE KEY-----",
    "bearer": "Authorization: Bearer synthetic.bearer.value",
    "basic": "Authorization: Basic c3ludGhldGljOnVzZXI=",
    "email": "buyer.person@example.test",
    "ipv4": "203.0.113.42",
    "ipv6": "2001:db8:85a3::8a2e:370:7334",
    "phone": "+98 912 345 6789",
    "long_token": "a8F3k9Lm2Qw7Zx4Cv6Bn1Hj5Gt0Ry8Ue3Io",
}
SECRET_FRAGMENTS = (
    "Synthetic-Pass-1", "synthetic-hunter2", "synthetic-django-secret", "synthetic-client-secret",
    "synthetic-refresh-value", "eyJhbGciOiJIUzI1NiJ9", "sk-synthetic", "AKIAABCDEFGHIJKLMNOP", "ghp_a1",
    "MIIsynthetic", "synthetic.bearer.value", "c3ludGhldGljOnVzZXI", "buyer.person", "203.0.113.42", "2001:db8", "912 345",
    "a8F3k9Lm2Qw7Zx4Cv6Bn1Hj5Gt0Ry8Ue3Io",
)


class AIEgressRedactionTests(SimpleTestCase):
    def test_each_secret_kind_is_removed(self):
        for name, value in SYNTHETIC.items():
            with self.subTest(kind=name):
                scrubbed = _scrub_ai_text(f"Failure near {value} during checkout", limit=1200)
                for fragment in SECRET_FRAGMENTS:
                    self.assertNotIn(fragment, scrubbed)
                self.assertIn("Failure near", scrubbed)

    def test_diagnostic_wording_survives(self):
        text = "IntegrityError at 12:30:45 on orders: duplicate key value violates unique constraint"
        self.assertEqual(_scrub_ai_text(text, limit=500), text)

    def _incident(self):
        source = SimpleNamespace(exception_type="OperationalError " + SYNTHETIC["db_dsn"], status_code=500,
                                 path="/api/orders/42/items/?email=" + SYNTHETIC["email"])
        return SimpleNamespace(source_error=source, severity="high", status="open",
                               title="Checkout fails for " + SYNTHETIC["email"],
                               description=" ".join(SYNTHETIC.values()))

    def test_context_without_consent_sends_no_free_text(self):
        context = build_context(self._incident())
        self.assertNotIn("incident_description", context["observed_evidence"])
        self.assertNotIn("incident_title", context["observed_evidence"])
        self.assertEqual(context["observed_evidence"]["route_template"], "/api/orders/{id}/items/")

    @override_settings(OBSERVABILITY_AI_API_KEY="synthetic-provider-key", OBSERVABILITY_AI_ENABLED="auto")
    def test_outbound_payload_contains_no_secret_fragment(self):
        sent = {}

        class Response:
            def __enter__(self):
                return self

            def __exit__(self, *exc):
                return False

        def fake_urlopen(request, timeout):
            sent["body"] = request.data.decode("utf-8")
            return Response()

        reply = {"output": [{"content": [{"type": "output_text", "text": "Insufficient evidence"}]}]}
        with patch.object(ai_diagnosis, "urlopen", side_effect=fake_urlopen), \
             patch.object(ai_diagnosis.json, "load", return_value=reply):
            ai_diagnosis.ask_ai_diagnosis(self._incident(), include_description=True)
        payload = json.loads(sent["body"])
        evidence_text = payload["input"]
        for fragment in SECRET_FRAGMENTS:
            self.assertNotIn(fragment, evidence_text)
        self.assertNotIn("synthetic-provider-key", sent["body"])
        self.assertIs(payload["store"], False)


class LocalLogMaskingTests(SimpleTestCase):
    def test_basic_credentials_are_masked_in_local_logs(self):
        from apps.observability.sanitization import scrub_text
        masked = scrub_text("Authorization: Basic c3ludGhldGljOnVzZXI= and Bearer abc.def")
        self.assertNotIn("c3ludGhldGljOnVzZXI", masked)
        self.assertNotIn("abc.def", masked)
