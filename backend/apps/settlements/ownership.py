"""Disclosure controls. Never change ledger history or platform balances."""
from django.db.models import CharField, F, Q, Value
from django.db.models.functions import Cast, Concat
from django.utils.translation import gettext_lazy as _
from rest_framework.exceptions import APIException

from apps.orders.ownership import seller_items
from apps.settlements.models import ConfirmedPayout, SellerLedgerEntry


class StatementUnavailable(APIException):
    status_code = 409
    default_detail = _("Statement unavailable.")
    default_code = "statement_unavailable"


def attributable_entries(seller_id):
    """Check linked identities as well as the ledger principal, including CSV reads."""
    payouts = ConfirmedPayout.objects.filter(seller_id=seller_id).annotate(
        key=Concat(Value("payout:"), Cast("pk", CharField()))
    )
    lines = Q(allocation__order_item__in=seller_items(seller_id), allocation__seller_id=seller_id)
    sale = Q(kind="sale", refund=None)
    refund = Q(
        kind="refund",
        refund__payment__order_id=F("allocation__order_item__order_id"),
        refund__return_request__order_id=F("allocation__order_item__order_id"),
        refund__items__allocation_id=F("allocation_id"),
    )
    payout = Q(kind="payout", allocation=None, refund=None, source_key__in=payouts.values("key"))
    return SellerLedgerEntry.objects.filter(lines & (sale | refund) | payout, seller_id=seller_id)


def checked_statement_entries(seller_id, currency=None):
    """Withhold the entire statement instead of presenting a partial balance."""
    entries = SellerLedgerEntry.objects.filter(seller_id=seller_id)
    if currency is not None:
        entries = entries.filter(currency=currency.upper())
    owned = attributable_entries(seller_id).values("pk")
    if entries.exclude(pk__in=owned).exists():
        raise StatementUnavailable()
    return entries.filter(pk__in=owned)
