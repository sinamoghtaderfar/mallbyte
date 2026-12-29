"""Administrative account retirement preserves the marketplace's financial history."""
from django.db.models import Exists, OuterRef, Q
from django.utils import timezone

from apps.orders.models import OrderItem, SellerOrderFulfillment
from apps.products.models import Product
from apps.settlements.models import ConfirmedPayout, ItemAllocation, SellerLedgerEntry

from .mfa_models import AdminMFAChallenge
from .models import Seller


def with_seller_history(queryset):
    # Legacy sellers can have commerce records even without a current seller flag.
    seller = OuterRef("pk")
    condition = Q(is_seller=True) | Q(Exists(Seller.objects.filter(user_id=seller)))
    condition |= Q(Exists(OrderItem.objects.filter(checkout_seller_id=seller)))
    for model in (Product, SellerOrderFulfillment, ItemAllocation, SellerLedgerEntry, ConfirmedPayout):
        condition |= Q(Exists(model.objects.filter(seller_id=seller)))
    return queryset.annotate(seller_history=condition)


def retire_locked_account(user):
    """Caller holds the user lock and has checked seller offboarding restrictions."""
    user.is_deleted = True
    user.is_active = False
    user.deleted_at = timezone.now()
    # User.save rotates the security epoch and consumes outstanding email OTPs.
    user.save(update_fields=["is_deleted", "is_active", "deleted_at"])
    AdminMFAChallenge.objects.filter(user=user, used_at=None).update(
        used_at=user.deleted_at, pending_password="",
    )
