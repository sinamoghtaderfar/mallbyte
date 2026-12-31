"""Signed capture receipts must outlive rejected internal transitions."""
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from queue import Queue
from time import monotonic
from unittest.mock import patch

from django.core.exceptions import ValidationError
from django.db import IntegrityError, close_old_connections, connection, transaction
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase, APITransactionTestCase

from apps.inventory.models import Stock, StockMovement
from apps.notifications.models import Notification
from apps.orders.models import Order
from apps.orders.tasks import expire_pending_orders
from apps.payments.models import Payment, PaymentEvent
from apps.settlements.gateway_bridge import CaptureConfirmationView
from apps.settlements.models import SellerLedgerEntry
from apps.settlements.tests import test_settlement_integrations as integration
from apps.shipping.models import Shipment

BRIDGE = {
    "SETTLEMENTS_LEDGER_ENABLED": True,
    "SETTLEMENTS_ALLOW_SIGNED_MOCK_EVENTS": True,
    "SETTLEMENTS_CAPTURE_BRIDGE_SECRET": integration.CAPTURE_SECRET,
}


class CaptureFixture:
    checkout_and_payment = integration.FinancialIntegrationTests.checkout_and_payment

    def setUp(self):
        integration.FinancialIntegrationTests.setUp(self)
        self.order, self.payment = self.checkout_and_payment()
        self.client.force_authenticate(user=None)
        self.event = {
            "event": "payment.captured", "payment_id": self.payment.pk, "provider": "mock",
            "amount": "100.00", "currency": "IRR", "gateway_reference": "synthetic-capture",
            "confirmed_at": timezone.now().isoformat(),
        }

    def send(self, *, tamper=False, **changes):
        return integration.FinancialIntegrationTests.signed_post(
            self, "settlement-capture-confirmed", {**self.event, **changes}, integration.CAPTURE_SECRET, tamper=tamper,
        ).status_code

    def expire(self):
        Order.objects.filter(pk=self.order.pk).update(reservation_expires_at=timezone.now() - timedelta(seconds=1))

    def state(self):
        self.order.refresh_from_db()
        self.payment.refresh_from_db()
        stock = Stock.objects.get()
        return (
            self.payment.status, self.order.status, self.order.payment_status, stock.quantity, stock.reserved_quantity,
            StockMovement.objects.count(), SellerLedgerEntry.objects.count(),
            Notification.objects.filter(template_key="payment_successful").count(),
        )

    def receipts(self):
        return self.payment.events.filter(event_type="capture_requires_review")


