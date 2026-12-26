# apps/orders/views.py

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from django.utils.translation import gettext as _
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.mfa_authentication import MFAGuardedJWTAuthentication
from apps.orders import querysets
from apps.orders.fulfillment_workflows import update_order_status_by_staff, update_seller_fulfillment
from apps.orders.models import (
    Cart,
    CartItem,
    Order,
    OrderItem,
    SellerOrderFulfillment,
)
from apps.orders.serializers import (
    AddToCartSerializer,
    CartSerializer,
    CheckoutSerializer,
    OrderDetailSerializer,
    OrderListFilterSerializer,
    OrderListSerializer,
    OrderStatusUpdateSerializer,
    SellerOrderDetailSerializer,
    SellerOrderListSerializer,
    SellerOrderStatusUpdateSerializer,
    UpdateCartItemSerializer,
)
from apps.rbac.commerce import CanManageOrders, can_manage, can_view_all

# ============================================================
# Cart ViewSet
# ============================================================


class CartViewSet(viewsets.GenericViewSet):
    """
    Cart API for the logged-in user.

    Main endpoints:
    - GET    /api/orders/cart/
    - POST   /api/orders/cart/add/
    - PATCH  /api/orders/cart/items/{item_id}/
    - DELETE /api/orders/cart/items/{item_id}/
    - DELETE /api/orders/cart/clear/
    """

    permission_classes = [IsAuthenticated]

    def get_cart(self):
        """
        Get or create cart for current user.
        """
        cart, created = Cart.objects.get_or_create(user=self.request.user)
        return cart

    def list(self, request):
        """
        Show current user's cart.

        Endpoint:
        GET /api/orders/cart/
        """
        cart = self.get_cart()
        serializer = CartSerializer(cart)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=False, methods=["post"], url_path="add")
    def add_item(self, request):
        """
        Add product to cart.

        If product already exists in cart:
        - increase quantity
        """
        serializer = AddToCartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        product = serializer.validated_data["product"]
        quantity = serializer.validated_data["quantity"]

        cart = self.get_cart()

        with transaction.atomic():
            cart = Cart.objects.select_for_update().get(pk=cart.pk)
            cart_item, created = CartItem.objects.get_or_create(
                cart=cart,
                product=product,
                defaults={
                    "quantity": quantity,
                    "unit_price": product.final_price,
                },
            )

            if not created:
                new_quantity = cart_item.quantity + quantity

                if product.available_stock < new_quantity:
                    return Response(
                        {"quantity": "Not enough available stock."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                cart_item.quantity = new_quantity
                cart_item.unit_price = product.final_price
                cart_item.save()

        response_serializer = CartSerializer(cart)
        return Response(response_serializer.data, status=status.HTTP_200_OK)

    @action(
        detail=False,
        methods=["patch", "delete"],
        url_path=r"items/(?P<item_id>[^/.]+)",
    )
    def item_detail(self, request, item_id=None):
        """
        Update or remove one cart item.

        PATCH:
        /api/orders/cart/items/{item_id}/

        DELETE:
        /api/orders/cart/items/{item_id}/
        """
        cart = self.get_cart()
        with transaction.atomic():
            cart = Cart.objects.select_for_update().get(pk=cart.pk)
            return self._mutate_item(request, cart, item_id)

    def _mutate_item(self, request, cart, item_id):
        cart_item = get_object_or_404(CartItem, id=item_id, cart=cart)

        if request.method == "PATCH":
            serializer = UpdateCartItemSerializer(
                data=request.data,
                context={"cart_item": cart_item},
            )
            serializer.is_valid(raise_exception=True)

            cart_item.quantity = serializer.validated_data["quantity"]
            cart_item.unit_price = cart_item.product.final_price
            cart_item.save()

            response_serializer = CartSerializer(cart)
            return Response(response_serializer.data, status=status.HTTP_200_OK)

        if request.method == "DELETE":
            cart_item.delete()

        response_serializer = CartSerializer(cart)
        return Response(response_serializer.data, status=status.HTTP_200_OK)

    @action(detail=False, methods=["delete"], url_path="clear")
    def clear_cart(self, request):
        """
        Remove all items from cart.
        """
        cart = self.get_cart()
        with transaction.atomic():
            cart = Cart.objects.select_for_update().get(pk=cart.pk)
            cart.clear()

        return Response(
            {"message": _("Cart cleared successfully.")},
            status=status.HTTP_200_OK,
        )


# ============================================================
# Order ViewSet
# ============================================================


class CheckoutAuthentication(MFAGuardedJWTAuthentication):
    """Checkout writes the locked cart and order, never the buyer's account."""

    def lock_user(self, pk):
        # Shared with seller eligibility reads in the opposite checkout. Keep
        # MFA, auth_version and account state checks on the locked row.
        self.shared_user_lock = True
        return super().lock_user(pk)


class OrderViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Order API.

    Users can:
    - list their own orders
    - retrieve their own order details
    - checkout from cart
    - cancel their own pending order

    Admins can:
    - see all orders
    - update order status
    """

    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        """
        Normal users see only their own orders.
        Explicit commerce readers/managers can see all orders.
        """
        user = self.request.user

        queryset = Order.objects.all()
        if self.action == "list":
            filters = OrderListFilterSerializer(data=self.request.query_params.dict())
            filters.is_valid(raise_exception=True)
            queryset = queryset.filter(**filters.validated_data)
            queryset = queryset.order_by("-created_at", "-pk")
        else:
            queryset = queryset.select_related("user").prefetch_related(
                "status_history__changed_by",
            )

        allowed = can_manage(user, "orders") if self.action in {"cancel", "update_status"} else can_view_all(user, "orders")
        if allowed:
            return queryset.all()

        return queryset.filter(user=user)

    def paginate_queryset(self, queryset):
        page = super().paginate_queryset(queryset)
        if self.action == "list" and page:
            querysets.load_item_counts(page)
        return page

    def get_serializer_class(self):
        """
        Use small serializer for list.
        Use detailed serializer for retrieve.
        """
        if self.action == "list":
            return OrderListSerializer

        if self.action == "checkout":
            return CheckoutSerializer

        if self.action == "seller_orders":
            return SellerOrderListSerializer

        if self.action == "seller_detail":
            return SellerOrderDetailSerializer

        if self.action == "seller_status":
            return SellerOrderStatusUpdateSerializer

        if self.action == "update_status":
            return OrderStatusUpdateSerializer

        return OrderDetailSerializer

    def _require_seller(self, user):
        """
        Ensure current user is a seller.
        """
        if not getattr(user, "is_seller", False):
            raise PermissionDenied(_("Only sellers can access seller orders."))

    def _get_seller_queryset(self, user):
        """
        Orders that contain at least one product owned by this seller.
        """
        self._require_seller(user)

        return (
            Order.objects.select_related("user")
            .prefetch_related(
                Prefetch(
                    "items",
                    queryset=OrderItem.objects.filter(product__seller=user).select_related("product"),
                    to_attr="seller_visible_items",
                ),
                Prefetch(
                    "seller_fulfillments",
                    queryset=SellerOrderFulfillment.objects.filter(seller=user),
                    to_attr="seller_visible_fulfillments",
                ),
                "status_history__changed_by",
            )
            .filter(items__product__seller=user)
            .distinct()
        )

    def _get_seller_order_or_404(self, user, pk):
        """
        Retrieve one seller-visible order.
        """
        return get_object_or_404(self._get_seller_queryset(user), pk=pk)

    @action(detail=False, methods=["post"], url_path="checkout", authentication_classes=[CheckoutAuthentication])
    def checkout(self, request):
        """
        Create order from current user's cart.

        Checkout will:
        - create Order
        - create OrderItems
        - reserve stock
        - clear cart
        """
        serializer = CheckoutSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)

        order = serializer.save()

        response_serializer = OrderDetailSerializer(order, context=self.get_serializer_context())
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        """
        Cancel order.

        User can cancel only own pending_payment order.
        Admin can cancel allowed orders.
        """
        order = self.get_object()

        if not can_manage(request.user, "orders"):
            if order.user != request.user:
                return Response(
                    {"detail": _("You cannot cancel this order.")},
                    status=status.HTTP_403_FORBIDDEN,
                )

            if order.status != Order.StatusChoices.PENDING_PAYMENT:
                return Response(
                    {"detail": _("Only pending payment orders can be cancelled.")},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        try:
            order.cancel(user=request.user)
        except DjangoValidationError as exc:
            return Response(
                {"detail": exc.messages if hasattr(exc, "messages") else str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        order.refresh_from_db()
        response_serializer = OrderDetailSerializer(order, context=self.get_serializer_context())
        return Response(response_serializer.data, status=status.HTTP_200_OK)

    @action(detail=False, methods=["get"], url_path="seller")
    def seller_orders(self, request):
        """
        List orders that contain this seller's products.

        Endpoint:
        GET /api/orders/orders/seller/
        """
        orders = self._get_seller_queryset(request.user).order_by("-created_at", "-pk")

        page = self.paginate_queryset(orders)
        serializer = SellerOrderListSerializer(
            page if page is not None else orders,
            many=True,
            context={"request": request},
        )
        if page is not None:
            return self.get_paginated_response(serializer.data)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["get"], url_path="seller-detail")
    def seller_detail(self, request, pk=None):
        """
        Show one seller-visible order.

        Endpoint:
        GET /api/orders/orders/{id}/seller-detail/
        """
        order = self._get_seller_order_or_404(request.user, pk)

        serializer = SellerOrderDetailSerializer(
            order,
            context={"request": request},
        )
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(
        detail=True,
        methods=["post"],
        url_path="seller-status",
    )
    def seller_status(self, request, pk=None):
        """Update only the authenticated seller's fulfillment state."""
        visible_order = self._get_seller_order_or_404(request.user, pk)
        order = update_seller_fulfillment(order_id=visible_order.pk, seller=request.user, data=request.data)

        # Shipping remains responsible for aggregate shipped/delivered states.
        response_serializer = SellerOrderDetailSerializer(
            order,
            context={"request": request},
        )
        return Response(
            response_serializer.data,
            status=status.HTTP_200_OK,
        )

    @action(
        detail=True,
        methods=["post"],
        url_path="update-status",
        permission_classes=[IsAuthenticated, CanManageOrders],
    )
    def update_status(self, request, pk=None):
        """Move an already-paid order to processing as an administrator."""
        visible_order = self.get_object()
        order = update_order_status_by_staff(order_id=visible_order.pk, actor=request.user, data=request.data)

        response_serializer = OrderDetailSerializer(order, context=self.get_serializer_context())
        return Response(
            response_serializer.data,
            status=status.HTTP_200_OK,
        )
