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

Return eligibility is judged at the moment the confirmation row was written
(``created_at``), when post_verified_refund checked it. The status at that
moment is the one ``ReturnStatusHistory`` attests (see
``_return_status_when_written``). Missing history fails closed: the current
status is never taken as the status at the write, and history that
contradicts itself around the write attests nothing. The confirmation is
eligible only if that status is one post_verified_refund writes in and the
return's current status is reachable
from it through ``ReturnRequest.STATUS_TRANSITIONS``. Unknown statuses, and
statuses no transition enters (CLOSED, REPLACED), are never eligible.

Seller debits and commission reversals are re-derived line by line with the
rule of ``apps.settlements.services.refund_line_reversals`` from the lines
recorded before them on the same item allocation. A line that differs by any
amount is invalid even when the seller ledger matches it, because a ledger
entry copied from a wrong line proves nothing.

The class is per confirmation: a seller-side reason invalidates the customer
cash amount too. Reason codes tell which side failed; there is no separate
"cash valid, settlement invalid" class.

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
    ExpressionWrapper,
    F,
    OuterRef,
    Q,
    Subquery,
    Sum,
    Value,
    When,
)
from django.db.models.functions import Coalesce, Concat, Upper

from apps.payments.models import Payment
from apps.returns.models import ReturnItem, ReturnRequest, ReturnStatusHistory
from apps.settlements.models import (
    ConfirmedRefund,
    ItemAllocation,
    RefundAllocation,
    SellerLedgerEntry,
)
from apps.settlements.services import REFUND_WRITE_RETURN_STATUSES

MONEY = DecimalField(max_digits=24, decimal_places=2)
# Exact products of two money amounts, for rounding checks without division.
MONEY_PRODUCT = DecimalField(max_digits=48, decimal_places=6)
ZERO = Decimal("0.00")
HALF_CENT = Value(Decimal("0.005"), output_field=DecimalField(max_digits=4, decimal_places=3))

CAPTURED_PAYMENT_STATUSES = (
    Payment.StatusChoices.SUCCESS,
    Payment.StatusChoices.REFUNDED,
)


def _reachable_statuses(status):
    seen, pending = {status}, [status]
    while pending:
        for target in ReturnRequest.STATUS_TRANSITIONS.get(pending.pop(), ()):
            if target not in seen:
                seen.add(target)
                pending.append(target)
    return seen


# (status when the confirmation was written, current status) pairs that the
# write path and the transition table allow. Everything else is ineligible,
# including statuses this code does not know.
ELIGIBLE_RETURN_LIFECYCLES = tuple(sorted(
    (written, current)
    for written in REFUND_WRITE_RETURN_STATUSES
    for current in _reachable_statuses(written)
))
# Compared as one "written>current" key so the history lookup is evaluated once.
_ELIGIBLE_LIFECYCLE_KEYS = tuple(f"{written}>{current}" for written, current in ELIGIBLE_RETURN_LIFECYCLES)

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


def _return_status_history_around_write():
    """Last recorded status at or before the write, and origin of the next change."""
    history = ReturnStatusHistory.objects.filter(return_request_id=OuterRef("return_request_id"))
    before = history.filter(created_at__lte=OuterRef("created_at")).order_by("-created_at", "-pk")
    after = history.filter(created_at__gt=OuterRef("created_at")).order_by("created_at", "pk")
    return {
        "evidence_status_before_write": Subquery(before.values("new_status")[:1]),
        "evidence_status_after_write": Subquery(after.values("old_status")[:1]),
    }


def _return_status_when_written():
    """Status the recorded history attests at the write, or '' when it cannot.

    Only a history row at or before the write attests a status: its
    ``new_status``, provided it agrees with the origin of the next recorded
    change, or with the current status when no change follows. Without a row
    before the write nothing is attested; the current status, or the origin of
    a later change, says nothing about the status when the record was written.
    A disagreement means an unrecorded change at an unknown time.
    """
    status = ReturnStatusHistory._meta.get_field("new_status")
    # Origin of the next recorded change, or the current status if none follows.
    next_origin = Coalesce(F("evidence_status_after_write"), F("return_request__status"), output_field=status)
    return Case(
        When(evidence_status_before_write=next_origin, then=F("evidence_status_before_write")),
        default=Value(""),
        output_field=status,
    )


