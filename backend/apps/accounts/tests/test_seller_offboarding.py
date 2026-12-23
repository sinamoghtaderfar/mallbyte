from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Event
from unittest.mock import patch

from django.core.exceptions import PermissionDenied
from django.db import close_old_connections, connections, transaction
from django.test import TransactionTestCase, override_settings, skipUnlessDBFeature
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from apps.accounts.auth_tokens import issue_user_tokens
from apps.accounts.mfa import issue_privileged_tokens
from apps.accounts.mfa_models import AdminMFADevice, SecurityNotice
from apps.accounts.models import Seller, User
from apps.accounts.offboarding_models import SellerExitCase
from apps.inventory.models import Stock, Warehouse
from apps.notifications.models import Notification
from apps.orders.models import Order, OrderItem, SellerOrderFulfillment, SellerOrderFulfillmentHistory
from apps.payments.models import Payment
from apps.products.models import Category, Product
from apps.rbac.models import AdminLog, Permission, Role, RolePermission, UserRole
from apps.rbac.utils import get_user_permissions
from apps.returns.models import ReturnRequest
from apps.settlements.models import SellerLedgerEntry
from apps.settlements.services import (
    build_order_allocations,
    post_captured_payment,
    post_confirmed_payout,
)
from apps.support.models import SupportTicket

BASE = "/api/auth/admin/seller-exits/"
OWN = "/api/auth/seller/exits/"


def session(user, verified=False):
    user.refresh_from_db()
    if verified:
        device = AdminMFADevice.objects.create(user=user, enabled=True)
        token = issue_privileged_tokens(user, device)
    else:
        token = issue_user_tokens(user)
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token.access_token}")
    return client


def account(name, **flags):
    return User.objects.create_user(email=name + "@example.invalid", email_verified=True, **flags)


