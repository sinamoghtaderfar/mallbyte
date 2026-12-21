"""Third review: return lifecycle eligibility and proportional seller reversals.

post_verified_refund accepts a confirmation only while the return is APPROVED,
ITEM_RECEIVED, INSPECTING or REFUND_PENDING, and computes every seller and
commission reversal from the merchandise share, with the last merchandise
refund taking the remainder. The read side must accept exactly what that write
path could have produced, judged against the status the return had when the
confirmation was written (ReturnStatusHistory), not only its current status.

Fixture amounts (seller commission 10 %):
  item A: price 100 -> merchandise 100, commission 10, seller payable 90
  item B: price  50 -> merchandise  50, commission  5, seller payable 45
"""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.test import TestCase
from django.utils import timezone

from apps.returns.models import ReturnRequest, ReturnStatusHistory
from apps.settlements.models import ConfirmedRefund, RefundAllocation, SellerLedgerEntry
from apps.settlements.refund_evidence import (
    invalid_refund_evidence_summary,
    refund_evidence_reasons,
    valid_confirmed_refunds,
)
from apps.settlements.services import refund_line_reversals
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder
from apps.settlements.views import returns_awaiting_verified_refund

PAID_AT = datetime(2026, 3, 10, 10, 0, tzinfo=UTC)
LATER = PAID_AT + timedelta(days=2)
Status = ReturnRequest.Status


class Fixture(TestCase):
    def setUp(self):
        self.b = RefundEvidenceBuilder()
        self.seller = self.b.seller()
        self.product_a = self.b.product(self.seller, price=100)
        self.product_b = self.b.product(self.seller, price=50)
        self.order, (self.item_a, self.item_b) = self.b.order([(self.product_a, 100), (self.product_b, 50)])
        self.alloc_a = self.item_a.financial_allocation
        self.alloc_b = self.item_b.financial_allocation
        self.payment = self.b.capture(self.order, paid_at=PAID_AT)

    def approve(self, *item_amounts, status=Status.ITEM_RECEIVED, history=True):
        return self.b.approved_return(self.order, list(item_amounts), status=status, history=history)

    def forge(self, request, lines, key, **kwargs):
        kwargs.setdefault("confirmed_at", LATER)
        return self.b.historical_confirmation(self.payment, request, lines, key=key, **kwargs)

    def transition(self, request, new_status):
        """Status change with its history row, as every return service writes it."""
        old = ReturnRequest.objects.get(pk=request.pk).status
        ReturnRequest.objects.filter(pk=request.pk).update(status=new_status)
        ReturnStatusHistory.objects.create(return_request=request, old_status=old, new_status=new_status)

    def valid_total(self):
        return sum((r.amount for r in valid_confirmed_refunds().filter(payment=self.payment)), Decimal("0"))

    @staticmethod
    def discard(refund):
        """Remove a forged test record so the next sub-case starts clean."""
        SellerLedgerEntry.objects.filter(refund=refund).delete()
        RefundAllocation.objects.filter(refund=refund).delete()
        refund.delete()


