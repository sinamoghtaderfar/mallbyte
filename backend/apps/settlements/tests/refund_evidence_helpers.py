"""Builders for refund-evidence regression tests.

They use the production settlement services so that snapshots, ledger postings
and confirmed refunds are persisted exactly as checkout, capture and the
verified refund bridge create them.
"""

from decimal import Decimal
from itertools import count

from apps.accounts.models import Seller, User
from apps.orders.models import Order, OrderItem
from apps.payments.models import Payment
from apps.products.models import Category, Product
from apps.returns.models import ReturnItem, ReturnRequest, ReturnStatusHistory
from apps.settlements.models import ConfirmedRefund, RefundAllocation, SellerLedgerEntry
from apps.settlements.services import (
    build_order_allocations,
    post_captured_payment,
    post_verified_refund,
)

_sequence = count(1)

_S = ReturnRequest.Status
# Status history the return services write on the way to each status
# (create_return_request, approve, reject, cancel, ship back, receive, refund).
_WORKFLOW_HISTORY = {
    _S.DRAFT: [("", _S.DRAFT)],
    _S.SUBMITTED: [("", _S.SUBMITTED)],
    _S.UNDER_REVIEW: [("", _S.SUBMITTED), (_S.SUBMITTED, _S.UNDER_REVIEW)],
    _S.REJECTED: [("", _S.SUBMITTED), (_S.SUBMITTED, _S.REJECTED)],
    _S.CANCELLED: [("", _S.SUBMITTED), (_S.SUBMITTED, _S.CANCELLED)],
    _S.APPROVED: [("", _S.SUBMITTED), (_S.SUBMITTED, _S.APPROVED)],
    _S.WAITING_FOR_ITEM: [("", _S.SUBMITTED), (_S.SUBMITTED, _S.APPROVED), (_S.APPROVED, _S.WAITING_FOR_ITEM)],
    _S.ITEM_RECEIVED: [("", _S.SUBMITTED), (_S.SUBMITTED, _S.APPROVED), (_S.APPROVED, _S.ITEM_RECEIVED)],
    _S.REFUNDED: [
        ("", _S.SUBMITTED), (_S.SUBMITTED, _S.APPROVED), (_S.APPROVED, _S.ITEM_RECEIVED), (_S.ITEM_RECEIVED, _S.REFUNDED),
    ],
}


def workflow_history(status):
    """History rows ending at ``status``; statuses no service enters are a direct change from APPROVED."""
    return _WORKFLOW_HISTORY.get(status, [("", _S.SUBMITTED), (_S.SUBMITTED, _S.APPROVED), (_S.APPROVED, status)])


