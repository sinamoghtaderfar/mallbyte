"""Merchandise from attributable lines. Financial coverage is independent of ownership."""
from collections import defaultdict
from contextlib import closing
from datetime import timedelta
from decimal import Decimal

from django.db.models import Exists, F, OuterRef, Q, Subquery
from django.utils import timezone

from apps.analytics.financial import CAPTURED_STATUSES, format_money, get_financial_window
from apps.orders.ownership import seller_items
from apps.payments.models import Payment
from apps.products.models import Product
from apps.returns.models import ReturnItem
from apps.settlements.models import ConfirmedRefund, ItemAllocation, RefundAllocation
from apps.settlements.refund_evidence import invalid_confirmed_refunds, valid_refund_ids

ZERO = Decimal("0")


def _empty():
    return {"gross": ZERO, "discount": ZERO, "refund": ZERO,
            "units": 0, "fully_refunded_units": 0}


def _key(row, dimension, day):
    currency = str(row["currency"]).upper()
    if dimension == "timeseries":
        return (currency, day)
    if dimension == "products":
        return (currency, row["product_id"], row["name"], row["sku"])
    return (currency,)


def _add(buckets, row, dimension, event_at, *, kind):
    day = timezone.localtime(event_at).date() if event_at else None
    bucket = buckets[_key(row, dimension, day)]
    if kind == "sale":
        bucket["gross"] += row["gross"]
        bucket["discount"] += row["discount"]
        bucket["units"] += row["quantity"]
    else:
        bucket["refund"] += row["refund"]
        bucket["fully_refunded_units"] += row.get("fully_refunded_units", 0)


def _format(bucket):
    gross, discount, refunds = bucket["gross"], bucket["discount"], bucket["refund"]
    return {
        "gross_merchandise_value": format_money(gross),
        "discount_amount": format_money(discount),
        "merchandise_after_discount": format_money(gross - discount),
        "refunded_merchandise_value": format_money(refunds),
        # Deprecated compatibility field: includes PARTIAL refunds in new snapshots.
        "fully_refunded_merchandise_value": format_money(refunds),
        "net_merchandise_value": format_money(gross - discount - refunds),
        "units_sold": bucket["units"],
        # Units cannot be reconstructed reliably from amount-only partial refunds.
        "fully_refunded_units": bucket["fully_refunded_units"],
    }


def _in_window(at, window):
    return at is not None and at < window.end_exclusive_at and (
        window.start_at is None or at >= window.start_at
    )


def _refund_exceptions(owned, window):
    """Classify confirmations without requiring any refund allocation to exist.

    Return items on the actual order take precedence over a misdirected
    allocation. Without those, use only a line on the same payment and order.
    If neither exists, withhold certainty without assigning a refund to anyone.
    """
    returns = ReturnItem.objects.filter(
        return_request_id=OuterRef("return_request_id"),
        order_item__order_id=OuterRef("return_request__order_id"),
    )
    lines = RefundAllocation.objects.filter(
        refund_id=OuterRef("pk"), allocation__order_item__order_id=OuterRef("return_request__order_id"),
    )
    confirmations = ConfirmedRefund.objects.filter(
        return_request__order_id__in=owned.values("order_id"),
        confirmed_at__lt=window.end_exclusive_at,
    )
    if window.start_at is not None:
        confirmations = confirmations.filter(confirmed_at__gte=window.start_at)

    linked = Exists(returns.filter(order_item__in=owned))
    fallback = ~Exists(returns) & Q(payment__order_id=F("return_request__order_id"))
    own_line = Exists(lines.filter(allocation__order_item__in=owned))
    relevant = confirmations.filter(linked | (fallback & (own_line | ~Exists(lines))))
    # At most two booleans. No other seller's IDs, values or diagnostics.
    return set(invalid_confirmed_refunds(relevant).annotate(
        attributable=linked | own_line,
    ).order_by().values_list("attributable", flat=True).distinct())


