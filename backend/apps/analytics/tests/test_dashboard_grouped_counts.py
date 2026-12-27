"""The platform dashboard reads its counts in few statements without changing a figure (PERF-15)."""
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from itertools import cycle
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.db import connection
from django.db.models import Avg, F, Sum
from django.test import TestCase
from django.test.utils import CaptureQueriesContext

from apps.accounts.mfa import issue_privileged_tokens
from apps.accounts.mfa_models import AdminMFADevice
from apps.analytics.services import (
    get_content_summary,
    get_customer_summary,
    get_dashboard_analytics,
    get_order_summary,
    get_payment_summary,
    get_product_inventory_summary,
    get_return_summary,
    get_review_summary,
    get_support_summary,
    get_trend_summary,
)
from apps.analytics.services.common import money
from apps.content.models import Announcement, Banner, ContentPage, FAQCategory, FAQItem
from apps.inventory.models import Stock, Warehouse
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.products.models import Category, Product
from apps.returns.models import ReturnRequest
from apps.reviews.models import ProductReview
from apps.support.models import SupportTicket

User = get_user_model()
NOW = datetime(2026, 6, 30, 12, tzinfo=UTC)
START = NOW - timedelta(days=30)
TICK = timedelta(microseconds=1)
# Both boundaries of a range belong to it. START also ends the previous range.
MOMENTS = (START - timedelta(days=31), START - timedelta(days=30), START - TICK, START, START + timedelta(days=3), NOW, NOW + TICK)
RANGES = {"month": (START, NOW), "open end": (START, None), "open start": (None, NOW), "all time": (None, None)}
QUERY_BUDGET = 40


def in_range(queryset, field, start_at, end_at):
    if start_at:
        queryset = queryset.filter(**{f"{field}__gte": start_at})
    return queryset.filter(**{f"{field}__lte": end_at}) if end_at else queryset


def one_count_per_choice(queryset, field, choices):
    """The definition of the figures: a separate count for each choice, in the order of the choices."""
    return [(value, queryset.filter(**{field: value}).count()) for value, _label in choices.choices]


class DashboardGroupedCountTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser(email="admin@example.test", full_name="Admin", password=None, email_verified=True)
        cls.customer = User.objects.create(email="customer@example.test", full_name="Customer")
        cls.seller = User.objects.create(email="seller@example.test", full_name="Seller", is_seller=True, is_active=False)
        orders = cls.create_rows(Order, 41, "order_number", user=cls.customer, total_amount=100, status=Order.StatusChoices, payment_status=Order.PaymentStatusChoices)
        cls.create_rows(Payment, 37, "payment_number", user=cls.customer, order=iter(orders), amount=250, status=Payment.StatusChoices, provider=Payment.ProviderChoices)
        cls.create_rows(SupportTicket, 53, "ticket_number", customer=cls.customer, subject="Help", status=SupportTicket.StatusChoices, priority=SupportTicket.PriorityChoices, category=SupportTicket.CategoryChoices)
        cls.create_rows(
            ReturnRequest, 47, "request_number", customer=cls.customer, order=orders[0], total_requested_amount=Decimal("10.25"), total_approved_amount=Decimal("4.10"),
            status=ReturnRequest.Status, reason=ReturnRequest.Reason, requested_resolution=ReturnRequest.RequestedResolution,
        )
        SupportTicket.objects.filter(pk__in=list(SupportTicket.objects.values_list("pk", flat=True)[:9])).update(assigned_to=cls.admin)

        cls.category = Category.objects.create(name="Desks", slug="desks")
        products = Product.objects.bulk_create(
            Product(
                seller=cls.seller, category=cls.category, name=f"Desk {n}", slug=f"desk-{n}", sku=f"DESK-{n}", description="Desk", price=100,
                status=status, is_active=n % 3 > 0, is_featured=n % 4 == 0,
            )
            for n, status in zip(range(23), cycle(Product.StatusChoices.values), strict=False)
        )
        cls.move(Product, "created_at")
        warehouse = Warehouse.objects.create(name="Main", code="MAIN", type=Warehouse.TypeChoices.MAIN, province="Tehran", city="Tehran", address="Street 1", postal_code="1", phone="1", created_by=cls.admin)
        levels = [(10, 0, 5), (5, 0, 5), (4, 4, 5), (0, 0, 5), (7, 3, 5), (9, 4, 0)]
        Stock.objects.bulk_create(
            Stock(product=product, warehouse=warehouse, quantity=quantity, reserved_quantity=reserved, low_stock_threshold=threshold)
            for product, (quantity, reserved, threshold) in zip(products, cycle(levels), strict=False)
        )
        ProductReview.objects.bulk_create(
            ProductReview(customer=cls.customer, product=product, rating=1 + n % 5, comment="Fine", status=status, is_verified_purchase=n % 3 == 0)
            for n, (product, status) in enumerate(zip(products, cycle(ProductReview.StatusChoices.values), strict=False))
        )
        cls.move(ProductReview, "created_at")

        cls.create_rows(ContentPage, 11, "slug", title="Page", content="Text", status=ContentPage.StatusChoices)
        ContentPage.objects.filter(slug__in=["000", "003", "004"]).update(is_featured=True)
        Banner.objects.bulk_create(Banner(title="Banner", image="banner.jpg", placement=Banner.PlacementChoices.HOME_HERO, status=status) for status, _ in zip(cycle(Banner.StatusChoices.values), range(5), strict=False))
        Announcement.objects.bulk_create(Announcement(title="News", message="Text", status=status) for status, _ in zip(cycle(Announcement.StatusChoices.values), range(7), strict=False))
        questions = FAQCategory.objects.create(name="Orders", slug="orders")
        FAQItem.objects.bulk_create(FAQItem(category=questions, question=f"Question {n}", answer="Answer", is_active=n % 2 == 0, is_featured=n % 3 == 0) for n in range(8))

    @classmethod
    def create_rows(cls, model, count, number_field, **values):
        """Rows that spread their choices and moments unevenly. The last one holds a value that is no choice."""
        chosen = {field: cycle(value.values[1:] or value.values) for field, value in values.items() if hasattr(value, "values")}
        rows = model.objects.bulk_create(
            model(**{number_field: f"{n:03}"}, **{field: next(chosen.get(field, value)) if field in chosen or hasattr(value, "__next__") else value for field, value in values.items()})
            for n in range(count)
        )
        model.objects.filter(pk=rows[-1].pk).update(**dict.fromkeys(chosen, "retired"))
        cls.move(model, "created_at")
        return rows

    @staticmethod
    def move(model, field):
        for pk, moment in zip(model.objects.order_by("pk").values_list("pk", flat=True), cycle(MOMENTS), strict=False):
            model.objects.filter(pk=pk).update(**{field: moment})

    def test_the_whole_request_stays_in_the_query_budget(self):
        """Measured like a real request: production middleware, a bearer token and the permission checks."""
        device = AdminMFADevice.objects.create(user=self.admin, encrypted_secret="not used here", enabled=True)
        token = str(issue_privileged_tokens(self.admin, device).access_token)
        for query in ({}, {"period": "today"}, {"period": "all"}, {"start_date": "2026-06-01", "end_date": "2026-06-30"}):
            with self.subTest(query=query):
                with CaptureQueriesContext(connection) as queries:
                    response = self.client.get("/api/analytics/dashboard/", query, headers={"authorization": f"Bearer {token}"})
                self.assertEqual(response.status_code, 200)
                self.assertLessEqual(len(queries), QUERY_BUDGET)

    def test_every_choice_keeps_its_count_and_its_place(self):
        summaries = (
            (get_order_summary, Order, "total_orders", {"by_status": ("status", Order.StatusChoices), "by_payment_status": ("payment_status", Order.PaymentStatusChoices)}),
            (get_payment_summary, Payment, "total_payments", {"by_status": ("status", Payment.StatusChoices)}),
            (get_review_summary, ProductReview, "total_reviews", {"by_status": ("status", ProductReview.StatusChoices)}),
            (get_support_summary, SupportTicket, "total_tickets", {
                "by_status": ("status", SupportTicket.StatusChoices), "by_priority": ("priority", SupportTicket.PriorityChoices), "by_category": ("category", SupportTicket.CategoryChoices),
            }),
            (get_return_summary, ReturnRequest, "total_returns", {
                "by_status": ("status", ReturnRequest.Status), "by_reason": ("reason", ReturnRequest.Reason), "by_resolution": ("requested_resolution", ReturnRequest.RequestedResolution),
            }),
        )
        for name, (start_at, end_at) in RANGES.items():
            for summary, model, total, groups in summaries:
                rows = in_range(model.objects.all(), "created_at", start_at, end_at)
                result = summary(start_at, end_at)
                self.assertEqual(result[total], rows.count(), (name, total))
                for key, (field, choices) in groups.items():
                    with self.subTest(range=name, total=total, group=key):
                        self.assertEqual(list(result[key].items()), one_count_per_choice(rows, field, choices))

        # The data really holds what makes a difference: choices without a row, and rows without a choice.
        orders = get_order_summary(None, None)
        self.assertEqual(orders["by_status"][Order.StatusChoices.values[0]], 0)
        self.assertEqual(orders["total_orders"] - sum(orders["by_status"].values()), 1)

    def test_an_empty_range_answers_zero_for_every_choice(self):
        long_ago = datetime(2001, 1, 1, tzinfo=UTC)
        self.assertEqual(get_payment_summary(long_ago, long_ago), {
            "total_payments": 0, "successful_amount": "0.00", "refunded_amount": "0.00", "failed_payments": 0,
            "by_status": dict.fromkeys(Payment.StatusChoices.values, 0), "by_provider": {},
        })
        self.assertEqual(get_review_summary(long_ago, long_ago), {
            "total_reviews": 0, "average_rating": "0.00", "verified_reviews": 0, "by_status": dict.fromkeys(ProductReview.StatusChoices.values, 0),
        })
        returns = get_return_summary(long_ago, long_ago)
        self.assertEqual((returns["requested_amount"], returns["approved_amount"], set(returns["by_reason"].values())), ("0.00", "0.00", {0}))

    def test_totals_equal_separate_queries(self):
        for name, (start_at, end_at) in RANGES.items():
            with self.subTest(range=name):
                payments, reviews, tickets, returns = (in_range(model.objects.all(), "created_at", start_at, end_at) for model in (Payment, ProductReview, SupportTicket, ReturnRequest))
                payment = get_payment_summary(start_at, end_at)
                self.assertEqual(payment["successful_amount"], money(payments.filter(status="success").aggregate(total=Sum("amount"))["total"]))
                self.assertEqual(payment["refunded_amount"], money(payments.filter(status="refunded").aggregate(total=Sum("amount"))["total"]))
                self.assertEqual(payment["failed_payments"], payments.filter(status="failed").count())
                self.assertEqual(payment["by_provider"], {provider: payments.filter(provider=provider).count() for provider in sorted(set(payments.values_list("provider", flat=True)))})
                review = get_review_summary(start_at, end_at)
                self.assertEqual(review["average_rating"], money(reviews.filter(status="approved").aggregate(average=Avg("rating"))["average"]))
                self.assertEqual(review["verified_reviews"], reviews.filter(is_verified_purchase=True).count())
                support = get_support_summary(start_at, end_at)
                self.assertEqual(
                    [support["unassigned_tickets"], support["urgent_tickets"], support["high_priority_tickets"]],
                    [tickets.filter(assigned_to=None).count(), tickets.filter(priority="urgent").count(), tickets.filter(priority="high").count()],
                )
                summary = get_return_summary(start_at, end_at)
                self.assertEqual(
                    [summary["requested_amount"], summary["approved_amount"]],
                    [money(returns.aggregate(total=Sum(field))["total"]) for field in ("total_requested_amount", "total_approved_amount")],
                )

    def test_sales_figures_equal_separate_queries(self):
        """Sales repeat figures of the orders and the payments, so the dashboard need not read them twice."""
        day = date(2026, 6, 3)
        cases = {
            "month": ({"period": "month"}, (START, NOW)),
            "all time": ({"period": "all"}, (None, None)),
            "one day": ({"start_date": day, "end_date": day}, (datetime(2026, 6, 3, tzinfo=UTC), datetime(2026, 6, 4, tzinfo=UTC) - TICK)),
            "no paid order": ({"start_date": date(2001, 1, 1), "end_date": date(2001, 1, 1)}, (datetime(2001, 1, 1, tzinfo=UTC), datetime(2001, 1, 1, tzinfo=UTC))),
        }
        for name, (query, bounds) in cases.items():
            with self.subTest(range=name):
                revenue = in_range(Payment.objects.filter(status="success"), "created_at", *bounds).aggregate(total=Sum("amount"))["total"] or Decimal(0)
                paid = in_range(Order.objects.filter(payment_status="paid"), "created_at", *bounds).count()
                self.assertEqual(paid > 0, name != "no paid order")
                with patch("django.utils.timezone.now", return_value=NOW):
                    self.assertEqual(get_dashboard_analytics(**query)["sales"], {
                        "total_revenue": money(revenue), "paid_orders_count": paid, "average_order_value": money(revenue / paid if paid else 0),
                    })

    def test_catalog_customer_and_content_figures_equal_separate_queries(self):
        available = Stock.objects.annotate(available=F("quantity") - F("reserved_quantity"))
        for name, (start_at, end_at) in RANGES.items():
            with self.subTest(range=name):
                products = get_product_inventory_summary(start_at, end_at)
                self.assertEqual({key: value for key, value in products.items() if key != "top_products"}, {
                    "total_products": Product.objects.count(), "active_products": Product.objects.filter(is_active=True).count(),
                    "approved_products": Product.objects.filter(status="approved").count(), "featured_products": Product.objects.filter(is_featured=True).count(),
                    "new_products": in_range(Product.objects.all(), "created_at", start_at, end_at).count(),
                    "total_stock_quantity": sum(Stock.objects.values_list("quantity", flat=True)), "reserved_stock_quantity": sum(Stock.objects.values_list("reserved_quantity", flat=True)),
                    "low_stock_items": available.filter(available__gt=0, available__lte=F("low_stock_threshold")).count(), "out_of_stock_items": available.filter(available__lte=0).count(),
                })
                self.assertEqual(get_customer_summary(start_at, end_at), {
                    "total_users": 3, "active_users": 2, "customers": 1, "sellers": 1, "staff_users": 1, "new_users": in_range(User.objects.all(), "date_joined", start_at, end_at).count(),
                })
                content = get_content_summary(start_at, end_at)
                pages = ContentPage.objects.all()
                self.assertEqual(content["pages"], {
                    "total": 11, **{status: pages.filter(status=status).count() for status in ("published", "draft", "archived")}, "featured": 3, "new": in_range(pages, "created_at", start_at, end_at).count(),
                })
                for key, model in (("banners", Banner), ("announcements", Announcement)):
                    self.assertEqual(content[key], {"total": model.objects.count(), **{status: model.objects.filter(status=status).count() for status in ("published", "draft")}})
                self.assertEqual(content["faqs"], {"total": 8, "active": 4, "featured": 3})

    def test_trends_compare_two_ranges_that_share_a_boundary(self):
        previous = (START - timedelta(days=30), START)

        def change(queryset, field, value):
            return percent(*(value(in_range(queryset, field, *bounds)) for bounds in ((START, NOW), previous)))

        def percent(now, before):
            return str(round((Decimal(now) - Decimal(before)) / Decimal(before) * 100, 2))

        with patch("django.utils.timezone.now", return_value=NOW):
            User.objects.filter(pk=self.customer.pk).update(date_joined=START)
            User.objects.filter(pk=self.seller.pk).update(date_joined=NOW)
            User.objects.filter(pk=self.admin.pk).update(date_joined=NOW + TICK)
            self.assertEqual(get_trend_summary(START, NOW), {
                # The same revenue as the sales figures of the two ranges.
                "revenue_change_percent": percent(*(get_payment_summary(*bounds)["successful_amount"] for bounds in ((START, NOW), previous))),
                "orders_change_percent": change(Order.objects.all(), "created_at", lambda rows: rows.count()),
                "users_change_percent": "100.00",
            })
        self.assertEqual(set(get_trend_summary(None, None).values()), {"0.00"})
