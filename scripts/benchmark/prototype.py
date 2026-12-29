"""Read-only prototypes of proposed corrections, compared with the current code on equal results.

    prototype.py [--match text]

A prototype estimates an effect and proves that the same rows and totals can be read another way.
It is not an implementation: nothing in the application imports this file. Run it with
PGOPTIONS="-c jit=off" as well to separate compilation from execution.
"""

import argparse
import json
import os
import statistics
import time
from datetime import timedelta
from decimal import Decimal

import django

django.setup()

from django.db import connection, connections  # noqa: E402
from django.db.models import Count, Exists, F, IntegerField, OuterRef, Subquery, Sum  # noqa: E402
from django.db.models.functions import Coalesce  # noqa: E402
from django.test import RequestFactory  # noqa: E402
from django.utils import timezone  # noqa: E402

from apps.analytics.seller_services import get_seller_analytics  # noqa: E402
from apps.inventory.models import Stock  # noqa: E402
from apps.localization.search import SearchFold, fold_search_text  # noqa: E402
from apps.orders.models import Order, OrderItem  # noqa: E402
from apps.payments.models import Payment  # noqa: E402
from apps.products.models import Product  # noqa: E402
from apps.products.querysets import catalog_queryset  # noqa: E402
from apps.products.views import ProductViewSet  # noqa: E402
from apps.settlements.models import ConfirmedRefund, ItemAllocation, RefundAllocation  # noqa: E402
from apps.settlements.refund_evidence import valid_confirmed_refunds, valid_refund_ids  # noqa: E402

OUT = os.environ.get("BENCH_OUT", "/out")
DATABASE = connection.settings_dict["NAME"]
MONEY = Decimal("0.01")
VISIBLE = Product.objects.filter(status="approved", is_active=True)


def tokens():
    with open(f"{OUT}/tokens-{DATABASE}.json") as handle:
        return json.load(handle)


def catalog_current():
    rows = catalog_queryset(VISIBLE)
    return rows.count(), [(p.pk, p._catalog_stock, p._catalog_reserved, p._catalog_available) for p in rows[:20]]


def catalog_page_first():
    """The same page and stock figures, aggregated for the twenty rows that are shown."""
    def total(expression, **conditions):
        rows = Stock.objects.filter(product_id=OuterRef("pk"), **conditions).order_by().values("product_id").annotate(total=Sum(expression)).values("total")
        return Coalesce(Subquery(rows, output_field=IntegerField()), 0)

    rows = VISIBLE.select_related("brand", "category").annotate(
        _catalog_stock=total("quantity"), _catalog_reserved=total("reserved_quantity"),
        _catalog_available=total(F("quantity") - F("reserved_quantity"), warehouse__is_active=True),
    ).order_by("-created_at", "-pk")
    return VISIBLE.count(), [(p.pk, p._catalog_stock, p._catalog_reserved, p._catalog_available) for p in rows[:20]]


def search_current(term):
    """Count and first page of the storefront list, through the view's own query construction."""
    view = ProductViewSet()
    view.action_map, view.kwargs, view.format_kwarg = {"get": "list"}, {}, None
    view.request = view.initialize_request(RequestFactory().get("/api/products/products/", {"search": term}, headers={"host": "127.0.0.1"}))
    rows = view.filter_queryset(view.get_queryset())
    return rows.count(), [(p.pk, p._catalog_available) for p in rows[:20]]


