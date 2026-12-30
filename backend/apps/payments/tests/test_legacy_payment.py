from datetime import timedelta
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.inventory.models import Stock, StockMovement
from apps.orders.models import Order, OrderItem, SellerOrderFulfillment
from apps.orders.ownership import seller_items
from apps.orders.tasks import expire_pending_orders
from apps.payments.models import Payment, PaymentEvent
from apps.payments.tests import test_payment_integrity
from apps.settlements.models import ItemAllocation, SellerLedgerEntry
from apps.settlements.tests import test_settlement_integrations
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder
from apps.shipping.models import Shipment


class LegacyPaymentTests(APITestCase):
    setUp = test_payment_integrity.PaymentIntegrityTests.setUp

    def pending(self, *, mixed=False, allocated=False):
        order = Order.objects.create(
            user=self.customer, subtotal=200000, receiver_name="Buyer", city="Berlin",
            address="Test", postal_code="12345",
        )
        line = OrderItem.objects.create(
            order=order, product=self.product, warehouse=self.warehouse,
            quantity=1 if mixed else 2, unit_price=100000,
        )
        if allocated:
            ItemAllocation.objects.create(
                order_item=line, seller=self.admin, currency="IRR", quantity=2, gross=200000,
                discount=0, shipping=0, tax=0, charged=200000, merchandise_net=200000,
                commission_rate=10, commission=20000, seller_payable=180000,
            )
        if mixed:
            builder = RefundEvidenceBuilder()
            sibling = builder.seller()
            product = builder.product(sibling, price=100000)
            Stock.objects.create(product=product, warehouse=self.warehouse, quantity=5, reserved_quantity=1)
            OrderItem.objects.create(
                order=order, product=product, warehouse=self.warehouse,
                checkout_seller=sibling, quantity=1, unit_price=100000,
            )
        SellerOrderFulfillment.objects.create(order=order, seller=self.admin, status="pending_payment")
        payment = Payment.objects.create(order=order, user=self.customer, provider="mock", amount=order.total_amount)
        return order, payment

    def state(self, order, payment):
        return (
            Order.objects.values().get(pk=order.pk), Payment.objects.values().get(pk=payment.pk),
            list(order.seller_fulfillments.values()), list(order.status_history.values()),
            list(Shipment.objects.filter(order=order).values()), self.stock_state(),
            list(Stock.objects.order_by("pk").values()), StockMovement.objects.count(),
            PaymentEvent.objects.count(), SellerLedgerEntry.objects.count(),
        )

    def stock_state(self):
        self.stock.refresh_from_db()
        return self.stock.quantity, self.stock.reserved_quantity

    def test_unresolved_capture_never_consumes_reservations(self):
        for mixed in (False, True):
            for ledger in (False, True):
                with self.subTest(mixed=mixed, ledger=ledger), self.settings(SETTLEMENTS_LEDGER_ENABLED=ledger), transaction.atomic():
                    order, payment = self.pending(mixed=mixed)
                    before = self.state(order, payment)
                    try:
                        payment.mark_success()
                    except ValidationError:
                        self.assertEqual(self.state(order, payment), before)
                    else:
                        with self.assertRaises(ValidationError):
                            Shipment.create_from_order(order)
                        self.fail(f"Paid an unshippable order, stock={self.stock_state()}")
                    self.assertFalse(seller_items(self.admin.pk).filter(order=order).exists())
                    transaction.set_rollback(True)

    @override_settings(SETTLEMENTS_LEDGER_ENABLED=False)
    def test_legacy_dispatch_cannot_replace_evidence_or_prevent_later_seller_dispatch(self):
        for allocated in (False, True):
            with self.subTest(allocated=allocated), transaction.atomic():
                order, payment = self.pending(allocated=allocated)
                dispatch = Shipment.objects.create(order=order, user=self.customer)
                before = self.state(order, payment)
                with self.assertRaises(ValidationError):
                    payment.mark_success()
                self.assertEqual(self.state(order, payment), before)
                if allocated:
                    Shipment.objects.filter(pk=dispatch.pk).update(status=Shipment.StatusChoices.CANCELLED)
                    payment.mark_success()
                    shipment = Shipment.create_from_order(order)
                    self.assertEqual(shipment.seller_fulfillment.seller_id, self.admin.pk)
                    self.assertFalse(SellerLedgerEntry.objects.exists())
                transaction.set_rollback(True)

    @override_settings(SETTLEMENTS_LEDGER_ENABLED=True)
    def test_allocation_only_capture_is_shippable_and_replay_is_safe(self):
        order, payment = self.pending(allocated=True)
        payment.mark_success(gateway_reference="legacy-confirmed")
        shipment = Shipment.create_from_order(order)
        self.assertEqual(shipment.seller_fulfillment.seller_id, self.admin.pk)
        before = self.state(order, payment)
        with self.assertRaises(ValidationError):
            payment.mark_success(gateway_reference="legacy-confirmed")
        self.assertEqual(self.state(order, payment), before)
        self.assertEqual(SellerLedgerEntry.objects.get().amount, Decimal("180000.00"))

    def test_existing_capture_is_never_reclassified_by_ownership(self):
        order, payment = self.pending()
        Order.objects.filter(pk=order.pk).update(status="paid", payment_status="paid")
        Payment.objects.filter(pk=payment.pk).update(status="success", gateway_reference="prior-capture")
        before = self.state(order, payment)
        with self.assertRaises(ValidationError):
            payment.mark_success()
        with self.assertRaises(ValidationError):
            Shipment.create_from_order(order)
        self.assertEqual(self.state(order, payment), before)

    def test_signed_exception_is_recorded_once_and_blocks_false_failure(self):
        self.assert_signed_hold(mixed=False)

    def test_signed_mixed_exception_keeps_all_reservations(self):
        self.assert_signed_hold(mixed=True)

    @override_settings(
        SETTLEMENTS_LEDGER_ENABLED=True, SETTLEMENTS_ALLOW_SIGNED_MOCK_EVENTS=True,
        SETTLEMENTS_CAPTURE_BRIDGE_SECRET=test_settlement_integrations.CAPTURE_SECRET,
    )
    def assert_signed_hold(self, *, mixed):
        order, payment = self.pending(mixed=mixed)
        stock = list(Stock.objects.order_by("pk").values())
        event = {
            "event": "payment.captured", "payment_id": payment.pk, "provider": "mock",
            "amount": str(payment.amount), "currency": "IRR", "gateway_reference": "verified-legacy-1",
            "confirmed_at": timezone.now().isoformat(),
        }
        for _ in range(2):
            response = test_settlement_integrations.FinancialIntegrationTests.signed_post(
                self, "settlement-capture-confirmed", event, test_settlement_integrations.CAPTURE_SECRET,
            )
            self.assertEqual(response.status_code, 409)
        evidence = payment.events.get(event_type="capture_requires_review")
        self.assertEqual(evidence.data["gateway_reference"], event["gateway_reference"])
        self.assertEqual(evidence.old_status, evidence.new_status)
        for operation in (payment.mark_failed, payment.cancel, order.cancel):
            with self.assertRaises(ValidationError):
                operation()
        Order.objects.filter(pk=order.pk).update(reservation_expires_at=timezone.now() - timedelta(seconds=30))
        self.assertEqual(expire_pending_orders(), {"expired": 0})
        self.assertEqual(self.stock_state(), (10, 2))
        self.assertEqual(list(Stock.objects.order_by("pk").values()), stock)
        self.assertFalse(StockMovement.objects.exists())
        self.assertFalse(SellerLedgerEntry.objects.exists())
        payment.refresh_from_db()
        self.assertEqual(payment.status, "pending")

    def test_unresolved_payment_initiation_is_rejected(self):
        order, _ = self.pending()
        response = self.client.post("/api/payments/payments/", {"order": order.pk, "provider": "mock"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(order.payments.count(), 1)
