from unittest.mock import patch

from django.test import override_settings
from rest_framework.test import APITestCase

from apps.inventory.models import StockMovement
from apps.notifications.models import Notification
from apps.orders.models import Order, OrderStatusHistory
from apps.payments.models import Payment, PaymentEvent
from apps.payments.tests import test_payment_integrity as integrity


@override_settings(SETTLEMENTS_ALLOW_MOCK_SUCCESS=True)
class PaymentActionTransactionTests(APITestCase):
    setUp = integrity.PaymentIntegrityTests.setUp

    def payment(self):
        return Payment.objects.create(order=self.order, user=self.customer, amount=self.order.total_amount)

    def assert_unchanged(self, payment):
        payment.refresh_from_db()
        self.order.refresh_from_db()
        self.stock.refresh_from_db()
        self.assertEqual(payment.status, Payment.StatusChoices.PENDING)
        self.assertEqual(self.order.status, Order.StatusChoices.PENDING_PAYMENT)
        self.assertEqual(self.order.payment_status, Order.PaymentStatusChoices.UNPAID)
        self.assertEqual(self.stock.quantity, 10)
        self.assertEqual(self.stock.reserved_quantity, 2)
        self.assertFalse(PaymentEvent.objects.filter(payment=payment).exists())
        self.assertFalse(OrderStatusHistory.objects.filter(order=self.order).exists())
        self.assertFalse(StockMovement.objects.exists())

    def failed_notification(self, action, target="apps.payments.views.create_payment_notification"):
        payment = self.payment()
        with patch(target, side_effect=RuntimeError("Notification unavailable")):
            with self.assertRaises(RuntimeError):
                self.client.post(f"/api/payments/payments/{payment.pk}/{action}/", {}, format="json")
        self.assert_unchanged(payment)

    def test_success_notification_failure_rolls_back_payment_order_and_inventory(self):
        # Capture side effects live in Payment.mark_success (ARCH-002).
        self.failed_notification("mark-success", "apps.payments.services.create_payment_notification")

    def test_failed_notification_rolls_back_payment_and_order(self):
        self.failed_notification("mark-failed")

    def test_cancel_notification_failure_rolls_back_payment(self):
        self.failed_notification("cancel")

    def test_audit_event_failure_rolls_back_payment_success(self):
        payment = self.payment()
        with patch("apps.payments.views.PaymentEvent.objects.create", side_effect=RuntimeError("Audit unavailable")):
            with self.assertRaises(RuntimeError):
                self.client.post(f"/api/payments/payments/{payment.pk}/mark-success/", {}, format="json")
        self.assert_unchanged(payment)

    def test_mock_success_writes_one_event_with_actor_and_one_notification(self):
        payment = self.payment()
        response = self.client.post(f"/api/payments/payments/{payment.pk}/mark-success/", {}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        events = PaymentEvent.objects.filter(payment=payment, event_type="payment_success")
        self.assertEqual(events.count(), 1)
        self.assertEqual(events.get().created_by, self.customer)
        self.assertEqual(
            Notification.objects.filter(template_key="payment_successful", related_object_id=str(payment.pk)).count(),
            1,
        )
        replay = self.client.post(f"/api/payments/payments/{payment.pk}/mark-success/", {}, format="json")
        self.assertEqual(replay.status_code, 400)
        self.assertEqual(events.count(), 1)

    def test_direct_mark_success_writes_event_and_notification(self):
        payment = self.payment()
        payment.mark_success(gateway_reference="direct-capture")
        self.assertEqual(PaymentEvent.objects.filter(payment=payment, event_type="payment_success").count(), 1)
        self.assertEqual(
            Notification.objects.filter(template_key="payment_successful", related_object_id=str(payment.pk)).count(),
            1,
        )