class ReturnLifecycleEligibilityTests(Fixture):
    # Statuses the write path refuses ---------------------------------------

    def test_write_path_refuses_a_return_waiting_for_its_item(self):
        request = self.approve((self.item_a, 100), status=Status.WAITING_FOR_ITEM)
        with self.assertRaises(ValidationError):
            self.b.refund(self.payment, request, [(self.item_a, 40, 0, 0)], confirmed_at=LATER, key="w")
        self.assertFalse(ConfirmedRefund.objects.exists())

    def test_confirmation_on_a_return_waiting_for_its_item_is_invalid(self):
        request = self.approve((self.item_a, 100), status=Status.WAITING_FOR_ITEM)
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "waiting")
        self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])
        self.assertEqual(self.valid_total(), Decimal("0"))

    def test_confirmation_written_while_waiting_stays_invalid_after_the_item_arrives(self):
        request = self.approve((self.item_a, 100), status=Status.APPROVED)
        self.transition(request, Status.WAITING_FOR_ITEM)
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "waiting-then-received")
        self.transition(request, Status.ITEM_RECEIVED)
        self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])

    def test_unknown_and_unreachable_statuses_are_invalid(self):
        # CLOSED and REPLACED have no inbound transition; "archived" is not a status.
        for status in (Status.CLOSED, Status.REPLACED, Status.DRAFT, "archived"):
            with self.subTest(status=status):
                request = self.approve((self.item_a, 100), status=status)
                refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], f"s-{status}")
                try:
                    self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])
                finally:
                    self.discard(refund)

    def test_confirmation_written_after_the_return_was_refunded_is_invalid(self):
        request = self.approve((self.item_a, 100))
        first = self.b.refund(self.payment, request, [(self.item_a, 40, 0, 0)], confirmed_at=LATER, key="first")
        self.transition(request, Status.REFUNDED)
        late = self.forge(request, [(self.alloc_a, 60, 0, 0, 54, 6)], "after-refunded")
        self.assertEqual(refund_evidence_reasons(first), [])
        self.assertEqual(refund_evidence_reasons(late), ["return_not_eligible"])

    def test_history_that_cannot_reach_the_current_status_is_invalid(self):
        # Written while ITEM_RECEIVED; nothing moves ITEM_RECEIVED back to WAITING_FOR_ITEM.
        request = self.approve((self.item_a, 100))
        ReturnStatusHistory.objects.create(return_request=request, old_status=Status.APPROVED, new_status=Status.ITEM_RECEIVED)
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "unreachable")
        self.transition(request, Status.WAITING_FOR_ITEM)
        self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])

    def test_history_with_an_unknown_status_at_write_time_is_invalid(self):
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "blank-origin")
        # The first recorded change after the write has no known origin.
        ReturnStatusHistory.objects.create(return_request=request, old_status="", new_status=Status.ITEM_RECEIVED)
        self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])

    def test_history_contradicting_the_current_status_proves_nothing(self):
        # History says APPROVED at the write and records no later change, yet the
        # return is ITEM_RECEIVED: an unrecorded change happened at an unknown time.
        request = self.approve((self.item_a, 100))
        ReturnStatusHistory.objects.create(return_request=request, old_status=Status.SUBMITTED, new_status=Status.APPROVED)
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "contradiction")
        self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])

    def test_gap_in_history_around_the_write_proves_nothing(self):
        # APPROVED before the write, but the next recorded change starts from
        # WAITING_FOR_ITEM: the status at the write is not recorded.
        request = self.approve((self.item_a, 100))
        ReturnStatusHistory.objects.create(return_request=request, old_status=Status.SUBMITTED, new_status=Status.APPROVED)
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "gap")
        ReturnStatusHistory.objects.create(return_request=request, old_status=Status.WAITING_FOR_ITEM, new_status=Status.ITEM_RECEIVED)
        self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])

    def test_note_rows_without_a_status_change_do_not_break_the_history(self):
        # Customer attachments record old_status == new_status.
        request = self.approve((self.item_a, 100), status=Status.APPROVED)
        ReturnStatusHistory.objects.create(return_request=request, old_status=Status.SUBMITTED, new_status=Status.APPROVED)
        ReturnStatusHistory.objects.create(return_request=request, old_status=Status.APPROVED, new_status=Status.APPROVED)
        refund = self.b.refund(self.payment, request, [(self.item_a, 40, 0, 0)], confirmed_at=LATER, key="note")
        ReturnStatusHistory.objects.create(return_request=request, old_status=Status.APPROVED, new_status=Status.APPROVED)
        self.transition(request, Status.ITEM_RECEIVED)
        self.assertEqual(refund_evidence_reasons(refund), [])

    # Legitimate lifecycles stay valid --------------------------------------

    def test_refund_written_while_approved_stays_valid_while_waiting_for_the_item(self):
        request = self.approve((self.item_a, 100), status=Status.APPROVED)
        refund = self.b.refund(self.payment, request, [(self.item_a, 40, 0, 0)], confirmed_at=LATER, key="approved")
        self.transition(request, Status.WAITING_FOR_ITEM)
        self.assertEqual(refund_evidence_reasons(refund), [])
        self.transition(request, Status.ITEM_RECEIVED)
        self.assertEqual(refund_evidence_reasons(refund), [])

    def test_refund_stays_valid_after_the_return_services_mark_it_refunded(self):
        from apps.returns.services import mark_return_item_received, mark_return_refunded

        from .test_refund_evidence_validation import _returns_manager

        manager = _returns_manager(self.b.seller())
        request = self.approve((self.item_a, 100), status=Status.APPROVED)
        partial = self.b.refund(self.payment, request, [(self.item_a, 40, 0, 0)], confirmed_at=LATER, key="p1")
        mark_return_item_received(return_request=request, user=manager)
        rest = self.b.refund(self.payment, request, [(self.item_a, 60, 0, 0)], confirmed_at=LATER, key="p2")
        mark_return_refunded(return_request=request, user=manager)
        request.refresh_from_db()
        self.assertEqual(request.status, Status.REFUNDED)
        self.assertEqual((refund_evidence_reasons(partial), refund_evidence_reasons(rest)), ([], []))
        self.assertEqual(self.valid_total(), Decimal("100"))

    # Controls ---------------------------------------------------------------

    def test_ineligible_confirmation_does_not_clear_the_backlog_or_close_the_return(self):
        from apps.returns.services import mark_return_refunded

        from .test_refund_evidence_validation import _returns_manager

        request = self.approve((self.item_a, 100), status=Status.APPROVED)
        self.transition(request, Status.WAITING_FOR_ITEM)
        self.forge(request, [(self.alloc_a, 100, 0, 0, 90, 10)], "waiting-full")
        self.transition(request, Status.ITEM_RECEIVED)
        self.assertIn(request.pk, returns_awaiting_verified_refund().values_list("pk", flat=True))
        with self.assertRaises(ValidationError):
            mark_return_refunded(return_request=request, user=_returns_manager(self.b.seller()))
        summary = invalid_refund_evidence_summary()
        self.assertEqual((summary["count"], summary["reasons"]["return_not_eligible"]), (1, 1))
        self.assertEqual(summary["amount_by_currency"], {"IRR": "100.00"})


