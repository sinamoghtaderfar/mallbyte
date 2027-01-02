from decimal import Decimal

from django.test import TestCase

from apps.accounts.models import User
from apps.analytics.services.breakdowns import get_revenue_by_category_breakdown, get_top_selling_products_breakdown
from apps.analytics.services.summaries import get_product_inventory_summary
from apps.orders.models import Order, OrderItem
from apps.products.models import Category, Product


class PaidRankingTests(TestCase):
    def test_equal_groups_have_a_stable_cutoff(self):
        buyer = User.objects.create_user(email="buyer@example.test")
        seller = User.objects.create_user(email="seller@example.test", is_seller=True)
        order = Order.objects.create(user=buyer, payment_status="paid", subtotal=1200)
        products = []
        categories = []
        for n in range(12):
            category = Category.objects.create(name=f"Group {n}", slug=f"group-{n}")
            categories.append(category.pk)
            products.append(Product.objects.create(
                seller=seller, category=category, name=f"Item {n}", slug=f"item-{n}", sku=f"I-{n}", price=100,
            ))
        for product in reversed(products):
            OrderItem.objects.create(order=order, product=product, product_name=product.name,
                                     product_sku=product.sku, quantity=1, unit_price=100, total_price=100)
        ids = sorted(product.pk for product in products)
        for limit in (5, 6, 5):
            for field, expected, size, rows in (
                ("product_id", ids, limit, get_top_selling_products_breakdown(None, None, limit)),
                ("category_id", sorted(categories), limit, get_revenue_by_category_breakdown(None, None, limit)),
                ("product_id", ids, 5, get_product_inventory_summary(None, None)["top_products"]),
            ):
                with self.subTest(field=field, limit=limit, count=len(rows)):
                    self.assertEqual([row[field] for row in rows], expected[:size])
                    self.assertEqual({Decimal(row["revenue"]) for row in rows}, {100})
