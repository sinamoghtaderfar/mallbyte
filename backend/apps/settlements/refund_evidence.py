"""Read-side validation of recorded refund evidence.

``post_verified_refund`` is the only writer of ``ConfirmedRefund``. It checks
the payment, return, amounts, item allocations and seller reversals before it
writes. Records that arrive another way (restore, import, manual correction)
skip those checks, so every reader that turns confirmations into money
re-checks the same invariants here, in one place.

Evidence classes, from weakest to strongest:

1. Recorded event: any ``ConfirmedRefund`` row, or a REFUNDED payment header.
2. Valid evidence: a confirmation with none of the reasons below. It is
   internally consistent with its payment, return, allocations and ledger.
3. Invalid evidence: a confirmation with at least one reason. Its amount is
   reported only in diagnostic fields; it never proves that a payment or
   return was refunded.
4. Legacy reversal: a REFUNDED payment header without any confirmation
   (``apps.analytics.financial.legacy_full_reversals``). Unverified.
5. Certified result: not produced here. Valid evidence is a database
   consistency result, not bank, processor or accounting certification.

Cumulative limits are checked over every recorded confirmation in the
currency of its payment, valid or not. When a set of confirmations together
exceeds a limit, every member of the set is invalid: the records alone cannot
show which one is wrong.

Every check is an SQL expression, so a whole queryset is classified in one
query whatever its size.
"""

from decimal import Decimal
from functools import reduce
from operator import or_

from django.db.models import (
    BooleanField,
    Case,
    Count,
    DecimalField,
    Exists,
    F,
    OuterRef,
    Q,
    Subquery,
    Sum,
    Value,
    When,
)
from django.db.models.functions import Coalesce, Upper

from apps.payments.models import Payment
from apps.returns.models import ReturnItem, ReturnRequest
from apps.settlements.models import (
    ConfirmedRefund,
    ItemAllocation,
    RefundAllocation,
    SellerLedgerEntry,
)

MONEY = DecimalField(max_digits=24, decimal_places=2)
ZERO = Decimal("0.00")

CAPTURED_PAYMENT_STATUSES = (
    Payment.StatusChoices.SUCCESS,
    Payment.StatusChoices.REFUNDED,
)

# A refund needs an approved return. These states mean approval never happened
# or was refused, and the transition table has no edge from an approved state
# back into them. Every later state, including terminal REFUNDED, CLOSED and
# REPLACED, keeps evidence that was confirmed while the return was approved.
RETURN_STATES_WITHOUT_APPROVAL = (
    ReturnRequest.Status.DRAFT,
    ReturnRequest.Status.SUBMITTED,
    ReturnRequest.Status.UNDER_REVIEW,
    ReturnRequest.Status.REJECTED,
    ReturnRequest.Status.CANCELLED,
)

# Stable API values, in the order post_verified_refund checks them.
REFUND_EVIDENCE_REASONS = (
    "payment_not_captured",
    "confirmed_before_capture",
    "currency_mismatch",
    "order_mismatch",
    "return_not_eligible",
    "exceeds_captured_amount",
    "exceeds_approved_return_amount",
    "missing_allocations",
    "allocation_total_mismatch",
    "allocation_component_mismatch",
    "allocation_outside_order",
    "allocation_outside_return",
    "allocation_exceeds_charged_component",
    "seller_reversal_mismatch",
)


def _flag(reason):
    return f"evidence_{reason}"


def money_sum(queryset, group_field, amount_field):
    """Correlated SUM subquery that is zero, not NULL, when nothing matches."""
    return Coalesce(
        Subquery(
            queryset.order_by().values(group_field).annotate(total=Sum(amount_field)).values("total")[:1],
            output_field=MONEY,
        ),
        Value(ZERO),
        output_field=MONEY,
    )


def _comparable_confirmations():
    """Confirmations in the currency of their payment; others cannot be summed with it."""
    return ConfirmedRefund.objects.annotate(
        evidence_currency=Upper("currency"),
        payment_currency=Upper("payment__currency"),
    ).filter(evidence_currency=F("payment_currency"))


def _payments_refunded_above_capture():
    total = money_sum(_comparable_confirmations().filter(payment_id=OuterRef("pk")), "payment_id", "amount")
    return Payment.objects.annotate(evidence_total=total).filter(evidence_total__gt=F("amount")).values("pk")


