"""Read-side validation of recorded refund evidence.

post_verified_refund enforces these invariants when a confirmation is written.
Records written by restores, imports or manual fixes bypass it, so every reader
re-checks them. Each test builds one contradiction deliberately with
``historical_confirmation`` and states the business rule it breaks.

Fixture amounts (seller commission 10 %):
  item A: price 100 -> merchandise 100, commission 10, seller payable 90
  item B: price  50 -> merchandise  50, commission  5, seller payable 45
  order total and captured payment: 150 IRR
"""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.test import TestCase

from apps.payments.models import Payment
from apps.returns.models import ReturnRequest
from apps.settlements.models import SellerLedgerEntry
from apps.settlements.refund_evidence import (
    REFUND_EVIDENCE_REASONS,
    invalid_refund_evidence_summary,
    refund_evidence_reasons,
    valid_confirmed_refunds,
)
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder
from apps.settlements.views import returns_awaiting_verified_refund

PAID_AT = datetime(2026, 3, 10, 10, 0, tzinfo=UTC)
LATER = PAID_AT + timedelta(days=2)


class RefundEvidenceValidationTests(TestCase):
    def setUp(self):
        self.b = RefundEvidenceBuilder()
        self.seller = self.b.seller()
        self.product_a = self.b.product(self.seller, price=100)
        self.product_b = self.b.product(self.seller, price=50)
        self.order, (self.item_a, self.item_b) = self.b.order([(self.product_a, 100), (self.product_b, 50)])
        self.alloc_a = self.item_a.financial_allocation
        self.alloc_b = self.item_b.financial_allocation
        self.payment = self.b.capture(self.order, paid_at=PAID_AT)

    def approve(self, *item_amounts, status=ReturnRequest.Status.ITEM_RECEIVED):
        return self.b.approved_return(self.order, list(item_amounts), status=status)

    def forge(self, request, lines, key, **kwargs):
        kwargs.setdefault("confirmed_at", LATER)
        return self.b.historical_confirmation(self.payment, request, lines, key=key, **kwargs)

    def valid_total(self):
        return sum((r.amount for r in valid_confirmed_refunds().filter(payment=self.payment)), Decimal("0"))

    # Baseline ---------------------------------------------------------------

    def test_production_confirmation_has_no_reasons(self):
        request = self.approve((self.item_a, 100))
        refund = self.b.refund(self.payment, request, [(self.item_a, 40, 0, 0)], confirmed_at=LATER, key="ok")
        self.assertEqual(refund_evidence_reasons(refund), [])
        self.assertEqual(self.valid_total(), Decimal("40"))
        self.assertEqual(invalid_refund_evidence_summary()["count"], 0)

    def test_forged_record_matching_every_invariant_is_valid(self):
        # A restored copy of a correct confirmation is not penalised for its origin.
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(self.alloc_a, 100, 0, 0, 90, 10)], "restored")
        self.assertEqual(refund_evidence_reasons(refund), [])

    def test_reason_codes_are_stable(self):
        self.assertEqual(REFUND_EVIDENCE_REASONS, (
            "payment_not_captured", "confirmed_before_capture", "currency_mismatch",
            "order_mismatch", "return_not_eligible", "exceeds_captured_amount",
            "exceeds_approved_return_amount", "missing_allocations",
            "allocation_total_mismatch", "allocation_component_mismatch",
            "allocation_outside_order", "allocation_outside_return",
            "allocation_exceeds_charged_component", "seller_reversal_mismatch",
        ))

    # Return workflow --------------------------------------------------------

    def test_refund_linked_to_rejected_return_is_invalid(self):
        # A rejected return was never approved: no refund can be owed on it.
        request = self.approve((self.item_a, 100), status=ReturnRequest.Status.REJECTED)
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "rejected")
        self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])
        self.assertEqual(self.valid_total(), Decimal("0"))

    def test_refund_linked_to_cancelled_return_is_invalid(self):
        request = self.approve((self.item_a, 100), status=ReturnRequest.Status.CANCELLED)
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "cancelled")
        self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])

    def test_valid_refund_stays_valid_after_terminal_return_transitions(self):
        # REFUNDED follows ITEM_RECEIVED in the transition table. CLOSED has no
        # inbound transition, so no recorded lifecycle can reach it (third review).
        from apps.returns.models import ReturnStatusHistory

        request = self.approve((self.item_a, 100))
        refund = self.b.refund(self.payment, request, [(self.item_a, 100, 0, 0)], confirmed_at=LATER, key="full")
        ReturnRequest.objects.filter(pk=request.pk).update(status=ReturnRequest.Status.REFUNDED)
        ReturnStatusHistory.objects.create(
            return_request=request, old_status=ReturnRequest.Status.ITEM_RECEIVED, new_status=ReturnRequest.Status.REFUNDED,
        )
        self.assertEqual(refund_evidence_reasons(refund), [])
        self.assertEqual(self.valid_total(), Decimal("100"))
        ReturnRequest.objects.filter(pk=request.pk).update(status=ReturnRequest.Status.CLOSED)
        self.assertEqual(refund_evidence_reasons(refund), ["return_not_eligible"])

    # Amount limits ----------------------------------------------------------

    def test_refund_above_approved_return_amount_but_within_capture_is_invalid(self):
        request = self.approve((self.item_a, 40))
        refund = self.forge(request, [(self.alloc_a, 60, 0, 0, 54, 6)], "over-approved")
        self.assertEqual(refund_evidence_reasons(refund), ["exceeds_approved_return_amount"])

    def test_confirmations_cumulatively_above_approved_amount_are_all_invalid(self):
        # 30 + 30 = 60 against 50 approved. Either record may be the wrong one,
        # so neither can prove a refund until the set is reconciled.
        request = self.approve((self.item_a, 50))
        first = self.b.refund(self.payment, request, [(self.item_a, 30, 0, 0)], confirmed_at=LATER, key="first")
        self.assertEqual(refund_evidence_reasons(first), [])
        second = self.forge(request, [(self.alloc_a, 30, 0, 0, 27, 3)], "second")
        self.assertEqual(refund_evidence_reasons(first), ["exceeds_approved_return_amount"])
        self.assertEqual(refund_evidence_reasons(second), ["exceeds_approved_return_amount"])
        self.assertEqual(self.valid_total(), Decimal("0"))
        summary = invalid_refund_evidence_summary()
        self.assertEqual(summary["count"], 2)
        self.assertEqual(summary["amount_by_currency"], {"IRR": "60.00"})

    def test_refunds_above_captured_amount_are_invalid(self):
        request = self.approve((self.item_a, 100), (self.item_b, 50))
        first = self.b.refund(self.payment, request, [(self.item_a, 100, 0, 0)], confirmed_at=LATER, key="a")
        second = self.b.refund(self.payment, request, [(self.item_b, 30, 0, 0)], confirmed_at=LATER, key="b")
        # The header later records a smaller capture than the evidence refunds.
        Payment.objects.filter(pk=self.payment.pk).update(amount=Decimal("120"))
        self.assertEqual(refund_evidence_reasons(first), ["exceeds_captured_amount"])
        self.assertEqual(refund_evidence_reasons(second), ["exceeds_captured_amount"])

    # Allocations ------------------------------------------------------------

    def test_allocation_of_an_item_outside_the_return_is_invalid(self):
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(self.alloc_b, 20, 0, 0, 18, 2)], "item-b")
        self.assertEqual(refund_evidence_reasons(refund), ["allocation_outside_return"])

    def test_allocation_of_another_order_is_invalid(self):
        other_order, (other_item,) = self.b.order([(self.product_a, 100)])
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(other_item.financial_allocation, 20, 0, 0, 18, 2)], "foreign")
        self.assertEqual(refund_evidence_reasons(refund), ["allocation_outside_order", "allocation_outside_return"])

    def test_confirmation_without_allocations_is_invalid(self):
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [], "bare", amount="40")
        self.assertEqual(refund_evidence_reasons(refund), ["missing_allocations"])

    def test_allocations_not_summing_to_the_confirmation_are_invalid(self):
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(self.alloc_a, 30, 0, 0, 27, 3)], "short", amount="40")
        self.assertEqual(refund_evidence_reasons(refund), ["allocation_total_mismatch"])

    def test_allocation_amount_not_equal_to_its_components_is_invalid(self):
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(self.alloc_a, 30, 0, 0, 27, 3)], "components")
        refund.items.update(customer_amount=Decimal("35"))
        refund.__class__.objects.filter(pk=refund.pk).update(amount=Decimal("35"))
        self.assertEqual(refund_evidence_reasons(refund), ["allocation_component_mismatch"])

    def test_merchandise_above_the_charged_merchandise_is_invalid(self):
        request = self.approve((self.item_a, 150))
        refund = self.forge(request, [(self.alloc_a, 110, 0, 0, 90, 10)], "merch")
        self.assertEqual(refund_evidence_reasons(refund), ["allocation_exceeds_charged_component"])

    def test_shipping_and_tax_above_the_charged_amounts_are_invalid(self):
        order, (item,) = self.b.order([(self.product_a, 100)], shipping=20, tax=10)
        allocation = item.financial_allocation
        self.assertEqual((allocation.shipping, allocation.tax), (Decimal("20.00"), Decimal("10.00")))
        payment = self.b.capture(order, paid_at=PAID_AT)
        request = self.b.approved_return(order, [(item, 130)], status=ReturnRequest.Status.ITEM_RECEIVED)
        shipping = self.b.historical_confirmation(payment, request, [(allocation, 0, 25, 0, 0, 0)], confirmed_at=LATER, key="ship")
        self.assertEqual(refund_evidence_reasons(shipping), ["allocation_exceeds_charged_component"])
        shipping.items.update(customer_shipping=Decimal("15"), customer_amount=Decimal("15"))
        shipping.__class__.objects.filter(pk=shipping.pk).update(amount=Decimal("15"))
        self.assertEqual(refund_evidence_reasons(shipping), [])
        tax = self.b.historical_confirmation(payment, request, [(allocation, 0, 0, 11, 0, 0)], confirmed_at=LATER, key="tax")
        self.assertEqual(refund_evidence_reasons(tax), ["allocation_exceeds_charged_component"])

    # Seller and commission reversals ----------------------------------------

    def test_seller_debit_on_a_shipping_only_refund_is_invalid(self):
        # Shipping and tax are platform liabilities; the seller is never debited for them.
        order, (item,) = self.b.order([(self.product_a, 100)], shipping=20)
        payment = self.b.capture(order, paid_at=PAID_AT)
        request = self.b.approved_return(order, [(item, 120)], status=ReturnRequest.Status.ITEM_RECEIVED)
        refund = self.b.historical_confirmation(payment, request, [(item.financial_allocation, 0, 20, 0, 5, 0)], confirmed_at=LATER, key="ship-debit")
        self.assertEqual(refund_evidence_reasons(refund), ["seller_reversal_mismatch"])

    def test_full_merchandise_refund_must_reverse_the_whole_seller_credit(self):
        request = self.approve((self.item_a, 100))
        residual = self.forge(request, [(self.alloc_a, 100, 0, 0, 80, 10)], "residual")
        self.assertEqual(refund_evidence_reasons(residual), ["seller_reversal_mismatch"])

    def test_commission_reversal_above_commission_is_invalid(self):
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(self.alloc_a, 100, 0, 0, 90, 15)], "commission")
        self.assertEqual(refund_evidence_reasons(refund), ["seller_reversal_mismatch"])

    def test_seller_reversal_without_its_ledger_debit_is_invalid(self):
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "no-ledger", ledger=False)
        self.assertEqual(refund_evidence_reasons(refund), ["seller_reversal_mismatch"])

    def test_seller_debit_posted_to_another_seller_is_invalid(self):
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "other-seller")
        SellerLedgerEntry.objects.filter(refund=refund).update(seller=self.b.seller())
        self.assertEqual(refund_evidence_reasons(refund), ["seller_reversal_mismatch"])

    # Payment linkage and timestamps -----------------------------------------

    def test_refund_confirmed_before_the_capture_is_invalid(self):
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "early", confirmed_at=PAID_AT - timedelta(hours=1))
        self.assertEqual(refund_evidence_reasons(refund), ["confirmed_before_capture"])

    def test_refund_on_a_payment_that_was_never_captured_is_invalid(self):
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "uncaptured")
        Payment.objects.filter(pk=self.payment.pk).update(status=Payment.StatusChoices.FAILED, paid_at=None)
        self.assertEqual(refund_evidence_reasons(refund), ["payment_not_captured"])

    def test_refund_in_another_currency_is_invalid(self):
        request = self.approve((self.item_a, 100))
        refund = self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "usd", currency="USD")
        self.assertEqual(refund_evidence_reasons(refund), ["currency_mismatch"])

    # Mixed evidence and controls -------------------------------------------

    def test_mixed_valid_and_invalid_evidence_counts_only_the_valid_amount(self):
        request = self.approve((self.item_a, 100), (self.item_b, 50))
        self.b.refund(self.payment, request, [(self.item_a, 40, 0, 0)], confirmed_at=LATER, key="good")
        self.forge(request, [(self.alloc_b, 10, 0, 0, 9, 1)], "usd", currency="USD")
        self.assertEqual(self.valid_total(), Decimal("40"))
        summary = invalid_refund_evidence_summary()
        self.assertEqual(summary["count"], 1)
        self.assertEqual(summary["amount_by_currency"], {"USD": "10.00"})
        self.assertEqual(summary["reasons"]["currency_mismatch"], 1)
        self.assertEqual(sum(summary["reasons"].values()), 1)

    def test_invalid_evidence_does_not_clear_the_refund_backlog(self):
        request = self.approve((self.item_a, 100))
        self.forge(request, [(self.alloc_b, 100, 0, 0, 45, 5)], "wrong-item", amount="100")
        self.assertIn(request.pk, returns_awaiting_verified_refund().values_list("pk", flat=True))

    def test_invalid_evidence_cannot_mark_a_return_refunded(self):
        from apps.returns.services import mark_return_refunded

        request = self.approve((self.item_a, 40))
        self.forge(request, [(self.alloc_a, 40, 0, 0, 36, 4)], "usd-close", currency="USD")
        admin = self.b.seller()
        with self.assertRaises(ValidationError):
            mark_return_refunded(return_request=request, user=_returns_manager(admin))
        request.refresh_from_db()
        self.assertEqual(request.status, ReturnRequest.Status.ITEM_RECEIVED)

    def test_summary_queries_do_not_grow_with_records(self):
        request = self.approve((self.item_a, 100), (self.item_b, 50))
        self.forge(request, [(self.alloc_a, 10, 0, 0, 9, 1)], "q1", currency="USD")
        with self.assertNumQueries(1):
            invalid_refund_evidence_summary()
        for n in range(4):
            self.forge(request, [(self.alloc_b, 1, 0, 0, Decimal("0.90"), Decimal("0.10"))], f"q{n + 2}", currency="USD")
        with self.assertNumQueries(1):
            invalid_refund_evidence_summary()


def _returns_manager(user):
    from apps.rbac.models import Permission, Role, RolePermission
    from apps.rbac.utils import assign_role

    permission, _ = Permission.objects.get_or_create(
        codename="manage_returns", defaults={"name": "Manage returns", "module": "returns"},
    )
    role = Role.objects.create(name=f"returns-manager-{user.pk}")
    RolePermission.objects.create(role=role, permission=permission)
    assign_role(user, role)
    return user