def store_folded_text():
    """Temporary tables that hold what generated columns would hold. They end with this session."""
    def fold(column):
        sql, params = Product.objects.annotate(_f=SearchFold(column)).values("_f").order_by().query.sql_with_params()
        return connection.cursor().mogrify(sql[len("SELECT "):sql.index(" AS ")], params).decode().replace('"products_product".', "")

    name, sku = fold("name"), fold("sku")
    with connection.cursor() as cursor:
        cursor.execute("SET default_transaction_read_only = off")
        cursor.execute(f"""CREATE TEMP TABLE folded_product AS SELECT id, created_at, brand_id, {name} AS name_folded, {sku} AS sku_folded, description_folded,
            setweight(to_tsvector('simple', {name}), 'A') || setweight(to_tsvector('simple', {sku}), 'A') AS words FROM products_product WHERE status = 'approved' AND is_active""")
        cursor.execute(f"CREATE TEMP TABLE folded_brand AS SELECT id, {name} AS name_folded, setweight(to_tsvector('simple', {name}), 'B') AS words FROM products_brand")
        cursor.execute(f"""CREATE TEMP TABLE folded_translation AS SELECT product_id, language, {name} AS name_folded, description_folded,
            setweight(to_tsvector('simple', {name}), 'A') AS words FROM products_producttranslation WHERE status = 'published'""")
        cursor.execute("CREATE UNIQUE INDEX ON folded_product (id)")
        cursor.execute("CREATE UNIQUE INDEX ON folded_translation (product_id, language)")
        for table, column in (("folded_product", "name_folded"), ("folded_product", "sku_folded"), ("folded_product", "description_folded"), ("folded_brand", "name_folded"),
                              ("folded_translation", "name_folded"), ("folded_translation", "description_folded")):
            cursor.execute(f"CREATE INDEX ON {table} USING gin ({column} gin_trgm_ops)")
        cursor.execute("ANALYZE folded_product, folded_brand, folded_translation")
        cursor.execute("SET default_transaction_read_only = on")


def search_stored(term):
    """The same matches and ranking read from stored folded text, then the stock of the page only."""
    folded = fold_search_text(term)
    with connection.cursor() as cursor:
        cursor.execute("""WITH matched AS MATERIALIZED (
              SELECT id FROM folded_product WHERE name_folded LIKE %(like)s OR sku_folded LIKE %(like)s OR description_folded LIKE %(like)s
              UNION SELECT p.id FROM folded_product p JOIN folded_brand b ON b.id = p.brand_id WHERE b.name_folded LIKE %(like)s
              UNION SELECT product_id FROM folded_translation WHERE name_folded LIKE %(like)s OR description_folded LIKE %(like)s)
            SELECT p.id, count(*) OVER () FROM matched JOIN folded_product p USING (id) LEFT JOIN folded_brand b ON b.id = p.brand_id
              LEFT JOIN folded_translation t ON t.product_id = p.id AND t.language = 'en', websearch_to_tsquery('simple', %(term)s) q
            ORDER BY ts_rank(p.words || coalesce(b.words, ''), q) + coalesce(ts_rank(t.words, q), 0) DESC, p.created_at DESC, p.id DESC LIMIT 20""",
                       {"like": f"%{folded}%", "term": folded})
        page = cursor.fetchall()
    rows = {p.pk: p for p in catalog_queryset(Product.objects.filter(pk__in=[pk for pk, _ in page]))}
    return page[0][1] if page else 0, [(pk, rows[pk]._catalog_available) for pk, _ in page]


def one_sku():
    return Product.objects.values_list("sku", flat=True).get(pk=tokens()["products"][7])


def seller_current():
    result = get_seller_analytics(seller_id=tokens()["deep_seller"]["id"], period="year")
    return [(row["currency"], row["gross_merchandise_value"], row["discount_amount"], row["refunded_merchandise_value"], row["units_sold"]) for row in result["currencies"]]


def seller_in_sql():
    """The dashboard totals of the snapshot path as two grouped queries."""
    seller, start = tokens()["deep_seller"]["id"], get_window()
    captured = Payment.objects.filter(order_id=OuterRef("order_item__order_id"), status__in=("success", "refunded"), paid_at__isnull=False).order_by("paid_at", "pk")
    sales = ItemAllocation.objects.filter(seller_id=seller).annotate(captured_at=Subquery(captured.values("paid_at")[:1])).filter(
        captured_at__gte=start.start_at, captured_at__lt=start.end_exclusive_at,
    ).values("currency").annotate(gross_total=Sum("gross"), discount_total=Sum("discount"), units=Sum("quantity")).order_by("currency")
    refunds = dict(RefundAllocation.objects.filter(
        allocation__seller_id=seller, refund__confirmed_at__gte=start.start_at, refund__confirmed_at__lt=start.end_exclusive_at,
    ).values_list("allocation__currency").annotate(Sum("customer_merchandise")))
    return [(row["currency"], str(row["gross_total"].quantize(MONEY)), str(row["discount_total"].quantize(MONEY)), str((refunds.get(row["currency"]) or MONEY * 0).quantize(MONEY)), row["units"]) for row in sales]