def operator(name, code):
    user = account(name)
    role = Role.objects.create(name=name)
    perm, _ = Permission.objects.get_or_create(
        codename=code, defaults={"name": code, "module": "accounts"}
    )
    RolePermission.objects.create(role=role, permission=perm)
    UserRole.objects.create(user=user, role=role)
    return session(user, True)


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class SellerExitTests(APITestCase):
    def setUp(self):
        self.owner = account("seller", is_seller=True)
        self.seller = Seller.objects.create(
            user=self.owner, store_name="Synthetic studio", status="approved"
        )
        self.vendor = session(self.owner)
        self.manager = operator("coordinator", "manage_seller_exit")
        self.finance = operator("finance", "clear_seller_finances")
        self.ops = operator("operations", "manage_orders")
        self.root = session(account("final", is_superuser=True, is_staff=True), True)
        self.customer = account("shopper")
        self.shop = session(self.customer)
        self.product = Product.objects.create(
            seller=self.owner,
            category=Category.objects.create(name="Prints"),
            name="Print",
            sku="S-1",
            price=100,
            is_active=True,
            status="approved",
        )
        self.stock = Stock.objects.create(
            product=self.product,
            warehouse=Warehouse.objects.create(name="Local", code="LOCAL"),
            quantity=10,
        )
        self.data = {
            "seller_id": self.seller.pk,
            "confirmation": self.seller.store_slug,
            "reason": "Synthetic closure request",
        }

    def start(self):
        result = self.manager.post(BASE, self.data)
        self.assertEqual(result.status_code, 201, result.data)
        self.pk = result.data["id"]
        self.url = f"{BASE}{self.pk}/"

    def action(self, client, action, expected=200):
        response = client.post(self.url, {"action": action, "reason": "Independent synthetic review"})
        self.assertEqual(response.status_code, expected, response.data)

    def test_isolation_confirmation_and_nonprivileged_session(self):
        self.assertEqual(self.shop.post(OWN, self.data).status_code, 403)
        self.assertEqual(
            self.vendor.post(OWN, {**self.data, "confirmation": "different"}).status_code, 400
        )
        case = self.vendor.post(OWN, self.data)
        self.assertEqual(case.status_code, 201)
        self.assertEqual(self.manager.post(BASE, self.data).status_code, 409)
        self.assertEqual(self.shop.get(f"{OWN}{case.data['id']}/").status_code, 404)
        self.assertEqual(self.vendor.get(BASE).status_code, 403)
        old = session(User.objects.get(email="coordinator@example.invalid"))
        self.assertEqual(old.get(BASE).status_code, 401)

    def test_personal_exit_history_has_no_operational_or_financial_diagnostics(self):
        response = self.vendor.post(OWN, self.data)
        self.assertEqual(response.status_code, 201)
        case = self.vendor.get(f"{OWN}{response.data['id']}/")
        self.assertEqual(case.status_code, 200)
        for key in ("financial", "financial_clear", "operational", "finance_current", "open_fulfillments"):
            self.assertNotIn(key, case.data)
        self.assertNotIn("open_fulfillments", self.vendor.get(OWN).data["results"][0])

    def test_restrictions_cancellation_and_no_republication(self):
        self.start()
        self.action(self.manager, "restrict")
        self.product.refresh_from_db()
        self.assertFalse(self.product.is_active)
        with self.assertRaises(PermissionDenied):
            self.stock.reserve(1)
        self.product.is_active = True
        with self.assertRaises(PermissionDenied):
            self.product.save()
        self.assertEqual(
            self.shop.post(
                reverse("cart-add-item"), {"product": self.product.pk, "quantity": 1}
            ).status_code,
            400,
        )
        self.assertEqual(
            self.vendor.patch("/api/auth/seller/store/", {"description": "Changed"}).status_code, 403
        )
        self.action(self.manager, "cancel")
        self.product.refresh_from_db()
        self.assertFalse(self.product.is_active)
        self.assertEqual(self.product.status, "draft")
        self.action(self.root, "complete", 409)
        self.assertEqual(self.manager.post(BASE, self.data).status_code, 201)

    @override_settings(SELLER_OFFBOARDING_RETURN_HOLD_DAYS=30, SETTLEMENTS_LEDGER_ENABLED=True)
    def test_finalization_rechecks_clearances_balances_and_sessions(self):
        role = Role.objects.create(name="seller-only")
        perm, _ = Permission.objects.get_or_create(
            codename="add_product", defaults={"module": "products", "name": "Add"}
        )
        RolePermission.objects.create(role=role, permission=perm)
        UserRole.objects.create(user=self.owner, role=role)
        self.start()
        self.action(self.manager, "restrict")
        self.action(self.root, "complete", 409)
        self.action(self.ops, "operations")
        self.action(self.finance, "finance")
        # Late-arriving historical capture and independently confirmed payout.
        delivered = timezone.now() - timedelta(days=60)
        order = Order.objects.create(
            user=self.customer, subtotal=100, status="delivered", delivered_at=delivered
        )
        OrderItem.objects.create(
            order=order,
            product=self.product, checkout_seller_id=self.product.seller_id,
            product_name="Print",
            product_sku="S-1",
            quantity=1,
            unit_price=100,
            total_price=100,
        )
        build_order_allocations(order)
        pay = Payment.objects.create(
            order=order, user=self.customer, status="success", paid_at=delivered, amount=100
        )
        post_captured_payment(pay)
        self.action(self.root, "complete", 409)
        post_confirmed_payout(
            seller_id=self.owner.pk,
            currency="IRR",
            amount=90,
            external_reference="synthetic-receipt",
            idempotency_key="test-confirmed-payout",
            confirmed_at=timezone.now(),
        )
        self.action(self.root, "complete", 409)
        self.action(self.finance, "finance")
        self.action(self.root, "complete")
        self.seller.refresh_from_db()
        self.owner.refresh_from_db()
        self.assertFalse(self.owner.is_seller)
        self.assertTrue(self.owner.is_active)
        self.assertNotIn("add_product", get_user_permissions(self.owner))
        self.assertEqual(self.seller.status, "offboarded")
        self.assertEqual(self.vendor.get("/api/auth/profile/").status_code, 401)
        self.assertEqual(session(self.owner).get("/api/auth/profile/").status_code, 200)
        self.assertEqual(SellerLedgerEntry.objects.filter(seller=self.owner).count(), 2)
        case = SellerExitCase.objects.get(pk=self.pk)
        self.assertEqual(case.events.count(), 6)
        self.assertEqual(Notification.objects.filter(related_object_type="seller_exit").count(), 6)
        audit = AdminLog.objects.filter(details__case_id=self.pk)
        self.assertEqual(audit.filter(details__has_key="resulting").count(), 6)
        self.assertEqual(audit.filter(details__outcome="rejected").count(), 3)
        self.assertTrue(SecurityNotice.objects.filter(recipient=self.owner.email).exists())

    def test_restriction_rolls_back_if_notice_cannot_be_queued(self):
        self.start()
        with patch(
            "apps.accounts.offboarding.queue_notice", side_effect=RuntimeError("outbox unavailable")
        ):
            with self.assertRaises(RuntimeError):
                self.manager.post(self.url, {"action": "restrict", "reason": "Synthetic restriction"})
        self.product.refresh_from_db()
        self.assertTrue(self.product.is_active)
        case = SellerExitCase.objects.get(pk=self.pk)
        self.assertEqual(case.stage, "requested")
        self.assertEqual(list(case.events.values_list("action", flat=True)), ["request"])
        self.assertEqual(Notification.objects.filter(related_object_type="seller_exit").count(), 1)

    def test_admin_resolves_suspended_seller_and_preserves_unrelated_business_grant(self):
        role = Role.objects.create(name="analyst-and-seller")
        for code in ("add_product", "view_platform_analytics"):
            permission, _ = Permission.objects.get_or_create(
                codename=code, defaults={"name": code, "module": "analytics"}
            )
            RolePermission.objects.create(role=role, permission=permission)
        link = UserRole.objects.create(user=self.owner, role=role)
        self.seller.status = "suspended"
        self.seller.save(update_fields=["status"])
        self.owner.is_active = False
        self.owner.save(update_fields=["is_active"])
        self.start()
        self.action(self.manager, "restrict")
        self.action(self.ops, "operations")
        self.action(self.finance, "finance")
        self.action(self.root, "complete")
        link.refresh_from_db()
        self.owner.refresh_from_db()
        self.assertTrue(link.is_active)
        self.assertFalse(self.owner.is_active)
        self.assertFalse(self.owner.is_seller)
        self.owner.is_active = True
        self.owner.save(update_fields=["is_active"])
        self.assertIn("view_platform_analytics", get_user_permissions(self.owner))
        self.assertNotIn("add_product", get_user_permissions(self.owner))

    def test_return_refund_support_and_negative_balance_block_separate_reviews(self):
        order = Order.objects.create(user=self.customer, subtotal=100, status="cancelled")
        OrderItem.objects.create(order=order, product=self.product, checkout_seller_id=self.product.seller_id, quantity=1, unit_price=100)
        ReturnRequest.objects.create(order=order, customer=self.customer, status="refund_pending")
        SupportTicket.objects.create(
            order=order, product=self.product, customer=self.customer, subject="Delivery issue"
        )
        Seller.objects.filter(pk=self.seller.pk).update(balance=-10)
        self.start()
        self.action(self.manager, "restrict")
        detail = self.finance.get(self.url).data
        self.assertEqual(detail["operational"]["Open returns"], 1)
        self.assertEqual(detail["operational"]["Open support tickets"], 1)
        self.assertEqual(detail["financial"]["Pending refund decisions"], 1)
        self.assertEqual(detail["financial"]["Legacy seller balance"], 1)
        self.assertNotIn("financial", self.ops.get(self.url).data)
        self.action(self.finance, "finance", 409)
        self.action(self.ops, "operations", 409)

    def test_stale_cart_edits_and_restricted_catalog_deletion(self):
        added = self.shop.post(reverse("cart-add-item"), {"product": self.product.pk, "quantity": 2})
        self.assertEqual(added.status_code, 200, added.data)
        item_id = added.data["items"][0]["id"]
        self.start()
        self.action(self.manager, "restrict")
        item_url = f"/api/orders/cart/items/{item_id}/"
        self.assertEqual(self.shop.patch(item_url, {"quantity": 3}).status_code, 400)
        self.assertEqual(self.shop.patch(item_url, {"quantity": 1}).status_code, 200)
        self.assertEqual(self.shop.delete(item_url).status_code, 200)
        self.assertEqual(
            self.vendor.delete(f"/api/products/products/{self.product.pk}/").status_code, 403
        )
        self.assertTrue(Product.objects.filter(pk=self.product.pk).exists())

    @override_settings(SELLER_OFFBOARDING_RETURN_HOLD_DAYS=30)
    def test_seller_delivery_window_in_mixed_order(self):
        order = Order.objects.create(user=self.customer, subtotal=100, status="processing")
        OrderItem.objects.create(order=order, product=self.product, checkout_seller_id=self.product.seller_id, quantity=1, unit_price=100)
        fulfillment = SellerOrderFulfillment.objects.create(
            order=order, seller=self.owner, status="delivered"
        )
        event = SellerOrderFulfillmentHistory.objects.create(
            fulfillment=fulfillment, new_status="delivered"
        )
        self.start()
        self.assertEqual(self.ops.get(self.url).data["operational"]["Customer protection period"], 1)
        SellerOrderFulfillmentHistory.objects.filter(pk=event.pk).update(
            created_at=timezone.now() - timedelta(days=60)
        )
        self.assertEqual(self.ops.get(self.url).data["operational"]["Customer protection period"], 0)

    def test_readmission_requires_owner_request_and_independent_new_decision(self):
        Role.objects.get_or_create(name="vendor")
        self.start()
        self.action(self.manager, "restrict")
        self.action(self.ops, "operations")
        self.action(self.finance, "finance")
        self.action(self.root, "complete")
        verify_url = reverse("admin_seller_verify", args=[self.seller.pk])
        self.assertEqual(self.root.post(verify_url).status_code, 400)
        own = session(self.owner)
        case_url = f"{OWN}{self.pk}/"
        self.assertTrue(own.get(case_url).data["can_reapply"])
        self.assertEqual(own.get(reverse("product-my-products")).status_code, 403)
        self.assertEqual(own.get("/api/orders/cart/").status_code, 200)
        removal = self.root.delete(
            reverse("admin_delete_user", args=[self.owner.pk]),
            {"reason": "Synthetic deletion check", "confirm_email": self.owner.email},
            format="json",
        )
        self.assertEqual(removal.status_code, 409)
        self.assertEqual(
            self.shop.post(case_url, {"reason": "Reapply for seller review"}).status_code, 404
        )
        self.assertEqual(own.post(case_url, {"reason": "Reapply for seller review"}).status_code, 200)
        self.assertEqual(operator("reviewer", "approve_seller").post(verify_url).status_code, 403)
        self.assertEqual(self.root.post(verify_url).status_code, 200)
        self.seller.refresh_from_db()
        self.product.refresh_from_db()
        self.assertTrue(self.seller.is_verified)
        self.assertFalse(self.product.is_active)
        self.assertEqual(SellerExitCase.objects.get(pk=self.pk).stage, "readmitted")
        self.assertEqual(self.manager.post(BASE, self.data).status_code, 201)

    def test_open_orders_and_independent_decisions(self):
        order = Order.objects.create(user=self.customer, subtotal=100)
        OrderItem.objects.create(
            order=order,
            product=self.product, checkout_seller_id=self.product.seller_id,
            product_name="Print",
            product_sku="S-1",
            quantity=1,
            unit_price=100,
            total_price=100,
        )
        self.start()
        self.action(self.manager, "restrict")
        self.action(self.ops, "operations", 409)
        self.action(self.root, "complete", 409)
        order.status = "cancelled"
        order.save()
        self.action(self.root, "operations")
        self.action(self.root, "finance", 403)
        self.action(self.root, "complete", 403)
        self.assertTrue(order.items.filter(product=self.product).exists())


