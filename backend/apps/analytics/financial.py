from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings
from django.db.models import Count, Exists, F, OuterRef, Sum
from django.db.models.functions import Upper
from django.utils import timezone

from apps.payments.models import Payment
from apps.settlements.models import ConfirmedRefund
from apps.settlements.reconciliation import (
    payments_with_verified_refunds_exceeding_capture,
    refunded_payments_with_incomplete_verified_refund,
)
from apps.settlements.refund_evidence import (
    invalid_confirmed_refunds,
    invalid_refund_evidence_summary,
    valid_confirmed_refunds,
)

ZERO = Decimal("0.00")
CENT = Decimal("0.01")

# Smallest step that both Python datetimes and PostgreSQL timestamptz can
# represent. ``at < moment + CLOCK_TICK`` is exactly ``at <= moment``.
CLOCK_TICK = timedelta(microseconds=1)

CAPTURED_STATUSES = (
    Payment.StatusChoices.SUCCESS,
    Payment.StatusChoices.REFUNDED,
)


# Version of the platform cash-flow contract (currency rows, series points and
# provider rows). 2: refunded_payments_count counts distinct payments for
# every evidence source, and invalid evidence is reported apart.
FINANCIAL_METRIC_CONTRACT_VERSION = 2

# Refund evidence classes reported per currency, date or provider row.
REFUND_EVIDENCE_NONE = "none"
REFUND_EVIDENCE_VERIFIED = "verified"
REFUND_EVIDENCE_LEGACY = "legacy"
REFUND_EVIDENCE_MIXED = "mixed"
# The row has invalid confirmations: its refunded amount is not complete
# evidence of what was refunded, whatever else it contains.
REFUND_EVIDENCE_INVALID = "invalid"


def format_money(value):
    amount = Decimal(str(value if value is not None else 0))
    return str(
        amount.quantize(
            CENT,
            rounding=ROUND_HALF_UP,
        )
    )


@dataclass(frozen=True)
class FinancialWindow:
    period: str
    start_at: datetime | None
    end_exclusive_at: datetime


def local_midnight(day: date):
    return timezone.make_aware(
        datetime.combine(day, time.min),
        timezone.get_current_timezone(),
    )


def snapshot_end_exclusive(now: datetime) -> datetime:
    """Return the exclusive upper bound of a rolling "as of now" window.

    Rolling periods are snapshots *as of* ``now``, so an event stamped at
    exactly ``now`` has already happened and must be included. Using ``now``
    itself as the exclusive bound silently dropped such events. That happens
    whenever the event and the request read the same clock tick, which is
    common on coarse clocks (for example ~15.6 ms on Windows before Python
    3.13) and made the financial analytics tests flaky there.
    """
    return now + CLOCK_TICK


def get_financial_window(
    *,
    period="month",
    start_date=None,
    end_date=None,
):
    now = timezone.now()
    today = timezone.localdate(now)
    end_exclusive_at = snapshot_end_exclusive(now)

    if start_date is not None and end_date is not None:
        return FinancialWindow(
            period="custom",
            start_at=local_midnight(start_date),
            end_exclusive_at=local_midnight(end_date + timedelta(days=1)),
        )

    if period == "all":
        return FinancialWindow(
            period="all",
            start_at=None,
            end_exclusive_at=end_exclusive_at,
        )

    days = {
        "today": 1,
        "week": 7,
        "month": 30,
        "year": 365,
    }

    if period not in days:
        raise ValueError("Unsupported financial period.")

    first_day = today - timedelta(days=days[period] - 1)

    return FinancialWindow(
        period=period,
        start_at=local_midnight(first_day),
        end_exclusive_at=end_exclusive_at,
    )


def filter_event_window(
    queryset,
    *,
    field_name,
    window,
):
    queryset = queryset.filter(
        **{
            f"{field_name}__isnull": False,
            f"{field_name}__lt": window.end_exclusive_at,
        }
    )

    if window.start_at is not None:
        queryset = queryset.filter(
            **{
                f"{field_name}__gte": window.start_at,
            }
        )

    return queryset


def aggregate_currency_events(queryset, *, payment_field="id"):
    """Per-currency amount, event count and distinct payment count.

    ``payment_field`` names the payment of each event: ``id`` for payments,
    ``payment_id`` for confirmed refunds.
    """
    return (
        queryset.annotate(currency_code=Upper("currency"))
        .values("currency_code")
        .annotate(
            total=Sum("amount"),
            count=Count("id"),
            payments=Count(payment_field, distinct=True),
        )
        .order_by("currency_code")
    )


