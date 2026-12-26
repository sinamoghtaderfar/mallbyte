"""Analytics report services (ARCH-013: split by report family).

The public interface is unchanged: import from ``apps.analytics.services``.
"""
from apps.analytics.services.alerts import (  # noqa: F401
    get_analytics_alerts,
    get_stock_alert_items,
)
from apps.analytics.services.breakdowns import (  # noqa: F401
    get_analytics_breakdown,
    get_order_status_breakdown,
    get_payment_provider_breakdown,
    get_return_reason_breakdown,
    get_revenue_by_category_breakdown,
    get_review_status_breakdown,
    get_support_category_breakdown,
    get_top_selling_products_breakdown,
)
from apps.analytics.services.common import (  # noqa: F401
    filter_by_date_range,
    get_date_range,
    get_previous_date_range,
    get_scheduled_report_date_range,
    money,
    number,
    percent_change,
    values_count,
)
from apps.analytics.services.exports import (  # noqa: F401
    build_csv_export_data,
    build_orders_export,
    build_payments_export,
    build_products_export,
    build_returns_export,
    build_reviews_export,
    build_sales_export,
    build_support_export,
    safe_csv_value,
)
from apps.analytics.services.summaries import (  # noqa: F401
    get_content_summary,
    get_customer_summary,
    get_dashboard_analytics,
    get_order_summary,
    get_payment_summary,
    get_product_inventory_summary,
    get_return_summary,
    get_review_summary,
    get_sales_summary,
    get_support_summary,
    get_trend_summary,
)
from apps.analytics.services.timeseries import (  # noqa: F401
    get_analytics_timeseries,
    get_date_points,
)

__all__ = [
    "money",
    "number",
    "percent_change",
    "get_date_range",
    "get_scheduled_report_date_range",
    "get_previous_date_range",
    "filter_by_date_range",
    "values_count",
    "get_sales_summary",
    "get_order_summary",
    "get_payment_summary",
    "get_product_inventory_summary",
    "get_customer_summary",
    "get_review_summary",
    "get_support_summary",
    "get_return_summary",
    "get_content_summary",
    "get_trend_summary",
    "get_dashboard_analytics",
    "get_date_points",
    "get_analytics_timeseries",
    "get_order_status_breakdown",
    "get_payment_provider_breakdown",
    "get_revenue_by_category_breakdown",
    "get_top_selling_products_breakdown",
    "get_review_status_breakdown",
    "get_support_category_breakdown",
    "get_return_reason_breakdown",
    "get_analytics_breakdown",
    "get_stock_alert_items",
    "get_analytics_alerts",
    "safe_csv_value",
    "build_csv_export_data",
    "build_sales_export",
    "build_orders_export",
    "build_payments_export",
    "build_products_export",
    "build_support_export",
    "build_returns_export",
    "build_reviews_export",
]
