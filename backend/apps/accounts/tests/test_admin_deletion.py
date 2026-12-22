"""Exercise the normal guarded JWT endpoints against synthetic accounts."""
from concurrent.futures import ThreadPoolExecutor
from threading import Event
from unittest.mock import patch

from django.core.cache import cache
from django.db import close_old_connections, connections, transaction
from django.test import TransactionTestCase, skipUnlessDBFeature
from rest_framework.test import APIClient, APITestCase

from apps.accounts.auth_tokens import issue_user_tokens
from apps.accounts.cookies import get_refresh_cookie_name
from apps.accounts.mfa import issue_privileged_tokens
from apps.accounts.mfa_models import AdminMFAChallenge, AdminMFADevice
from apps.accounts.models import OTP, Seller, User
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.rbac.models import AdminLog, Permission, Role, RolePermission, UserRole


def guarded_client(user):
    device = AdminMFADevice.objects.create(user=user, enabled=True)
    user.refresh_from_db()
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {issue_privileged_tokens(user, device).access_token}")
    return client


def grant(user, code):
    role = Role.objects.create(name=f"lifecycle-{user.pk}-{code}")
    perm, _ = Permission.objects.get_or_create(codename=code, defaults={"name": code, "module": "accounts"})
    RolePermission.objects.create(role=role, permission=perm)
    UserRole.objects.create(user=user, role=role)
    return role


def remove(client, user, **changes):
    data = {"reason": "Customer confirmed closure", "confirm_email": user.email, **changes}
    return client.delete(f"/api/auth/admin/users/{user.pk}/delete/", data, format="json")


