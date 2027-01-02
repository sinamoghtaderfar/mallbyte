"""CSV export builders for analytics reports."""

from datetime import timedelta

from django.db.models import Count, IntegerField, OuterRef, Subquery, Sum
from django.db.models.functions import Coalesce
from django.utils import timezone

from apps.analytics.services.common import filter_by_date_range, get_date_range, get_scheduled_report_date_range, money
from apps.common.exports import ROWS_PER_FETCH, safe_spreadsheet_value
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.products.models import Product
from apps.returns.models import ReturnRequest
from apps.reviews.models import ProductReview
from apps.settlements.models import ConfirmedRefund
from apps.settlements.refund_evidence import money_sum, valid_refund_ids
from apps.support.models import SupportTicket


def safe_csv_value(value):
    """Backward-compatible import for callers of the original CSV helper."""
    return safe_spreadsheet_value(value)


def build_csv_export_data(*, report, period="month", start_date=None, end_date=None, scheduled=False, at=None):
    """File name, headers and rows of a report. The rows can be read once: they come from an open query."""
    # One generation instant per export. Rolling ranges end at it, scheduled
    # reports derive their calendar boundaries from it, and the payments
    # export also bounds an all-time cohort and its refund evidence with it.
    generated_at = at or timezone.now()
    if scheduled:
        start_at, end_at = get_scheduled_report_date_range(period, at=generated_at)
    else:
        start_at, end_at = get_date_range(period=period, start_date=start_date, end_date=end_date, at=generated_at)

    if report == "sales":
        return build_sales_export(start_at, end_at)

    if report == "orders":
        return build_orders_export(start_at, end_at)

    if report == "payments":
        # An all-time payments export is a snapshot as of generation, so its
        # cohort ends there too; other reports keep their open end.
        end_at = end_at or generated_at
        return build_payments_export(start_at, end_at, refund_cutoff=payments_refund_cutoff(end_at))

    if report == "products":
        return build_products_export()

    if report == "support":
        return build_support_export(start_at, end_at)

    if report == "returns":
        return build_returns_export(start_at, end_at)

    if report == "reviews":
        return build_reviews_export(start_at, end_at)

    return {
        "filename": "analytics_export.csv",
        "headers": [],
        "rows": [],
    }


def payments_refund_cutoff(end_at):
    """Exclusive cutoff for cumulative refund evidence in a payments export.

    The cohort range ends inclusively at ``end_at`` (the last instant of a
    calendar range, or the generation instant of a rolling or all-time
    export), so the exclusive cutoff is the next instant: a confirmation at
    exactly ``end_at`` is included, like a payment created at ``end_at``.
    """
    return end_at + timedelta(microseconds=1)


def build_sales_export(start_at, end_at):
    payments = Payment.objects.select_related(
        "order",
        "user",
    ).filter(
        status=Payment.StatusChoices.SUCCESS,
    )

    payments = filter_by_date_range(
        payments,
        "created_at",
        start_at,
        end_at,
    )

    headers = [
        "payment_number",
        "order_number",
        "customer_id",
        "customer_email",
        "provider",
        "amount",
        "currency",
        "paid_at",
        "created_at",
    ]

    rows = (
        [
            payment.payment_number,
            payment.order.order_number,
            payment.user_id,
            payment.user.email,
            payment.provider,
            money(payment.amount),
            payment.currency,
            payment.paid_at.isoformat() if payment.paid_at else "",
            payment.created_at.isoformat(),
        ]
        for payment in payments.order_by("-created_at").iterator(chunk_size=ROWS_PER_FETCH)
    )

    return {
        "filename": "analytics_sales_export.csv",
        "headers": headers,
        "rows": rows,
    }


def build_orders_export(start_at, end_at):
    orders = Order.objects.select_related("user").all()

    orders = filter_by_date_range(
        orders,
        "created_at",
        start_at,
        end_at,
    )

    headers = [
        "order_number",
        "customer_id",
        "customer_email",
        "status",
        "payment_status",
        "subtotal",
        "discount_amount",
        "shipping_cost",
        "tax_amount",
        "total_amount",
        "city",
        "paid_at",
        "cancelled_at",
        "delivered_at",
        "created_at",
    ]

    rows = (
        [
            order.order_number,
            order.user_id,
            order.user.email,
            order.status,
            order.payment_status,
            money(order.subtotal),
            money(order.discount_amount),
            money(order.shipping_cost),
            money(order.tax_amount),
            money(order.total_amount),
            order.city,
            order.paid_at.isoformat() if order.paid_at else "",
            order.cancelled_at.isoformat() if order.cancelled_at else "",
            order.delivered_at.isoformat() if order.delivered_at else "",
            order.created_at.isoformat(),
        ]
        for order in orders.order_by("-created_at").iterator(chunk_size=ROWS_PER_FETCH)
    )

    return {
        "filename": "analytics_orders_export.csv",
        "headers": headers,
        "rows": rows,
    }


