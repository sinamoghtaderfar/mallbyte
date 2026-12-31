"""Serialize new commercial commitments with changes to a seller's exit case."""

from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.db.transaction import TransactionManagementError
from django.utils.translation import gettext as _

from .models import User
from .offboarding_models import SellerExitCase


def lock_checkout_accounts(accounts):
    """Lock a scoped account queryset for eligibility reads through commit."""
    if not transaction.get_connection().in_atomic_block:
        raise TransactionManagementError("Checkout account locks require an atomic block.")
    # Django has no FOR SHARE queryset option. Retain manager filters and
    # bound parameters. Never upgrade these rows in the reservation path.
    sql, params = accounts.order_by("pk").query.sql_with_params()
    return {account.pk: account for account in User.objects.raw(sql + " FOR SHARE", params)}


def require_commercial_access(user_id, *, reservation=False):
    # Caller opens the transaction. Existing fulfillment and refunds never call this.
    users = User.objects.all_with_deleted()
    if reservation:
        if user_id not in lock_checkout_accounts(users.filter(pk=user_id)):
            raise User.DoesNotExist
    else:
        users.select_for_update(no_key=True).get(pk=user_id)
    if SellerExitCase.objects.filter(
        seller__user_id=user_id, stage__in=["restricted", "completed"]
    ).exists():
        raise PermissionDenied(_("This store is closed to new commercial activity."))
