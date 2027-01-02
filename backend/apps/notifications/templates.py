"""Notification texts. Placeholders are filled with data, never translated themselves."""

from django.utils import translation
from django.utils.translation import gettext_lazy as _

from apps.localization.content import active_language
from apps.localization.languages import normalize_language
from apps.notifications.models import Notification

NOTIFICATION_TEMPLATES = {
    "product_submitted": {
        "title": _("Product submitted"),
        "message": _("Your product '{product_name}' has been submitted for review."),
        "notification_type": Notification.NotificationType.PRODUCT,
        "priority": Notification.Priority.NORMAL,
    },
    "product_approved": {
        "title": _("Product approved"),
        "message": _("Your product '{product_name}' has been approved."),
        "notification_type": Notification.NotificationType.PRODUCT,
        "priority": Notification.Priority.NORMAL,
    },
    "product_rejected": {
        "title": _("Product rejected"),
        "message": _("Your product '{product_name}' has been rejected. Reason: {reason}"),
        "notification_type": Notification.NotificationType.PRODUCT,
        "priority": Notification.Priority.HIGH,
    },
    "low_stock_alert": {
        "title": _("Low stock alert"),
        "message": _("Product '{product_name}' is low in stock. Available quantity: {available_quantity}."),
        "notification_type": Notification.NotificationType.INVENTORY,
        "priority": Notification.Priority.HIGH,
    },
    "order_created": {
        "title": _("Order created"),
        "message": _("Your order #{order_id} has been created successfully."),
        "notification_type": Notification.NotificationType.ORDER,
        "priority": Notification.Priority.NORMAL,
    },
    "order_cancelled": {
        "title": _("Order cancelled"),
        "message": _("Your order #{order_id} has been cancelled."),
        "notification_type": Notification.NotificationType.ORDER,
        "priority": Notification.Priority.HIGH,
    },
    "capture_review": {
        "title": _("Payment review required"),
        "message": _("Check the signed capture receipts in the payment event history."),
        "notification_type": Notification.NotificationType.PAYMENT,
        "priority": Notification.Priority.URGENT,
    },
    "payment_successful": {
        "title": _("Payment successful"),
        "message": _("Your payment for order #{order_id} was successful."),
        "notification_type": Notification.NotificationType.PAYMENT,
        "priority": Notification.Priority.NORMAL,
    },
    "payment_failed": {
        "title": _("Payment failed"),
        "message": _("Your payment for order #{order_id} failed."),
        "notification_type": Notification.NotificationType.PAYMENT,
        "priority": Notification.Priority.HIGH,
    },
    "shipment_created": {
        "title": _("Shipment created"),
        "message": _("A shipment has been created for your order #{order_id}."),
        "notification_type": Notification.NotificationType.SHIPPING,
        "priority": Notification.Priority.NORMAL,
    },
    "shipment_shipped": {
        "title": _("Shipment shipped"),
        "message": _("Your shipment for order #{order_id} has been shipped."),
        "notification_type": Notification.NotificationType.SHIPPING,
        "priority": Notification.Priority.NORMAL,
    },
    "shipment_delivered": {
        "title": _("Shipment delivered"),
        "message": _("Your shipment for order #{order_id} has been delivered."),
        "notification_type": Notification.NotificationType.SHIPPING,
        "priority": Notification.Priority.NORMAL,
    },
    "return_submitted": {
        "title": _("Return request submitted"),
        "message": _("Your return request for order #{order_id} has been submitted."),
        "notification_type": Notification.NotificationType.RETURN,
        "priority": Notification.Priority.NORMAL,
    },
    "return_cancelled": {
        "title": _("Return request cancelled"),
        "message": _("Your return request for order #{order_id} has been cancelled."),
        "notification_type": Notification.NotificationType.RETURN,
        "priority": Notification.Priority.HIGH,
    },
    "return_approved": {
        "title": _("Return request approved"),
        "message": _("Your return request for order #{order_id} has been approved."),
        "notification_type": Notification.NotificationType.RETURN,
        "priority": Notification.Priority.NORMAL,
    },
    "return_rejected": {
        "title": _("Return request rejected"),
        "message": _("Your return request for order #{order_id} has been rejected."),
        "notification_type": Notification.NotificationType.RETURN,
        "priority": Notification.Priority.HIGH,
    },
    "return_received": {
        "title": _("Return item received"),
        "message": _("Your returned item for order #{order_id} has been received."),
        "notification_type": Notification.NotificationType.RETURN,
        "priority": Notification.Priority.NORMAL,
    },
    "return_refunded": {
        "title": _("Return refunded"),
        "message": _("Your refund for order #{order_id} has been processed."),
        "notification_type": Notification.NotificationType.RETURN,
        "priority": Notification.Priority.NORMAL,
    },
    "order_status_updated": {
        "title": _("Order status updated"),
        "message": _("Your order #{order_id} status has been updated to {status_display}."),
        "notification_type": Notification.NotificationType.ORDER,
        "priority": Notification.Priority.NORMAL,
    },
    "payment_cancelled": {
        "title": _("Payment cancelled"),
        "message": _("Your payment for order #{order_id} has been cancelled."),
        "notification_type": Notification.NotificationType.PAYMENT,
        "priority": Notification.Priority.HIGH,
    },
    "shipment_ready": {
        "title": _("Shipment ready"),
        "message": _("Your shipment for order #{order_id} is ready for shipping."),
        "notification_type": Notification.NotificationType.SHIPPING,
        "priority": Notification.Priority.NORMAL,
    },
    "shipment_cancelled": {
        "title": _("Shipment cancelled"),
        "message": _("Your shipment for order #{order_id} has been cancelled."),
        "notification_type": Notification.NotificationType.SHIPPING,
        "priority": Notification.Priority.HIGH,
    },
        "review_submitted": {
        "title": _("Review submitted"),
        "message": _("Your review for '{product_name}' has been submitted and is pending approval."),
        "notification_type": Notification.NotificationType.PRODUCT,
        "priority": Notification.Priority.NORMAL,
    },
    "review_approved": {
        "title": _("Review approved"),
        "message": _("Your review for '{product_name}' has been approved."),
        "notification_type": Notification.NotificationType.PRODUCT,
        "priority": Notification.Priority.NORMAL,
    },
    "review_rejected": {
        "title": _("Review rejected"),
        "message": _("Your review for '{product_name}' has been rejected. Reason: {reason}"),
        "notification_type": Notification.NotificationType.PRODUCT,
        "priority": Notification.Priority.HIGH,
    },
    "review_hidden": {
        "title": _("Review hidden"),
        "message": _("Your review for '{product_name}' has been hidden by moderation."),
        "notification_type": Notification.NotificationType.PRODUCT,
        "priority": Notification.Priority.HIGH,
    },
        "support_ticket_created": {
        "title": _("Support ticket created"),
        "message": _("Your support ticket #{ticket_number} has been created."),
        "notification_type": Notification.NotificationType.SUPPORT,
        "priority": Notification.Priority.NORMAL,
    },
    "support_ticket_staff_replied": {
        "title": _("Support replied"),
        "message": _("Support has replied to your ticket #{ticket_number}."),
        "notification_type": Notification.NotificationType.SUPPORT,
        "priority": Notification.Priority.NORMAL,
    },
    "support_ticket_customer_replied": {
        "title": _("Customer replied"),
        "message": _("Customer replied to support ticket #{ticket_number}."),
        "notification_type": Notification.NotificationType.SUPPORT,
        "priority": Notification.Priority.NORMAL,
    },
    "support_ticket_assigned": {
        "title": _("Support ticket assigned"),
        "message": _("Support ticket #{ticket_number} has been assigned to you."),
        "notification_type": Notification.NotificationType.SUPPORT,
        "priority": Notification.Priority.NORMAL,
    },
    "support_ticket_resolved": {
        "title": _("Support ticket resolved"),
        "message": _("Your support ticket #{ticket_number} has been resolved."),
        "notification_type": Notification.NotificationType.SUPPORT,
        "priority": Notification.Priority.NORMAL,
    },
    "support_ticket_closed": {
        "title": _("Support ticket closed"),
        "message": _("Your support ticket #{ticket_number} has been closed."),
        "notification_type": Notification.NotificationType.SUPPORT,
        "priority": Notification.Priority.NORMAL,
    },
    "support_ticket_reopened": {
        "title": _("Support ticket reopened"),
        "message": _("Your support ticket #{ticket_number} has been reopened."),
        "notification_type": Notification.NotificationType.SUPPORT,
        "priority": Notification.Priority.NORMAL,
    },
    # ``message_display`` is one of the seller exit texts in apps.accounts.offboarding.
    "seller_exit_update": {
        "title": _("Seller account update"),
        "message": "{message_display}",
        "notification_type": Notification.NotificationType.SYSTEM,
        "priority": Notification.Priority.NORMAL,
    },
}


class _SafeContext(dict):
    """Missing values render as an empty string instead of failing a stored notification."""

    def __missing__(self, key):
        return ""


def render_notification_template(template_key, *, language=None, strict=True, **context):
    """Title and message of ``template_key`` in ``language`` (default: the active language).

    A missing placeholder raises ``KeyError`` when a notification is created. Stored
    notifications are re-rendered with ``strict=False``: a missing value is left empty
    rather than hiding the notification.
    """
    template = NOTIFICATION_TEMPLATES.get(template_key)

    if template is None:
        raise ValueError(f"Notification template '{template_key}' does not exist.")

    with translation.override(normalize_language(language) or active_language()):
        # ``*_display`` values are choice labels (for example an order status); their
        # English label is the catalog key, so they follow the rendering language too.
        values = {
            key: translation.gettext(value) if key.endswith("_display") and isinstance(value, str) else value
            for key, value in context.items()
        }
        if not strict:
            values = _SafeContext(values)
        return {
            "title": str(template["title"]),
            "message": str(template["message"]).format_map(values),
            "notification_type": template["notification_type"],
            "priority": template["priority"],
        }
