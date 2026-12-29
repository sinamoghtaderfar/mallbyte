import csv
from contextlib import closing
from decimal import Decimal
from tempfile import SpooledTemporaryFile

from django.db.models import Count, F, OuterRef, Sum
from django.http import FileResponse
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.analytics.permissions import CanViewPlatformAnalytics, CanViewSellerAnalytics
from apps.common.report_deadlines import bounded_report
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.returns.models import ReturnRequest

from .models import ConfirmedRefund, SellerLedgerEntry
from .ownership import StatementUnavailable, checked_statement_entries, statement_candidates
from .reconciliation import (
    refunded_payments_with_incomplete_verified_refund,
    returns_refunded_with_incomplete_verified_evidence,
)
from .refund_evidence import invalid_refund_evidence_summary, money_sum, valid_refund_ids

NEGATIVE_BALANCE_DETAIL_LIMIT = 100

# Approved return states from which a verified refund can still be confirmed
# (see post_verified_refund). Kept in workflow order for the response.
REFUND_BACKLOG_STATUSES = (
    ReturnRequest.Status.APPROVED,
    ReturnRequest.Status.WAITING_FOR_ITEM,
    ReturnRequest.Status.ITEM_RECEIVED,
    ReturnRequest.Status.INSPECTING,
    ReturnRequest.Status.REFUND_PENDING,
)


def negative_seller_balances():
    """Every seller/currency group below zero, most negative first."""
    return (
        SellerLedgerEntry.objects.values("seller_id", "currency")
        .annotate(balance=Sum("amount"))
        .filter(balance__lt=0)
        .order_by("balance", "seller_id", "currency")
    )


def returns_awaiting_verified_refund():
    """Approved returns whose valid verified confirmations are below the approved amount.

    Invalid confirmations (apps.settlements.refund_evidence) never reduce it.
    """
    return (
        ReturnRequest.objects.filter(
            status__in=REFUND_BACKLOG_STATUSES,
            total_approved_amount__gt=0,
        )
        .annotate(verified_total=money_sum(
            ConfirmedRefund.objects.filter(return_request_id=OuterRef("pk"), pk__in=valid_refund_ids()),
            "return_request_id",
            "amount",
        ))
        .filter(verified_total__lt=F("total_approved_amount"))
    )


def _safe_csv(value):
    text = str(value if value is not None else "")
    if text.lstrip().startswith(("=", "+", "-", "@", "\t", "\r", "\n")):
        return "'" + text
    return text


def statement(seller_id):
    """No user/client-supplied seller_id is used by API callers."""
    entries = checked_statement_entries(seller_id)
    rows = (entries
            .values("currency", "kind")
            .annotate(amount=Sum("amount"), count=Count("id"))
            .order_by("currency", "kind"))
    currencies = {}
    for row in rows:
        c = currencies.setdefault(row["currency"], {"currency": row["currency"], "sales": Decimal(0), "refunds": Decimal(0), "payouts": Decimal(0), "balance": Decimal(0)})
        value = row["amount"] or Decimal(0)
        c[{"sale": "sales", "refund": "refunds", "payout": "payouts"}[row["kind"]]] += value
        c["balance"] += value
    totals = []
    for c in currencies.values():
        totals.append({key: (str(v.quantize(Decimal("0.01"))) if isinstance(v, Decimal) else v) for key, v in c.items()})
    recent = list(entries
                  .order_by("-occurred_at", "-pk")
                  .values("kind", "currency", "amount", "occurred_at")[:100])
    for e in recent:
        e["amount"] = str(e["amount"])
    return {
        "scope": "authenticated_seller",
        "currencies": sorted(totals, key=lambda x: x["currency"]),
        "recent_entries": recent,
        "notice": "Seller merchandise settlement ledger; shipping and taxes belong to the platform by the current policy.",
    }


class SellerStatementView(APIView):
    permission_classes = [IsAuthenticated, CanViewSellerAnalytics]

    @bounded_report()
    def get(self, request):
        return Response(statement(request.user.pk))


class _CSVBuffer:
    def write(self, data):
        return data


