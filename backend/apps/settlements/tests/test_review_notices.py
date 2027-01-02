from unittest.mock import patch

from django.db import transaction
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.notifications.models import Notification
from apps.rbac.models import Permission, Role, RolePermission, UserRole
from apps.settlements.tests.test_capture_receipts import BRIDGE, CaptureFixture


@override_settings(**BRIDGE)
class ReviewNoticeTests(CaptureFixture, APITestCase):
    def setUp(self):
        super().setUp()
        self.expire()
        self.notices = Notification.objects.filter(template_key="capture_review")

    def test_only_live_payment_staff_get_one_notice_after_commit(self):
        staff = User.objects.create_user(email="review@example.test", is_staff=True)
        User.objects.create_user(email="ordinary@example.test", is_staff=True)
        role = Role.objects.create(name="capture-review")
        grant, _ = Permission.objects.get_or_create(codename="manage_payments", defaults={"module": "payments", "name": "Manage"})
        RolePermission.objects.create(role=role, permission=grant)
        UserRole.objects.create(role=role, user=staff)
        before = self.state()
        with self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(self.send(tamper=True), 403)
            self.assertFalse(self.receipts().exists())
            for _ in range(2):
                self.assertEqual(self.send(), 409)
            self.assertFalse(self.notices.exists())
        self.assertCountEqual(self.notices.values_list("user_id", flat=True), [staff.pk, self.admin.pk])
        for notice in self.notices:
            self.assertEqual((notice.metadata, notice.template_context, notice.action_url), ({}, {}, ""))
            self.assertNotIn(self.event["gateway_reference"], notice.message)
        self.assertEqual(self.state(), before)

    def test_failed_delivery_does_not_change_the_receipt_or_financial_state(self):
        before = self.state()
        with patch("apps.notifications.services.create_notification", side_effect=RuntimeError) as delivery:
            with self.captureOnCommitCallbacks(execute=True):
                self.assertEqual(self.send(), 409)
        self.assertTrue(delivery.called)
        self.assertEqual(self.receipts().count(), 1)
        self.assertEqual(self.state(), before)

    def test_rollback_discards_callback_and_receipt(self):
        from apps.settlements.gateway_bridge import CaptureConfirmationView

        with self.captureOnCommitCallbacks(execute=True) as callbacks, transaction.atomic():
            CaptureConfirmationView._record(self.payment, "capture_requires_review", {})
            transaction.set_rollback(True)
        self.assertEqual(callbacks, [])
        self.assertFalse(self.notices.exists())
        self.assertFalse(self.receipts().exists())
