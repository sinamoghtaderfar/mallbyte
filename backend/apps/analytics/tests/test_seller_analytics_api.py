from contextlib import closing
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.core.exceptions import ValidationError
from django.db import connection
from django.db.models import QuerySet
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import Seller, User
from apps.orders.models import Order, OrderItem, SellerOrderFulfillment
from apps.payments.models import Payment
from apps.products.models import Category, Product
from apps.rbac.models import Role
from apps.rbac.utils import assign_role, remove_role
from apps.settlements.services import build_order_allocations
from apps.shipping.models import Shipment


class SellerAnalyticsAPITests(APITestCase):
    def _user(self, idx, *, seller=False, staff=False):
        return User.objects.create_user(
            email=f"seller-analytics-{idx}@example.com",
            full_name=f"User {idx}",
            password="testpass123",
            phone=f"+989971991{idx:04d}",
            is_seller=seller,
            is_staff=staff,
        )

    def _seller(self, user, idx, status_value=Seller.StatusChoices.APPROVED):
        return Seller.objects.create(
            user=user,
            store_name=f"Analytics Store {idx}",
            store_slug=f"analytics-store-{idx}",
            status=status_value,
            business_phone=f"0912000{idx:04d}",
            business_email=f"store-{idx}@example.com",
        )

    def _product(self, seller, idx):
        return Product.objects.create(
            seller=seller,
            category=self.category,
            name=f"Product {idx}",
            slug=f"seller-product-{idx}",
            description="test",
            price=100,
            sku=f"SELLER-ANALYTICS-{idx}",
            status=Product.StatusChoices.APPROVED,
            is_active=True,
        )

    def _order(
        self,
        items,
        *,
        payment_status=Payment.StatusChoices.SUCCESS,
        paid_at=None,
        refunded_at=None,
        currency="IRR",
        record_owner=True,
    ):
        total = sum((Decimal(str(price)) for _, price in items), Decimal("0"))
        order = Order.objects.create(
            user=self.customer,
            status=Order.StatusChoices.PAID,
            payment_status=Order.PaymentStatusChoices.PAID,
            subtotal=total,
            receiver_name="Customer",
            receiver_phone="09120000000",
            province="Tehran",
            city="Tehran",
            address="Test address",
            postal_code="1234567890",
        )
        for product, price in items:
            OrderItem.objects.create(
                order=order,
                product=product,
                checkout_seller_id=product.seller_id if record_owner else None,
                product_name=product.name,
                product_sku=product.sku,
                quantity=1,
                unit_price=Decimal(str(price)),
            )
        Payment.objects.create(
            order=order,
            user=self.customer,
            status=payment_status,
            provider=Payment.ProviderChoices.MOCK,
            amount=total,
            currency=currency,
            paid_at=paid_at,
            refunded_at=refunded_at,
        )
        return order

    def setUp(self):
        self.a = self._user(1, seller=True)
        self.b = self._user(2, seller=True)
        self.customer = self._user(3)
        self.staff = self._user(4, staff=True)
        self.pending = self._user(5, seller=True)
        self._seller(self.a, 1)
        self._seller(self.b, 2)
        self._seller(self.pending, 3, Seller.StatusChoices.PENDING)
        vendor = Role.objects.get(name="vendor")
        for user in (self.a, self.b, self.pending):
            assign_role(user, vendor)
        self.category = Category.objects.create(
            name="Seller Analytics Category", slug="seller-analytics-category"
        )
        self.p_a = self._product(self.a, 1)
        self.p_b = self._product(self.b, 2)
        now = timezone.now()
        self._order([(self.p_a, 100), (self.p_b, 200)], paid_at=now)
        self._order(
            [(self.p_a, 80), (self.p_b, 120)],
            paid_at=now - timedelta(days=2),
            refunded_at=now,
            payment_status=Payment.StatusChoices.REFUNDED,
        )
        self._order([(self.p_b, 700)], paid_at=now)
        self.urls = (
            "analytics-seller-dashboard",
            "analytics-seller-timeseries",
            "analytics-seller-products",
        )

    def _call(self, user, endpoint, params=None):
        self.client.force_authenticate(user=user)
        return self.client.get(reverse(endpoint), params or {"period": "month"})

    @override_settings(REPORT_READ_MS=12000)
    def test_seller_cursor_fetches_share_one_report_deadline(self):
        self._order([(self.p_b, 25)], paid_at=timezone.now())
        clock = [0]
        limits = []
        iterator = QuerySet.iterator

        def timed_rows(queryset, *, chunk_size):
            # One row per native FETCH so the small fixture spans multiple batches.
            with closing(iterator(queryset, chunk_size=1)) as rows:
                for row in rows:
                    if queryset.model is OrderItem:
                        with connection.connection.cursor() as cursor:
                            cursor.execute("SELECT setting::integer FROM pg_settings WHERE name = 'statement_timeout'")
                            limits.append(cursor.fetchone()[0])
                        clock[0] += 5
                    yield row

        with (
            patch("apps.common.report_deadlines.monotonic", side_effect=lambda: clock[0]),
            patch.object(QuerySet, "iterator", timed_rows),
        ):
            response = self._call(self.b, "analytics-seller-dashboard", {"period": "all"})
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.data["code"], "report_timeout")
        self.assertNotIn("currencies", response.data)
        self.assertEqual(limits, [12000, 7000, 2000])
        recovered = self._call(self.b, "analytics-seller-dashboard", {"period": "all"})
        self.assertEqual(recovered.status_code, 200)
        self.assertEqual(recovered.data["currencies"][0]["gross_merchandise_value"], "1045.00")

    def test_multiseller_order_never_exposes_others_amounts(self):
        a = self._call(self.a, "analytics-seller-dashboard")
        b = self._call(self.b, "analytics-seller-dashboard")
        self.assertEqual(a.status_code, 200)
        self.assertEqual(b.status_code, 200)
        self.assertEqual(a.data["currencies"][0]["gross_merchandise_value"], "180.00")
        self.assertEqual(
            a.data["currencies"][0]["fully_refunded_merchandise_value"], "80.00"
        )
        self.assertEqual(a.data["currencies"][0]["net_merchandise_value"], "100.00")
        self.assertEqual(b.data["currencies"][0]["gross_merchandise_value"], "1020.00")
        self.assertEqual(b.data["currencies"][0]["net_merchandise_value"], "900.00")
        self.assertEqual(a.data["catalog"]["total_products"], 1)

    def test_seller_id_query_parameter_cannot_switch_scope(self):
        response = self._call(
            self.a, "analytics-seller-products", {"seller_id": self.b.id}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["scope"]["seller_id"], self.a.id)
        groups = response.data["products_by_currency"]
        ids = {row["product_id"] for g in groups for row in g["products"]}
        self.assertEqual(ids, {self.p_a.id})
        self.assertNotIn(self.p_b.name, str(groups))

    def test_timeseries_reconciles_with_dashboard(self):
        response = self._call(self.a, "analytics-seller-timeseries")
        self.assertEqual(response.status_code, 200)
        currency = response.data["currencies"][0]
        series = response.data["series"][0]["points"]
        for field in (
            "gross_merchandise_value",
            "fully_refunded_merchandise_value",
            "net_merchandise_value",
        ):
            self.assertEqual(
                sum(Decimal(point[field]) for point in series),
                Decimal(currency[field]),
            )

    def test_refund_on_current_date_reverses_prior_capture(self):
        response = self._call(self.a, "analytics-seller-dashboard", {"period": "today"})
        item = response.data["currencies"][0]
        self.assertEqual(item["gross_merchandise_value"], "100.00")
        self.assertEqual(item["fully_refunded_merchandise_value"], "80.00")
        self.assertEqual(item["net_merchandise_value"], "20.00")

    def test_seller_without_vendor_role_is_denied(self):
        remove_role(self.a, Role.objects.get(name="vendor"))
        self.assertEqual(
            self._call(self.a, "analytics-seller-dashboard").status_code, 403
        )

    def test_suspended_seller_is_denied(self):
        Seller.objects.filter(user=self.a).update(status=Seller.StatusChoices.SUSPENDED)
        for endpoint in self.urls:
            self.assertEqual(self._call(self.a, endpoint).status_code, 403)

    def test_pending_seller_is_denied(self):
        self.assertEqual(
            self._call(self.pending, "analytics-seller-dashboard").status_code,
            403,
        )

    def test_staff_customer_and_anonymous_denied(self):
        for user in (self.staff, self.customer):
            for endpoint in self.urls:
                self.assertEqual(self._call(user, endpoint).status_code, 403)
        self.client.force_authenticate(user=None)
        response = self.client.get(reverse("analytics-seller-dashboard"))
        self.assertIn(response.status_code, (401, 403))

    def test_all_period_rejected_for_timeseries(self):
        self.assertEqual(
            self._call(
                self.a, "analytics-seller-timeseries", {"period": "all"}
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_oversized_custom_timeseries_is_rejected(self):
        self.assertEqual(
            self._call(
                self.a,
                "analytics-seller-timeseries",
                {"start_date": "2020-01-01", "end_date": "2026-01-01"},
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_failed_payment_is_not_counted(self):
        self._order(
            [(self.p_a, 900)],
            payment_status=Payment.StatusChoices.FAILED,
            paid_at=None,
        )
        response = self._call(self.a, "analytics-seller-dashboard")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["currencies"][0]["gross_merchandise_value"],
            "180.00",
        )

    def test_currencies_never_get_aggregated_together(self):
        self._order([(self.p_a, 50)], paid_at=timezone.now(), currency="usd")
        response = self._call(self.a, "analytics-seller-dashboard")
        amounts = {
            item["currency"]: item["gross_merchandise_value"]
            for item in response.data["currencies"]
        }
        self.assertEqual(amounts, {"IRR": "180.00", "USD": "50.00"})

    def test_custom_dates_must_be_complete_and_ordered(self):
        for params in (
            {"start_date": "2026-10-01"},
            {"start_date": "2026-10-18", "end_date": "2026-10-01"},
        ):
            with self.subTest(params=params):
                self.assertEqual(
                    self._call(
                        self.a, "analytics-seller-dashboard", params
                    ).status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

    def test_superuser_without_approved_seller_profile_cannot_impersonate(self):
        superuser = self._user(6, staff=True)
        superuser.is_superuser = True
        superuser.save(update_fields=["is_superuser"])
        self.assertEqual(
            self._call(superuser, "analytics-seller-dashboard").status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_transfer_does_not_transfer_paid_sales_or_refunds(self):
        Product.objects.filter(pk=self.p_a.pk).update(seller=self.b)
        for user, gross, net in ((self.b, "1020.00", "900.00"), (self.a, "180.00", "100.00")):
            with self.subTest(seller=user.pk):
                response = self._call(user, "analytics-seller-dashboard")
                self.assertEqual(response.status_code, 200)
                self.assertEqual(len(response.data["currencies"]), 1)
                currency = response.data["currencies"][0]
                self.assertEqual(currency["gross_merchandise_value"], gross)
                self.assertEqual(currency["net_merchandise_value"], net)


    def test_unknown_lines_reveal_nothing_even_with_one_fulfillment(self):
        old = self._product(self.a, 7)
        Product.objects.filter(pk=old.pk).update(seller=self.b)
        baseline = {(u.pk, url): self._call(u, url).data for u in (self.a, self.b) for url in self.urls}
        order = self._order([(old, 4321)], paid_at=timezone.now(), record_owner=False)
        SellerOrderFulfillment.objects.create(order=order, seller=self.b, status="paid")
        for user in (self.a, self.b):
            for url in self.urls:
                data = self._call(user, url).data
                for key in ("currencies", "accounting_notes", "series", "products_by_currency"):
                    self.assertEqual(data.get(key), baseline[user.pk, url].get(key))
            for action in ("seller-detail", "seller-status"):
                method = self.client.get if action == "seller-detail" else self.client.post
                response = method(f"/api/orders/orders/{order.pk}/{action}/", {"status": "processing"})
                self.assertEqual(response.status_code, 404)
            self.assertEqual(self.client.get(reverse("settlement-reconciliation")).status_code, 403)
        self.assertEqual(order.seller_fulfillments.get().status, "paid")
        self.assertFalse(order.status_history.exists())
        with self.assertRaises(ValidationError):
            build_order_allocations(order)
        with self.assertRaises(ValidationError):
            Shipment.create_from_order(order, seller=self.b)
        self.assertFalse(Shipment.objects.filter(order=order).exists())
        self.client.force_authenticate(self.customer)
        detail = self.client.get(reverse("order-detail", args=[order.pk]))
        self.assertEqual(detail.status_code, 200)
        self.assertIsNone(detail.data["items"][0]["seller_id"])
        self.assertEqual(Decimal(detail.data["total_amount"]), 4321)
        assign_role(self.staff, Role.objects.get(name="analytics_viewer"))
        self.client.force_authenticate(self.staff)
        report = self.client.get(reverse("settlement-reconciliation"))
        self.assertEqual(report.status_code, 200)
        finding = report.data["findings"]["unresolved_item_ownership"]
        self.assertEqual(finding, {"count": 1, "sample_ids": [order.items.get().pk]})

    def test_mixed_legacy_order_only_allocation_can_grant_access(self):
        from apps.settlements.models import ItemAllocation

        order = self._order([(self.p_a, 140), (self.p_b, 60)], paid_at=timezone.now(), record_owner=False)
        known = order.items.get(product=self.p_a)
        ItemAllocation.objects.create(
            order_item=known, seller=self.a, currency="IRR", quantity=1, gross=140,
            discount=0, shipping=0, tax=0, charged=140, merchandise_net=140,
            commission_rate=10, commission=14, seller_payable=126,
        )
        Product.objects.filter(pk=self.p_a.pk).update(seller=self.b)
        url = reverse("order-seller-detail", args=[order.pk])
        self.client.force_authenticate(self.a)
        self.assertEqual([i["id"] for i in self.client.get(url).data["items"]], [known.pk])
        self.client.force_authenticate(self.b)
        self.assertEqual(self.client.get(url).status_code, 404)
        for user, gross in ((self.a, "320.00"), (self.b, "1020.00")):
            data = self._call(user, "analytics-seller-dashboard").data
            self.assertEqual(data["currencies"][0]["gross_merchandise_value"], gross)
            self.assertEqual(data["accounting_notes"]["financial_coverage"], "limited")
            self.assertFalse(data["accounting_notes"]["checkout_discounts_in_net"])
            self.assertFalse(data["accounting_notes"]["partial_refunds_supported"])
