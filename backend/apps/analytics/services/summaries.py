"""Dashboard summary metrics per domain (sales, orders, payments, catalog, customers, after-sales, content)."""
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Avg, Count, F, Q, Sum

from apps.analytics.financial_reporting import get_reporting_financial
from apps.analytics.services.common import (
    choice_counts,
    count_choices,
    filter_by_date_range,
    get_date_range,
    get_previous_date_range,
    in_date_range,
    money,
    number,
    percent_change,
    values_count,
)
from apps.content.models import Announcement, Banner, ContentPage, FAQItem
from apps.inventory.models import Stock
from apps.orders.models import Order, OrderItem
from apps.payments.models import Payment
from apps.products.models import Product
from apps.returns.models import ReturnRequest
from apps.reviews.models import ProductReview
from apps.support.models import SupportTicket

User = get_user_model()


def get_sales_summary(start_at, end_at):
    successful_payments = Payment.objects.filter(
        status=Payment.StatusChoices.SUCCESS,
    )
    successful_payments = filter_by_date_range(
        successful_payments,
        "created_at",
        start_at,
        end_at,
    )

    paid_orders = Order.objects.filter(
        payment_status=Order.PaymentStatusChoices.PAID,
    )
    paid_orders = filter_by_date_range(
        paid_orders,
        "created_at",
        start_at,
        end_at,
    )

    total_revenue = successful_payments.aggregate(
        total=Sum("amount")
    )["total"] or Decimal("0")

    orders_count = paid_orders.count()

    average_order_value = (
        total_revenue / orders_count
        if orders_count
        else Decimal("0")
    )

    return {
        "total_revenue": money(total_revenue),
        "paid_orders_count": orders_count,
        "average_order_value": money(average_order_value),
    }


def get_order_summary(start_at, end_at):
    orders = Order.objects.all()
    orders = filter_by_date_range(orders, "created_at", start_at, end_at)

    row = orders.aggregate(
        total=Count("pk"),
        **count_choices("status", Order.StatusChoices.choices),
        **count_choices("payment_status", Order.PaymentStatusChoices.choices),
    )

    return {
        "total_orders": row["total"],
        "by_status": choice_counts(row, "status", Order.StatusChoices.choices),
        "by_payment_status": choice_counts(
            row,
            "payment_status",
            Order.PaymentStatusChoices.choices,
        ),
    }


def get_payment_summary(start_at, end_at):
    payments = Payment.objects.all()
    payments = filter_by_date_range(payments, "created_at", start_at, end_at)

    row = payments.aggregate(
        total=Count("pk"),
        successful_amount=Sum("amount", filter=Q(status=Payment.StatusChoices.SUCCESS)),
        refunded_amount=Sum("amount", filter=Q(status=Payment.StatusChoices.REFUNDED)),
        **count_choices("status", Payment.StatusChoices.choices),
    )
    by_status = choice_counts(row, "status", Payment.StatusChoices.choices)

    return {
        "total_payments": row["total"],
        "successful_amount": money(row["successful_amount"]),
        "refunded_amount": money(row["refunded_amount"]),
        "failed_payments": by_status[Payment.StatusChoices.FAILED],
        "by_status": by_status,
        "by_provider": values_count(payments, "provider"),
    }


