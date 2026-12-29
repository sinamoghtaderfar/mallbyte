"""Read-only financial reconciliation. Does not post or transfer money."""

from decimal import Decimal

from django.db.models import (
    CharField,
    Count,
    Exists,
    F,
    OuterRef,
    Q,
    Subquery,
    Sum,
    Value,
)
from django.db.models.functions import Cast, Concat, Round, Upper
from django.utils import timezone

from apps.orders.models import Order, OrderItem
from apps.orders.ownership import historical_items, seller_items
from apps.payments.models import Payment
from apps.returns.models import ReturnRequest
from apps.settlements.models import (
    ConfirmedPayout,
    ConfirmedRefund,
    ItemAllocation,
    RefundAllocation,
    SellerLedgerEntry,
)
from apps.settlements.refund_evidence import (
    CAPTURED_PAYMENT_STATUSES,
    MONEY,
    ZERO,
    invalid_confirmed_refunds,
    invalid_refund_evidence_summary,
    money_sum,
    valid_refund_ids,
)

CAPTURED = CAPTURED_PAYMENT_STATUSES


def _money(value):
    return str((value or ZERO).quantize(Decimal("0.01")))


def _sum_subquery(queryset, grouping_field, amount_field):
    return Subquery(
        queryset.order_by()
        .values(grouping_field)
        .annotate(total=Sum(amount_field))
        .values("total")[:1],
        output_field=MONEY,
    )


def payments_with_verified_refund_total():
    """Payments annotated with the sum of their valid verified confirmations.

    Invalid confirmations (see apps.settlements.refund_evidence) never count
    towards it. ``has_confirmed_refund`` is true for any recorded
    confirmation, valid or not.
    """
    totals = money_sum(
        ConfirmedRefund.objects.filter(payment_id=OuterRef("pk"), pk__in=valid_refund_ids()),
        "payment_id",
        "amount",
    )
    return Payment.objects.annotate(
        verified_refund_total=totals,
        has_confirmed_refund=Exists(ConfirmedRefund.objects.filter(payment_id=OuterRef("pk"))),
    )


def refunded_payments_with_incomplete_verified_refund():
    """Refunded headers whose valid confirmations cover only part of the payment.

    The header asserts a full reversal, but only the confirmed amount is
    evidenced. Reports must use the confirmed amount and flag the remainder.
    Headers with no confirmation at all are legacy reversals, reported
    separately.
    """
    return payments_with_verified_refund_total().filter(
        status=Payment.StatusChoices.REFUNDED,
        has_confirmed_refund=True,
        verified_refund_total__lt=F("amount"),
    )


def payments_with_verified_refunds_exceeding_capture():
    """Payments whose recorded confirmations in their own currency exceed the capture.

    Recorded, not valid, amounts: exceeding the capture is itself a reason
    that makes every confirmation of the payment invalid.
    """
    return Payment.objects.annotate(
        recorded_refund_total=money_sum(
            ConfirmedRefund.objects.annotate(evidence_currency=Upper("currency"))
            .filter(payment_id=OuterRef("pk"), evidence_currency=Upper(OuterRef("currency"))),
            "payment_id",
            "amount",
        ),
    ).filter(recorded_refund_total__gt=F("amount"))


def returns_refunded_with_incomplete_verified_evidence():
    """Returns marked refunded that have confirmations, but whose valid ones differ from the approved amount.

    mark_return_refunded requires valid evidence equal to the approved amount.
    Returns without any confirmation are reported by their own finding.
    """
    return ReturnRequest.objects.filter(
        Exists(ConfirmedRefund.objects.filter(return_request_id=OuterRef("pk"))),
        status=ReturnRequest.Status.REFUNDED,
    ).annotate(
        verified_total=money_sum(
            ConfirmedRefund.objects.filter(return_request_id=OuterRef("pk"), pk__in=valid_refund_ids()),
            "return_request_id",
            "amount",
        ),
    ).exclude(verified_total=F("total_approved_amount"))


def _sample_ids(queryset, limit):
    return list(queryset.order_by("pk").values_list("pk", flat=True)[:limit])


def _sample(queryset, limit):
    return {
        "count": queryset.count(),
        "sample_ids": _sample_ids(queryset, limit),
    }