def build_payments_export(start_at, end_at, *, refund_cutoff):
    """Payments created in the range, with their refund evidence up to a cutoff.

    Rows remain a payment creation cohort. ``cumulative_confirmed_refund_amount``
    is the total of valid verified confirmations of each payment with
    ``confirmed_at`` before ``refund_cutoff`` (exclusive), whenever they were
    confirmed relative to the cohort range. It is not refund cash flow of the
    period, and late or backdated confirmations can change a rerun.
    ``invalid_refund_evidence_events`` counts confirmations before the cutoff
    that failed validation (apps.settlements.refund_evidence); when it is not
    zero the validated amount is not complete evidence for that payment.
    """
    before_cutoff = ConfirmedRefund.objects.filter(payment_id=OuterRef("pk"), confirmed_at__lt=refund_cutoff)
    payments = Payment.objects.select_related(
        "order",
        "user",
    ).annotate(
        cumulative_confirmed_refund_amount=money_sum(
            before_cutoff.filter(pk__in=valid_refund_ids()), "payment_id", "amount",
        ),
        invalid_refund_evidence_events=Coalesce(
            Subquery(
                before_cutoff.exclude(pk__in=valid_refund_ids()).order_by().values("payment_id")
                .annotate(n=Count("pk")).values("n")[:1],
                output_field=IntegerField(),
            ),
            0,
        ),
    )
    cutoff_value = refund_cutoff.isoformat()

    payments = filter_by_date_range(
        payments,
        "created_at",
        start_at,
        end_at,
    )

    headers = [
        "payment_number",
        "order_number",
        "customer_id",
        "customer_email",
        "provider",
        "status",
        "amount",
        "currency",
        "gateway_reference",
        "failure_reason",
        "paid_at",
        "failed_at",
        "cancelled_at",
        "refunded_at",
        "created_at",
        "cumulative_confirmed_refund_amount",
        "confirmed_refund_cutoff_exclusive_at",
        "invalid_refund_evidence_events",
    ]

    rows = [
        [
            payment.payment_number,
            payment.order.order_number,
            payment.user_id,
            payment.user.email,
            payment.provider,
            payment.status,
            money(payment.amount),
            payment.currency,
            payment.gateway_reference,
            payment.failure_reason,
            payment.paid_at.isoformat() if payment.paid_at else "",
            payment.failed_at.isoformat() if payment.failed_at else "",
            payment.cancelled_at.isoformat() if payment.cancelled_at else "",
            payment.refunded_at.isoformat() if payment.refunded_at else "",
            payment.created_at.isoformat(),
            money(payment.cumulative_confirmed_refund_amount),
            cutoff_value,
            payment.invalid_refund_evidence_events,
        ]
        for payment in payments.order_by("-created_at")
    ]

    return {
        "filename": "analytics_payments_export.csv",
        "headers": headers,
        "rows": rows,
    }


def build_products_export():
    products = Product.objects.select_related(
        "category",
        "brand",
        "seller",
    ).annotate(
        total_stock_quantity=Sum("stock_items__quantity"),
        reserved_stock_quantity=Sum("stock_items__reserved_quantity"),
    )

    headers = [
        "product_id",
        "name",
        "sku",
        "category",
        "brand",
        "seller_id",
        "status",
        "is_active",
        "is_featured",
        "price",
        "compare_price",
        "final_price",
        "average_rating",
        "reviews_count",
        "total_stock",
        "reserved_stock",
        "available_stock",
        "created_at",
    ]

    def rows():
        for product in products.order_by("-created_at").iterator(chunk_size=ROWS_PER_FETCH):
            total_stock = product.total_stock_quantity or 0
            reserved_stock = product.reserved_stock_quantity or 0
            available_stock = total_stock - reserved_stock

            yield [
                product.id,
                product.name,
                product.sku,
                product.category.name if product.category_id else "",
                product.brand.name if product.brand_id else "",
                product.seller_id,
                product.status,
                product.is_active,
                product.is_featured,
                money(product.price),
                money(product.compare_price),
                money(product.final_price),
                product.avrage_rating,
                product.reviews_count,
                total_stock,
                reserved_stock,
                available_stock,
                product.created_at.isoformat(),
            ]

    return {
        "filename": "analytics_products_export.csv",
        "headers": headers,
        "rows": rows(),
    }


