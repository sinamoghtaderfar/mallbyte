"""ARCH-003: catalog deletes must not erase order or inventory history."""

from decimal import Decimal

from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.models import Seller, User
from apps.inventory.models import StockMovement, Warehouse
from apps.orders.models import Order, OrderItem
from apps.products.models import Category, Product


class CatalogDeleteHistoryTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(email="catalog-delete-admin@example.test", password=None)
        self.seller = User.objects.create_user(email="catalog-delete-seller@example.test", is_seller=True)
        Seller.objects.create(user=self.seller, store_name="Delete history", store_slug="delete-history", status="approved")
        self.warehouse = Warehouse.objects.create(name="Delete history WH", code="DEL-HIST")
        self.category = Category.objects.create(name="History", slug="history")
        self.product = Product.objects.create(
            seller=self.seller, category=self.category, name="History", sku="history-1", price=100, status="approved"
        )
        self.client.force_authenticate(self.admin)

    def add_movement(self):
        return StockMovement.objects.create(
            product=self.product,
            warehouse=self.warehouse,
            movement_type=StockMovement.MovementType.PURCHASE,
            quantity=5,
            reason="Initial purchase",
        )

    def add_order_item(self):
        order = Order.objects.create(
            user=self.seller,
            subtotal=Decimal("100"),
            receiver_name="Receiver",
            receiver_phone="+989100000000",
            province="Tehran",
            city="Tehran",
            address="Address",
            postal_code="1234567890",
        )
        OrderItem.objects.create(order=order, product=self.product, warehouse=self.warehouse, quantity=1, unit_price=Decimal("100"))

    def assert_conflict_and_unchanged(self, response):
        self.assertEqual(response.status_code, 409, response.content)
        self.assertEqual(response.data["detail"].code, "catalog_record_in_use")
        self.assertTrue(Category.objects.filter(pk=self.category.pk).exists())
        self.assertTrue(Product.objects.filter(pk=self.product.pk).exists())

    def test_category_delete_with_stock_ledger_returns_409_and_keeps_ledger(self):
        self.add_movement()
        response = self.client.delete(reverse("category-detail", args=[self.category.pk]))
        self.assert_conflict_and_unchanged(response)
        self.assertEqual(StockMovement.objects.filter(product=self.product).count(), 1)

    def test_category_delete_with_ordered_product_returns_409(self):
        self.add_order_item()
        self.assert_conflict_and_unchanged(self.client.delete(reverse("category-detail", args=[self.category.pk])))

    def test_seller_product_delete_with_stock_ledger_returns_409(self):
        self.add_movement()
        self.client.force_authenticate(self.seller)
        self.assert_conflict_and_unchanged(self.client.delete(reverse("product-detail", args=[self.product.pk])))
        self.assertEqual(StockMovement.objects.filter(product=self.product).count(), 1)

    def test_delete_without_history_still_works(self):
        response = self.client.delete(reverse("category-detail", args=[self.category.pk]))
        self.assertEqual(response.status_code, 204, response.content)
        self.assertFalse(Product.objects.filter(pk=self.product.pk).exists())