class MissingReturnHistoryTests(Fixture):
    """Fifth revision: a return without recorded history cannot prove eligibility.

    ReturnStatusHistory exists since the first returns migration and every
    return service writes it, so no application workflow leaves a refundable
    return without history. The current status is not evidence of the status
    when a confirmation was written.
    """

    def test_missing_history_with_an_eligible_current_status_is_invalid(self):
        for status in (Status.APPROVED, Status.ITEM_RECEIVED, Status.INSPECTING, Status.REFUND_PENDING):
            with self.subTest(status=status):
                request = self.approve((self.item_b, 50), status=status, history=False)
                refund = self.forge(request, [(self.alloc_b, 10, 0, 0, 9, 1)], f"nohist-{status}")
                try:
                    self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])
                finally:
                    self.discard(refund)

    def test_missing_history_on_terminal_returns_is_invalid(self):
        for status in (Status.REFUNDED, Status.CLOSED):
            with self.subTest(status=status):
                request = self.approve((self.item_a, 100), status=status, history=False)
                refund = self.forge(request, [(self.alloc_a, 100, 0, 0, 90, 10)], f"terminal-{status}")
                try:
                    self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])
                finally:
                    self.discard(refund)

    def test_written_while_waiting_then_moved_to_received_without_history_is_invalid_everywhere(self):
        # Review scenario: no history, a consistent confirmation written while
        # WAITING_FOR_ITEM, then a direct change to ITEM_RECEIVED.
        from apps.analytics.financial import get_financial_cashflow
        from apps.analytics.services.exports import build_csv_export_data
        from apps.returns.services import mark_return_refunded

        from .test_refund_evidence_validation import _returns_manager

        request = self.approve((self.item_a, 100), status=Status.WAITING_FOR_ITEM, history=False)
        refund = self.forge(request, [(self.alloc_a, 100, 0, 0, 90, 10)], "waiting-nohist")
        ReturnRequest.objects.filter(pk=request.pk).update(status=Status.ITEM_RECEIVED)

        self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])
        self.assertEqual(self.valid_total(), Decimal("0"))
        irr = next(row for row in get_financial_cashflow(period="all")["currencies"] if row["currency"] == "IRR")
        self.assertEqual((irr["refunded_amount"], irr["invalid_refund_evidence_amount"]), ("0.00", "100.00"))
        export = build_csv_export_data(report="payments", period="all", scheduled=True, at=timezone.now() + timedelta(days=1))
        row = dict(zip(export["headers"], next(r for r in export["rows"] if r[0] == self.payment.payment_number), strict=True))
        self.assertEqual((row["cumulative_confirmed_refund_amount"], row["invalid_refund_evidence_events"]), ("0.00", 1))
        self.assertIn(request.pk, returns_awaiting_verified_refund().values_list("pk", flat=True))
        with self.assertRaises(ValidationError):
            mark_return_refunded(return_request=request, user=_returns_manager(self.b.seller()))
        self.assertEqual(ReturnRequest.objects.get(pk=request.pk).status, Status.ITEM_RECEIVED)

    def test_history_recorded_only_after_the_write_does_not_prove_eligibility(self):
        # The write path checks the locked current status, so it accepts a
        # return created outside the services. The record is kept and reported
        # invalid; nothing is discarded or reconstructed.
        request = self.approve((self.item_a, 100), status=Status.APPROVED, history=False)
        refund = self.b.refund(self.payment, request, [(self.item_a, 40, 0, 0)], confirmed_at=LATER, key="write-nohist")
        self.transition(request, Status.ITEM_RECEIVED)
        self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])
        self.assertTrue(ConfirmedRefund.objects.filter(pk=refund.pk).exists())
        self.assertEqual(invalid_refund_evidence_summary()["amount_by_currency"], {"IRR": "40.00"})

    def test_recorded_history_keeps_the_same_refund_valid(self):
        # Same refund and later transition, with the history the services write.
        request = self.approve((self.item_a, 100), status=Status.APPROVED)
        refund = self.b.refund(self.payment, request, [(self.item_a, 40, 0, 0)], confirmed_at=LATER, key="write-hist")
        self.transition(request, Status.ITEM_RECEIVED)
        self.assertEqual(refund_evidence_reasons(refund), [])
        self.assertEqual(self.valid_total(), Decimal("40"))