def get_seller_analytics(*, seller_id, period="month", start_date=None,
                         end_date=None, dimension="dashboard", limit=10, checkpoint=None):
    window = get_financial_window(
        period=period, start_date=start_date, end_date=end_date
    )
    if dimension not in {"dashboard", "timeseries", "products"}:
        raise ValueError("Invalid analytics dimension")
    if dimension == "timeseries":
        if window.start_at is None:
            raise ValueError("Time series requires a bounded date range.")
        first = timezone.localtime(window.start_at).date()
        last = timezone.localtime(
            window.end_exclusive_at - timedelta(microseconds=1)
        ).date()
        if (last - first).days > 365:
            raise ValueError("Time series supports at most 366 calendar days.")

    buckets = defaultdict(_empty)
    totals = defaultdict(_empty)

    def report_rows(queryset):
        # Native FETCH calls bypass Django's execute wrapper. Refresh the
        # remaining SQL budget while consuming each server-side cursor.
        with closing(queryset.iterator(chunk_size=500)) as rows:
            for row in rows:
                if checkpoint:
                    checkpoint()
                yield row

    def put(row, at, *, kind):
        if not _in_window(at, window):
            return
        _add(buckets, row, dimension, at, kind=kind)
        _add(totals, row, "dashboard", at, kind=kind)

    # Read snapshot ownership and merchandise amounts as they were at checkout.
    # A scalar subquery avoids double-counting if an order has several attempts.
    captures = Payment.objects.filter(
        order_id=OuterRef("order_item__order_id"),
        status__in=CAPTURED_STATUSES,
        paid_at__isnull=False,
    ).order_by("paid_at", "pk")
    owned = seller_items(seller_id)
    snapshots = (
        ItemAllocation.objects.filter(seller_id=seller_id, order_item__in=owned)
        .annotate(captured_at=Subquery(captures.values("paid_at")[:1]))
        .filter(captured_at__isnull=False, captured_at__lt=window.end_exclusive_at)
    )
    if window.start_at is not None:
        snapshots = snapshots.filter(captured_at__gte=window.start_at)
    for allocation in report_rows(snapshots.select_related("order_item")):
        item = allocation.order_item
        put({"currency": allocation.currency, "product_id": item.product_id,
             "name": item.product_name, "sku": item.product_sku,
             "gross": allocation.gross, "discount": allocation.discount,
             "quantity": allocation.quantity}, allocation.captured_at, kind="sale")

    # Monetary projection and the completeness check use the same PR #35
    # classifier. Only verified own-seller merchandise enters the buckets.
    refunds = RefundAllocation.objects.filter(
        allocation__seller_id=seller_id,
        allocation__order_item__in=owned,
        refund_id__in=valid_refund_ids(),
        refund__confirmed_at__lt=window.end_exclusive_at,
    )
    if window.start_at is not None:
        refunds = refunds.filter(refund__confirmed_at__gte=window.start_at)
    for line in report_rows(refunds.select_related("allocation__order_item", "refund")):
        item = line.allocation.order_item
        put({"currency": line.allocation.currency, "product_id": item.product_id,
             "name": item.product_name, "sku": item.product_sku,
             "refund": line.customer_merchandise}, line.refund.confirmed_at, kind="refund")

    # Checkout ownership can be recorded even with the financial ledger off.
    # Only gross and full reversals are known in this mode.
    unallocated = owned.filter(financial_allocation__isnull=True)
    limited = False
    for refund in (False, True):
        field = "order__payments__refunded_at" if refund else "order__payments__paid_at"
        statuses = ((Payment.StatusChoices.REFUNDED,) if refund else CAPTURED_STATUSES)
        conditions = {
            "order__payments__status__in": statuses,
            f"{field}__isnull": False,
            f"{field}__lt": window.end_exclusive_at,
        }
        if window.start_at is not None:
            conditions[f"{field}__gte"] = window.start_at
        rows = unallocated.filter(**conditions).values(
            "product_id", "product_name", "product_sku", "quantity",
            "total_price", "order__payments__currency", field,
        )
        for item in report_rows(rows):
            limited = True
            row = {"currency": item["order__payments__currency"],
                   "product_id": item["product_id"],
                   "name": item["product_name"], "sku": item["product_sku"]}
            if refund:
                row.update(refund=item["total_price"], fully_refunded_units=item["quantity"])
            else:
                row.update(gross=item["total_price"], discount=ZERO, quantity=item["quantity"])
            put(row, item[field], kind="refund" if refund else "sale")

    currencies = sorted({key[0] for key in totals})
    coverage = "limited" if limited else ("allocated" if currencies else "unavailable")
    exceptions = _refund_exceptions(owned, window)
    if True in exceptions:
        evidence = "incomplete"
    elif exceptions or coverage != "allocated":
        evidence = "unavailable"
    else:
        evidence = "validated"
    result = {
        "metric_contract_version": 2,
        "scope": {"type": "seller", "seller_id": seller_id},
        "filters": {
            "period": window.period,
            "start_at": window.start_at.isoformat() if window.start_at else None,
            "end_exclusive_at": window.end_exclusive_at.isoformat(),
            "timezone": timezone.get_current_timezone_name(),
        },
        "currencies": [
            {"currency": currency, **_format(totals[(currency,)])}
            for currency in currencies
        ],
        "accounting_notes": {
            "metric_type": "order_item_merchandise_value",
            "recognition": "payment.paid_at / confirmed_refund.confirmed_at",
            "discounts_shipping_tax_included": False,
            "checkout_discounts_in_net": coverage == "allocated",
            "partial_refunds_supported": evidence == "validated",
            "seller_payout_or_profit": False,
            "seller_ownership_source": "historical_line_snapshots",
            "legacy_records_note": "Only attributable lines are included. Historical coverage may be incomplete.",
            "financial_coverage": coverage,
            "refund_evidence": evidence,
            "refunded_units_note": "Amount-only partial refunds cannot reliably determine refunded unit counts.",
        },
    }
    if dimension == "dashboard":
        products = Product.objects.filter(seller_id=seller_id)
        result["catalog"] = {
            "total_products": products.count(),
            "active_products": products.filter(is_active=True).count(),
        }
    elif dimension == "timeseries":
        result["series"] = [{
            "currency": currency,
            "points": [
                {"date": (first + timedelta(days=i)).isoformat(),
                 **_format(buckets.get((currency, first + timedelta(days=i)), _empty()))}
                for i in range((last - first).days + 1)
            ],
        } for currency in currencies]
    else:
        grouped = defaultdict(list)
        for key, values in buckets.items():
            currency, product_id, name, sku = key
            grouped[currency].append({
                "product_id": product_id, "name": name, "sku": sku,
                **_format(values),
            })
        result["products_by_currency"] = [{
            "currency": currency,
            "products": sorted(rows, key=lambda r: (
                -Decimal(r["gross_merchandise_value"]), -r["units_sold"],
                r["product_id"] or 0,
            ))[:limit],
        } for currency, rows in sorted(grouped.items())]
    return result
