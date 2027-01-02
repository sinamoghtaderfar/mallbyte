from django.db.models import Count

from .models import OrderItem


def load_item_counts(orders):
    """Count lines for one authorized page, including zero for orders without lines."""
    counts = dict(
        OrderItem.objects.filter(order_id__in=[order.pk for order in orders])
        .order_by()
        .values_list("order_id")
        .annotate(total=Count("pk"))
    )
    for order in orders:
        order._items_count = counts.get(order.pk, 0)