class ProportionalReversalTests(Fixture):
    def test_canonical_reversal_of_a_partial_refund(self):
        self.assertEqual(refund_line_reversals(self.alloc_a, Decimal("40")), (Decimal("36.00"), Decimal("4.00")))

    def test_canonical_reversal_rounds_half_up_and_last_refund_takes_the_remainder(self):
        # 90 x 0.05 / 100 = 0.045 -> 0.05 ; 10 x 0.05 / 100 = 0.005 -> 0.01
        self.assertEqual(refund_line_reversals(self.alloc_a, Decimal("0.05")), (Decimal("0.05"), Decimal("0.01")))
        self.assertEqual(
            refund_line_reversals(
                self.alloc_a, Decimal("99.95"),
                prior_merchandise=Decimal("0.05"), prior_seller_reversal=Decimal("0.05"), prior_commission_reversal=Decimal("0.01"),
            ),
            (Decimal("89.95"), Decimal("9.99")),
        )

    def test_under_reversal_with_a_matching_ledger_debit_is_invalid(self):
        # Review scenario: 40 of 100 refunded, 30/3 recorded instead of 36/4,
        # and the seller ledger matches the wrong line.
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 30, 3)], "under")
        self.assertEqual(SellerLedgerEntry.objects.get(refund=refund).amount, Decimal("-30.00"))
        self.assertEqual(refund_evidence_reasons(refund), ["seller_reversal_mismatch"])
        self.assertEqual(self.valid_total(), Decimal("0"))

    def test_over_reversal_within_the_seller_credit_is_invalid(self):
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 40, 0)], "shifted")
        self.assertEqual(refund_evidence_reasons(refund), ["seller_reversal_mismatch"])

    def test_half_cent_boundary_follows_the_write_path_rounding(self):
        request = self.approve((self.item_a, 100))
        down = self.forge(request, [(self.alloc_a, Decimal("0.05"), 0, 0, Decimal("0.04"), Decimal("0.01"))], "half-down")
        self.assertEqual(refund_evidence_reasons(down), ["seller_reversal_mismatch"])
        self.discard(down)
        up = self.forge(request, [(self.alloc_a, Decimal("0.05"), 0, 0, Decimal("0.05"), Decimal("0.01"))], "half-up")
        self.assertEqual(refund_evidence_reasons(up), [])

    def test_second_partial_is_judged_against_the_recorded_first(self):
        request = self.approve((self.item_a, 100))
        self.b.refund(self.payment, request, [(self.item_a, 40, 0, 0)], confirmed_at=LATER, key="first")
        wrong = self.forge(request, [(self.alloc_a, 30, 0, 0, 30, 0)], "second-wrong")
        self.assertEqual(refund_evidence_reasons(wrong), ["seller_reversal_mismatch"])

    def drifting_item(self):
        """Seller commission 7 %, price 101: commission 7.07, seller payable 93.93."""
        product = self.b.product(self.b.seller(commission_rate="7"), price=101)
        order, (item,) = self.b.order([(product, 101)])
        payment = self.b.capture(order, paid_at=PAID_AT)
        request = self.b.approved_return(order, [(item, 101)], status=Status.ITEM_RECEIVED)
        allocation = item.financial_allocation
        self.assertEqual((allocation.seller_payable, allocation.commission), (Decimal("93.93"), Decimal("7.07")))
        return payment, request, item

    def test_final_refund_must_take_the_remainder_not_the_proportional_share(self):
        # 33.67 + 33.67 reverse 31.31 / 2.36 each and leave 31.31 / 2.35 for
        # the last 33.66; its proportional share would be 31.30 / 2.36.
        payment, request, item = self.drifting_item()
        for key in ("r1", "r2"):
            self.b.refund(payment, request, [(item, Decimal("33.67"), 0, 0)], confirmed_at=LATER, key=key)
        self.assertEqual(
            refund_line_reversals(
                item.financial_allocation, Decimal("33.66"), prior_merchandise=Decimal("67.34"),
                prior_seller_reversal=Decimal("62.62"), prior_commission_reversal=Decimal("4.72"),
            ),
            (Decimal("31.31"), Decimal("2.35")),
        )
        last = self.b.historical_confirmation(
            payment, request, [(item.financial_allocation, Decimal("33.66"), 0, 0, Decimal("31.30"), Decimal("2.36"))],
            confirmed_at=LATER, key="r3",
        )
        self.assertIn("seller_reversal_mismatch", refund_evidence_reasons(last))

    def test_every_write_path_refund_sequence_stays_valid(self):
        # Multiple partials, rounding at every step, a full refund and a final remainder.
        sequences = (
            [Decimal("33.67"), Decimal("33.67"), Decimal("33.66")],
            [Decimal("0.01"), Decimal("0.05"), Decimal("50.00"), Decimal("50.94")],
            [Decimal("101")],
            [Decimal("11.11"), Decimal("22.22")],
        )
        for index, amounts in enumerate(sequences):
            with self.subTest(sequence=amounts):
                payment, request, item = self.drifting_item()
                refunds = [
                    self.b.refund(payment, request, [(item, amount, 0, 0)], confirmed_at=LATER, key=f"seq{index}-{n}")
                    for n, amount in enumerate(amounts)
                ]
                self.assertEqual([refund_evidence_reasons(r) for r in refunds], [[] for _ in refunds])
                prior = {"prior_merchandise": Decimal("0"), "prior_seller_reversal": Decimal("0"), "prior_commission_reversal": Decimal("0")}
                for line in RefundAllocation.objects.filter(refund__in=refunds).order_by("pk"):
                    expected = refund_line_reversals(item.financial_allocation, line.customer_merchandise, **prior)
                    self.assertEqual((line.seller_reversal, line.commission_reversal), expected)
                    prior["prior_merchandise"] += line.customer_merchandise
                    prior["prior_seller_reversal"] += line.seller_reversal
                    prior["prior_commission_reversal"] += line.commission_reversal

    def test_off_by_one_cent_reversals_are_invalid_at_every_step(self):
        payment, request, item = self.drifting_item()
        allocation = item.financial_allocation
        self.b.refund(payment, request, [(item, Decimal("33.67"), 0, 0)], confirmed_at=LATER, key="base")
        seller, commission = refund_line_reversals(
            allocation, Decimal("33.67"), prior_merchandise=Decimal("33.67"),
            prior_seller_reversal=Decimal("31.31"), prior_commission_reversal=Decimal("2.36"),
        )
        cent = Decimal("0.01")
        for n, (s_rev, c_rev) in enumerate(((seller - cent, commission), (seller + cent, commission), (seller, commission - cent), (seller, commission + cent))):
            with self.subTest(seller=s_rev, commission=c_rev):
                forged = self.b.historical_confirmation(
                    payment, request, [(allocation, Decimal("33.67"), 0, 0, s_rev, c_rev)], confirmed_at=LATER, key=f"cent{n}",
                )
                try:
                    self.assertEqual(refund_evidence_reasons(forged), ["seller_reversal_mismatch"])
                finally:
                    self.discard(forged)
        exact = self.b.historical_confirmation(
            payment, request, [(allocation, Decimal("33.67"), 0, 0, seller, commission)], confirmed_at=LATER, key="exact",
        )
        self.assertEqual(refund_evidence_reasons(exact), [])

    def test_shipping_only_refund_after_full_merchandise_reverses_nothing(self):
        order, (item,) = self.b.order([(self.product_a, 100)], shipping=20)
        payment = self.b.capture(order, paid_at=PAID_AT)
        request = self.b.approved_return(order, [(item, 120)], status=Status.ITEM_RECEIVED)
        full = self.b.refund(payment, request, [(item, 100, 0, 0)], confirmed_at=LATER, key="merch")
        ship = self.b.refund(payment, request, [(item, 0, 20, 0)], confirmed_at=LATER, key="ship")
        self.assertEqual((refund_evidence_reasons(full), refund_evidence_reasons(ship)), ([], []))
        self.assertEqual(
            (ship.items.get().seller_reversal, ship.items.get().commission_reversal), (Decimal("0.00"), Decimal("0.00")),
        )

    def test_reversal_check_keeps_one_query_per_classified_set(self):
        request = self.approve((self.item_a, 100), (self.item_b, 50))
        self.forge(request, [(self.alloc_a, 10, 0, 0, 9, 1)], "q1")
        with self.assertNumQueries(1):
            invalid_refund_evidence_summary()
        for n in range(4):
            self.forge(request, [(self.alloc_b, 1, 0, 0, Decimal("0.90"), Decimal("0.10"))], f"q{n + 2}")
        with self.assertNumQueries(1):
            invalid_refund_evidence_summary()


class RecordTimestampTests(Fixture):
    def test_status_is_judged_when_the_record_was_written_not_when_the_processor_confirmed(self):
        # Processor confirmed while APPROVED, but the record was written after
        # the return moved to WAITING_FOR_ITEM; the write path would refuse it.
        request = self.approve((self.item_a, 100), status=Status.APPROVED)
        self.transition(request, Status.WAITING_FOR_ITEM)
        ReturnStatusHistory.objects.filter(return_request=request).update(created_at=LATER + timedelta(hours=1))
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "late-write", confirmed_at=LATER)
        self.assertGreater(refund.created_at, LATER + timedelta(hours=1))
        self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])
