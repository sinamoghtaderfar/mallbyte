"""Dashboard summary metrics per domain (sales, orders, payments, catalog, customers, after-sales, content)."""
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Avg, F, Sum

from apps.analytics.financial_reporting import get_reporting_financial
from apps.analytics.services.common import count_by_choices, filter_by_date_range, get_date_range, get_previous_date_range, money, number, percent_change, values_count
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

    return {
        "total_orders": orders.count(),
        "by_status": count_by_choices(
            orders,
            "status",
            Order.StatusChoices.choices,
        ),
        "by_payment_status": count_by_choices(
            orders,
            "payment_status",
            Order.PaymentStatusChoices.choices,
        ),
    }


def get_payment_summary(start_at, end_at):
    payments = Payment.objects.all()
    payments = filter_by_date_range(payments, "created_at", start_at, end_at)

    successful_payments = payments.filter(
        status=Payment.StatusChoices.SUCCESS,
    )
    refunded_payments = payments.filter(
        status=Payment.StatusChoices.REFUNDED,
    )
    failed_payments = payments.filter(
        status=Payment.StatusChoices.FAILED,
    )

    return {
        "total_payments": payments.count(),
        "successful_amount": money(
            successful_payments.aggregate(total=Sum("amount"))["total"]
        ),
        "refunded_amount": money(
            refunded_payments.aggregate(total=Sum("amount"))["total"]
        ),
        "failed_payments": failed_payments.count(),
        "by_status": count_by_choices(
            payments,
            "status",
            Payment.StatusChoices.choices,
        ),
        "by_provider": values_count(payments, "provider"),
    }


