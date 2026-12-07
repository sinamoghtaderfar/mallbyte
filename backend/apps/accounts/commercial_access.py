"""Serialize new commercial commitments with changes to a seller's exit case."""

from django.core.exceptions import PermissionDenied
from django.utils.translation import gettext as _

from .models import User
from .offboarding_models import SellerExitCase


def require_commercial_access(user_id):
    # Caller opens the transaction. Existing fulfillment and refunds never call this.
    User.objects.all_with_deleted().select_for_update(no_key=True).get(pk=user_id)
    if SellerExitCase.objects.filter(
        seller__user_id=user_id, stage__in=["restricted", "completed"]
    ).exists():
        raise PermissionDenied(_("This store is closed to new commercial activity."))