def supported_sales():
    """Reconcile each credit to one capture and its independent line snapshot."""
    capture = Payment.objects.filter(
        order_id=OuterRef("allocation__order_item__order_id"),
        status__in=CAPTURED, paid_at__isnull=False,
        amount=F("order__total_amount"), currency__iexact=OuterRef("currency"),
    ).annotate(
        key=Concat(Value("capture:"), Cast("pk", CharField()), Value(":"), Cast(OuterRef("allocation_id"), CharField()))
    ).filter(key=OuterRef("source_key"))
    duplicate = SellerLedgerEntry.objects.filter(
        kind=SellerLedgerEntry.Kind.SALE, allocation_id=OuterRef("allocation_id"),
    ).exclude(pk=OuterRef("pk"))
    # PostgreSQL numeric round matches the positive half-up commission at checkout.
    net = F("allocation__merchandise_net")
    return SellerLedgerEntry.objects.filter(
        Exists(capture), ~Exists(duplicate),
        kind=SellerLedgerEntry.Kind.SALE, refund=None, amount__gt=0,
        seller_id=F("allocation__seller_id"), currency=F("allocation__currency"),
        amount=F("allocation__seller_payable"),
        allocation__quantity=F("allocation__order_item__quantity"),
        allocation__gross=F("allocation__order_item__total_price"),
        allocation__discount__gte=0,
        allocation__merchandise_net=F("allocation__gross") - F("allocation__discount"),
        allocation__charged=net + F("allocation__shipping") + F("allocation__tax"),
        allocation__commission_rate__range=(0, 100),
        allocation__commission=Round(net * F("allocation__commission_rate") / Decimal("100"), precision=2),
        allocation__seller_payable=net - F("allocation__commission"),
    )


def unmatched_debits():
    """Reverse checks catch missing debits, even in an otherwise empty currency."""
    # Refund seller debit is missing or incorrect.
    refund_ledger = (
        SellerLedgerEntry.objects.filter(
            kind=SellerLedgerEntry.Kind.REFUND,
            allocation_id=OuterRef("allocation_id"),
            refund_id=OuterRef("refund_id"),
            seller_id=OuterRef("allocation__seller_id"),
            currency=OuterRef("allocation__currency"),
        )
        .order_by("pk")
        .values("amount")[:1]
    )

    missing_refund_debits = (
        RefundAllocation.objects.filter(seller_reversal__gt=0)
        .annotate(
            recorded_amount=Subquery(
                refund_ledger,
                output_field=MONEY,
            )
        )
        .filter(
            Q(recorded_amount__isnull=True) | ~Q(recorded_amount=-F("seller_reversal"))
        )
    )

    # Confirmed payouts without matching ledger debits.
    payout_ledger = (
        SellerLedgerEntry.objects.filter(
            kind=SellerLedgerEntry.Kind.PAYOUT,
            seller_id=OuterRef("seller_id"),
            currency=OuterRef("currency"),
            source_key=Concat(
                Value("payout:"),
                Cast(OuterRef("pk"), CharField()),
            ),
        )
        .order_by("pk")
        .values("amount")[:1]
    )

    missing_payout_debits = ConfirmedPayout.objects.annotate(
        recorded_amount=Subquery(
            payout_ledger,
            output_field=MONEY,
        )
    ).filter(Q(recorded_amount__isnull=True) | ~Q(recorded_amount=-F("amount")))
    return missing_refund_debits, missing_payout_debits


