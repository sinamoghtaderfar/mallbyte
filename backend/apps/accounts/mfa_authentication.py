from functools import cache

from django.db import transaction
from django.http import HttpResponseForbidden
from django.urls import NoReverseMatch, reverse
from django.utils.translation import gettext as _
from rest_framework.exceptions import AuthenticationFailed, NotAuthenticated
from rest_framework.permissions import SAFE_METHODS
from rest_framework_simplejwt.authentication import JWTAuthentication

from apps.localization.middleware import apply_account_language

from .auth_tokens import identity_token_valid
from .mfa import privileged_token_valid

# Endpoints that send email. They must not hold the request transaction or the
# user-row lock across SMTP (ARCH-004, ADR-0003), so the middleware leaves them
# alone: each commits its own state first, and one that acts for the signed-in
# user re-checks the token under the user-row lock with relock_bearer_user().
# The capture bridge authenticates exclusively by signature. Even an incidental
# Bearer header must not combine its receipt commit and posting transaction.
OWN_TRANSACTION_URL_NAMES = (
    "otp_request", "password_reset_request", "email_verify_request", "settlement-capture-confirmed",
)


@cache
def own_transaction_paths():
    paths = set()
    for name in OWN_TRANSACTION_URL_NAMES:
        try:
            paths.add(reverse(name))
        except NoReverseMatch:
            continue
    return frozenset(paths)


def relock_bearer_user(request):
    """Authenticate the Bearer token again inside the caller's transaction.

    Gives a view that runs outside BearerTransactionMiddleware the same check and
    the same user-row lock (and so the same commit order against security and
    privilege changes) for the short part of its work that needs it.
    """
    if not transaction.get_connection().in_atomic_block:
        raise RuntimeError("relock_bearer_user() must run inside transaction.atomic().")
    result = MFAGuardedJWTAuthentication().authenticate(request)
    if result is not None:
        return result[0]
    # Authenticated by another configured mechanism (tests use force_authenticate):
    # still take the same row lock and refuse an account that is no longer active.
    user = getattr(request, "user", None)
    if user is None or not user.is_authenticated:
        raise NotAuthenticated()
    locked = type(user)._base_manager.select_for_update(no_key=True).filter(pk=user.pk, is_active=True).first()
    if locked is None:
        raise AuthenticationFailed(_("Account unavailable."))
    return locked


class BearerTransactionMiddleware:
    """Keep a verified request and any competing privilege change in commit order."""
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        path = request.path_info
        native_admin = path.startswith("/admin/") and path not in ("/admin/login/", "/admin/logout/") and request.user.is_authenticated
        scheme = request.headers.get("Authorization", "").split(None, 1)[:1]
        bearer_api = (path.startswith("/api/") and scheme and scheme[0].lower() == "bearer"
                      and path not in own_transaction_paths())
        if native_admin or bearer_api:
            with transaction.atomic():
                if native_admin and not self.verified_admin_session(request):
                    return HttpResponseForbidden(_("Sign in through Mallbyte using email OTP and your authenticator."))
                response = self.get_response(request)
                if response.status_code >= 500:
                    transaction.set_rollback(True)
        else:
            response = self.get_response(request)
        if request.path.startswith((
            "/api/auth/", "/api/rbac/", "/api/analytics/seller/", "/api/settlements/seller/",
            "/api/orders/orders/", "/api/returns/", "/api/shipping/", "/api/payments/",
            "/api/support/", "/api/reviews/",
        )):
            response["Cache-Control"] = "private, no-store"
        return response

    @staticmethod
    def verified_admin_session(request):
        from .mfa_models import AdminMFADevice
        from .models import User

        actor = User.objects.select_for_update(no_key=True).filter(
            pk=request.user.pk, is_staff=True, is_active=True, auth_version=request.user.auth_version
        ).first()
        if actor is None:
            return False
        request.user = actor
        return AdminMFADevice.objects.filter(user=actor, enabled=True,
            session_version=request.session.get("verified_admin_device")).exists()


class MFAGuardedJWTAuthentication(JWTAuthentication):
    """Reject legacy/non-MFA JWTs for staff and superusers at every API endpoint."""

    def authenticate(self, request):
        # DRF builds authenticators per request, so this flag is request-scoped.
        self.shared_user_lock = request.method in SAFE_METHODS
        result = super().authenticate(request)
        if result is not None:
            # Token users are known only here; their saved language applies when the
            # request carried no lang parameter and no Accept-Language header.
            apply_account_language(request, result[0])
        return result

    def get_user(self, validated_token):
        user = super().get_user(validated_token)
        if transaction.get_connection().in_atomic_block:
            user = self.lock_user(user.pk)
            if user is None:
                raise AuthenticationFailed(_("Account unavailable."))
        if not identity_token_valid(user, validated_token):
            raise AuthenticationFailed(_("Please verify your email and sign in again."), code="session_expired")
        if not privileged_token_valid(user, validated_token):
            raise AuthenticationFailed(
                _("A verified MFA session is required for privileged accounts."),
                code="mfa_required",
            )
        return user

    def lock_user(self, pk):
        """Hold the user row until the request commits.

        Security and privilege changes update this row or lock it with SELECT ... FOR
        UPDATE / FOR NO KEY UPDATE; both conflict with either mode below, so the request
        and a competing change still commit in order.
        Read-only methods take FOR SHARE so one user's parallel reads do not queue behind
        each other; other methods keep FOR NO KEY UPDATE, which also serialises them
        against those reads and so avoids share-to-update upgrade deadlocks.
        """
        manager = self.user_model._base_manager
        if not getattr(self, "shared_user_lock", False):
            return manager.select_for_update(no_key=True).filter(pk=pk).first()
        quote = transaction.get_connection().ops.quote_name
        meta = self.user_model._meta
        sql = f"SELECT * FROM {quote(meta.db_table)} WHERE {quote(meta.pk.column)} = %s FOR SHARE"
        return next(iter(manager.raw(sql, [pk])), None)