def get_window():
    from apps.analytics.financial import get_financial_window

    return get_financial_window(period="year", start_date=None, end_date=None)


def orders_current(**scope):
    rows = Order.objects.select_related("user").annotate(_items_count=Count("items")).filter(**scope)
    return [(order.pk, order._items_count) for order in rows[:20]]


def orders_ordered(**scope):
    """Newest first, as the model declares, with the item count read for the page only."""
    items = OrderItem.objects.filter(order_id=OuterRef("pk")).order_by().values("order_id").annotate(n=Count("pk")).values("n")
    rows = Order.objects.select_related("user").annotate(_items_count=Coalesce(Subquery(items, output_field=IntegerField()), 0)).filter(**scope)
    return [(order.pk, order._items_count) for order in rows.order_by("-created_at", "-pk")[:20]]


def orders_sorted_aggregate():
    """The obvious one-line fix, for comparison: order the existing grouped query."""
    rows = Order.objects.select_related("user").annotate(_items_count=Count("items")).order_by("-created_at", "-pk")
    return [(order.pk, order._items_count) for order in rows[:20]]


def deep_customer():
    return {"user_id": tokens()["deep_customer"]["id"]}


def last_page(rows):
    start = Order.objects.count() - 40
    return rows[start : start + 20]


def orders_deep_grouped():
    rows = Order.objects.select_related("user").annotate(_items_count=Count("items")).order_by("-created_at", "-pk")
    return rows.count(), [(order.pk, order._items_count) for order in last_page(rows)]


def orders_deep_subquery():
    items = OrderItem.objects.filter(order_id=OuterRef("pk")).order_by().values("order_id").annotate(n=Count("pk")).values("n")
    rows = Order.objects.select_related("user").annotate(_items_count=Coalesce(Subquery(items, output_field=IntegerField()), 0)).order_by("-created_at", "-pk")
    return rows.count(), [(order.pk, order._items_count) for order in last_page(rows)]


def orders_deep_page_first():
    """The page first, then one statement that counts the lines of its twenty orders."""
    rows = Order.objects.select_related("user").order_by("-created_at", "-pk")
    page = list(last_page(rows))
    lines = dict(OrderItem.objects.filter(order__in=page).order_by().values_list("order_id").annotate(n=Count("pk")))
    return rows.count(), [(order.pk, lines.get(order.pk, 0)) for order in page]


def seller_orders(rows):
    rows = rows.select_related("user").order_by("-created_at", "-pk")
    return rows.count(), [order.pk for order in rows[:20]]


def seller_orders_distinct():
    return seller_orders(Order.objects.filter(items__product__seller=tokens()["deep_seller"]["id"]).distinct())


def seller_orders_exists():
    lines = OrderItem.objects.filter(order_id=OuterRef("pk"), product__seller=tokens()["deep_seller"]["id"])
    return seller_orders(Order.objects.filter(Exists(lines)))


def unallocated_distinct():
    return Order.objects.filter(payment_status=Order.PaymentStatusChoices.PAID, items__financial_allocation__isnull=True).distinct().count()


def unallocated_exists():
    return Order.objects.filter(Exists(OrderItem.objects.filter(order_id=OuterRef("pk"), financial_allocation__isnull=True)), payment_status=Order.PaymentStatusChoices.PAID).count()