class SellerStatementCSVView(APIView):
    permission_classes = [IsAuthenticated, CanViewSellerAnalytics]

    @bounded_report(export=True, pass_checkpoint=True)
    def get(self, request, *, checkpoint=lambda: None):
        # Materialize a single SELECT while request authorization is live.
        # The client streams only the closed set of bytes, never a lazy queryset.
        queryset = (statement_candidates(request.user.pk)
                    .order_by("occurred_at", "pk")
                    .values_list("supported", "occurred_at", "kind", "currency", "amount"))
        writer = csv.writer(_CSVBuffer())
        export = SpooledTemporaryFile(max_size=1024 * 1024, mode="w+b")
        try:
            export.write(("\ufeff" + writer.writerow(["date", "kind", "currency", "amount"])).encode())
            with closing(queryset.iterator(chunk_size=1000)) as rows:
                for supported, *item in rows:
                    # Native FETCH calls bypass the statement limits of the report.
                    checkpoint()
                    if not supported:
                        raise StatementUnavailable()
                    export.write(writer.writerow([_safe_csv(v) for v in item]).encode())
            export.seek(0)
            response = FileResponse(
                export, as_attachment=True, filename="seller_statement.csv", content_type="text/csv; charset=utf-8",
            )
        except BaseException:
            export.close()
            raise
        response["Cache-Control"] = "private, no-store"
        return response


class SettlementAlertsView(APIView):
    permission_classes = [IsAuthenticated, CanViewPlatformAnalytics]

    @bounded_report()
    def get(self, request):
        # Security: aggregated operational metrics, no customer/bank details.
        paid_unallocated = Order.objects.filter(
            payment_status=Order.PaymentStatusChoices.PAID,
            items__financial_allocation__isnull=True,
        ).distinct().count()
        negative_groups = negative_seller_balances()
        negative_total = negative_groups.count()
        negative_sellers = list(negative_groups[:NEGATIVE_BALANCE_DETAIL_LIMIT])
        backlog = returns_awaiting_verified_refund()
        backlog_by_status = dict(
            backlog.order_by().values("status").annotate(n=Count("pk")).values_list("status", "n")
        )
        return Response({
            "paid_orders_missing_item_snapshots": paid_unallocated,
            # Detail rows are capped; the count covers every affected group.
            "seller_balances_below_zero": [
                {"seller_id": r["seller_id"], "currency": r["currency"], "balance": str(r["balance"])}
                for r in negative_sellers
            ],
            "seller_balances_below_zero_count": negative_total,
            "seller_balances_below_zero_limit": NEGATIVE_BALANCE_DETAIL_LIMIT,
            "seller_balances_below_zero_truncated": negative_total > len(negative_sellers),
            "legacy_refunded_payments_without_verified_refund": Payment.objects.filter(
                status=Payment.StatusChoices.REFUNDED,
                settlement_refunds__isnull=True,
            ).count(),
            "returns_marked_refunded_without_verified_payment": ReturnRequest.objects.filter(
                status=ReturnRequest.Status.REFUNDED,
                confirmed_financial_refunds__isnull=True,
            ).count(),
            "refunded_payments_with_incomplete_verified_refund": (
                refunded_payments_with_incomplete_verified_refund().count()
            ),
            # Narrow contract (K32): `approved` with no linked confirmation.
            "approved_returns_waiting_for_confirmed_refund": ReturnRequest.objects.filter(
                status=ReturnRequest.Status.APPROVED,
                confirmed_financial_refunds__isnull=True,
            ).count(),
            # Complete backlog: every refundable approved state whose verified
            # confirmations are still below the approved amount.
            "returns_awaiting_verified_refund": sum(backlog_by_status.values()),
            "returns_awaiting_verified_refund_by_status": {
                status.value: backlog_by_status.get(status, 0) for status in REFUND_BACKLOG_STATUSES
            },
            "returns_refunded_with_incomplete_verified_evidence": (
                returns_refunded_with_incomplete_verified_evidence().count()
            ),
            "confirmed_refund_events": ConfirmedRefund.objects.count(),
            # Recorded confirmations that break an evidence invariant; they
            # are excluded from every verified total above.
            "invalid_confirmed_refund_events": invalid_refund_evidence_summary()["count"],
        })