class AccountLifecycleTests(APITestCase):
    listing = "/api/rbac/console/users/"

    def setUp(self):
        cache.clear()
        self.admin = User.objects.create_superuser(email="root@example.invalid", email_verified=True)
        self.operator = User.objects.create_user(email="operator@example.invalid", email_verified=True)
        self.customer = User.objects.create_user(email="buyer@example.invalid", email_verified=True, password="private-test-password")
        self.role = grant(self.operator, "delete_user")
        self.root = guarded_client(self.admin)
        self.delegate = guarded_client(self.operator)

    def test_superuser_deletion_retains_history_and_audit_and_invalidates_authentication(self):
        user = self.customer
        session = issue_user_tokens(user)
        order = Order.objects.create(user=user, subtotal=300)
        payment = Payment.objects.create(order=order, user=user, amount=300)
        otp = OTP.generate_otp(user.email)
        AdminMFAChallenge.issue(user)
        result = remove(self.root, user)
        self.assertEqual(result.status_code, 200, result.data)
        user.refresh_from_db()
        self.assertTrue(user.is_deleted)
        self.assertFalse(user.is_active)
        self.assertIsNotNone(user.deleted_at)
        self.assertTrue(Order.objects.filter(pk=order.pk, user=user, total_amount=300).exists())
        self.assertTrue(Payment.objects.filter(pk=payment.pk, order=order, user=user, amount=300).exists())
        audit = AdminLog.objects.get(action="delete_user", target_user=user, admin=self.admin)
        self.assertEqual(audit.details, {"reason": "Customer confirmed closure", "previous_status": "active",
            "resulting_status": "deleted", "authorization": "superuser", "request_id": result["X-Request-ID"]})
        self.assertFalse(AdminMFAChallenge.objects.filter(user=user, used_at=None).exists())
        self.assertFalse(OTP.objects.filter(pk=otp.pk, is_used=False).exists())
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {session.access_token}")
        self.assertEqual(self.client.get("/api/auth/profile/").status_code, 401)
        self.client.credentials()
        self.client.cookies[get_refresh_cookie_name()] = str(session)
        self.assertEqual(self.client.post("/api/auth/token/refresh/").status_code, 401)
        self.assertEqual(self.client.post("/api/auth/token/", {"email": user.email, "password": "private-test-password"}).status_code, 401)
        new_otp = OTP.generate_otp(user.email)
        self.assertEqual(self.client.post("/api/auth/otp/verify/", {"email": user.email, "code": new_otp.code}).status_code, 403)
        self.assertEqual(User.objects.all_with_deleted().filter(email=user.email).count(), 1)
        self.assertEqual(remove(self.root, user).status_code, 409)
        self.assertEqual(AdminLog.objects.filter(action="delete_user", target_user=user).count(), 1)

    def test_audit_failure_rolls_back_the_entire_retirement(self):
        version = self.customer.auth_version
        otp = OTP.generate_otp(self.customer.email)
        with patch("apps.rbac.utils.log_admin_action", side_effect=RuntimeError("synthetic audit failure")):
            with self.assertRaisesMessage(RuntimeError, "synthetic audit failure"):
                remove(self.root, self.customer)
        self.customer.refresh_from_db()
        otp.refresh_from_db()
        self.assertTrue(self.customer.is_active)
        self.assertEqual(self.customer.auth_version, version)
        self.assertFalse(otp.is_used)

    def test_reason_and_target_confirmation_are_mandatory(self):
        for data in ({}, {"reason": " ", "confirm_email": self.customer.email},
                     {"reason": "Validated reason", "confirm_email": "other@example.invalid"}):
            response = self.root.delete(f"/api/auth/admin/users/{self.customer.pk}/delete/", data, format="json")
            self.assertEqual(response.status_code, 400)
        self.assertTrue(User.objects.get(pk=self.customer.pk).is_active)
        self.assertFalse(AdminLog.objects.filter(action="delete_user").exists())

    def test_delegation_and_deleted_account_list_are_scoped(self):
        self.customer.is_active = False
        self.customer.save(update_fields=["is_active"])
        users = self.delegate.get(self.listing, {"status": "suspended"}).data["results"]
        self.assertEqual([u["id"] for u in users], [self.customer.pk])
        self.assertTrue(users[0]["can_delete"])
        self.assertNotIn("phone", users[0])
        self.assertEqual(remove(self.delegate, self.customer).status_code, 200)
        for status in ("deleted", "all"):
            row, = self.delegate.get(self.listing, {"status": status}).data["results"]
            self.assertTrue(row["is_deleted"])
            self.assertIsNotNone(row["deleted_at"])
            self.assertFalse(row["can_delete"])
            self.assertNotIn("deletion_reason", row)
        for status in ("active", "suspended"):
            self.assertEqual(self.delegate.get(self.listing, {"status": status}).data["count"], 0)
        row, = self.root.get(self.listing, {"status": "deleted"}).data["results"]
        self.assertEqual(row["deletion_reason"], "Customer confirmed closure")
        audit = AdminLog.objects.get(action="delete_user")
        self.assertEqual((audit.details["authorization"], audit.details["previous_status"]), ("delete_user", "suspended"))
        self.assertEqual(self.delegate.post(self.listing + f"{self.customer.pk}/set-status/", {"is_active": True}).status_code, 403)
        self.assertEqual(self.root.post(self.listing + f"{self.customer.pk}/set-status/?status=all", {"is_active": True, "reason": "reactivate"}).status_code, 404)

    def test_protected_users_and_roles_are_enforced_server_side(self):
        self.assertEqual(remove(self.root, self.admin).status_code, 400)
        self.assertEqual(remove(self.delegate, self.admin).status_code, 400)
        self.assertEqual(remove(self.delegate, self.operator).status_code, 400)
        self.assertEqual(self.delegate.delete("/api/auth/delete-account/", {"confirm": True}, format="json").status_code, 403)
        grant(self.customer, "manage_content")
        self.assertEqual(remove(self.delegate, self.customer).status_code, 400)
        self.assertEqual(self.delegate.get(self.listing + f"{self.customer.pk}/").status_code, 404)
        self.assertEqual(remove(self.root, self.customer).status_code, 200)

    def test_standard_sessions_and_unverified_privileged_tokens_are_denied(self):
        for user, expected in ((self.customer, 403), (self.operator, 401), (self.admin, 401)):
            self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {issue_user_tokens(user).access_token}")
            self.assertEqual(remove(self.client, self.customer).status_code, expected)
        Seller.objects.create(user=self.customer, store_name="Synthetic seller")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {issue_user_tokens(self.customer).access_token}")
        self.assertEqual(remove(self.client, self.operator).status_code, 403)
        self.client.credentials()
        self.assertEqual(remove(self.client, self.customer).status_code, 401)
        UserRole.objects.filter(user=self.operator, role=self.role).delete()
        self.assertEqual(remove(self.delegate, self.customer).status_code, 401)

    def test_checkout_owner_alone_prevents_retirement_as_a_customer(self):
        from apps.orders.models import OrderItem
        from apps.products.models import Category, Product

        buyer = User.objects.create_user(email="buyer-two@example.invalid")
        product = Product.objects.create(
            seller=self.customer, category=Category.objects.create(name="Sale"),
            name="Sale", sku="TRANSFER", price=10,
        )
        order = Order.objects.create(user=buyer, subtotal=10)
        OrderItem.objects.create(order=order, product=product, checkout_seller=self.customer, quantity=1, unit_price=10)
        Product.objects.filter(pk=product.pk).update(seller=buyer)
        self.assertEqual(remove(self.root, self.customer).status_code, 409)
        self.assertTrue(User.objects.filter(pk=self.customer.pk).exists())

    def test_seller_records_trigger_offboarding_even_after_flag_is_cleared(self):
        Seller.objects.create(user=self.customer, store_name="Synthetic seller")
        self.assertEqual(remove(self.root, self.customer).status_code, 409)
        self.assertEqual(self.delegate.get(self.listing + f"{self.customer.pk}/").status_code, 404)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {issue_user_tokens(self.customer).access_token}")
        self.assertEqual(self.client.delete("/api/auth/delete-account/", {"confirm": True}, format="json").status_code, 409)
        self.assertTrue(User.objects.filter(pk=self.customer.pk).exists())


class ConcurrentDeletionTests(TransactionTestCase):
    @skipUnlessDBFeature("has_select_for_update")
    def test_delegated_deletion_conflicts_with_concurrent_privileged_grant(self):
        self.check_role_change(removing=False)

    @skipUnlessDBFeature("has_select_for_update")
    def test_delegated_deletion_conflicts_with_concurrent_role_removal(self):
        self.check_role_change(removing=True)

    def check_role_change(self, removing):
        operator = User.objects.create_user(email="delegate@example.invalid", email_verified=True)
        grant(operator, "delete_user")
        client = guarded_client(operator)
        target = User.objects.create_user(email="concurrent@example.invalid", email_verified=True)
        if removing:
            grant(target, "manage_content")
        ready = Event()

        def attempt():
            close_old_connections()
            try:
                ready.set()
                return remove(client, target).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=1) as pool:
            with transaction.atomic():
                if removing:
                    UserRole.objects.filter(user=target).delete()
                else:
                    grant(target, "manage_content")
                result = pool.submit(attempt)
                self.assertTrue(ready.wait(5))
                self.assertEqual(result.result(timeout=8), 409)
            self.assertEqual(remove(client, target).status_code, 200 if removing else 400)
        target.refresh_from_db()
        self.assertEqual(target.is_deleted, removing)
