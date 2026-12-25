from datetime import timedelta
from unittest.mock import patch

from django.core.cache import cache
from rest_framework.test import APITestCase
from rest_framework.throttling import SimpleRateThrottle

from apps.accounts.auth_tokens import issue_user_tokens
from apps.accounts.cookies import get_refresh_cookie_name
from apps.accounts.models import User


class RefreshThrottleTests(APITestCase):
    url = "/api/auth/token/refresh/"

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.user = User.objects.create_user(email="refresh@example.test", email_verified=True)
        self.token = issue_user_tokens(self.user)
        self.cookie = get_refresh_cookie_name()
        self.client.cookies[self.cookie] = str(self.token)

    @patch.dict(SimpleRateThrottle.THROTTLE_RATES, auth_ip="20/hour")
    def test_one_hundred_loads_do_not_consume_password_attempts(self):
        for number in range(1, 101):
            result = self.client.post(self.url)
            self.assertEqual(result.status_code, 200, number)
            self.assertNotIn(self.cookie, result.cookies)
        # Missing credentials fail validation before password hashing but consume attempts.
        attempts = [self.client.post("/api/auth/token/", {}, format="json").status_code for _ in range(21)]
        self.assertEqual(attempts, [400] * 20 + [429])
        self.assertEqual(self.client.post(self.url).status_code, 200)

    @patch.dict(SimpleRateThrottle.THROTTLE_RATES, refresh_session="2/hour")
    def test_tabs_share_a_session_budget_even_when_the_address_changes(self):
        for host in ("192.0.2.1", "192.0.2.2"):
            self.assertEqual(self.client.post(self.url, REMOTE_ADDR=host).status_code, 200)
        limited = self.client.post(self.url)
        self.assertEqual(limited.status_code, 429)
        self.assertIn("Retry-After", limited)
        self.assertNotIn(self.cookie, limited.cookies)
        self.client.cookies[self.cookie] = str(issue_user_tokens(self.user))
        self.assertEqual(self.client.post(self.url).status_code, 200)

    @patch.dict(SimpleRateThrottle.THROTTLE_RATES, refresh_ip="2/minute")
    def test_invalid_cookies_are_bounded_before_validation_and_cannot_spoof_forwarding(self):
        self.token.set_exp(lifetime=timedelta(seconds=-5))
        for index, value in enumerate(("invalid", str(self.token), "another-invalid")):
            self.client.cookies[self.cookie] = value
            result = self.client.post(
                self.url, REMOTE_ADDR="192.0.2.1", HTTP_X_FORWARDED_FOR=f"198.51.100.{index + 1}"
            )
            self.assertEqual(result.status_code, 401 if index < 2 else 429)