# Event sources of one cash-flow row: (kind, payment field of each event).
CASH_FLOW_KINDS = (
    ("captured", "id"),
    ("verified", "payment_id"),
    ("legacy", "id"),
    ("invalid", "payment_id"),
)


def empty_cash_flow_bucket():
    return {kind: {"amount": ZERO, "events": 0, "payments": 0} for kind, _field in CASH_FLOW_KINDS}


def add_cash_flow_events(bucket, kind, row):
    bucket[kind]["amount"] += row["total"] or ZERO
    bucket[kind]["events"] += row["count"]
    bucket[kind]["payments"] += row["payments"]


def cash_flow_values(bucket):
    """Formatted values of one currency, date or provider row.

    Payment counts are distinct within the row only: a payment refunded on two
    days is one payment in each daily row and one payment in the month, so
    payment counts are not additive across rows. Amounts and event counts are.
    Verified and legacy payments never overlap: a legacy reversal is a
    refunded payment without any confirmation. Invalid confirmations are not
    part of refunded or net amounts; their recorded values are reported in
    the ``invalid_*`` diagnostic fields, and a payment can have both valid
    and invalid confirmations.
    """
    captured, verified, legacy, invalid = (bucket[kind] for kind, _field in CASH_FLOW_KINDS)
    refunded = verified["amount"] + legacy["amount"]
    return {
        "captured_amount": format_money(captured["amount"]),
        "refunded_amount": format_money(refunded),
        "net_cash_flow": format_money(captured["amount"] - refunded),
        "captured_payments_count": captured["events"],
        "refunded_payments_count": verified["payments"] + legacy["payments"],
        "refund_events_count": verified["events"] + legacy["events"],
        "verified_refunded_amount": format_money(verified["amount"]),
        "verified_refund_events_count": verified["events"],
        "verified_refunded_payments_count": verified["payments"],
        "legacy_refunded_amount": format_money(legacy["amount"]),
        "legacy_refunded_payments_count": legacy["payments"],
        "invalid_refund_evidence_amount": format_money(invalid["amount"]),
        "invalid_refund_events_count": invalid["events"],
        "invalid_refund_payments_count": invalid["payments"],
        "refund_evidence": classify_refund_evidence(
            verified_count=verified["events"],
            legacy_count=legacy["events"],
            invalid_count=invalid["events"],
        ),
    }


def legacy_full_reversals():
    """Refunded payments whose reversal exists only on the payment header.

    These predate verified refund evidence. Each is recognised once, for the
    full payment amount, on ``refunded_at``. A payment with any confirmed
    refund is never treated as a legacy reversal, so its evidence counts once.
    """
    return Payment.objects.filter(
        status=Payment.StatusChoices.REFUNDED,
    ).exclude(
        Exists(ConfirmedRefund.objects.filter(payment_id=OuterRef("pk"))),
    )


def refund_event_sources(window):
    """Return (valid confirmations, legacy full reversals, invalid confirmations) in ``window``.

    Refund recognition follows the evidence stored in the database, never the
    current SETTLEMENTS_LEDGER_ENABLED value: that flag controls whether new
    evidence is produced, and recorded history must not change when it flips.
    Validity comes from apps.settlements.refund_evidence, shared with
    reconciliation, settlement alerts, returns and exports.
    """
    in_window = filter_event_window(
        ConfirmedRefund.objects.all(),
        field_name="confirmed_at",
        window=window,
    )
    legacy = filter_event_window(
        legacy_full_reversals(),
        field_name="refunded_at",
        window=window,
    )
    return valid_confirmed_refunds(in_window), legacy, invalid_confirmed_refunds(in_window)


def classify_refund_evidence(*, verified_count, legacy_count, invalid_count=0):
    if invalid_count:
        return REFUND_EVIDENCE_INVALID
    if verified_count and legacy_count:
        return REFUND_EVIDENCE_MIXED
    if legacy_count:
        return REFUND_EVIDENCE_LEGACY
    if verified_count:
        return REFUND_EVIDENCE_VERIFIED
    return REFUND_EVIDENCE_NONE