class SellerExitRaceTests(TransactionTestCase):
    @skipUnlessDBFeature("has_select_for_update_nowait")
    def test_finalization_conflicts_with_uncommitted_stock_evidence(self):
        seller = Seller.objects.create(
            user=account("race-shop", is_seller=True), store_name="Print studio", status="approved"
        )
        product = Product.objects.create(
            seller=seller.user,
            category=Category.objects.create(name="Prints"),
            name="Print",
            sku="L-1",
            price=10,
            is_active=False,
            status="draft",
        )
        stock = Stock.objects.create(
            product=product, warehouse=Warehouse.objects.create(code="L", name="Local"), quantity=1
        )
        manager = operator("review-coordinator", "manage_seller_exit")
        case = manager.post(
            BASE,
            {"seller_id": seller.pk, "confirmation": seller.store_slug, "reason": "Close this store"},
        )
        url = f"{BASE}{case.data['id']}/"
        for actor, action in [
            (manager, "restrict"),
            (operator("ops", "manage_orders"), "operations"),
            (operator("finance", "clear_seller_finances"), "finance"),
        ]:
            self.assertEqual(
                actor.post(url, {"action": action, "reason": "Independent review"}).status_code, 200
            )
        root = session(account("finalizer", is_superuser=True), True)

        def finish():
            close_old_connections()
            try:
                return root.post(url, {"action": "complete", "reason": "Final case review"}).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=1) as pool:
            with transaction.atomic():
                Stock.objects.select_for_update().get(pk=stock.pk)
                self.assertEqual(pool.submit(finish).result(timeout=10), 409)
            self.assertEqual(pool.submit(finish).result(timeout=10), 200)
        self.assertEqual(seller.exit_cases.get().events.filter(action="complete").count(), 1)

    @skipUnlessDBFeature("has_select_for_update")
    def test_concurrent_requests_leave_one_case_one_notice(self):
        manager = operator("race-manager", "manage_seller_exit")
        seller = Seller.objects.create(
            user=account("race-owner", is_seller=True), store_name="Race studio", status="approved"
        )
        payload = {
            "seller_id": seller.pk,
            "confirmation": seller.store_slug,
            "reason": "Synthetic closure request",
        }
        ready = Event()

        def request_again():
            close_old_connections()
            try:
                ready.set()
                return manager.post(BASE, payload).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=1) as pool:
            with transaction.atomic():
                self.assertEqual(manager.post(BASE, payload).status_code, 201)
                future = pool.submit(request_again)
                self.assertTrue(ready.wait(5))
            self.assertEqual(future.result(timeout=10), 409)
        self.assertEqual(seller.exit_cases.count(), 1)
        self.assertEqual(Notification.objects.filter(related_object_type="seller_exit").count(), 1)
