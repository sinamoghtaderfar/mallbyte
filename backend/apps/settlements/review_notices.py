"""Private in-app prompts. The signed receipt remains the durable review queue."""
import logging

from django.contrib.auth import get_user_model
from django.db.models import Q

from apps.notifications import services
from apps.notifications.models import Notification
from apps.rbac.commerce import can_manage

logger = logging.getLogger(__name__)


def notify_capture_review():
    recipients = get_user_model().objects.filter(
        Q(is_staff=True) | Q(is_superuser=True), is_active=True, is_deleted=False,
    )
    delivered = False
    for user in recipients.iterator():
        try:
            if can_manage(user, "payments"):
                notice = services.create_notification(
                    user=user, title="", message="", template_key="capture_review",
                    notification_type=Notification.NotificationType.PAYMENT,
                    priority=Notification.Priority.URGENT,
                )
                delivered |= notice is not None
        except Exception:
            # One recipient cannot prevent delivery to others. Never log payment data.
            logger.error("Capture review notice delivery failed")
    if not delivered:
        logger.error("No capture review notice delivered. Inspect pending payment events.")