def get_product_inventory_summary(start_at, end_at):
    products = Product.objects.aggregate(
        total=Count("pk"),
        active=Count("pk", filter=Q(is_active=True)),
        approved=Count("pk", filter=Q(status=Product.StatusChoices.APPROVED)),
        featured=Count("pk", filter=Q(is_featured=True)),
        new=Count("pk", filter=in_date_range("created_at", start_at, end_at)),
    )

    stock = Stock.objects.annotate(
        available_units=F("quantity") - F("reserved_quantity"),
    ).aggregate(
        total_quantity=Sum("quantity"),
        total_reserved=Sum("reserved_quantity"),
        low=Count(
            "pk",
            filter=Q(available_units__gt=0, available_units__lte=F("low_stock_threshold")),
        ),
        out=Count("pk", filter=Q(available_units__lte=0)),
    )

    top_products_qs = OrderItem.objects.filter(
        order__payment_status=Order.PaymentStatusChoices.PAID,
    )
    top_products_qs = filter_by_date_range(
        top_products_qs,
        "order__created_at",
        start_at,
        end_at,
    )

    top_products = (
        top_products_qs.values(
            "product_id",
            "product__name",
        )
        .annotate(
            quantity_sold=Sum("quantity"),
            revenue=Sum("total_price"),
        )
        .order_by("-quantity_sold")[:5]
    )

    return {
        "total_products": products["total"],
        "active_products": products["active"],
        "approved_products": products["approved"],
        "featured_products": products["featured"],
        "new_products": products["new"],
        "total_stock_quantity": number(stock["total_quantity"]),
        "reserved_stock_quantity": number(stock["total_reserved"]),
        "low_stock_items": stock["low"],
        "out_of_stock_items": stock["out"],
        "top_products": [
            {
                "product_id": row["product_id"],
                "name": row["product__name"],
                "quantity_sold": number(row["quantity_sold"]),
                "revenue": money(row["revenue"]),
            }
            for row in top_products
        ],
    }


def get_customer_summary(start_at, end_at):
    return User.objects.aggregate(
        total_users=Count("pk"),
        active_users=Count("pk", filter=Q(is_active=True)),
        customers=Count(
            "pk",
            filter=Q(is_staff=False, is_superuser=False, is_seller=False),
        ),
        sellers=Count("pk", filter=Q(is_seller=True)),
        staff_users=Count("pk", filter=Q(is_staff=True)),
        new_users=Count("pk", filter=in_date_range("date_joined", start_at, end_at)),
    )


def get_review_summary(start_at, end_at):
    reviews = ProductReview.objects.all()
    reviews = filter_by_date_range(reviews, "created_at", start_at, end_at)

    row = reviews.aggregate(
        total=Count("pk"),
        average_rating=Avg("rating", filter=Q(status=ProductReview.StatusChoices.APPROVED)),
        verified=Count("pk", filter=Q(is_verified_purchase=True)),
        **count_choices("status", ProductReview.StatusChoices.choices),
    )

    return {
        "total_reviews": row["total"],
        "average_rating": money(row["average_rating"]),
        "verified_reviews": row["verified"],
        "by_status": choice_counts(row, "status", ProductReview.StatusChoices.choices),
    }


def get_support_summary(start_at, end_at):
    tickets = SupportTicket.objects.all()
    tickets = filter_by_date_range(tickets, "created_at", start_at, end_at)

    row = tickets.aggregate(
        total=Count("pk"),
        unassigned=Count("pk", filter=Q(assigned_to__isnull=True)),
        **count_choices("status", SupportTicket.StatusChoices.choices),
        **count_choices("priority", SupportTicket.PriorityChoices.choices),
        **count_choices("category", SupportTicket.CategoryChoices.choices),
    )
    by_priority = choice_counts(row, "priority", SupportTicket.PriorityChoices.choices)

    return {
        "total_tickets": row["total"],
        "unassigned_tickets": row["unassigned"],
        "urgent_tickets": by_priority[SupportTicket.PriorityChoices.URGENT],
        "high_priority_tickets": by_priority[SupportTicket.PriorityChoices.HIGH],
        "by_status": choice_counts(row, "status", SupportTicket.StatusChoices.choices),
        "by_priority": by_priority,
        "by_category": choice_counts(row, "category", SupportTicket.CategoryChoices.choices),
    }