@override_settings(**BRIDGE)
class CaptureReceiptTests(CaptureFixture, APITestCase):
    def test_expired_reservation_preserves_signed_fact_before_expiry(self):
        self.assertEqual(self.order.items.get().checkout_seller_id, self.seller.pk)
        self.expire()
        before = self.state()
        self.assertEqual(before[:5], ("pending", "pending_payment", "unpaid", 5, 1))
        self.assertEqual(self.send(), 409)
        self.assertEqual(self.state(), before)
        evidence = self.receipts().count()
        expired = expire_pending_orders()["expired"]
        after = self.state()
        self.assertEqual((evidence, expired, after), (1, 0, before))
        for operation in (self.order.cancel, self.payment.cancel, self.payment.mark_failed):
            with self.assertRaises(ValidationError):
                operation()

    def test_posting_rollback_keeps_one_receipt_and_matching_replay_posts_once(self):
        before = self.state()
        with patch("apps.settlements.services.post_captured_payment", side_effect=IntegrityError("synthetic rollback")):
            for _ in range(2):
                self.assertEqual(self.send(), 409)
                self.assertEqual(self.state(), before)
        self.assertEqual(self.receipts().count(), 1)
        self.assertFalse(PaymentEvent.objects.filter(event_type="payment_success").exists())
        self.assertEqual(self.send(), 200)
        after = self.state()
        self.assertEqual(after[3:5], (4, 0))
        self.assertEqual(after[-2:], (1, 1))
        self.assertEqual(self.send(), 200)
        self.assertEqual(self.state(), after)

    def test_late_capture_does_not_resurrect_cancelled_order_or_release_twice(self):
        self.expire()
        self.assertEqual(expire_pending_orders()["expired"], 1)
        before = self.state()
        self.assertEqual(before[0:2], ("cancelled", "cancelled"))
        self.assertEqual(before[3:5], (5, 0))
        for _ in range(2):
            self.assertEqual(self.send(), 409)
        self.assertEqual(self.state(), before)
        self.assertEqual(self.receipts().count(), 1)

    def test_disabled_posting_retains_verified_report_without_enabling_the_ledger(self):
        before = self.state()
        with self.settings(SETTLEMENTS_LEDGER_ENABLED=False):
            self.assertEqual(self.send(), 503)
            self.assertEqual(self.send(), 503)
            self.assertEqual(self.receipts().count(), 1)
            with self.assertRaises(ValidationError):
                self.payment.mark_success()
        self.assertEqual(self.state(), before)

    def test_inconsistent_shipment_keeps_receipt(self):
        Shipment.objects.create(order=self.order, user=self.customer)
        before = self.state()
        self.assertEqual(self.send(), 409)
        self.assertEqual(self.receipts().count(), 1)
        self.assertEqual(self.state(), before)

    def test_untrusted_or_unmatched_callback_cannot_create_matching_receipt(self):
        before = self.state()
        self.assertEqual(self.send(tamper=True), 403)
        self.assertFalse(self.payment.events.exclude(event_type="payment_created").exists())
        with self.settings(SETTLEMENTS_ALLOW_SIGNED_MOCK_EVENTS=False):
            self.assertEqual(self.send(), 409)
        self.assertFalse(self.payment.events.exclude(event_type="payment_created").exists())
        self.assertEqual(self.send(payment_id=self.payment.pk + 100000), 409)
        for changes in ({"provider": "stripe"}, {"amount": "99.99"}, {"currency": "USD"}):
            self.assertEqual(self.send(**changes), 409)
        self.assertFalse(self.receipts().exists())
        self.assertEqual(self.state(), before)

    def test_failed_attempt_with_late_capture_blocks_new_charge_and_order_expiry(self):
        self.payment.mark_failed()
        self.assertEqual(self.send(), 409)
        self.client.force_authenticate(self.customer)
        refused = self.client.post(reverse("payment-list"), {"order": self.order.pk, "provider": "mock"}, format="json")
        self.assertEqual(refused.status_code, 400)
        self.assertEqual(self.order.payments.count(), 1)
        self.expire()
        self.assertEqual(expire_pending_orders()["expired"], 0)
        self.assertEqual(self.receipts().count(), 1)
        self.assertEqual(self.state()[0], Payment.StatusChoices.FAILED)
        with self.assertRaises(ValidationError):
            self.order.cancel()

    def test_preassigned_or_competing_reference_cannot_replace_the_first_receipt(self):
        Payment.objects.filter(pk=self.payment.pk).update(gateway_reference=self.event["gateway_reference"])
        self.assertEqual(self.send(gateway_reference="other"), 409)
        self.assertEqual(self.payment.events.filter(event_type="capture_discrepancy").count(), 1)
        self.assertFalse(self.payment.events.filter(event_type__in=Payment.CAPTURE_RECEIPTS).exists())
        self.expire()
        self.assertEqual(self.send(), 409)
        original = self.receipts().get().data
        changed = (timezone.now() + timedelta(seconds=1)).isoformat()
        for _ in range(2):
            self.assertEqual(self.send(confirmed_at=changed), 409)
        self.assertEqual(self.receipts().get().data, original)
        self.assertEqual(self.payment.events.filter(event_type="capture_discrepancy").count(), 2)

    def test_verified_provider_capture_is_recorded_without_mock_privileges(self):
        Payment.objects.filter(pk=self.payment.pk).update(provider="stripe")
        with self.settings(SETTLEMENTS_ALLOW_SIGNED_MOCK_EVENTS=False):
            self.assertEqual(self.send(provider="stripe"), 200)
            self.assertEqual(self.send(provider="stripe"), 200)
        self.assertEqual(self.state()[-2:], (1, 1))
        self.assertFalse(Payment.pending_capture_reviews(self.order).exists())

    def test_pending_receipt_cannot_be_claimed_by_another_payment(self):
        self.expire()
        self.assertEqual(self.send(), 409)
        other_order = Order.objects.create(user=self.customer, subtotal=100)
        second = Payment.objects.create(order=other_order, amount=100, provider="mock", user=self.customer)
        self.assertEqual(self.send(payment_id=second.pk), 409)
        self.assertFalse(second.events.filter(event_type__in=Payment.CAPTURE_RECEIPTS).exists())
        self.assertEqual(second.events.filter(event_type="capture_discrepancy").count(), 1)
        with self.assertRaises(ValidationError):
            second.mark_success(gateway_reference=self.event["gateway_reference"])
        self.assertEqual(self.receipts().count(), 1)
        self.assertEqual(self.send(payment_id=second.pk, gateway_reference="distinct"), 200)

    def test_different_references_require_review_and_prevent_automatic_replay(self):
        with self.settings(SETTLEMENTS_LEDGER_ENABLED=False):
            self.assertEqual(self.send(), 503)
        self.assertEqual(self.send(gateway_reference="second"), 409)
        self.assertEqual(self.send(), 409)
        self.assertEqual(set(self.receipts().values_list("data__gateway_reference", flat=True)), {"synthetic-capture", "second"})
        self.assertEqual(self.state()[:5], ("pending", "pending_payment", "unpaid", 5, 1))

    def test_conflicting_completed_replay_cannot_repost(self):
        self.assertEqual(self.send(), 200)
        after = self.state()
        self.assertEqual(self.send(gateway_reference="unrelated"), 409)
        self.assertEqual(self.send(amount="1000.00"), 409)
        self.assertEqual(self.send(), 200)
        self.assertEqual(self.state(), after)
        self.assertEqual(self.payment.events.filter(event_type="capture_received").count(), 1)
        self.assertEqual(self.payment.events.filter(event_type="payment_success").count(), 1)
        self.assertFalse(self.receipts().exists())