class RefundEvidenceBuilder:
    """Creates sellers, orders, captures, returns and verified refunds."""

    def __init__(self):
        number = next(_sequence)
        self.prefix = f"rev{number}"
        self.customer = User.objects.create_user(
            email=f"{self.prefix}-buyer@example.test", password="test", full_name="Buyer",
        )
        self.category = Category.objects.create(
            name=f"Refund evidence {number}", slug=f"refund-evidence-{number}",
        )
        self._counter = count(1)

    def _next(self):
        return next(self._counter)

    def seller(self, *, commission_rate="10"):
        n = self._next()
        user = User.objects.create_user(
            email=f"{self.prefix}-seller{n}@example.test", password="test",
            full_name=f"Seller {n}", is_seller=True,
        )
        Seller.objects.create(
            user=user, store_name=f"Store {self.prefix}-{n}", store_slug=f"store-{self.prefix}-{n}",
            business_phone="09120000000", business_email=f"{self.prefix}-shop{n}@example.test",
            status=Seller.StatusChoices.APPROVED, commission_rate=Decimal(commission_rate),
        )
        return user

    def product(self, seller, *, price):
        n = self._next()
        return Product.objects.create(
            seller=seller, category=self.category, name=f"Product {n}",
            slug=f"{self.prefix}-product-{n}", sku=f"{self.prefix}-sku-{n}",
            description="Refund evidence test", price=price,
            status=Product.StatusChoices.APPROVED,
        )

    def order(self, lines, *, discount=0, shipping=0, tax=0, snapshot=True, currency="IRR"):
        """lines: [(product, unit_price)]; returns (order, items)."""
        subtotal = sum(Decimal(str(price)) for _product, price in lines)
        order = Order.objects.create(
            user=self.customer, status=Order.StatusChoices.PAID,
            payment_status=Order.PaymentStatusChoices.PAID, subtotal=subtotal,
            discount_amount=discount, shipping_cost=shipping, tax_amount=tax,
            receiver_name="Buyer", receiver_phone="09120000000", province="Tehran",
            city="Tehran", address="Test", postal_code="1234567890",
        )
        items = [
            OrderItem.objects.create(
                order=order, product=product, checkout_seller_id=product.seller_id, product_name=product.name,
                product_sku=product.sku, quantity=1, unit_price=Decimal(str(price)),
            )
            for product, price in lines
        ]
        if snapshot:
            build_order_allocations(order, currency=currency)
        return order, items

    def capture(self, order, *, paid_at, currency="IRR", post_ledger=True):
        payment = Payment.objects.create(
            order=order, user=self.customer, provider=Payment.ProviderChoices.MOCK,
            status=Payment.StatusChoices.SUCCESS, amount=order.total_amount,
            currency=currency, paid_at=paid_at,
            gateway_reference=f"{self.prefix}-capture-{order.pk}",
        )
        if post_ledger:
            post_captured_payment(payment)
        return payment

    def legacy_refunded_payment(self, order, *, paid_at, refunded_at, currency="IRR"):
        """A historical full reversal recorded only on the payment header."""
        return Payment.objects.create(
            order=order, user=self.customer, provider=Payment.ProviderChoices.MOCK,
            status=Payment.StatusChoices.REFUNDED, amount=order.total_amount,
            currency=currency, paid_at=paid_at, refunded_at=refunded_at,
            gateway_reference=f"{self.prefix}-legacy-{order.pk}",
        )

    def approved_return(self, order, item_amounts, *, status=ReturnRequest.Status.APPROVED, history=True):
        """item_amounts: [(order_item, approved_amount)].

        Records the status history the return services write (``history=False``
        builds a return whose lifecycle was never recorded).
        """
        total = sum(Decimal(str(amount)) for _item, amount in item_amounts)
        request = ReturnRequest.objects.create(
            customer=self.customer, order=order, status=status,
            reason=ReturnRequest.Reason.DAMAGED,
            requested_resolution=ReturnRequest.RequestedResolution.REFUND,
            total_requested_amount=total, total_approved_amount=total,
        )
        for item, amount in item_amounts:
            ReturnItem.objects.create(
                return_request=request, order_item=item, quantity=1,
                requested_refund_amount=amount, approved_refund_amount=amount,
                status=ReturnItem.ItemStatus.APPROVED,
            )
        if history:
            for old, new in workflow_history(status):
                ReturnStatusHistory.objects.create(return_request=request, old_status=old, new_status=new)
        return request

    def historical_confirmation(self, payment, request, lines, *, confirmed_at, key,
                                currency=None, amount=None, ledger=True):
        """Write a confirmation directly, as a restore, import or manual fix would.

        It bypasses post_verified_refund on purpose, so the record can break
        invariants that the write path enforces. lines: [(allocation,
        merchandise, shipping, tax, seller_reversal, commission_reversal)].
        A positive seller reversal also writes the matching ledger debit
        unless ``ledger`` is False.
        """
        lines = [
            (allocation, *(Decimal(str(value)) for value in values))
            for allocation, *values in lines
        ]
        if amount is None:
            amount = sum(m + s + t for _a, m, s, t, _sr, _cr in lines)
        refund = ConfirmedRefund.objects.create(
            payment=payment, return_request=request,
            currency=currency or payment.currency, amount=Decimal(str(amount)),
            gateway_reference=f"{self.prefix}-{key}", idempotency_key=f"{self.prefix}-{key}",
            confirmed_at=confirmed_at,
        )
        for allocation, merchandise, shipping, tax, seller_reversal, commission_reversal in lines:
            RefundAllocation.objects.create(
                refund=refund, allocation=allocation,
                customer_amount=merchandise + shipping + tax,
                customer_merchandise=merchandise, customer_shipping=shipping, customer_tax=tax,
                seller_reversal=seller_reversal, commission_reversal=commission_reversal,
            )
            if ledger and seller_reversal:
                SellerLedgerEntry.objects.create(
                    seller_id=allocation.seller_id, currency=allocation.currency,
                    kind=SellerLedgerEntry.Kind.REFUND, amount=-seller_reversal,
                    source_key=f"refund:{refund.pk}:{allocation.pk}", allocation=allocation,
                    refund=refund, occurred_at=confirmed_at,
                )
        return refund

    def refund(self, payment, request, lines, *, confirmed_at, key, currency=None):
        """lines: [(order_item, merchandise, shipping, tax)]."""
        breakdown = [
            {
                "order_item_id": item.pk,
                "merchandise": str(merchandise),
                "shipping": str(shipping),
                "tax": str(tax),
            }
            for item, merchandise, shipping, tax in lines
        ]
        amount = sum(
            Decimal(str(m)) + Decimal(str(s)) + Decimal(str(t)) for _i, m, s, t in lines
        )
        return post_verified_refund(
            payment_id=payment.pk, return_request_id=request.pk,
            confirmed_amount=str(amount), currency=currency or payment.currency,
            gateway_reference=f"{self.prefix}-{key}", idempotency_key=f"{self.prefix}-{key}",
            lines=breakdown, confirmed_at=confirmed_at,
        )
