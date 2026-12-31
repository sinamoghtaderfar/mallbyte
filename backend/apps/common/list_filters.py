from rest_framework import filters, serializers


class StableOrderingFilter(filters.OrderingFilter):
    """Make page boundaries deterministic even when the requested sort has ties."""

    def get_ordering(self, request, queryset, view):
        return [*(super().get_ordering(request, queryset, view) or []), "pk"]


class OrderScope(serializers.Serializer):
    order = serializers.IntegerField(min_value=1, max_value=2**63 - 1)


def order_filter(request):
    if "order" not in request.query_params:
        return None
    scope = OrderScope(data=request.query_params)
    scope.is_valid(raise_exception=True)
    return scope.validated_data.get("order")