@override_settings(**BRIDGE)
class CaptureCommitTests(CaptureFixture, APITransactionTestCase):
    def test_receipt_survives_unexpected_posting_exception_with_incidental_bearer_header(self):
        before = self.state()
        self.client.credentials(HTTP_AUTHORIZATION="Bearer unused-by-signed-bridge")
        with patch("apps.settlements.services.post_captured_payment", side_effect=RuntimeError("synthetic outage")):
            with self.assertRaises(RuntimeError):
                self.send()
        self.assertEqual(self.state(), before)
        self.assertEqual(self.payment.events.filter(event_type="capture_received").count(), 1)
        self.assertTrue(Payment.pending_capture_reviews(self.order).exists())
        self.assertEqual(self.receipts().count(), 1)
        self.expire()
        self.assertEqual(expire_pending_orders()["expired"], 0)

    def test_expiry_selected_before_receipt_rechecks_under_order_lock(self):
        self.expire()
        pid = Queue()

        def run_expiry():
            close_old_connections()
            try:
                with transaction.atomic(), connection.cursor() as cursor:
                    cursor.execute("SET LOCAL lock_timeout = '8s'")
                    cursor.execute("SELECT pg_backend_pid()")
                    pid.put(cursor.fetchone()[0])
                    return expire_pending_orders()["expired"]
            finally:
                close_old_connections()

        record = CaptureConfirmationView._record
        with ThreadPoolExecutor(max_workers=1) as pool:
            def pause_before_receipt(payment, event_type, data):
                nonlocal expiry
                if event_type == "capture_received":
                    expiry = pool.submit(run_expiry)
                    wait_for_order_lock(pid.get(timeout=3))
                record(payment, event_type, data)

            def wait_for_order_lock(worker):
                with connection.cursor() as cursor:
                    deadline = monotonic() + 4
                    while monotonic() < deadline:
                        cursor.execute("SELECT pg_backend_pid() = ANY(pg_blocking_pids(%s))", [worker])
                        if cursor.fetchone()[0]:
                            return
                    self.fail("Expiry did not reach the contested order")

            expiry = None
            with patch.object(CaptureConfirmationView, "_record", side_effect=pause_before_receipt):
                self.assertEqual(self.send(), 409)
            self.assertIsNotNone(expiry)
            self.assertEqual(expiry.result(timeout=10), 0)
        self.assertEqual(self.receipts().count(), 1)
        self.assertEqual(self.state()[:5], ("pending", "pending_payment", "unpaid", 5, 1))