def build_support_export(start_at, end_at):
    tickets = SupportTicket.objects.select_related(
        "customer",
        "assigned_to",
        "order",
        "product",
        "return_request",
    ).all()

    tickets = filter_by_date_range(
        tickets,
        "created_at",
        start_at,
        end_at,
    )

    headers = [
        "ticket_number",
        "customer_id",
        "customer_email",
        "assigned_to_id",
        "subject",
        "category",
        "priority",
        "status",
        "order_number",
        "product_id",
        "return_request_number",
        "last_message_at",
        "resolved_at",
        "closed_at",
        "created_at",
    ]

    rows = (
        [
            ticket.ticket_number,
            ticket.customer_id,
            ticket.customer.email,
            ticket.assigned_to_id or "",
            ticket.subject,
            ticket.category,
            ticket.priority,
            ticket.status,
            ticket.order.order_number if ticket.order_id else "",
            ticket.product_id or "",
            ticket.return_request.request_number if ticket.return_request_id else "",
            ticket.last_message_at.isoformat() if ticket.last_message_at else "",
            ticket.resolved_at.isoformat() if ticket.resolved_at else "",
            ticket.closed_at.isoformat() if ticket.closed_at else "",
            ticket.created_at.isoformat(),
        ]
        for ticket in tickets.order_by("-created_at").iterator(chunk_size=ROWS_PER_FETCH)
    )

    return {
        "filename": "analytics_support_export.csv",
        "headers": headers,
        "rows": rows,
    }


def build_returns_export(start_at, end_at):
    returns = ReturnRequest.objects.select_related(
        "customer",
        "order",
    ).all()

    returns = filter_by_date_range(
        returns,
        "created_at",
        start_at,
        end_at,
    )

    headers = [
        "request_number",
        "customer_id",
        "customer_email",
        "order_number",
        "status",
        "reason",
        "requested_resolution",
        "refund_method",
        "total_requested_amount",
        "total_approved_amount",
        "reviewed_by_id",
        "reviewed_at",
        "closed_at",
        "created_at",
    ]

    rows = (
        [
            return_request.request_number,
            return_request.customer_id or "",
            return_request.customer.email if return_request.customer_id else "",
            return_request.order.order_number,
            return_request.status,
            return_request.reason,
            return_request.requested_resolution,
            return_request.refund_method,
            money(return_request.total_requested_amount),
            money(return_request.total_approved_amount),
            return_request.reviewed_by_id or "",
            return_request.reviewed_at.isoformat() if return_request.reviewed_at else "",
            return_request.closed_at.isoformat() if return_request.closed_at else "",
            return_request.created_at.isoformat(),
        ]
        for return_request in returns.order_by("-created_at").iterator(chunk_size=ROWS_PER_FETCH)
    )

    return {
        "filename": "analytics_returns_export.csv",
        "headers": headers,
        "rows": rows,
    }


def build_reviews_export(start_at, end_at):
    reviews = ProductReview.objects.select_related(
        "customer",
        "product",
        "approved_by",
    ).all()

    reviews = filter_by_date_range(
        reviews,
        "created_at",
        start_at,
        end_at,
    )

    headers = [
        "review_id",
        "product_id",
        "product_name",
        "customer_id",
        "customer_email",
        "rating",
        "title",
        "status",
        "is_verified_purchase",
        "helpful_count",
        "not_helpful_count",
        "approved_by_id",
        "approved_at",
        "created_at",
    ]

    rows = (
        [
            review.id,
            review.product_id,
            review.product.name,
            review.customer_id,
            review.customer.email,
            review.rating,
            review.title,
            review.status,
            review.is_verified_purchase,
            review.helpful_count,
            review.not_helpful_count,
            review.approved_by_id or "",
            review.approved_at.isoformat() if review.approved_at else "",
            review.created_at.isoformat(),
        ]
        for review in reviews.order_by("-created_at").iterator(chunk_size=ROWS_PER_FETCH)
    )

    return {
        "filename": "analytics_reviews_export.csv",
        "headers": headers,
        "rows": rows,
    }
