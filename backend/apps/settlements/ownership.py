"""Disclosure controls. Never change ledger history or platform balances."""
from django.db.models import CharField, Exists, F, OuterRef, Q, Value
from django.db.models.functions import Cast, Concat
from django.utils.translation import gettext_lazy as _
from rest_framework.exceptions import APIException

from apps.orders.ownership import seller_items
from apps.settlements.models import ConfirmedPayout, RefundAllocation, SellerLedgerEntry
from apps.settlements.reconciliation import supported_sales, unmatched_debits
from apps.settlements.refund_evidence import valid_refund_ids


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


def statement_candidates(seller_id, currency=None):
    """Check both directions. No debit may disappear from an eligible balance."""
    entries = SellerLedgerEntry.objects.filter(seller_id=seller_id)
    refunds, payouts = unmatched_debits()
    refunds = refunds.filter(allocation__seller_id=seller_id)
    payouts = payouts.filter(seller_id=seller_id)
    # A legitimate zero reversal has no ledger entry. A corrupt zero must
    # never evade the same canonical check simply by omitting the debit.
    without_debit = RefundAllocation.objects.filter(
        allocation__seller_id=seller_id, seller_reversal__lte=0,
    ).exclude(refund_id__in=valid_refund_ids())
    if currency is not None:
        currency = currency.upper()
        entries = entries.filter(currency=currency)
        refunds = refunds.filter(allocation__currency=currency)
        payouts = payouts.filter(currency=currency)
        without_debit = without_debit.filter(allocation__currency=currency)
    if refunds.exists() or payouts.exists() or without_debit.exists():
        raise StatementUnavailable()

    payout = ConfirmedPayout.objects.filter(
        seller_id=seller_id, currency=OuterRef("currency"), amount=-OuterRef("amount"),
    ).annotate(key=Concat(Value("payout:"), Cast("pk", CharField()))).filter(key=OuterRef("source_key"))
    refund_key = Concat(Value("refund:"), Cast("refund_id", CharField()), Value(":"), Cast("allocation_id", CharField()))
    supported = (
        Q(pk__in=supported_sales().filter(seller_id=seller_id).values("pk"))
        | Q(kind="refund", amount__lt=0, refund_id__in=valid_refund_ids(), source_key=refund_key)
        | (Q(kind="payout", amount__lt=0) & Exists(payout))
    )
    return entries.annotate(supported=Q(pk__in=attributable_entries(seller_id).values("pk")) & supported)


def checked_statement_entries(seller_id, currency=None):
    """Withhold the entire statement instead of presenting a partial balance."""
    candidates = statement_candidates(seller_id, currency)
    if candidates.filter(supported=False).exists():
        raise StatementUnavailable()
    return candidates.filter(supported=True)