def _follows_reversal_rule(kind):
    """Q: the recorded ``<kind>_reversal`` is what refund_line_reversals gives.

    With N merchandise, A credited (seller payable or commission), p already
    reversed, m refunded merchandise and r recorded, the rule is r = 0 when
    N = 0, r = A - p when this line exhausts the merchandise, otherwise
    r = min(round_half_up(A * m / N, 2), A - p). The rounding test uses
    multiplication only, so it is exact: round(q) = r  <=>  r - 0.005 <= q < r + 0.005.
    """
    remaining = F(f"remaining_{kind}")
    return (
        Q(allocation__merchandise_net=0, **{f"{kind}_reversal": 0})
        | Q(allocation__merchandise_net__gt=0, exhausts_merchandise=True, **{f"{kind}_reversal": remaining})
        | Q(
            allocation__merchandise_net__gt=0, exhausts_merchandise=False,
            **{f"{kind}_reversal": remaining, f"share_{kind}__gte": F(f"floor_remaining_{kind}")},
        )
        | Q(
            allocation__merchandise_net__gt=0, exhausts_merchandise=False,
            **{
                f"{kind}_reversal__lt": remaining,
                f"share_{kind}__gte": F(f"floor_recorded_{kind}"),
                f"share_{kind}__lt": F(f"ceiling_recorded_{kind}"),
            },
        )
    )


def _prior_line_sum(field):
    """Sum of ``field`` over the lines recorded earlier on the same item allocation."""
    return Coalesce(
        Sum(f"allocation__refund_allocations__{field}", filter=Q(allocation__refund_allocations__pk__lt=F("pk"))),
        Value(ZERO),
        output_field=MONEY,
    )


def _lines_breaking_the_reversal_rule():
    # One grouped join to the allocation's earlier lines; aggregates are
    # computed once per line however often the rule refers to them.
    net = F("allocation__merchandise_net")
    lines = RefundAllocation.objects.annotate(
        prior_merchandise=_prior_line_sum("customer_merchandise"),
        prior_seller=_prior_line_sum("seller_reversal"),
        prior_commission=_prior_line_sum("commission_reversal"),
    ).annotate(
        exhausts_merchandise=Case(
            When(Q(allocation__merchandise_net=F("prior_merchandise") + F("customer_merchandise")), then=Value(True)),
            default=Value(False), output_field=BooleanField(),
        ),
    )
    for kind, credited in (("seller", "allocation__seller_payable"), ("commission", "allocation__commission")):
        recorded = F(f"{kind}_reversal")
        lines = lines.annotate(**{
            f"remaining_{kind}": ExpressionWrapper(F(credited) - F(f"prior_{kind}"), output_field=MONEY),
            f"share_{kind}": ExpressionWrapper(F(credited) * F("customer_merchandise"), output_field=MONEY_PRODUCT),
            f"floor_remaining_{kind}": ExpressionWrapper((F(credited) - F(f"prior_{kind}") - HALF_CENT) * net, output_field=MONEY_PRODUCT),
            f"floor_recorded_{kind}": ExpressionWrapper((recorded - HALF_CENT) * net, output_field=MONEY_PRODUCT),
            f"ceiling_recorded_{kind}": ExpressionWrapper((recorded + HALF_CENT) * net, output_field=MONEY_PRODUCT),
        })
    return lines.exclude(_follows_reversal_rule("seller") & _follows_reversal_rule("commission"))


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
        "return_not_eligible": ~Q(evidence_return_lifecycle__in=_ELIGIBLE_LIFECYCLE_KEYS),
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
            Exists(_lines_breaking_the_reversal_rule().filter(refund_id=OuterRef("pk")))
            | Exists(lines.filter(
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
        **_return_status_history_around_write(),
    ).annotate(
        evidence_return_lifecycle=Concat(
            _return_status_when_written(), Value(">"), F("return_request__status"),
            output_field=ReturnStatusHistory._meta.get_field("new_status"),
        ),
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
