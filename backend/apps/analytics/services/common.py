"""Shared helpers for analytics reports: number formatting and date ranges."""
from datetime import datetime, time, timedelta
from decimal import ROUND_HALF_UP, Decimal

from django.db.models import Count
from django.utils import timezone


def money(value):
    value = Decimal(str(value or 0))
    return str(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def number(value):
    return value or 0


def percent_change(current, previous):
    current = Decimal(str(current or 0))
    previous = Decimal(str(previous or 0))

    if previous == 0 and current == 0:
        return "0.00"

    if previous == 0:
        return "100.00"

    change = ((current - previous) / previous) * Decimal("100")
    return str(change.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def get_date_range(*, period="month", start_date=None, end_date=None, at=None):
    now = at or timezone.now()
    current_timezone = timezone.get_current_timezone()

    if start_date and end_date:
        start_at = timezone.make_aware(
            datetime.combine(start_date, time.min),
            current_timezone,
        )
        end_at = timezone.make_aware(
            datetime.combine(end_date, time.max),
            current_timezone,
        )
        return start_at, end_at

    if period == "today":
        start_at = now.replace(hour=0, minute=0, second=0, microsecond=0)
        return start_at, now

    if period == "week":
        return now - timedelta(days=7), now

    if period == "month":
        return now - timedelta(days=30), now

    if period == "year":
        return now - timedelta(days=365), now

    if period == "all":
        return None, None
    raise ValueError("Unsupported analytics period.")


def get_scheduled_report_date_range(period, *, at=None):
    """Resolve scheduled reports to explicit local calendar boundaries.

    Last N days cover completed days; this_month includes the current partial
    month. Capture the instant once so all report rows use the same boundary.
    """
    at = timezone.localtime(at or timezone.now())
    today = at.replace(hour=0, minute=0, second=0, microsecond=0)
    last_tick = timedelta(microseconds=1)
    if period == "all":
        return None, at
    if period in {"yesterday", "last_7_days", "last_30_days"}:
        days = {"yesterday": 1, "last_7_days": 7, "last_30_days": 30}[period]
        start_date = today.date() - timedelta(days=days)
        start = timezone.make_aware(datetime.combine(start_date, time.min), timezone.get_current_timezone())
        return start, today - last_tick
    first = today.replace(day=1)
    if period == "this_month":
        return first, at
    if period == "previous_month":
        last_month = first - timedelta(days=1)
        return last_month.replace(day=1), first - last_tick
    raise ValueError("Unsupported scheduled report period.")


def get_previous_date_range(start_at, end_at):
    if not start_at or not end_at:
        return None, None

    duration = end_at - start_at
    previous_end = start_at
    previous_start = start_at - duration

    return previous_start, previous_end


def filter_by_date_range(queryset, field_name, start_at, end_at):
    if start_at:
        queryset = queryset.filter(**{f"{field_name}__gte": start_at})

    if end_at:
        queryset = queryset.filter(**{f"{field_name}__lte": end_at})

    return queryset


def count_by_choices(queryset, field_name, choices):
    result = {}

    for value, _label in choices:
        result[value] = queryset.filter(**{field_name: value}).count()

    return result


def values_count(queryset, field_name):
    rows = (
        queryset.values(field_name)
        .annotate(count=Count("id"))
        .order_by(field_name)
    )

    return {
        row[field_name] or "unknown": row["count"]
        for row in rows
    }
