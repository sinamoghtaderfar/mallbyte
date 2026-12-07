"""Seller exit commands. Only this service transitions a commercial case."""

from django.db import OperationalError, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.translation import gettext as _
from django.utils.translation import gettext_noop as N_
from rest_framework.exceptions import APIException, PermissionDenied, ValidationError

from apps.notifications.services import create_notification
from apps.products.models import Product
from apps.rbac.models import UserRole
from apps.rbac.privileges import LEGACY_ROLES, SELF_SERVICE
from apps.rbac.utils import get_user_permissions, log_admin_action

from .mfa_models import AdminMFAChallenge
from .models import OTP, Seller, User
from .offboarding_models import SellerExitCase, SellerExitEvent
from .offboarding_readiness import assess, lock_final_evidence
from .security_mail import queue_notice


class Conflict(APIException):
    status_code = 409


ACCESS = {"manage_seller_exit", "clear_seller_finances", "manage_orders", "view_all_support_tickets"}


def permissions_for(user):
    return ACCESS if user.is_superuser else ACCESS.intersection(get_user_permissions(user))


def actions(case, actor, grants):
    if case.stage not in ("requested", "restricted") or actor.pk == case.seller.user_id:
        return []
    allowed = []
    if "manage_seller_exit" in grants:
        allowed.append("cancel")
        if case.stage == "requested":
            allowed.append("restrict")
    if case.stage == "restricted":
        if "manage_orders" in grants and actor.pk not in (case.finance_by_id, case.initiated_by_id):
            allowed.append("operations")
        if "clear_seller_finances" in grants and actor.pk not in (
            case.operations_by_id,
            case.initiated_by_id,
        ):
            allowed.append("finance")
        if actor.is_superuser and actor.pk not in (
            case.finance_by_id,
            case.operations_by_id,
            case.initiated_by_id,
        ):
            allowed.append("complete")
    return allowed


def lock_seller(pk):
    uid = get_object_or_404(Seller.objects.only("user_id"), pk=pk).user_id
    User.objects.all_with_deleted().select_for_update(no_key=True).get(pk=uid)
    return get_object_or_404(
        Seller.objects.select_related("user").select_for_update(of=("self",)), pk=pk
    )


def record(case, actor, action, previous, reason, request=None):
    metadata = {
        "case_id": case.pk,
        "seller_id": case.seller_id,
        "action": action,
        "previous": previous,
        "resulting": case.stage,
        "request_id": getattr(request, "observability_request_id", ""),
    }
    SellerExitEvent.objects.create(
        case=case,
        actor=actor,
        action=action,
        previous=previous,
        resulting=case.stage,
        reason=reason,
        request_id=metadata["request_id"],
    )
    log_admin_action(
        actor, "change_permission", target_user=case.seller.user, details=metadata, request=request
    )
    # English source texts; notifications and emails translate them for the recipient.
    message = {
        "reapply": N_("Your request to sell again is awaiting independent Super Admin review."),
        "readmit": N_("Your new seller review was approved. Existing listings require fresh moderation."),
        "decline": N_("Your request to sell again was declined. Your store remains closed."),
        "request": N_("Seller offboarding requested. Existing orders and customer obligations remain open."),
        "restrict": N_("New sales are disabled. Complete outstanding orders, returns and support obligations."),
        "operations": N_("The operational review was recorded."),
        "finance": N_("The financial review was recorded."),
        "cancel": N_("Offboarding cancelled. Listings require a new publication decision."),
        "complete": N_("Seller offboarding completed. Historical records are retained."),
    }[action]
    create_notification(
        user=case.seller.user,
        title="Seller account update",
        message=message,
        related_object_type="seller_exit",
        related_object_id=case.pk,
        action_url="/seller/offboarding",
        template_key="seller_exit_update",
        template_context={"message_display": message},
    )
    queue_notice(case.seller.user, message)


@transaction.atomic
def initiate(request, data, voluntary):
    seller = lock_seller(data["seller_id"])
    if voluntary:
        if seller.user_id != request.user.pk or not seller.is_verified:
            raise PermissionDenied()
    elif "manage_seller_exit" not in permissions_for(request.user) or seller.user_id == request.user.pk:
        raise PermissionDenied()
    if data["confirmation"] != seller.store_slug:
        raise ValidationError({"confirmation": _("Enter the store slug to confirm.")})
    if seller.user.is_superuser or seller.status not in ("approved", "suspended"):
        raise Conflict(_("This seller requires a different account review."))
    if seller.exit_cases.filter(stage__in=["requested", "restricted", "completed"]).exists():
        raise Conflict(_("An offboarding case already exists."))
    case = SellerExitCase.objects.create(
        seller=seller,
        voluntary=voluntary,
        initiated_by=request.user,
        reason=data["reason"],
        reference=data.get("reference", ""),
        notes="" if voluntary else data.get("notes", ""),
    )
    record(case, request.user, "request", "", case.reason, request)
    return case


