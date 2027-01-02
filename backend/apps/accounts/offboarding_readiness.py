"""Read-only, seller-scoped commercial and financial evidence."""

import hashlib
from datetime import timedelta

from django.conf import settings
from django.db.models import Exists, Max, OuterRef, Q, Subquery
from django.db.models.functions import Coalesce
from django.utils import timezone

from apps.inventory.models import Stock
from apps.orders.models import Order, OrderItem, SellerOrderFulfillment, SellerOrderFulfillmentHistory
from apps.orders.ownership import seller_items
from apps.products.models import Product
from apps.returns.models import ReturnRequest
from apps.settlements.models import ItemAllocation, SellerLedgerEntry
from apps.settlements.reconciliation import reconciliation_report, seller_balance_rows
from apps.shipping.models import Shipment
from apps.support.models import SupportTicket


def assess(seller):
    from apps.payments.models import Payment

    uid = seller.user_id
    items = seller_items(uid)
    # Conditions on other tables use these ids directly. Through the orders,
    # PostgreSQL compared every order of the platform with every line of the seller.
    order_ids = items.values("order_id")
    orders = Order.objects.filter(pk__in=order_ids)
    fulfillments = SellerOrderFulfillment.objects.filter(seller_id=uid)
    legacy = orders.exclude(pk__in=fulfillments.values("order_id"))
    closed = ["delivered", "refunded", "cancelled"]
    shipments = Shipment.objects.filter(
        Q(seller_fulfillment__seller_id=uid)
        | Q(seller_fulfillment=None, order_id__in=order_ids)
    )
    returns = ReturnRequest.objects.filter(
        Q(items__order_item__in=items) | Q(items=None, order_id__in=order_ids)
    ).distinct()
    tickets = SupportTicket.objects.filter(
        Q(customer_id=uid, category="account", order=None, product=None, return_request=None)
        | Q(product__seller_id=uid, order=None, return_request=None)
        | Q(return_request__in=returns)
        | Q(return_request=None, order_id__in=order_ids)
    ).exclude(status__in=["resolved", "closed"])
    days = getattr(settings, "SELLER_OFFBOARDING_RETURN_HOLD_DAYS", None)
    delivered = orders.filter(
        Q(status="delivered") | Q(seller_fulfillments__in=fulfillments.filter(status="delivered"))
    ).distinct()
    if days:
        days = max(days, settings.SETTLEMENTS_PAYOUT_HOLD_DAYS)
        evidence = (
            SellerOrderFulfillmentHistory.objects.filter(
                fulfillment__order_id=OuterRef("pk"),
                fulfillment__seller_id=uid,
                new_status="delivered",
            )
            .order_by("-created_at")
            .values("created_at")[:1]
        )
        delivered = delivered.annotate(
            protection_start=Coalesce(Subquery(evidence), "delivered_at")
        ).filter(
            Q(protection_start=None) | Q(protection_start__gte=timezone.now() - timedelta(days=days))
        )
    operational = {
        "Open fulfillment": fulfillments.exclude(status__in=closed).count()
        + legacy.exclude(status__in=closed).count(),
        "Open shipments": shipments.exclude(status__in=["delivered", "returned", "cancelled"]).count(),
        "Reserved stock rows": Stock.objects.filter(
            product__seller_id=uid, reserved_quantity__gt=0
        ).count(),
        "Open returns": returns.exclude(
            status__in=["rejected", "cancelled", "closed", "refunded", "replaced"]
        ).count(),
        "Open support tickets": tickets.count(),
        "Customer protection period": delivered.count(),
        "Active or pending listings": Product.objects.filter(
            Q(is_active=True) | Q(status="pending"), seller_id=uid
        ).count(),
    }
    balances = list(seller_balance_rows(seller_id=uid))
    entries = SellerLedgerEntry.objects.filter(seller_id=uid)
    revision = (
        entries.aggregate(last=Max("pk"))["last"],
        ItemAllocation.objects.filter(seller_id=uid).aggregate(last=Max("pk"))["last"],
        str(seller.balance),
        [(row["currency"], str(row["balance"]), row["entry_count"]) for row in balances],
    )
    financial = {
        "Pending refund decisions": returns.filter(status="refund_pending").count(),
        "Unsettled currencies": sum(row["balance"] != 0 for row in balances),
        "Legacy seller balance": int(seller.balance != 0),
        "Reconciliation findings": reconciliation_report(seller_id=uid, sample_limit=0)[
            "total_findings"
        ],
        "Unconfirmed payments": orders.filter(payments__status="pending").distinct().count(),
        "Sales lacking capture evidence": orders.filter(
            Q(status__in=["paid", "processing", "shipped", "delivered", "refunded"])
            | Q(payment_status__in=["paid", "refunded"])
            | Q(
                seller_fulfillments__in=fulfillments.filter(
                    status__in=["paid", "processing", "shipped", "delivered", "refunded"]
                )
            )
        )
        .exclude(
            Exists(Payment.objects.filter(
                order_id=OuterRef("pk"), status__in=["success", "refunded"], paid_at__isnull=False
            ))
        )
        .distinct()
        .count(),
    }
    return operational, financial, hashlib.sha256(repr(revision).encode()).hexdigest()


def lock_final_evidence(seller):
    """Lock scoped evidence and FK parents while final readiness is calculated.

    NOWAIT avoids reversing another service's order/payment/stock lock order.
    Inserts referring to these parents commit before our snapshot or after exit,
    when the platform remains responsible for late claims.
    """
    from apps.payments.models import Payment
    from apps.settlements.models import ConfirmedPayout, ConfirmedRefund

    uid = seller.user_id
    items = seller_items(uid)
    order_ids = items.values("order_id")
    returns = ReturnRequest.objects.filter(
        Q(items__order_item__in=items) | Q(items=None, order_id__in=order_ids)
    )
    tickets = SupportTicket.objects.filter(
        Q(customer_id=uid, category="account", order=None, product=None, return_request=None)
        | Q(product__seller_id=uid, order=None, return_request=None)
        | Q(return_request__in=returns)
        | Q(order_id__in=order_ids, return_request=None)
    )
    for rows in (
        Product.objects.filter(seller_id=uid),
        Stock.objects.filter(product__seller_id=uid),
        Order.objects.filter(pk__in=order_ids),
        OrderItem.objects.filter(pk__in=items.values("pk")),
        SellerOrderFulfillment.objects.filter(seller_id=uid),
        Shipment.objects.filter(
            Q(seller_fulfillment__seller_id=uid) | Q(seller_fulfillment=None, order_id__in=order_ids)
        ),
        Payment.objects.filter(order_id__in=order_ids),
        ReturnRequest.objects.filter(pk__in=returns.values("pk")),
        SupportTicket.objects.filter(pk__in=tickets.values("pk")),
        ItemAllocation.objects.filter(seller_id=uid),
        SellerLedgerEntry.objects.filter(seller_id=uid),
        ConfirmedPayout.objects.filter(seller_id=uid),
        ConfirmedRefund.objects.filter(payment__order_id__in=order_ids),
    ):
        # Fetch all keys at once. PostgreSQL plans a server-side cursor for its
        # first rows, and the complete result then took four times as long.
        list(
            rows.order_by("pk")
            .select_for_update(nowait=True, of=("self",))
            .values_list("pk", flat=True)
        )
