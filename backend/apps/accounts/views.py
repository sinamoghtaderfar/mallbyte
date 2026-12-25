from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import IntegrityError, OperationalError, transaction
from django.http import Http404
from django.utils import timezone, translation
from django.utils.translation import gettext as _
from rest_framework import generics, permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.accounts.cookies import (
    clear_refresh_cookie,
    get_refresh_cookie_name,
    set_refresh_cookie,
)
from apps.localization.recipients import interactive_language

from .auth_tokens import identity_token_valid, issue_user_tokens
from .lifecycle import retire_locked_account, with_seller_history
from .mfa import approval_required, is_privileged, privileged_token_valid
from .mfa_authentication import MFAGuardedJWTAuthentication, relock_bearer_user
from .mfa_models import AdminMFAChallenge
from .models import OTP, Address, Profile, Seller
from .otp_delivery import OTPDeliveryError, mask_email, send_otp_email
from .permissions import CanApproveSeller, CanDeleteUser, CanRejectSeller, IsAdminOrVendorManager
from .serializers import (
    AddressSerializer,
    AdminDeleteUserSerializer,
    ChangePasswordSerializer,
    DeleteAccountSerializer,
    EmailVerifyConfirmSerializer,
    EmailVerifyRequestSerializer,
    OTPRequestSerializer,
    OTPVerifySerializer,
    PasswordResetRequestSerializer,
    PasswordResetVerifySerializer,
    ProfileSerializer,
    RegisterSerializer,
    SellerApplicationSerializer,
    SellerSerializer,
    SellerUpdateSerializer,
    SessionUserSerializer,
    UserSerializer,
    VerifiedTokenObtainPairSerializer,
)
from .throttles import (
    AuthIPRateThrottle,
    OTPEmailRateThrottle,
    OTPIPRateThrottle,
    PasswordResetEmailRateThrottle,
    PasswordResetIPRateThrottle,
    RefreshIPRateThrottle,
    RefreshSessionRateThrottle,
)
from .utils import clear_email_verification_token, generate_email_verification_token, pending_email_for_token

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    """Register a new user."""

    queryset = User.objects.all()
    permission_classes = [permissions.AllowAny]
    serializer_class = RegisterSerializer

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = serializer.save()
        return Response(
            {
                "user": UserSerializer(user).data,
                "verification_required": True,
                "message": _("Verify your email with OTP to activate this account. Set a password after verification if needed."),
            },
            status=status.HTTP_201_CREATED,
        )


class ProfileView(generics.RetrieveUpdateAPIView):
    """Show and edit the authenticated user's profile."""

    serializer_class = ProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        profile, _created = Profile.objects.get_or_create(user=self.request.user)
        return profile


class AddressViewSet(viewsets.ModelViewSet):
    """ViewSet for managing user addresses."""

    serializer_class = AddressSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Address.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=["patch"])
    def set_default(self, request, pk=None):
        address = self.get_object()

        address.is_default = True
        address.save(update_fields=["is_default"])

        return Response(
            {
                "status": "default address set",
            },
            status=status.HTTP_200_OK,
        )


class OTPRequestView(generics.GenericAPIView):
    """Request email OTP code."""

    permission_classes = [permissions.AllowAny]
    serializer_class = OTPRequestSerializer
    throttle_classes = [OTPIPRateThrottle, OTPEmailRateThrottle]

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"]
        otp = OTP.generate_otp(email=email)

        try:
            send_otp_email(
                to_email=email,
                code=otp.code,
                expires_in_seconds=settings.OTP_CODE_EXPIRY_SECONDS,
                language=interactive_language(request, email=email),
            )

        except OTPDeliveryError:
            otp.is_used = True
            otp.save(update_fields=["is_used"])

            return Response(
                {
                    "error": _("OTP email could not be sent."),
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "message": _("OTP sent successfully"),
                "delivery_channel": "email",
                "email": mask_email(email),
                "expires_in": settings.OTP_CODE_EXPIRY_SECONDS,
            },
            status=status.HTTP_200_OK,
        )