def refunds_current():
    """Three reads of the classification, as one cash-flow window and its diagnostics make them."""
    since = timezone.now() - timedelta(days=30)
    window = valid_confirmed_refunds(ConfirmedRefund.objects.filter(confirmed_at__gte=since)).aggregate(total=Sum("amount"), events=Count("pk"))
    everything = valid_confirmed_refunds().aggregate(total=Sum("amount"), events=Count("pk"))
    payments = Payment.objects.filter(settlement_refunds__in=valid_refund_ids()).aggregate(paid=Count("pk", distinct=True))
    return [window["total"], window["events"], everything["total"], everything["events"], payments["paid"]]


def refunds_once():
    """Classify once per request and reuse the valid ids."""
    since = timezone.now() - timedelta(days=30)
    ids = list(valid_refund_ids().values_list("pk", flat=True))
    rows = ConfirmedRefund.objects.filter(pk__in=ids)
    window = rows.filter(confirmed_at__gte=since).aggregate(total=Sum("amount"), events=Count("pk"))
    everything = rows.aggregate(total=Sum("amount"), events=Count("pk"))
    payments = Payment.objects.filter(settlement_refunds__in=ids).aggregate(paid=Count("pk", distinct=True))
    return [window["total"], window["events"], everything["total"], everything["events"], payments["paid"]]


def refund_compile():
    """Python time to build the classification query, without running it."""
    valid_refund_ids().query.sql_with_params()
    return None


CASES = [
    ("catalog first page", catalog_current, catalog_page_first),
    ("search, common word", lambda: search_current("print"), lambda: search_stored("print")),
    ("search, one product", lambda: search_current(one_sku()), lambda: search_stored(one_sku())),
    ("search, two letters", lambda: search_current("zq"), lambda: search_stored("zq")),
    ("seller analytics, year", seller_current, seller_in_sql),
    # These two differ on purpose: the current list has no order at all (docs/performance/FINDINGS_REGISTER.md).
    ("order list, customer", lambda: orders_current(**deep_customer()), lambda: orders_ordered(**deep_customer())),
    ("order list, staff", orders_current, orders_ordered),
    ("order list, staff, sorted aggregate", orders_sorted_aggregate, orders_ordered),
    ("order list, staff, last page", orders_deep_grouped, orders_deep_page_first),
    ("order list, staff, last page, lines counted in a subquery", orders_deep_subquery, orders_deep_page_first),
    ("seller order list, large seller", seller_orders_distinct, seller_orders_exists),
    ("readiness, paid orders without allocation", unallocated_distinct, unallocated_exists),
    ("refund evidence, three reads", refunds_current, refunds_once),
    ("refund evidence, query construction", refund_compile, None),
]


def measure(action, repetitions=5):
    action()
    times, cpu, result = [], [], None
    for _ in range(repetitions):
        started, spent = time.perf_counter(), time.process_time()
        result = action()
        times.append((time.perf_counter() - started) * 1000)
        cpu.append((time.process_time() - spent) * 1000)
        if sum(times) > 8000 and len(times) >= 2:
            break
    return result, {"median_ms": round(statistics.median(times), 1), "max_ms": round(max(times), 1), "python_cpu_ms": round(statistics.median(cpu), 1), "runs": len(times)}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--match", default="")
    parser.add_argument("--label", default="")
    options = parser.parse_args()
    with connections["default"].cursor() as cursor:
        cursor.execute("SET default_transaction_read_only = on")
        cursor.execute("SHOW jit")
        jit = cursor.fetchone()[0]
    if options.match in "search, common word, one product, two letters":
        store_folded_text()
    report = {"database": DATABASE, "jit": jit, "cases": {}}
    for name, current, prototype in CASES:
        if options.match not in name:
            continue
        before, cost = measure(current)
        row = {"current": cost}
        if prototype:
            after, cost = measure(prototype)
            row["prototype"], row["same_result"] = cost, before == after
            if before != after:
                row["difference"] = {"current": str(before)[:300], "prototype": str(after)[:300]}
        report["cases"][name] = row
        print(name, json.dumps(row), flush=True)
    with open(f"{OUT}/prototype-{DATABASE}{'-' + options.label if options.label else ''}.json", "w") as handle:
        json.dump(report, handle, indent=1)


if __name__ == "__main__":
    main()