def get_return_summary(start_at, end_at):
    returns = ReturnRequest.objects.all()
    returns = filter_by_date_range(returns, "created_at", start_at, end_at)

    row = returns.aggregate(
        total=Count("pk"),
        requested_amount=Sum("total_requested_amount"),
        approved_amount=Sum("total_approved_amount"),
        **count_choices("status", ReturnRequest.Status.choices),
        **count_choices("reason", ReturnRequest.Reason.choices),
        **count_choices("requested_resolution", ReturnRequest.RequestedResolution.choices),
    )

    return {
        "total_returns": row["total"],
        "requested_amount": money(row["requested_amount"]),
        "approved_amount": money(row["approved_amount"]),
        "by_status": choice_counts(row, "status", ReturnRequest.Status.choices),
        "by_reason": choice_counts(row, "reason", ReturnRequest.Reason.choices),
        "by_resolution": choice_counts(
            row,
            "requested_resolution",
            ReturnRequest.RequestedResolution.choices,
        ),
    }


def get_content_summary(start_at, end_at):
    def with_status(value):
        return Count("pk", filter=Q(status=value))

    return {
        "pages": ContentPage.objects.aggregate(
            total=Count("pk"),
            published=with_status(ContentPage.StatusChoices.PUBLISHED),
            draft=with_status(ContentPage.StatusChoices.DRAFT),
            archived=with_status(ContentPage.StatusChoices.ARCHIVED),
            featured=Count("pk", filter=Q(is_featured=True)),
            new=Count("pk", filter=in_date_range("created_at", start_at, end_at)),
        ),
        "banners": Banner.objects.aggregate(
            total=Count("pk"),
            published=with_status(Banner.StatusChoices.PUBLISHED),
            draft=with_status(Banner.StatusChoices.DRAFT),
        ),
        "announcements": Announcement.objects.aggregate(
            total=Count("pk"),
            published=with_status(Announcement.StatusChoices.PUBLISHED),
            draft=with_status(Announcement.StatusChoices.DRAFT),
        ),
        "faqs": FAQItem.objects.aggregate(
            total=Count("pk"),
            active=Count("pk", filter=Q(is_active=True)),
            featured=Count("pk", filter=Q(is_featured=True)),
        ),
    }


def get_trend_summary(start_at, end_at):
    previous_start_at, previous_end_at = get_previous_date_range(start_at, end_at)

    if not previous_start_at or not previous_end_at:
        return {
            "revenue_change_percent": "0.00",
            "orders_change_percent": "0.00",
            "users_change_percent": "0.00",
        }

    def change(queryset, field_name, aggregate, expression):
        """Compare both ranges in one statement. A row on their shared boundary belongs to both."""
        row = filter_by_date_range(queryset, field_name, previous_start_at, end_at).aggregate(
            current=aggregate(expression, filter=in_date_range(field_name, start_at, end_at)),
            previous=aggregate(expression, filter=in_date_range(field_name, previous_start_at, previous_end_at)),
        )
        return percent_change(row["current"], row["previous"])

    successful_payments = Payment.objects.filter(status=Payment.StatusChoices.SUCCESS)

    return {
        "revenue_change_percent": change(successful_payments, "created_at", Sum, "amount"),
        "orders_change_percent": change(Order.objects.all(), "created_at", Count, "pk"),
        "users_change_percent": change(User.objects.all(), "date_joined", Count, "pk"),
    }


def get_dashboard_analytics(*, period="month", start_date=None, end_date=None):
    start_at, end_at = get_date_range(
        period=period,
        start_date=start_date,
        end_date=end_date,
    )

    return {
        "filters": {
            "period": period,
            "start_at": start_at.isoformat() if start_at else None,
            "end_at": end_at.isoformat() if end_at else None,
        },
        "sales": get_sales_summary(start_at, end_at),
        "financial": get_reporting_financial(
            period=period, start_date=start_date, end_date=end_date,
        ),
        "orders": get_order_summary(start_at, end_at),
        "payments": get_payment_summary(start_at, end_at),
        "products": get_product_inventory_summary(start_at, end_at),
        "customers": get_customer_summary(start_at, end_at),
        "reviews": get_review_summary(start_at, end_at),
        "support": get_support_summary(start_at, end_at),
        "returns": get_return_summary(start_at, end_at),
        "content": get_content_summary(start_at, end_at),
        "trends": get_trend_summary(start_at, end_at),
    }
