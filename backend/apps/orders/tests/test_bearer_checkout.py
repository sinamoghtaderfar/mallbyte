"""Real bearer requests and PostgreSQL transactions, without force_authenticate."""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Event
from time import monotonic, sleep
from unittest import skipUnless
from unittest.mock import patch

from django.db import close_old_connections, connection, connections, transaction
from django.test import TransactionTestCase, override_settings
from rest_framework.test import APIClient

from apps.accounts.auth_tokens import issue_user_tokens
from apps.accounts.models import Seller, User
from apps.accounts.offboarding import lock_seller
from apps.accounts.offboarding_models import SellerExitCase
from apps.inventory.models import Stock, Warehouse
from apps.orders.models import Cart, CartItem, Order
from apps.payments.models import Payment
from apps.products.models import Category, Product
from apps.settlements.models import ItemAllocation, SellerLedgerEntry


@skipUnless(connection.vendor == "postgresql", "PostgreSQL row locks required")
@override_settings(SETTLEMENTS_LEDGER_ENABLED=True)
class BearerCheckoutLocks(TransactionTestCase):
    rounds = 1

    def setUp(self):
        category = Category.objects.create(name="Concurrent checkout")
        warehouse = Warehouse.objects.create(name="Lock test", code="LOCK")
        self.users, self.tokens, self.carts, self.stocks, self.stores = [], [], [], [], []
        for i in range(2):
            user = User.objects.create_user(email=f"mutual{i}@example.com", is_seller=True, email_verified=True)
            self.users.append(user)
            self.tokens.append(str(issue_user_tokens(user).access_token))
            self.carts.append(Cart.objects.create(user=user))
            self.stores.append(Seller.objects.create(user=user, store_name=f"Shop {i}", status="approved"))
            product = Product.objects.create(
                seller=user, category=category, name=f"Item {i}", sku=f"MUTUAL-{i}",
                price=100, status=Product.StatusChoices.APPROVED, is_active=True,
            )
            self.stocks.append(Stock.objects.create(product=product, warehouse=warehouse, quantity=self.rounds))

    def add(self, buyer, store):
        CartItem.objects.create(cart=self.carts[buyer], product=self.stocks[store].product, quantity=1, unit_price=100)

    def checkout(self, buyer, key=0, barrier=None):
        def sync_cart(execute, sql, params, many, context):
            result = execute(sql, params, many, context)
            if barrier and 'FROM "orders_cart"' in sql and "FOR UPDATE" in sql:
                # Both bearer locks must be held before either discovers the other shop.
                barrier.wait(timeout=10)
            return result

        close_old_connections()
        try:
            client = APIClient()
            client.credentials(HTTP_AUTHORIZATION="Bearer " + self.tokens[buyer])
            with connection.execute_wrapper(sync_cart):
                response = client.post("/api/orders/orders/checkout/", {
                    "receiver_name": "Test Buyer", "receiver_phone": "1234567890", "province": "Berlin",
                    "city": "Berlin", "address": "Test address", "postal_code": "12345",
                    "idempotency_key": f"intent-{buyer}-{key}",
                }, format="json")
            return response.status_code
        finally:
            connections.close_all()

    def pair(self, buyers, barrier=None, key=0):
        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(self.checkout, buyer, key, barrier) for buyer in buyers]
            return [future.result(timeout=20) for future in futures]

    def assert_consistent(self, reserved):
        for stock, count in zip(self.stocks, reserved, strict=True):
            stock.refresh_from_db()
            self.assertEqual((stock.quantity, stock.reserved_quantity), (self.rounds, count))
        self.assertEqual(Order.objects.count(), sum(reserved))
        self.assertEqual(ItemAllocation.objects.count(), sum(reserved))
        for order in Order.objects.all():
            line = order.items.get()
            owner = line.product.seller_id
            self.assertEqual(line.financial_allocation.seller_id, owner)
            self.assertEqual(order.seller_fulfillments.get().seller_id, owner)
            if hasattr(line, "checkout_seller_id"):
                self.assertEqual(line.checkout_seller_id, owner)
        self.assertFalse(Payment.objects.exists())
        self.assertFalse(SellerLedgerEntry.objects.exists())

    def test_reciprocal_purchase(self):
        for key in range(self.rounds):
            self.add(0, 1)
            self.add(1, 0)
            self.assertEqual(self.pair([0, 1], Barrier(2), key), [201, 201])
        self.assertFalse(CartItem.objects.exists())
        self.assert_consistent([self.rounds, self.rounds])

    def test_same_buyer_replay(self):
        self.add(0, 1)
        self.assertEqual(self.pair([0, 0]), [201, 201])
        self.assert_consistent([0, 1])

    def test_competing_buyers_last_unit(self):
        self.add(0, 1)
        self.add(1, 1)
        self.assertEqual(sorted(self.pair([0, 1])), [201, 400])
        self.assertEqual(CartItem.objects.count(), 1)
        self.assert_consistent([0, 1])

    def wait_for_blocked_request(self):
        with connection.cursor() as cursor:
            deadline = monotonic() + 6
            while monotonic() < deadline:
                cursor.execute("SELECT pg_stat_clear_snapshot()")
                cursor.execute("""
                    SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE datname=current_database()
                                   AND pg_backend_pid() = ANY(pg_blocking_pids(pid)))
                """)
                if cursor.fetchone()[0]:
                    return
                sleep(0.02)
        self.fail("No competing lock observed")

    def change_first(self, change, status):
        self.add(0, 1)
        with ThreadPoolExecutor(max_workers=1) as pool:
            with transaction.atomic():
                change()
                waiting = pool.submit(self.checkout, 0)
                self.wait_for_blocked_request()
            self.assertEqual(waiting.result(timeout=10), status)
        self.assertEqual(CartItem.objects.count(), 1)
        self.assert_consistent([0, 0])

    def test_suspension_wins(self):
        self.change_first(lambda: User.objects.filter(pk=self.users[1].pk).update(is_active=False), 400)

    def test_revocation_wins(self):
        self.change_first(lambda: User.objects.filter(pk=self.users[0].pk).update(auth_version=99), 401)

    def restrict(self):
        seller = lock_seller(self.stores[1].pk)
        SellerExitCase.objects.create(seller=seller, voluntary=True, initiated_by=self.users[1], stage="restricted")

    def test_exit_wins(self):
        self.change_first(self.restrict, 400)

    def checkout_first(self, change):
        self.add(0, 1)
        start = Event()

        def competing_change():
            close_old_connections()
            try:
                self.assertTrue(start.wait(10))
                with transaction.atomic():
                    change()
            finally:
                connections.close_all()

        def after_locks():
            start.set()
            self.wait_for_blocked_request()
            return 0

        with ThreadPoolExecutor(max_workers=1) as pool:
            future = pool.submit(competing_change)
            with patch("apps.orders.serializers.shipping_charge", side_effect=after_locks):
                self.assertEqual(self.checkout(0), 201)
            future.result(timeout=10)
        self.assert_consistent([0, 1])

    def test_suspension_waits(self):
        self.checkout_first(lambda: User.objects.filter(pk=self.users[1].pk).update(is_active=False))

    def test_exit_waits(self):
        self.checkout_first(self.restrict)

    def test_seller_report_reader_does_not_block_checkout(self):
        self.add(0, 1)
        with ThreadPoolExecutor(max_workers=1) as pool:
            with transaction.atomic(), connection.cursor() as cursor:
                # The row lock held by an authenticated seller report.
                cursor.execute("SELECT id FROM accounts_user WHERE id = %s FOR SHARE", [self.users[1].pk])
                self.assertEqual(pool.submit(self.checkout, 0).result(timeout=8), 201)
        self.assert_consistent([0, 1])

    def test_privileged_buyer_requires_mfa(self):
        self.add(0, 1)
        User.objects.filter(pk=self.users[0].pk).update(is_staff=True)
        self.assertEqual(self.checkout(0), 401)
        self.assertEqual(CartItem.objects.count(), 1)
        self.assert_consistent([0, 0])

    def test_late_failure_releases_reservation_and_allows_retry(self):
        self.add(0, 1)
        with patch("apps.orders.serializers.create_order_notification", side_effect=RuntimeError("checkout rollback")):
            with self.assertRaisesRegex(RuntimeError, "checkout rollback"):
                self.checkout(0)
        self.assertEqual(CartItem.objects.count(), 1)
        self.assert_consistent([0, 0])
        self.assertEqual(self.checkout(0), 201)
        self.assert_consistent([0, 1])
