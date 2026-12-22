"""Verified financial evidence fixtures; these helpers never execute a transfer."""
from decimal import Decimal

from django.utils import timezone

from apps.accounts.models import Seller
from apps.payments.models import Payment
from apps.returns.models import ReturnRequest, ReturnStatusHistory
from apps.settlements.models import ItemAllocation
from apps.settlements.services import build_order_allocations, post_captured_payment, post_verified_refund


def record_verified_return_evidence(claim):
    """Record complete verified evidence for the claim's approved items.

    Uses the production settlement services: order snapshots, a captured
    payment with its seller credits and one verified confirmation with an
    allocation per approved item. A bare ConfirmedRefund without allocations
    is invalid evidence and does not let a return be marked refunded.
    """
    claim.refresh_from_db()
    order = claim.order
    if not ItemAllocation.objects.filter(order_item__order=order).exists():
        for item in order.items.select_related("product"):
            Seller.objects.get_or_create(
                user_id=item.product.seller_id,
                defaults={"store_name": f"Evidence store {item.product.seller_id}", "status": Seller.StatusChoices.APPROVED},
            )
        build_order_allocations(order)
    payment = Payment.objects.create(
        order=order, user=claim.customer,
        amount=order.total_amount, status=Payment.StatusChoices.SUCCESS,
        paid_at=timezone.now(),
    )
    post_captured_payment(payment)
    lines = [
        {"order_item_id": item.order_item_id, "merchandise": str(item.approved_refund_amount), "shipping": "0", "tax": "0"}
        for item in claim.items.all()
        if item.approved_refund_amount > Decimal("0")
    ]
    return post_verified_refund(
        payment_id=payment.pk, return_request_id=claim.pk,
        confirmed_amount=str(sum(Decimal(line["merchandise"]) for line in lines)), currency=payment.currency,
        gateway_reference=f"verified-test-refund-{claim.pk}",
        idempotency_key=f"verified-test-refund-{claim.pk}",
        lines=lines, confirmed_at=timezone.now(),
    )


def arrange_received_claim(claim):
    """Move a submitted claim to ITEM_RECEIVED with the history the services write.

    Skips the approval and receipt workflows tested elsewhere, but keeps the
    status history complete: refund evidence is judged against the return
    status recorded when the confirmation was written.
    """
    ReturnRequest.objects.filter(pk=claim.pk).update(
        status=ReturnRequest.Status.ITEM_RECEIVED, total_approved_amount=claim.total_requested_amount)
    for old, new in (
        (ReturnRequest.Status.SUBMITTED, ReturnRequest.Status.APPROVED),
        (ReturnRequest.Status.APPROVED, ReturnRequest.Status.ITEM_RECEIVED),
    ):
        ReturnStatusHistory.objects.create(return_request=claim, old_status=old, new_status=new)
    claim.refresh_from_db()
    return claim
