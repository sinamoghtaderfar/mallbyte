"""Application services for order fulfilment status changes (ARCH-005, ADR-0101).

Each function owns its transaction and lock order and validates against the
locked rows, so every entry point (API view, admin action, task) gets the same
behaviour.
"""
from django.db import transaction
from rest_framework.exceptions import NotFound

from apps.orders.models import Order, OrderStatusHistory, SellerOrderFulfillment, SellerOrderFulfillmentHistory
from apps.orders.ownership import can_access_seller_history, seller_items
from apps.orders.serializers import OrderStatusUpdateSerializer, SellerOrderStatusUpdateSerializer
from apps.orders.services import create_order_notification


def update_seller_fulfillment(*, order_id, seller, data):
    """Change one seller's fulfilment state; the first seller to start preparing moves the order to processing."""
    # Payment completion locks the order before changing fulfillment; keep that order.
    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=order_id)
        # Revalidate inside the transaction even for callers outside the view.
        if not can_access_seller_history(seller, lock=True) or not (
            seller_items(seller.pk).filter(order_id=order.pk)
            .select_for_update(of=("self",)).only("pk").first()
        ):
            raise NotFound()
        fulfillment, _created = SellerOrderFulfillment.objects.select_for_update().get_or_create(
            order=order,
            seller=seller,
            defaults={
                "status": (
                    order.status
                    if order.payment_status == Order.PaymentStatusChoices.PAID
                    else Order.StatusChoices.PENDING_PAYMENT
                ),
            },
        )
        serializer = SellerOrderStatusUpdateSerializer(data=data, context={"order": order, "fulfillment": fulfillment})
        serializer.is_valid(raise_exception=True)

        old_status = fulfillment.status
        new_status = serializer.validated_data["status"]
        note = serializer.validated_data.get("note", "")

        fulfillment.status = new_status
        fulfillment.save(update_fields=["status", "updated_at"])
        SellerOrderFulfillmentHistory.objects.create(
            fulfillment=fulfillment, old_status=old_status, new_status=new_status, changed_by=seller, note=note,
        )

        # Shipping remains responsible for the aggregate shipped/delivered states.
        if order.status == Order.StatusChoices.PAID:
            order.status = Order.StatusChoices.PROCESSING
            order.save(update_fields=["status", "total_amount", "updated_at"])
            OrderStatusHistory.objects.create(
                order=order,
                old_status=Order.StatusChoices.PAID,
                new_status=Order.StatusChoices.PROCESSING,
                changed_by=seller,
                note=note or "Seller started preparing their items.",
            )
    return order


def update_order_status_by_staff(*, order_id, actor, data):
    """Move an already-paid order to processing as an administrator."""
    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=order_id)
        # Validate after acquiring the lock; don't trust stale status.
        serializer = OrderStatusUpdateSerializer(data=data, context={"order": order})
        serializer.is_valid(raise_exception=True)

        old_status = order.status
        new_status = serializer.validated_data["status"]
        note = serializer.validated_data.get("note", "")

        order.status = new_status
        order.save(update_fields=["status", "total_amount", "updated_at"])
        OrderStatusHistory.objects.create(
            order=order, old_status=old_status, new_status=new_status, changed_by=actor,
            note=note or "Order preparation started.",
        )
        create_order_notification(
            order=order,
            template_key="order_status_updated",
            order_id=order.order_number,
            # The lazy label is stored in English and translated for each reader.
            status_display=Order.StatusChoices(order.status).label,
            metadata={"status": order.status},
        )
    return order
