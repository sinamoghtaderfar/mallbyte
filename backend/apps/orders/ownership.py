"""Line-level authority for historical transactions, independent of catalog state."""
from django.db.models import BigIntegerField, Case, Count, Exists, F, OuterRef, Q, Value, When

from apps.accounts.models import Seller
from apps.orders.models import OrderItem
from apps.settlements.models import SellerLedgerEntry


def can_access_seller_history(user, *, lock=False):
    """Recheck the live account and profile. Restricted stores still owe fulfillment."""
    if not user.is_authenticated or not user.is_seller or not user.is_active or user.is_deleted:
        return False
    profiles = Seller.objects.filter(
        user_id=user.pk, user__is_active=True, user__is_deleted=False, user__is_seller=True,
        status=Seller.StatusChoices.APPROVED,
    ).exclude(exit_cases__stage="completed")
    if lock:
        profiles = profiles.select_for_update(no_key=True)
    return profiles.exists()


def historical_items():
    """Only independent line snapshots can grant access. A disagreement vetoes both."""
    # A linked posting can contradict an allocation but never grant access.
    inconsistent_posting = SellerLedgerEntry.objects.filter(
        allocation_id=OuterRef("financial_allocation__pk"),
    ).exclude(seller_id=OuterRef("financial_allocation__seller_id"))
    return OrderItem.objects.annotate(
        historical_seller_id=Case(
            When(financial_allocation__isnull=True, then=F("checkout_seller_id")),
            When(
                Q(checkout_seller_id__isnull=False) & ~Q(checkout_seller_id=F("financial_allocation__seller_id")),
                then=Value(None),
            ),
            When(Exists(inconsistent_posting), then=Value(None)),
            default=F("financial_allocation__seller_id"),
            output_field=BigIntegerField(),
        )
    )


def seller_items(seller_id):
    if seller_id is None:
        return historical_items().none()
    return historical_items().filter(
        # Restrict candidates before resolving evidence.
        Q(checkout_seller_id=seller_id) | Q(financial_allocation__seller_id=seller_id),
        historical_seller_id=seller_id,
    )


def order_seller_ids(order):
    """None in the set means incomplete evidence, distinct from an empty order."""
    return set(
        historical_items().filter(order_id=order.pk).order_by()
        .values_list("historical_seller_id", flat=True).distinct()
    )


def recorded_order_counts(user_ids):
    """Count each order once per recorded seller, including pending and cancelled orders."""
    return dict(
        historical_items().filter(
            Q(checkout_seller_id__in=user_ids) | Q(financial_allocation__seller_id__in=user_ids),
            historical_seller_id__in=user_ids,
        ).order_by().values("historical_seller_id")
        .annotate(orders=Count("order_id", distinct=True))
        .values_list("historical_seller_id", "orders")
    )