def reconciliation_report(*, sample_limit=20, seller_id=None):
    """
    All-time snapshot consistency report.

    Samples are bounded; counts cover all matching records.
    This does not establish external bank settlement.
    """

    captured_for_order = Payment.objects.filter(
        order_id=OuterRef("order_id"),
        status__in=CAPTURED,
        paid_at__isnull=False,
    )

    captured_for_allocation = Payment.objects.filter(
        order_id=OuterRef("order_item__order_id"),
        status__in=CAPTURED,
        paid_at__isnull=False,
    )

    # 1. Captured order items without financial snapshots.
    missing_snapshots = OrderItem.objects.annotate(
        has_capture=Exists(captured_for_order)
    ).filter(
        has_capture=True,
        financial_allocation__isnull=True,
    )

    # 2. Order total differs from sum of item allocations.
    allocation_total = _sum_subquery(
        ItemAllocation.objects.filter(order_item__order_id=OuterRef("pk")),
        "order_item__order_id",
        "charged",
    )

    bad_order_totals = (
        Order.objects.annotate(snapshot_total=allocation_total)
        .filter(snapshot_total__isnull=False)
        .exclude(total_amount=F("snapshot_total"))
    )

    # 3. Captured allocations missing their seller credit.
    valid_sale = SellerLedgerEntry.objects.filter(
        allocation_id=OuterRef("pk"),
        seller_id=OuterRef("seller_id"),
        currency=OuterRef("currency"),
        amount=OuterRef("seller_payable"),
        kind=SellerLedgerEntry.Kind.SALE,
    )

    missing_sales = ItemAllocation.objects.annotate(
        has_capture=Exists(captured_for_allocation),
        has_sale=Exists(valid_sale),
    ).filter(
        has_capture=True,
        has_sale=False,
        seller_payable__gt=0,
    )

    # 4. More than one sale credit for an allocation.
    duplicate_sales = (
        SellerLedgerEntry.objects.filter(
            kind=SellerLedgerEntry.Kind.SALE,
            allocation_id__isnull=False,
        )
        .values("allocation_id")
        .annotate(entry_count=Count("pk"))
        .filter(entry_count__gt=1)
    )

    # 5. Ledger sale entries inconsistent with snapshots. A supported credit
    # belongs to the seller of its allocation, so a seller report has to verify
    # the credits of this seller only.
    supported = supported_sales()
    if seller_id is not None:
        supported = supported.filter(seller_id=seller_id)
    bad_sale_entries = SellerLedgerEntry.objects.filter(
        kind=SellerLedgerEntry.Kind.SALE,
    ).exclude(pk__in=supported.values("pk"))

    # 6. Confirmed refund total differs from item allocations.
    refund_total = _sum_subquery(
        RefundAllocation.objects.filter(refund_id=OuterRef("pk")),
        "refund_id",
        "customer_amount",
    )

    bad_refunds = ConfirmedRefund.objects.annotate(allocated_total=refund_total).filter(
        Q(allocated_total__isnull=True) | ~Q(amount=F("allocated_total"))
    )

    # 7–8. Refund and payout obligations without matching debits.
    missing_refund_debits, missing_payout_debits = unmatched_debits()

    # 9. Captured payment amount differs from order total.
    captured_amount_mismatches = Payment.objects.filter(
        status__in=CAPTURED,
        paid_at__isnull=False,
    ).exclude(amount=F("order__total_amount"))

    # 10. Legacy refunded payments without verified evidence.
    unverified_legacy_refunds = Payment.objects.filter(
        status=Payment.StatusChoices.REFUNDED,
        settlement_refunds__isnull=True,
    )

    # 11. Return marked refunded without financial evidence.
    unverified_returns = ReturnRequest.objects.filter(
        status=ReturnRequest.Status.REFUNDED,
        confirmed_financial_refunds__isnull=True,
    )

    # 13. Refunded payment header with only partial verified evidence.
    incomplete_refund_evidence = refunded_payments_with_incomplete_verified_refund()

    # 14. Verified refunds above the captured payment amount.
    over_refunded_payments = payments_with_verified_refunds_exceeding_capture()

    # 15. Confirmations that break a refund evidence invariant.
    invalid_refunds = ConfirmedRefund.objects.all()

    # 16. Refunded returns whose valid evidence differs from the approved amount.
    incomplete_refunded_returns = returns_refunded_with_incomplete_verified_evidence()

    unresolved = historical_items().filter(historical_seller_id=None)
    if seller_id is not None:
        # Reviewer-only blockers can include contradictory line claims. Never
        # attribute a wholly unknown line to a store, even for reconciliation.
        unresolved = unresolved.filter(
            Q(checkout_seller_id=seller_id) | Q(financial_allocation__seller_id=seller_id)
        )
        items = seller_items(seller_id)
        orders = items.values("order_id")
        missing_snapshots = missing_snapshots.filter(pk__in=items.values("pk"))
        bad_order_totals = bad_order_totals.filter(pk__in=orders)
        missing_sales = missing_sales.filter(seller_id=seller_id)
        duplicate_sales = duplicate_sales.filter(allocation__seller_id=seller_id)
        bad_sale_entries = bad_sale_entries.filter(Q(seller_id=seller_id) | Q(allocation__seller_id=seller_id))
        seller_returns = ReturnRequest.objects.filter(
            Q(items__order_item__in=items) | Q(items=None, order_id__in=orders)
        )
        bad_refunds = bad_refunds.filter(
            Q(items__allocation__seller_id=seller_id) | Q(return_request__in=seller_returns)
        ).distinct()
        missing_refund_debits = missing_refund_debits.filter(allocation__seller_id=seller_id)
        missing_payout_debits = missing_payout_debits.filter(seller_id=seller_id)
        captured_amount_mismatches = captured_amount_mismatches.filter(order_id__in=orders)
        unverified_legacy_refunds = unverified_legacy_refunds.filter(order_id__in=orders)
        unverified_returns = unverified_returns.filter(pk__in=seller_returns.values("pk"))
        incomplete_refund_evidence = incomplete_refund_evidence.filter(order_id__in=orders)
        over_refunded_payments = over_refunded_payments.filter(order_id__in=orders)
        invalid_refunds = invalid_refunds.filter(
            Q(payment__order_id__in=orders) | Q(return_request__order_id__in=orders)
        )
        incomplete_refunded_returns = incomplete_refunded_returns.filter(pk__in=seller_returns.values("pk"))

    def group_sample(queryset):
        return {
            "count": queryset.count(),
            "sample_allocation_ids": list(
                queryset.order_by("allocation_id").values_list(
                    "allocation_id",
                    flat=True,
                )[:sample_limit]
            ),
        }

    # One classification of the evidence for both the count and the reasons.
    invalid_evidence = invalid_refund_evidence_summary(invalid_refunds)

    findings = {
        "unresolved_item_ownership": _sample(unresolved, sample_limit),
        "captured_items_missing_snapshot": _sample(
            missing_snapshots,
            sample_limit,
        ),
        "order_snapshot_total_mismatch": _sample(
            bad_order_totals,
            sample_limit,
        ),
        "captured_allocations_missing_sale_credit": _sample(
            missing_sales,
            sample_limit,
        ),
        "duplicate_sale_credits_per_allocation": group_sample(
            duplicate_sales,
        ),
        "sale_credit_snapshot_mismatch": _sample(
            bad_sale_entries,
            sample_limit,
        ),
        "refund_total_allocation_mismatch": _sample(
            bad_refunds,
            sample_limit,
        ),
        "refund_missing_or_incorrect_seller_debit": _sample(
            missing_refund_debits,
            sample_limit,
        ),
        "payout_missing_or_incorrect_seller_debit": _sample(
            missing_payout_debits,
            sample_limit,
        ),
        "captured_payment_order_amount_mismatch": _sample(
            captured_amount_mismatches,
            sample_limit,
        ),
        "legacy_refunded_payment_without_evidence": _sample(
            unverified_legacy_refunds,
            sample_limit,
        ),
        "return_refunded_without_verified_evidence": _sample(
            unverified_returns,
            sample_limit,
        ),
        "refunded_payment_incomplete_verified_evidence": _sample(
            incomplete_refund_evidence,
            sample_limit,
        ),
        "verified_refunds_exceed_captured_amount": _sample(
            over_refunded_payments,
            sample_limit,
        ),
        "invalid_confirmed_refund_evidence": {
            "count": invalid_evidence["count"],
            "sample_ids": _sample_ids(invalid_confirmed_refunds(invalid_refunds), sample_limit),
            "reasons": invalid_evidence["reasons"],
        },
        "return_refunded_with_incomplete_verified_evidence": _sample(
            incomplete_refunded_returns,
            sample_limit,
        ),
    }

    # 12. Negative seller balances.
    balances = (
        SellerLedgerEntry.objects.values(
            "seller_id",
            "currency",
        )
        .annotate(balance=Sum("amount"))
        .filter(balance__lt=0)
        .order_by("seller_id", "currency")
    )

    if seller_id is not None:
        balances = balances.filter(seller_id=seller_id)

    findings["negative_seller_balance"] = {
        "count": balances.count(),
        "samples": [
            {
                "seller_id": row["seller_id"],
                "currency": row["currency"],
                "balance": _money(row["balance"]),
            }
            for row in balances[:sample_limit]
        ],
    }

    total = sum(item["count"] for item in findings.values())

    return {
        "version": 1,
        "scope": "platform" if seller_id is None else "seller",
        "generated_at": timezone.now().isoformat(),
        "status": ("warnings" if total else "no_detected_mismatches"),
        "total_findings": total,
        "sample_limit_per_check": sample_limit,
        "findings": findings,
        "notes": [
            (
                "Read-only database checks; this is NOT "
                "bank or processor reconciliation."
            ),
            (
                "All-time metrics; legacy payment/refund "
                "records may need manual review."
            ),
            (
                "Sample IDs are limited; count is the "
                "full number of matching records."
            ),
            ("Concurrent financial postings can change " "values between queries."),
        ],
    }


def seller_balance_rows(*, seller_id=None, currency=None):
    """Read-only grouped seller balances by currency."""

    queryset = SellerLedgerEntry.objects.all()

    if seller_id is not None:
        queryset = queryset.filter(seller_id=seller_id)

    if currency:
        queryset = queryset.filter(currency=currency.upper())

    return (
        queryset.values(
            "seller_id",
            "currency",
        )
        .annotate(
            balance=Sum("amount"),
            entry_count=Count("pk"),
        )
        .order_by(
            "seller_id",
            "currency",
        )
    )
