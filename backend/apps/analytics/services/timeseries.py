"""Daily time series for the analytics dashboard."""
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from apps.analytics.financial_reporting import get_reporting_financial
from apps.analytics.services.common import filter_by_date_range, get_date_range, money
from apps.orders.models import Order
from apps.payments.models import Payment

User = get_user_model()


def get_date_points(start_at, end_at):
    points = []

    current_date = start_at.date()
    end_date = end_at.date()

    while current_date <= end_date:
        points.append(current_date)
        current_date += timedelta(days=1)

    return points


def get_analytics_timeseries(*, period="month", start_date=None, end_date=None):
    start_at, end_at = get_date_range(
        period=period,
        start_date=start_date,
        end_date=end_date,
    )

    if not start_at or not end_at:
        start_at = timezone.now() - timedelta(days=30)
        end_at = timezone.now()

    payments = Payment.objects.filter(
        status=Payment.StatusChoices.SUCCESS,
    )
    payments = filter_by_date_range(
        payments,
        "created_at",
        start_at,
        end_at,
    )

    payment_rows = (
        payments.annotate(date=TruncDate("created_at"))
        .values("date")
        .annotate(
            revenue=Sum("amount"),
            successful_payments_count=Count("id"),
        )
        .order_by("date")
    )

    payment_map = {
        row["date"]: {
            "revenue": row["revenue"] or Decimal("0"),
            "successful_payments_count": row["successful_payments_count"] or 0,
        }
        for row in payment_rows
    }

    orders = Order.objects.all()
    orders = filter_by_date_range(
        orders,
        "created_at",
        start_at,
        end_at,
    )

    order_rows = (
        orders.annotate(date=TruncDate("created_at"))
        .values("date")
        .annotate(
            orders_count=Count("id"),
            paid_orders_count=Count(
                "id",
                filter=Q(payment_status=Order.PaymentStatusChoices.PAID),
            ),
        )
        .order_by("date")
    )

    order_map = {
        row["date"]: {
            "orders_count": row["orders_count"] or 0,
            "paid_orders_count": row["paid_orders_count"] or 0,
        }
        for row in order_rows
    }

    users = User.objects.all()
    users = filter_by_date_range(
        users,
        "date_joined",
        start_at,
        end_at,
    )

    user_rows = (
        users.annotate(date=TruncDate("date_joined"))
        .values("date")
        .annotate(
            new_users_count=Count("id"),
        )
        .order_by("date")
    )

    user_map = {
        row["date"]: row["new_users_count"] or 0
        for row in user_rows
    }

    points = []

    total_revenue = Decimal("0")
    total_orders = 0
    total_paid_orders = 0
    total_successful_payments = 0
    total_new_users = 0

    for current_date in get_date_points(start_at, end_at):
        payment_data = payment_map.get(
            current_date,
            {
                "revenue": Decimal("0"),
                "successful_payments_count": 0,
            },
        )

        order_data = order_map.get(
            current_date,
            {
                "orders_count": 0,
                "paid_orders_count": 0,
            },
        )

        revenue = payment_data["revenue"]
        orders_count = order_data["orders_count"]
        paid_orders_count = order_data["paid_orders_count"]
        successful_payments_count = payment_data["successful_payments_count"]
        new_users_count = user_map.get(current_date, 0)

        total_revenue += revenue
        total_orders += orders_count
        total_paid_orders += paid_orders_count
        total_successful_payments += successful_payments_count
        total_new_users += new_users_count

        points.append(
            {
                "date": current_date.isoformat(),
                "revenue": money(revenue),
                "orders_count": orders_count,
                "paid_orders_count": paid_orders_count,
                "successful_payments_count": successful_payments_count,
                "new_users_count": new_users_count,
            }
        )

    return {
        "filters": {
            "period": period,
            "start_at": start_at.isoformat(),
            "end_at": end_at.isoformat(),
        },
        "totals": {
            "revenue": money(total_revenue),
            "orders_count": total_orders,
            "paid_orders_count": total_paid_orders,
            "successful_payments_count": total_successful_payments,
            "new_users_count": total_new_users,
        },
        "points": points,
        "financial": get_reporting_financial(
            period=period, start_date=start_date, end_date=end_date,
            include_series=True,
        ),
    }