def _returns_refunded_above_approval():
    total = money_sum(
        _comparable_confirmations().filter(return_request_id=OuterRef("pk")), "return_request_id", "amount",
    )
    return ReturnRequest.objects.annotate(evidence_total=total).filter(
        evidence_total__gt=F("total_approved_amount"),
    ).values("pk")


def _return_items_refunded_above_approval():
    refunded = money_sum(
        RefundAllocation.objects.filter(
            refund__return_request_id=OuterRef("return_request_id"),
            allocation__order_item_id=OuterRef("order_item_id"),
        ),
        "refund__return_request_id",
        "customer_amount",
    )
    return ReturnItem.objects.annotate(evidence_total=refunded).filter(
        evidence_total__gt=F("approved_refund_amount"),
    )


def _allocations_with_cumulative_refunds():
    return ItemAllocation.objects.filter(refund_allocations__isnull=False).annotate(
        refunded_merchandise=Sum("refund_allocations__customer_merchandise"),
        refunded_shipping=Sum("refund_allocations__customer_shipping"),
        refunded_tax=Sum("refund_allocations__customer_tax"),
        reversed_seller=Sum("refund_allocations__seller_reversal"),
        reversed_commission=Sum("refund_allocations__commission_reversal"),
    )


def _allocations_refunded_above_charge():
    return _allocations_with_cumulative_refunds().filter(
        Q(refunded_merchandise__gt=F("merchandise_net"))
        | Q(refunded_shipping__gt=F("shipping"))
        | Q(refunded_tax__gt=F("tax"))
    ).values("pk")


def _allocations_with_inconsistent_reversals():
    # The seller never gives back more than it was credited, the platform never
    # gives back more commission than it earned, and once all merchandise is
    # refunded nothing of either remains.
    fully_refunded = Q(merchandise_net__gt=0, refunded_merchandise=F("merchandise_net"))
    return _allocations_with_cumulative_refunds().filter(
        Q(reversed_seller__gt=F("seller_payable"))
        | Q(reversed_commission__gt=F("commission"))
        | (fully_refunded & (~Q(reversed_seller=F("seller_payable")) | ~Q(reversed_commission=F("commission"))))
    ).values("pk")


def _reason_conditions():
    lines = RefundAllocation.objects.filter(refund_id=OuterRef("pk"))
    matching_debit = SellerLedgerEntry.objects.filter(
        kind=SellerLedgerEntry.Kind.REFUND,
        refund_id=OuterRef("refund_id"),
        allocation_id=OuterRef("allocation_id"),
        seller_id=OuterRef("allocation__seller_id"),
        currency=OuterRef("allocation__currency"),
        amount=-OuterRef("seller_reversal"),
    )
    matching_line = RefundAllocation.objects.filter(
        refund_id=OuterRef("refund_id"),
        allocation_id=OuterRef("allocation_id"),
        allocation__seller_id=OuterRef("seller_id"),
        allocation__currency=OuterRef("currency"),
        seller_reversal=-OuterRef("amount"),
    )
    return_item = ReturnItem.objects.filter(
        return_request_id=OuterRef(OuterRef("return_request_id")),
        order_item_id=OuterRef("allocation__order_item_id"),
    )
    over_approved_items = _return_items_refunded_above_approval().filter(
        return_request_id=OuterRef("return_request_id"),
        order_item__financial_allocation__refund_allocations__refund_id=OuterRef("pk"),
    )
    same_currency = Q(evidence_currency=F("payment_currency"))
    has_lines = Exists(lines)
    return {
        "payment_not_captured": ~Q(payment__status__in=CAPTURED_PAYMENT_STATUSES) | Q(payment__paid_at__isnull=True),
        "confirmed_before_capture": Q(confirmed_at__lt=F("payment__paid_at")),
        "currency_mismatch": ~same_currency | Exists(lines.exclude(allocation__currency__iexact=OuterRef("payment_currency"))),
        "order_mismatch": ~Q(return_request__order_id=F("payment__order_id")),
        "return_not_eligible": Q(return_request__status__in=RETURN_STATES_WITHOUT_APPROVAL),
        "exceeds_captured_amount": (
            Q(amount__gt=F("payment__amount")) | (same_currency & Q(payment_id__in=_payments_refunded_above_capture()))
        ),
        "exceeds_approved_return_amount": (
            (same_currency & Q(return_request_id__in=_returns_refunded_above_approval())) | Exists(over_approved_items)
        ),
        "missing_allocations": ~has_lines,
        "allocation_total_mismatch": has_lines & ~Q(allocated_total=F("amount")),
        "allocation_component_mismatch": Exists(lines.filter(
            ~Q(customer_amount=F("customer_merchandise") + F("customer_shipping") + F("customer_tax"))
            | Q(customer_merchandise__lt=0) | Q(customer_shipping__lt=0) | Q(customer_tax__lt=0)
        )),
        "allocation_outside_order": Exists(lines.exclude(allocation__order_item__order_id=OuterRef("payment__order_id"))),
        "allocation_outside_return": Exists(lines.filter(~Exists(return_item))),
        "allocation_exceeds_charged_component": Exists(lines.filter(allocation_id__in=_allocations_refunded_above_charge())),
        "seller_reversal_mismatch": (
            Exists(lines.filter(
                Q(seller_reversal__lt=0) | Q(commission_reversal__lt=0)
                | (Q(customer_merchandise=0) & (~Q(seller_reversal=0) | ~Q(commission_reversal=0)))
                | Q(allocation_id__in=_allocations_with_inconsistent_reversals())
            ))
            | Exists(lines.filter(seller_reversal__gt=0).filter(~Exists(matching_debit)))
            | Exists(SellerLedgerEntry.objects.filter(
                kind=SellerLedgerEntry.Kind.REFUND, refund_id=OuterRef("pk"),
            ).filter(~Exists(matching_line)))
        ),
    }