class OTPVerifyView(generics.GenericAPIView):
    """Verify email OTP and login/register user."""

    permission_classes = [permissions.AllowAny]
    serializer_class = OTPVerifySerializer
    throttle_classes = [OTPIPRateThrottle, OTPEmailRateThrottle]

    @transaction.atomic
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"]
        code = serializer.validated_data["code"]

        # Serialize first-factor consumption with privilege changes for existing accounts.
        User.objects.all_with_deleted().select_for_update(no_key=True).filter(email=email).first()
        success, message, _otp = OTP.verify_otp_and_get_instance(
            email=email,
            code=code,
        )

        if not success:
            return Response(
                {
                    "error": message,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # The public manager hides soft-deleted users. Looking up all records
        # prevents an OTP from recreating an existing deleted account and
        # ensures suspended accounts never receive fresh JWTs.
        user, created = User.objects.all_with_deleted().select_for_update().get_or_create(
            email=email,
            defaults={
                "full_name": f"User {email.split('@')[0]}",
                "password": make_password(None),
                "is_active": True,
                "email_verified": True,
                "email_verified_at": timezone.now(),
            },
        )
        if user is not None and (not user.is_active or user.is_deleted):
            return Response(
                {"error": _("Account unavailable. Please contact support.")},
                status=status.HTTP_403_FORBIDDEN,
            )
        update_fields = []

        if not user.email_verified:
            # Email ownership does not prove who selected a provisional password.
            # Never retain credentials/sessions supplied before that proof.
            if not is_privileged(user):
                user.set_unusable_password()
                user.auth_version += 1
                update_fields.extend(["password", "auth_version"])
            user.email_verified = True
            user.email_verified_at = timezone.now()
            update_fields.extend(
                [
                    "email_verified",
                    "email_verified_at",
                ]
            )

        if update_fields:
            user.save(update_fields=update_fields)

        if is_privileged(user):
            # Email verification is first factor only; never issue privileged JWTs here.
            token = AdminMFAChallenge.issue(user)
            enrolled = getattr(user, "admin_mfa", None)
            return Response({
                "mfa_required": True,
                "challenge": token,
                "mfa_enrolled": bool(enrolled and enrolled.enabled),
                "establish_password": not user.has_usable_password(),
                "approval_reference": str(user.mfa_challenges.latest("pk").approval_reference)
                if not (enrolled and enrolled.enabled) and approval_required(user) else None,
            })

        refresh = issue_user_tokens(user)

        response = Response(
            {
                "user": SessionUserSerializer(user).data,
                "access": str(refresh.access_token),
                "is_new": created,
            },
            status=status.HTTP_200_OK,
        )
        set_refresh_cookie(response, str(refresh))
        return response


class SellerApplyView(generics.CreateAPIView):
    """Apply to become a seller."""

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = SellerApplicationSerializer

    def perform_create(self, serializer):
        try:
            with transaction.atomic():
                # Lock the owner even on the first application; a cached reverse
                # OneToOne lookup cannot serialize competing create requests.
                user = User.objects.select_for_update(no_key=True).get(pk=self.request.user.pk)
                if Seller.objects.filter(user_id=user.pk).exists():
                    raise serializers.ValidationError({"error": _("You already have a seller profile")})
                serializer.save(user=user)
        except IntegrityError as exc:
            cause = exc.__cause__
            unique_violation = (
                getattr(cause, "sqlstate", None) == "23505"
                or getattr(cause, "pgcode", None) == "23505"
                or getattr(cause, "sqlite_errorcode", None) in {1555, 2067}
            )
            if not unique_violation:
                raise
            # Store name/slug may also be claimed by a different applicant
            # after serializer validation. Keep those uniqueness races in the
            # validation contract without exposing database constraint details.
            raise serializers.ValidationError({"store_name": _("A seller profile or store identity already exists. Choose another store name or retry.")}) from exc


class SellerStatusView(generics.RetrieveAPIView):
    """Check seller application status."""

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = SellerSerializer

    def get_object(self):
        try:
            return self.request.user.seller

        except Seller.DoesNotExist as exc:
            raise Http404(_("No seller profile found")) from exc


class IsSellerPermission(permissions.BasePermission):
    """Permission check for verified sellers."""

    def has_permission(self, request, view):
        return (
            request.user.is_authenticated
            and hasattr(request.user, "seller")
            and request.user.seller.is_verified
        )


class SellerDashboardView(generics.RetrieveAPIView):
    """Seller dashboard with stats."""

    permission_classes = [IsSellerPermission]
    serializer_class = SellerSerializer

    def get_object(self):
        return self.request.user.seller


class SellerStoreView(generics.RetrieveUpdateAPIView):
    """View and update store information."""

    permission_classes = [IsSellerPermission]
    serializer_class = SellerUpdateSerializer
    parser_classes = [MultiPartParser, FormParser]

    @transaction.atomic
    def perform_update(self, serializer):
        from .commercial_access import require_commercial_access
        require_commercial_access(self.request.user.pk)
        serializer.save()

    def get_object(self):
        return self.request.user.seller


class AdminSellersListView(generics.ListAPIView):
    """Admin: list all sellers with optional filters."""

    permission_classes = [IsAdminOrVendorManager]
    serializer_class = SellerSerializer

    def get_queryset(self):
        queryset = Seller.objects.select_related(
            "user",
            "verified_by",
        ).all()

        status_filter = self.request.query_params.get("status")
        if status_filter:
            queryset = queryset.filter(status=status_filter)

        search = self.request.query_params.get("search")
        if search:
            queryset = queryset.filter(store_name__icontains=search)

        return queryset.order_by("-applied_at")


class AdminSellerDetailView(generics.RetrieveAPIView):
    """Admin: view seller details."""

    permission_classes = [IsAdminOrVendorManager]
    serializer_class = SellerSerializer

    def get_queryset(self):
        return Seller.objects.select_related(
            "user",
            "verified_by",
        ).all()


class AdminPendingSellersView(generics.ListAPIView):
    """Admin: list pending seller applications."""

    permission_classes = [IsAdminOrVendorManager]
    serializer_class = SellerSerializer

    def get_queryset(self):
        return (
            Seller.objects.select_related(
                "user",
                "verified_by",
            )
            .filter(
                status=Seller.StatusChoices.PENDING,
            )
            .order_by("-applied_at")
        )


class AdminSellerVerifyView(generics.GenericAPIView):
    """Admin: approve a pending seller application."""

    permission_classes = [CanApproveSeller]
    serializer_class = SellerSerializer

    def post(self, request, pk):
        try:
            seller = Seller.objects.select_related("user").get(pk=pk)

        except Seller.DoesNotExist:
            return Response(
                {
                    "error": _("Seller not found"),
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        if seller.status != Seller.StatusChoices.PENDING:
            return Response(
                {
                    "error": _("Only pending seller applications can be approved"),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            seller.approve(request.user, request=request)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        seller.refresh_from_db()

        return Response(
            {
                "message": _("Seller %(store_name)s approved successfully") % {"store_name": seller.store_name},
                "seller": SellerSerializer(
                    seller,
                    context={
                        "request": request,
                    },
                ).data,
            },
            status=status.HTTP_200_OK,
        )


class SellerRejectionSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=2000, min_length=3, trim_whitespace=True)


class AdminSellerRejectView(generics.GenericAPIView):
    """Admin: reject a pending seller application."""

    permission_classes = [CanRejectSeller]
    serializer_class = SellerSerializer

    def post(self, request, pk):
        try:
            seller = Seller.objects.select_related("user").get(pk=pk)

        except Seller.DoesNotExist:
            return Response(
                {
                    "error": _("Seller not found"),
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        if seller.status != Seller.StatusChoices.PENDING:
            return Response(
                {
                    "error": _("Only pending seller applications can be rejected"),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        reason_serializer = SellerRejectionSerializer(data=request.data)
        reason_serializer.is_valid(raise_exception=True)
        try:
            seller.reject(admin_user=request.user, reason=reason_serializer.validated_data["reason"], request=request)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        seller.refresh_from_db()

        return Response(
            {
                "message": _("Seller %(store_name)s rejected") % {"store_name": seller.store_name},
                "seller": SellerSerializer(
                    seller,
                    context={
                        "request": request,
                    },
                ).data,
            },
            status=status.HTTP_200_OK,
        )


class PasswordResetRequestView(generics.CreateAPIView):
    """Request password reset via email OTP."""

    permission_classes = [permissions.AllowAny]
    serializer_class = PasswordResetRequestSerializer
    throttle_classes = [PasswordResetIPRateThrottle, PasswordResetEmailRateThrottle]

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"]
        if not User.objects.filter(email=email, is_active=True).exists():
            return Response({
                "message": _("If this account is available, a password reset OTP has been sent."),
                "delivery_channel": "email", "email": mask_email(email), "expires_in": settings.OTP_CODE_EXPIRY_SECONDS,
            })
        otp = OTP.generate_otp(email=email)

        try:
            send_otp_email(
                to_email=email,
                code=otp.code,
                expires_in_seconds=settings.OTP_CODE_EXPIRY_SECONDS,
                language=interactive_language(request, email=email),
            )

        except OTPDeliveryError:
            otp.is_used = True
            otp.save(update_fields=["is_used"])

            return Response(
                {
                    "error": _("Password reset email could not be sent."),
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "message": _("If this account is available, a password reset OTP has been sent."),
                "delivery_channel": "email",
                "email": mask_email(email),
                "expires_in": settings.OTP_CODE_EXPIRY_SECONDS,
            },
            status=status.HTTP_200_OK,
        )


class PasswordResetVerifyView(generics.GenericAPIView):
    """Verify email OTP and reset password."""

    permission_classes = [permissions.AllowAny]
    serializer_class = PasswordResetVerifySerializer
    throttle_classes = [PasswordResetIPRateThrottle, PasswordResetEmailRateThrottle]

    @transaction.atomic
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"]
        code = serializer.validated_data["code"]
        new_password = serializer.validated_data["new_password"]

        # Serialize first-factor consumption with privilege changes for existing accounts.
        User.objects.all_with_deleted().select_for_update(no_key=True).filter(email=email).first()
        success, message, _otp = OTP.verify_otp_and_get_instance(
            email=email,
            code=code,
        )

        if not success:
            return Response(
                {
                    "error": message,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user = User.objects.get(email=email)

        except User.DoesNotExist:
            return Response(
                {
                    "error": _("User not found"),
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        with transaction.atomic():
            user = User.objects.select_for_update().get(pk=user.pk)
            if is_privileged(user) and not user.has_usable_password():
                return Response({"detail": _("Establish your first password during approved MFA enrollment.")}, status=403)
            user.set_password(new_password)
            user.email_verified = True
            user.email_verified_at = user.email_verified_at or timezone.now()
            user.save(update_fields=["password", "email_verified", "email_verified_at"])

        return Response(
            {
                "message": _("Password reset successful"),
            },
            status=status.HTTP_200_OK,
        )


class ChangePasswordView(generics.GenericAPIView):
    """Change password for authenticated user."""

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ChangePasswordSerializer

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = request.user
        old_password = serializer.validated_data["old_password"]
        new_password = serializer.validated_data["new_password"]

        with transaction.atomic():
            user = User.objects.select_for_update().get(pk=user.pk)
            if not user.check_password(old_password):
                return Response({"old_password": _("Wrong password")}, status=status.HTTP_400_BAD_REQUEST)
            user.set_password(new_password)
            user.save(update_fields=["password"])

        return Response(
            {
                "message": _("Password changed successfully"),
            },
            status=status.HTTP_200_OK,
        )


class DeleteAccountView(generics.GenericAPIView):
    """Delete authenticated user account."""

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = DeleteAccountSerializer

    @transaction.atomic
    def delete(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = with_seller_history(User.objects.select_for_update()).get(pk=request.user.pk)
        if user.seller_history:
            return Response({"detail": _("Seller accounts require reviewed marketplace offboarding.")}, status=409)
        if is_privileged(user):
            return Response({"detail": _("Privileged accounts require independent administrative review.")}, status=403)
        retire_locked_account(user)

        return Response(
            {
                "message": _("Your account has been deleted successfully"),
            },
            status=status.HTTP_200_OK,
        )


class AdminDeleteUserView(generics.GenericAPIView):
    """Admin: delete a user account."""

    authentication_classes = [MFAGuardedJWTAuthentication]
    permission_classes = [CanDeleteUser]
    serializer_class = AdminDeleteUserSerializer

    @transaction.atomic
    def delete(self, request, user_id):
        from apps.rbac.utils import has_permission, log_admin_action

        # The authentication middleware already holds the actor lock. Refuse a
        # busy target so two administrators cannot deadlock on each other's rows.
        try:
            with transaction.atomic():
                user = User.objects.all_with_deleted().select_for_update(nowait=True).filter(pk=user_id).first()
        except OperationalError as exc:
            if getattr(exc.__cause__, "pgcode", None) != "55P03":
                raise
            return Response({"detail": _("This account is being updated. Refresh and retry.")}, status=409)
        if not has_permission(request.user, "delete_user"):
            return Response({"detail": _("Deletion permission is required.")}, status=403)
        if user is None:
            return Response({"detail": _("User not found.")}, status=404)
        if user.pk == request.user.pk:
            return Response({"detail": _("You cannot delete your own account.")}, status=400)
        if user.is_superuser or (not request.user.is_superuser and is_privileged(user)):
            return Response({"detail": _("Cannot delete protected accounts.")}, status=400)
        if with_seller_history(User.objects.all_with_deleted()).filter(pk=user.pk, seller_history=True).exists():
            return Response({"detail": _("Seller accounts require reviewed marketplace offboarding.")}, status=409)
        if user.is_deleted:
            return Response({"detail": _("This account has already been deleted.")}, status=409)
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        if data.validated_data["confirm_email"].casefold() != user.email.casefold():
            return Response({"confirm_email": [_("Enter the target account's email address.")]}, status=400)
        previous = "active" if user.is_active else "suspended"
        retire_locked_account(user)
        log_admin_action(request.user, "delete_user", target_user=user, request=request, details={
            "reason": data.validated_data["reason"], "previous_status": previous, "resulting_status": "deleted",
            "authorization": "superuser" if request.user.is_superuser else "delete_user",
            "request_id": getattr(request, "observability_request_id", ""),
        })
        return Response({"message": _("Account deleted and sessions revoked.")})


class EmailVerifyRequestView(generics.GenericAPIView):
    """Request email verification."""

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = EmailVerifyRequestSerializer

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_email = serializer.validated_data["email"]

        # Short transaction: re-check the token under the user-row lock, record the
        # pending address, and commit before any network I/O (ARCH-004).
        with transaction.atomic():
            user = relock_bearer_user(request)
            token = generate_email_verification_token(user, email=new_email)

        frontend_url = getattr(settings, "FRONTEND_URL", "http://localhost:3000").rstrip("/")
        language = interactive_language(request, user=user)
        # The link opens the storefront in the language the email is written in.
        verification_link = f"{frontend_url}/{language}/verify-email?{urlencode({'token': token})}"

        try:
            with translation.override(language):
                subject = _("Verify your email - MallByte")
                body = _(
                    "Hello %(name)s,\n\n"
                    "Please click the link below to verify your email address:\n\n"
                    "%(link)s\n\n"
                    "This link will expire in 1 hour.\n\n"
                    "If you did not request this, please ignore this email.\n\n"
                    "Best regards,\n"
                    "MallByte Team"
                ) % {"name": user.full_name or user.email, "link": verification_link}
            send_mail(
                subject=subject,
                message=body,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[new_email],
                fail_silently=False,
            )

        except Exception:
            # Remove only this request's proof: a newer request may already have
            # recorded its own while this delivery was failing (R4).
            clear_email_verification_token(user, token)
            return Response(
                {
                    "error": _("Verification email could not be sent."),
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "message": _("Verification email sent"),
                "email": new_email,
            },
            status=status.HTTP_200_OK,
        )


class EmailVerifyConfirmView(generics.GenericAPIView):
    """Confirm email verification."""

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = EmailVerifyConfirmSerializer

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        token = serializer.validated_data["token"]
        try:
            with transaction.atomic():
                user = User.objects.select_for_update().get(pk=request.user.pk)
                new_email = pending_email_for_token(user, token)
                if not new_email:
                    raise serializers.ValidationError({"token": _("Invalid or expired token.")})
                if User.objects.all_with_deleted().filter(email__iexact=new_email).exclude(pk=user.pk).exists():
                    raise serializers.ValidationError({"email": _("This email is unavailable.")})
                user.email = new_email
                user.email_verified = True
                user.email_verified_at = timezone.now()
                user.save(update_fields=["email", "email_verified", "email_verified_at"])
                transaction.on_commit(lambda: clear_email_verification_token(user))
        except IntegrityError as exc:
            raise serializers.ValidationError({"email": _("This email is unavailable.")}) from exc

        return Response(
            {
                "message": _("Email verified successfully"),
            },
            status=status.HTTP_200_OK,
        )


class ThrottledTokenObtainPairView(TokenObtainPairView):
    throttle_classes = [AuthIPRateThrottle]
    serializer_class = VerifiedTokenObtainPairSerializer

    def post(self, request, *args, **kwargs):
        # The privileged-account refusal happens in the serializer, only after
        # the password is verified, so unknown callers cannot probe for staff accounts.
        response = super().post(request, *args, **kwargs)

        refresh_token = response.data.get("refresh")
        access_token = response.data.get("access")

        response.data = {
            "access": access_token,
        }

        if refresh_token:
            set_refresh_cookie(response, refresh_token)

        return response


class CookieTokenRefreshView(generics.GenericAPIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [RefreshIPRateThrottle]

    def post(self, request):
        raw_refresh_token = request.COOKIES.get(get_refresh_cookie_name())

        if not raw_refresh_token:
            return Response(
                {
                    "detail": _("Refresh token cookie was not provided."),
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            refresh = RefreshToken(raw_refresh_token)
            user = User.objects.all_with_deleted().filter(pk=refresh.get("user_id")).first()
            if not user or not identity_token_valid(user, refresh) or not privileged_token_valid(user, refresh):
                response = Response(
                    {"detail": _("Session expired or additional verification is required.")},
                    status=status.HTTP_401_UNAUTHORIZED,
                )
                clear_refresh_cookie(response)
                return response
            # Only a verified session can allocate a per-session cache key.
            throttle = RefreshSessionRateThrottle(refresh["jti"])
            if not throttle.allow_request(request, self):
                self.throttled(request, throttle.wait())
            access_token = str(refresh.access_token)

        except TokenError:
            response = Response(
                {
                    "detail": _("Refresh token is invalid or expired."),
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )
            clear_refresh_cookie(response)
            return response

        return Response(
            {
                "access": access_token,
            },
            status=status.HTTP_200_OK,
        )


class LogoutView(generics.GenericAPIView):
    permission_classes = [permissions.AllowAny]
    # Logout must always clear stale/invalid browser credentials as well.
    authentication_classes = []

    def post(self, request):
        raw_tokens = [(request.COOKIES.get(get_refresh_cookie_name()), RefreshToken)]
        authorization = request.META.get("HTTP_AUTHORIZATION", "").split()
        if len(authorization) == 2 and authorization[0].lower() == "bearer":
            raw_tokens.append((authorization[1], AccessToken))
        with transaction.atomic():
            for raw, token_type in raw_tokens:
                if not raw:
                    continue
                try:
                    token = token_type(raw)
                except TokenError:
                    continue
                user = User.objects.select_for_update().filter(pk=token.get("user_id")).first()
                if user and identity_token_valid(user, token) and privileged_token_valid(user, token):
                    user.invalidate_sessions()
                    break
        response = Response(
            {
                "message": _("Logged out successfully"),
            },
            status=status.HTTP_200_OK,
        )
        if request.session.get("verified_admin_device"):
            request.session.flush()
        clear_refresh_cookie(response)
        return response