@transaction.atomic
def request_readmission(request, case_id, reason):
    ref = get_object_or_404(SellerExitCase, pk=case_id, seller__user=request.user)
    seller = lock_seller(ref.seller_id)
    case = SellerExitCase.objects.select_for_update().get(pk=ref.pk)
    if case.stage != "completed" or seller.status != "offboarded":
        raise Conflict(_("Only a closed store can request a new application review."))
    seller.status = Seller.StatusChoices.PENDING
    seller.save(update_fields=["status", "updated_at"])
    record(case, request.user, "reapply", case.stage, reason, request)
    return case


@transaction.atomic
def transition(request, case_id, action, reason):
    ref = get_object_or_404(SellerExitCase.objects.only("seller_id"), pk=case_id)
    seller = lock_seller(ref.seller_id)
    case = SellerExitCase.objects.select_for_update().get(pk=ref.pk)
    case.seller = seller
    if case.stage in ("completed", "cancelled", "readmitted"):
        raise Conflict(_("This case is closed."))
    if seller.user.is_superuser and action != "cancel":
        raise Conflict(_("Protected accounts require a separate review."))
    if action not in actions(case, request.user, permissions_for(request.user)):
        raise PermissionDenied(_("This action requires the appropriate stage and independent authority."))
    previous = case.stage
    if action == "cancel":
        case.stage = "cancelled"
    elif action == "restrict":
        Product.objects.filter(seller_id=seller.user_id).update(
            is_active=False, status="draft", approved_at=None, approved_by=None
        )
        case.stage = "restricted"
    else:
        if action == "complete":
            try:
                with transaction.atomic():
                    User.objects.all_with_deleted().select_for_update(nowait=True).get(pk=seller.user_id)
                    list(
                        User.objects.all_with_deleted()
                        .select_for_update(nowait=True, no_key=True)
                        .filter(pk__in=[case.operations_by_id, case.finance_by_id])
                        .order_by("pk")
                    )
                    lock_final_evidence(seller)
            except OperationalError as exc:
                if (
                    getattr(exc.__cause__, "sqlstate", None) or getattr(exc.__cause__, "pgcode", None)
                ) != "55P03":
                    raise
                raise Conflict(_("Commercial records are being updated. Refresh and retry.")) from exc
        ops, finance, revision = assess(seller)
        if action in ("operations", "complete") and any(ops.values()):
            raise Conflict(_("Open operational obligations remain."))
        if action in ("finance", "complete") and any(finance.values()):
            raise Conflict(_("Open financial obligations remain."))
        if action == "operations":
            if case.operations_by_id == request.user.pk:
                return case
            case.operations_by = request.user
        elif action == "finance":
            if case.finance_by_id == request.user.pk and case.finance_revision == revision:
                return case
            case.finance_by = request.user
            case.finance_revision = revision
        else:
            if not case.operations_by_id or not case.finance_by_id or case.finance_revision != revision:
                raise Conflict(_("Current independent operational and financial clearances are required."))
            if len({case.operations_by_id, case.finance_by_id, request.user.pk}) != 3:
                raise Conflict(_("Independent approvers are required."))
            for reviewer, code in (
                (case.operations_by, "manage_orders"),
                (case.finance_by, "clear_seller_finances"),
            ):
                if (
                    not reviewer.is_active
                    or reviewer.is_deleted
                    or code not in permissions_for(reviewer)
                ):
                    raise Conflict(_("An approval requires renewed authority."))
            user = seller.user
            seller.status = Seller.StatusChoices.OFFBOARDED
            seller.save(update_fields=["status", "updated_at"])
            user.is_seller = False
            user.save(update_fields=["is_seller"])
            for link in (
                UserRole.objects.filter(user=user, is_active=True)
                .select_related("role")
                .prefetch_related("role__role_permissions__permission")
            ):
                codes = {entry.permission.codename for entry in link.role.role_permissions.all()}
                if (
                    link.role.name not in LEGACY_ROLES
                    and codes.issubset(SELF_SERVICE)
                    and (codes or link.role.name == "vendor")
                ):
                    link.is_active = False
                    link.save(update_fields=["is_active"])
            user.invalidate_sessions()
            OTP.objects.filter(email=user.email, is_used=False).update(is_used=True)
            AdminMFAChallenge.objects.filter(user=user, used_at=None).update(
                used_at=timezone.now(), pending_password=""
            )
            case.stage = "completed"
            case.completed_at = timezone.now()
    case.save()
    record(case, request.user, action, previous, reason, request)
    return case
