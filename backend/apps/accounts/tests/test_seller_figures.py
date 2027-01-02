from django.test import TestCase

from apps.accounts.models import Seller, User
from apps.accounts.serializers import SellerSerializer
from apps.orders.models import Order, OrderItem
from apps.products.models import Category, Product


class SellerFiguresTests(TestCase):
    def test_profile_counts_recorded_orders_without_exposing_demo_amounts(self):
        buyer = User.objects.create_user(email="buyer@example.test")
        sellers = []
        for n in range(2):
            user = User.objects.create_user(email=f"s{n}@example.test", is_seller=True)
            sellers.append(Seller.objects.create(user=user, store_name=f"Store {n}", store_slug=f"store-{n}",
                                                 total_sales=912, total_orders=92, balance=-55))
        product = Product.objects.create(seller=sellers[1].user, category=Category.objects.create(name="Cat", slug="cat"),
                                         name="Product", price=100, sku="PRODUCT", slug="product")
        for status, owners in (("pending_payment", [0, 0, 1]), ("cancelled", [0]), ("paid", [None])):
            order = Order.objects.create(user=buyer, subtotal=100, status=status)
            for owner in owners:
                OrderItem.objects.create(order=order, product=product, product_name=product.name,
                                         checkout_seller=None if owner is None else sellers[owner].user,
                                         quantity=1, unit_price=100, total_price=100)
        for enabled in (False, True):
            with self.settings(SETTLEMENTS_LEDGER_ENABLED=enabled):
                with self.assertNumQueries(1):
                    rows = SellerSerializer(sellers, many=True).data
                self.assertEqual([row["total_orders"] for row in rows], [2, 1])
                for row in rows:
                    self.assertIsNone(row["balance"])
                    self.assertIsNone(row["total_sales"])
                self.assertEqual(SellerSerializer(sellers[0]).data["total_orders"], 2)