def get_product_inventory_summary(start_at, end_at):
    products = Product.objects.all()

    new_products = filter_by_date_range(
        products,
        "created_at",
        start_at,
        end_at,
    )

    stock_items = Stock.objects.select_related("product").annotate(
        available_units=F("quantity") - F("reserved_quantity"),
    )

    low_stock_items = stock_items.filter(
        available_units__gt=0,
        available_units__lte=F("low_stock_threshold"),
    )

    out_of_stock_items = stock_items.filter(
        available_units__lte=0,
    )

    stock_totals = stock_items.aggregate(
        total_quantity=Sum("quantity"),
        total_reserved=Sum("reserved_quantity"),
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
        "total_products": products.count(),
        "active_products": products.filter(is_active=True).count(),
        "approved_products": products.filter(
            status=Product.StatusChoices.APPROVED,
        ).count(),
        "featured_products": products.filter(is_featured=True).count(),
        "new_products": new_products.count(),
        "total_stock_quantity": number(stock_totals["total_quantity"]),
        "reserved_stock_quantity": number(stock_totals["total_reserved"]),
        "low_stock_items": low_stock_items.count(),
        "out_of_stock_items": out_of_stock_items.count(),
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
    users = User.objects.all()

    new_users = filter_by_date_range(
        users,
        "date_joined",
        start_at,
        end_at,
    )

    return {
        "total_users": users.count(),
        "active_users": users.filter(is_active=True).count(),
        "customers": users.filter(
            is_staff=False,
            is_superuser=False,
            is_seller=False,
        ).count(),
        "sellers": users.filter(is_seller=True).count(),
        "staff_users": users.filter(is_staff=True).count(),
        "new_users": new_users.count(),
    }


def get_review_summary(start_at, end_at):
    reviews = ProductReview.objects.all()
    reviews = filter_by_date_range(reviews, "created_at", start_at, end_at)

    approved_reviews = reviews.filter(
        status=ProductReview.StatusChoices.APPROVED,
    )

    average_rating = approved_reviews.aggregate(
        average=Avg("rating")
    )["average"] or Decimal("0")

    return {
        "total_reviews": reviews.count(),
        "average_rating": money(average_rating),
        "verified_reviews": reviews.filter(is_verified_purchase=True).count(),
        "by_status": count_by_choices(
            reviews,
            "status",
            ProductReview.StatusChoices.choices,
        ),
    }


def get_support_summary(start_at, end_at):
    tickets = SupportTicket.objects.all()
    tickets = filter_by_date_range(tickets, "created_at", start_at, end_at)

    return {
        "total_tickets": tickets.count(),
        "unassigned_tickets": tickets.filter(assigned_to__isnull=True).count(),
        "urgent_tickets": tickets.filter(
            priority=SupportTicket.PriorityChoices.URGENT,
        ).count(),
        "high_priority_tickets": tickets.filter(
            priority=SupportTicket.PriorityChoices.HIGH,
        ).count(),
        "by_status": count_by_choices(
            tickets,
            "status",
            SupportTicket.StatusChoices.choices,
        ),
        "by_priority": count_by_choices(
            tickets,
            "priority",
            SupportTicket.PriorityChoices.choices,
        ),
        "by_category": count_by_choices(
            tickets,
            "category",
            SupportTicket.CategoryChoices.choices,
        ),
    }


def get_return_summary(start_at, end_at):
    returns = ReturnRequest.objects.all()
    returns = filter_by_date_range(returns, "created_at", start_at, end_at)

    return {
        "total_returns": returns.count(),
        "requested_amount": money(
            returns.aggregate(total=Sum("total_requested_amount"))["total"]
        ),
        "approved_amount": money(
            returns.aggregate(total=Sum("total_approved_amount"))["total"]
        ),
        "by_status": count_by_choices(
            returns,
            "status",
            ReturnRequest.Status.choices,
        ),
        "by_reason": count_by_choices(
            returns,
            "reason",
            ReturnRequest.Reason.choices,
        ),
        "by_resolution": count_by_choices(
            returns,
            "requested_resolution",
            ReturnRequest.RequestedResolution.choices,
        ),
    }


def get_content_summary(start_at, end_at):
    pages = ContentPage.objects.all()
    banners = Banner.objects.all()
    announcements = Announcement.objects.all()
    faqs = FAQItem.objects.all()

    new_pages = filter_by_date_range(pages, "created_at", start_at, end_at)

    return {
        "pages": {
            "total": pages.count(),
            "published": pages.filter(status=ContentPage.StatusChoices.PUBLISHED).count(),
            "draft": pages.filter(status=ContentPage.StatusChoices.DRAFT).count(),
            "archived": pages.filter(status=ContentPage.StatusChoices.ARCHIVED).count(),
            "featured": pages.filter(is_featured=True).count(),
            "new": new_pages.count(),
        },
        "banners": {
            "total": banners.count(),
            "published": banners.filter(status=Banner.StatusChoices.PUBLISHED).count(),
            "draft": banners.filter(status=Banner.StatusChoices.DRAFT).count(),
        },
        "announcements": {
            "total": announcements.count(),
            "published": announcements.filter(
                status=Announcement.StatusChoices.PUBLISHED,
            ).count(),
            "draft": announcements.filter(
                status=Announcement.StatusChoices.DRAFT,
            ).count(),
        },
        "faqs": {
            "total": faqs.count(),
            "active": faqs.filter(is_active=True).count(),
            "featured": faqs.filter(is_featured=True).count(),
        },
    }


def get_trend_summary(start_at, end_at):
    previous_start_at, previous_end_at = get_previous_date_range(start_at, end_at)

    if not previous_start_at or not previous_end_at:
        return {
            "revenue_change_percent": "0.00",
            "orders_change_percent": "0.00",
            "users_change_percent": "0.00",
        }

    current_sales = get_sales_summary(start_at, end_at)
    previous_sales = get_sales_summary(previous_start_at, previous_end_at)

    current_orders = filter_by_date_range(
        Order.objects.all(),
        "created_at",
        start_at,
        end_at,
    ).count()
    previous_orders = filter_by_date_range(
        Order.objects.all(),
        "created_at",
        previous_start_at,
        previous_end_at,
    ).count()

    current_users = filter_by_date_range(
        User.objects.all(),
        "date_joined",
        start_at,
        end_at,
    ).count()
    previous_users = filter_by_date_range(
        User.objects.all(),
        "date_joined",
        previous_start_at,
        previous_end_at,
    ).count()

    return {
        "revenue_change_percent": percent_change(
            current_sales["total_revenue"],
            previous_sales["total_revenue"],
        ),
        "orders_change_percent": percent_change(
            current_orders,
            previous_orders,
        ),
        "users_change_percent": percent_change(
            current_users,
            previous_users,
        ),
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