def get_financial_data_quality():
    completed = Payment.objects.filter(
        status__in=CAPTURED_STATUSES,
    )

    missing_paid_at = completed.filter(
        paid_at__isnull=True,
    ).count()

    missing_refunded_at = Payment.objects.filter(
        status=Payment.StatusChoices.REFUNDED,
        refunded_at__isnull=True,
    ).count()

    mismatched_payment_amounts = (
        completed.filter(paid_at__isnull=False)
        .exclude(amount=F("order__total_amount"))
        .count()
    )

    multiple_captured_order_count = (
        completed.filter(paid_at__isnull=False)
        .values("order_id")
        .annotate(payment_count=Count("id"))
        .filter(payment_count__gt=1)
        .count()
    )

    unverified_full_reversals = legacy_full_reversals().count()

    incomplete_verified_reversals = refunded_payments_with_incomplete_verified_refund().count()
    refunds_exceeding_capture = payments_with_verified_refunds_exceeding_capture().count()
    invalid_evidence = invalid_refund_evidence_summary()

    has_warnings = any(
        (
            missing_paid_at,
            missing_refunded_at,
            mismatched_payment_amounts,
            multiple_captured_order_count,
            unverified_full_reversals,
            incomplete_verified_reversals,
            refunds_exceeding_capture,
            invalid_evidence["count"],
        )
    )

    return {
        "has_warnings": has_warnings,
        "completed_payments_without_paid_at": (missing_paid_at),
        "refunded_payments_without_refunded_at": (missing_refunded_at),
        "payment_order_amount_mismatches": (mismatched_payment_amounts),
        "orders_with_multiple_captured_payments": (multiple_captured_order_count),
        # Full reversals recorded only on the payment header (legacy evidence).
        "refunded_payments_without_verified_refund": unverified_full_reversals,
        # Refunded headers whose verified confirmations cover less than the
        # payment. Only the verified amount is reported; the rest is unknown.
        "refunded_payments_with_incomplete_verified_refund": (incomplete_verified_reversals),
        "payments_with_verified_refunds_exceeding_capture": (refunds_exceeding_capture),
        # Confirmations that break an evidence invariant, with per-reason
        # counts (one confirmation can have several reasons). They are
        # reported in the invalid_* fields of each row, never as refunds.
        "invalid_confirmed_refund_evidence": invalid_evidence["count"],
        "invalid_refund_evidence_reasons": invalid_evidence["reasons"],
        "scope": "all_time",
    }


def get_financial_cashflow(
    *,
    period="month",
    start_date=None,
    end_date=None,
):
    window = get_financial_window(
        period=period,
        start_date=start_date,
        end_date=end_date,
    )

    # A refunded payment was previously captured.
    # Keep it in the capture history using paid_at.
    captured_payments = Payment.objects.filter(
        status__in=CAPTURED_STATUSES,
    )
    captured_payments = filter_event_window(
        captured_payments,
        field_name="paid_at",
        window=window,
    )

    # Refunds are cash outflows on their evidence date: each verified
    # confirmation once on confirmed_at (partials included), plus legacy
    # full reversals that have no confirmation, on refunded_at.
    verified_refunds, legacy_refunds, invalid_refunds = refund_event_sources(window)

    buckets = {}
    sources = {
        "captured": captured_payments,
        "verified": verified_refunds,
        "legacy": legacy_refunds,
        "invalid": invalid_refunds,
    }

    for kind, payment_field in CASH_FLOW_KINDS:
        for row in aggregate_currency_events(sources[kind], payment_field=payment_field):
            bucket = buckets.setdefault(row["currency_code"], empty_cash_flow_bucket())
            add_cash_flow_events(bucket, kind, row)

    currencies = [
        {"currency": currency, **cash_flow_values(buckets[currency])}
        for currency in sorted(buckets)
    ]

    return {
        "metric_contract_version": FINANCIAL_METRIC_CONTRACT_VERSION,
        "filters": {
            "period": window.period,
            "timezone": (timezone.get_current_timezone_name()),
            "start_at": (window.start_at.isoformat() if window.start_at else None),
            "end_exclusive_at": (window.end_exclusive_at.isoformat()),
        },
        "currencies": currencies,
        "data_quality": get_financial_data_quality(),
        "accounting_notes": {
            "metric_type": "cash_flow",
            "capture_date_field": "paid_at",
            "refund_date_field": "confirmed_refund.confirmed_at",
            "legacy_refund_date_field": "payment.refunded_at",
            "refund_evidence_policy": "valid_confirmations_plus_unconfirmed_legacy_full_reversals",
            "legacy_refunds_verified": False,
            # Valid means internally consistent database evidence. It is not
            # bank, processor or accounting certification.
            "refund_evidence_validation": "database_consistency_checks",
            "independently_certified": False,
            "full_refunds_supported": True,
            "partial_refunds_supported": True,
            # Controls whether new settlement evidence is produced. It does
            # not change how already recorded evidence is reported.
            "settlement_ledger_enabled": bool(getattr(settings, "SETTLEMENTS_LEDGER_ENABLED", False)),
            "platform_profit_calculated": False,
            "tax_and_fee_adjustments_included": False,
        },
    }