def _any_reason():
    return reduce(or_, (Q(**{_flag(reason): True}) for reason in REFUND_EVIDENCE_REASONS))


def classified_confirmed_refunds(queryset=None):
    """Confirmations annotated with ``evidence_<reason>`` flags and ``evidence_valid``."""
    queryset = ConfirmedRefund.objects.all() if queryset is None else queryset
    queryset = queryset.annotate(
        evidence_currency=Upper("currency"),
        payment_currency=Upper("payment__currency"),
        allocated_total=money_sum(RefundAllocation.objects.filter(refund_id=OuterRef("pk")), "refund_id", "customer_amount"),
    )
    queryset = queryset.annotate(**{
        _flag(reason): Case(When(condition, then=Value(True)), default=Value(False), output_field=BooleanField())
        for reason, condition in _reason_conditions().items()
    })
    return queryset.annotate(evidence_valid=Case(
        When(_any_reason(), then=Value(False)), default=Value(True), output_field=BooleanField(),
    ))


def valid_confirmed_refunds(queryset=None):
    return classified_confirmed_refunds(queryset).filter(evidence_valid=True)


def invalid_confirmed_refunds(queryset=None):
    return classified_confirmed_refunds(queryset).filter(evidence_valid=False)


def valid_refund_ids():
    """Uncorrelated id subquery; PostgreSQL evaluates it once per statement."""
    return valid_confirmed_refunds().values("pk")


def refund_evidence_reasons(refund):
    """Reason codes of one confirmation, in REFUND_EVIDENCE_REASONS order."""
    row = classified_confirmed_refunds().values(*(_flag(r) for r in REFUND_EVIDENCE_REASONS)).get(pk=refund.pk)
    return [reason for reason in REFUND_EVIDENCE_REASONS if row[_flag(reason)]]


def invalid_refund_evidence_summary(queryset=None):
    """Count, recorded amount per currency and per-reason counts of invalid evidence.

    One query. A confirmation can have several reasons, so reason counts can
    add up to more than ``count``. Amounts are the recorded values, for
    investigation only.
    """
    rows = list(
        invalid_confirmed_refunds(queryset)
        .order_by()
        .values("evidence_currency")
        .annotate(
            events=Count("pk"),
            recorded_amount=Sum("amount"),
            **{reason: Count("pk", filter=Q(**{_flag(reason): True})) for reason in REFUND_EVIDENCE_REASONS},
        )
        .order_by("evidence_currency")
    )
    return {
        "count": sum(row["events"] for row in rows),
        "amount_by_currency": {
            row["evidence_currency"]: str((row["recorded_amount"] or ZERO).quantize(Decimal("0.01"))) for row in rows
        },
        "reasons": {reason: sum(row[reason] for row in rows) for reason in REFUND_EVIDENCE_REASONS},
    }
