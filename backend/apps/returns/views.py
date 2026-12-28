from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import F, Prefetch, Sum
from django.shortcuts import get_object_or_404
from django.utils.translation import gettext as _
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.common.list_filters import order_filter
from apps.orders.models import Order
from apps.orders.ownership import can_access_seller_history, seller_items
from apps.rbac.commerce import can_manage
from apps.returns.models import ReturnAttachment, ReturnItem, ReturnRequest, ReturnStatusHistory
from apps.returns.serializers import (
    CustomerReturnRequestDetailSerializer,
    ReturnActionSerializer,
    ReturnApproveSerializer,
    ReturnRequestCreateSerializer,
    ReturnRequestDetailSerializer,
    ReturnRequestListSerializer,
    SellerReturnRequestDetailSerializer,
    SellerReturnRequestListSerializer,
)
from apps.returns.services import (
    approve_return_request,
    cancel_return_request,
    is_admin_user,
    mark_return_item_received,
    mark_return_refunded,
    reject_return_request,
)
from apps.shipping.models import Shipment


class ReturnRequestViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = ReturnRequest.objects.select_related(
            "customer", "order", "reviewed_by", "shipment",
        )
        if self.action != "list":
            queryset = queryset.prefetch_related(
                Prefetch("items", queryset=ReturnItem.objects.select_related("order_item")),
                Prefetch("attachments", queryset=ReturnAttachment.objects.select_related("uploaded_by")),
                Prefetch("status_history", queryset=ReturnStatusHistory.objects.select_related("changed_by")),
            )

        if is_admin_user(self.request.user):
            return queryset.all()

        return queryset.filter(customer=self.request.user)

    def filter_queryset(self, queryset):
        if self.action == "list":
            if (order_id := order_filter(self.request)) is not None:
                queryset = queryset.filter(order_id=order_id)
            queryset = queryset.order_by("-created_at", "-pk")
        return super().filter_queryset(queryset)

    def get_paginated_response(self, data):
        response = super().get_paginated_response(data)
        if self.action == "list" and (order_id := order_filter(self.request)) is not None:
            response.data["availability"] = self._availability(order_id)
        return response

    def _availability(self, order_id):
        # Advisory data for the purchaser only. Submission still validates
        # delivery and quantities inside the existing locked return workflow.
        actor = self.request.user
        if not Order.objects.filter(pk=order_id, user=actor).exists():
            return None
        claimed = ReturnItem.objects.filter(
            return_request__order_id=order_id, order_item__order_id=order_id, return_request__customer=actor,
        ).exclude(
            return_request__status__in=[ReturnRequest.Status.CANCELLED, ReturnRequest.Status.REJECTED],
        ).order_by().values("order_item_id").annotate(total=Sum("quantity"))
        deliveries = Shipment.objects.filter(
            order_id=order_id, user=actor, seller_fulfillment__order_id=order_id,
        ).order_by().values_list("seller_fulfillment__seller_id", "status").distinct()
        return {
            "claimed": {str(row["order_item_id"]): row["total"] for row in claimed},
            "has_seller_shipments": bool(deliveries),
            "delivered_sellers": [seller for seller, state in deliveries if state == Shipment.StatusChoices.DELIVERED],
        }

    def get_serializer_class(self):
        if self.action == "seller":
            return SellerReturnRequestListSerializer
        if self.action == "seller_detail":
            return SellerReturnRequestDetailSerializer
        if self.action == "retrieve" and not is_admin_user(self.request.user):
            return CustomerReturnRequestDetailSerializer
        if self.action == "create":
            return ReturnRequestCreateSerializer

        if self.action == "list":
            return ReturnRequestListSerializer

        if self.action == "approve":
            return ReturnApproveSerializer

        if self.action in ["cancel", "reject", "mark_received", "mark_refunded"]:
            return ReturnActionSerializer

        return ReturnRequestDetailSerializer

    def _detail_response(self, obj, *, response_status=status.HTTP_200_OK):
        obj = self.get_queryset().get(pk=obj.pk)
        serializer_class = (
            ReturnRequestDetailSerializer
            if is_admin_user(self.request.user)
            else CustomerReturnRequestDetailSerializer
        )
        serializer = serializer_class(obj, context=self.get_serializer_context())
        return Response(serializer.data, status=response_status)

    @staticmethod
    def _require_seller(user):
        if not can_access_seller_history(user):
            raise PermissionDenied(_("Only sellers can access seller returns."))

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)

        try:
            return_request = serializer.save()
        except DjangoValidationError as exc:
            return Response(
                {"detail": exc.messages if hasattr(exc, "messages") else str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return self._detail_response(
            return_request, response_status=status.HTTP_201_CREATED
        )


    def _get_seller_return_queryset(self):
        seller_id = self.request.user.pk
        own_items = (
            ReturnItem.objects.filter(
                order_item__in=seller_items(seller_id),
                order_item__order_id=F("return_request__order_id"),
                return_request__customer_id=F("return_request__order__user_id"),
            )
            .select_related("order_item")
            .order_by("pk")
        )
        own_attachments = (
            ReturnAttachment.objects.filter(
                return_item__in=own_items,
                return_item__return_request_id=F("return_request_id"),
                uploaded_by_id=F("return_request__customer_id"),
            )
            .order_by("-created_at")
        )
        return (
            ReturnRequest.objects.select_related("customer", "order", "reviewed_by")
            .filter(pk__in=own_items.values("return_request_id"))
            .prefetch_related(
                Prefetch("items", queryset=own_items, to_attr="seller_visible_items"),
                Prefetch(
                    "attachments", queryset=own_attachments,
                    to_attr="seller_visible_attachments",
                ),
                "status_history",
            )
        )

    @action(detail=False, methods=["get"], url_path="seller")
    def seller(self, request):
        self._require_seller(request.user)
        queryset = self.filter_queryset(
            self._get_seller_return_queryset().order_by("-created_at")
        )

        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)

        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["get"], url_path="seller-detail")
    def seller_detail(self, request, pk=None):
        self._require_seller(request.user)
        return_request = get_object_or_404(
            self._get_seller_return_queryset(),
            pk=pk,
        )

        serializer = self.get_serializer(return_request)
        return Response(serializer.data)

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        return_request = self.get_object()

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            return_request = cancel_return_request(
                return_request=return_request,
                user=request.user,
                note=serializer.validated_data.get("note", ""),
            )
        except DjangoValidationError as exc:
            return Response(
                {"detail": exc.messages if hasattr(exc, "messages") else str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return self._detail_response(return_request)

    @action(detail=True, methods=["post"], url_path="approve")
    def approve(self, request, pk=None):
        if not can_manage(request.user, "returns"):
            return Response(
                {"detail": _("Only admins can approve return requests.")},
                status=status.HTTP_403_FORBIDDEN,
            )

        return_request = self.get_object()

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            return_request = approve_return_request(
                return_request=return_request,
                user=request.user,
                note=serializer.validated_data.get("note", ""),
                approved_amount=serializer.validated_data.get("approved_amount"),
            )
        except DjangoValidationError as exc:
            return Response(
                {"detail": exc.messages if hasattr(exc, "messages") else str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return self._detail_response(return_request)

    @action(detail=True, methods=["post"], url_path="reject")
    def reject(self, request, pk=None):
        if not can_manage(request.user, "returns"):
            return Response(
                {"detail": _("Only admins can reject return requests.")},
                status=status.HTTP_403_FORBIDDEN,
            )

        return_request = self.get_object()

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            return_request = reject_return_request(
                return_request=return_request,
                user=request.user,
                note=serializer.validated_data.get("note", ""),
            )
        except DjangoValidationError as exc:
            return Response(
                {"detail": exc.messages if hasattr(exc, "messages") else str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return self._detail_response(return_request)

    @action(detail=True, methods=["post"], url_path="mark-received")
    def mark_received(self, request, pk=None):
        if not can_manage(request.user, "returns"):
            return Response(
                {"detail": _("Only admins can mark return requests as received.")},
                status=status.HTTP_403_FORBIDDEN,
            )

        return_request = self.get_object()

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            return_request = mark_return_item_received(
                return_request=return_request,
                user=request.user,
                note=serializer.validated_data.get("note", ""),
            )
        except DjangoValidationError as exc:
            return Response(
                {"detail": exc.messages if hasattr(exc, "messages") else str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return self._detail_response(return_request)

    @action(detail=True, methods=["post"], url_path="mark-refunded")
    def mark_refunded(self, request, pk=None):
        if not can_manage(request.user, "returns"):
            return Response(
                {"detail": _("Only admins can mark return requests as refunded.")},
                status=status.HTTP_403_FORBIDDEN,
            )

        return_request = self.get_object()

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            return_request = mark_return_refunded(
                return_request=return_request,
                user=request.user,
                note=serializer.validated_data.get("note", ""),
            )
        except DjangoValidationError as exc:
            return Response(
                {"detail": exc.messages if hasattr(exc, "messages") else str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return self._detail_response(return_request)
