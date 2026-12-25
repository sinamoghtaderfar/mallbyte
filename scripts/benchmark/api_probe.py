"""Cost of single API requests: queries, database time, Python time and size.

Runs in the tools container with the production settings and the full middleware stack, one
request at a time, so results describe the cost of a request and not capacity. HTTP, Gunicorn
and nginx are not included; scripts/benchmark/load.py covers those.

    api_probe.py [--group storefront] [--match text] [--plans] [--isolate]
    api_probe.py --jit-pairs 10     alternate both JIT settings, for every request below one second
    api_probe.py --serialization    time serializers and the JSON renderer, for the same requests
"""

import argparse
import json
import os
import re
import statistics
import subprocess
import sys
import time
from collections import Counter

import django

django.setup()

from django.db import connection  # noqa: E402
from django.test import Client  # noqa: E402
from rest_framework.renderers import JSONRenderer  # noqa: E402
from rest_framework.serializers import BaseSerializer  # noqa: E402

OUT = os.environ.get("BENCH_OUT", "/out")
DATABASE = connection.settings_dict["NAME"]
BUDGET_SECONDS = 1.5  # Per case: up to 15 repetitions of fast requests, at least three of slower ones.
MAX_REPETITIONS = 15
SLOW_MS = 5_000  # One warm-up and one sample are enough to show a request this slow.


def tokens():
    with open(f"{OUT}/tokens-{DATABASE}.json") as handle:
        return json.load(handle)


def one(sql, params=None):
    with connection.cursor() as cursor:
        cursor.execute(sql, params)
        return cursor.fetchone()[0]


def cases(t):
    """(group, name, actor, path). Actors: None is anonymous."""
    visible = "status = 'approved' AND is_active"
    total = one(f"SELECT count(*) FROM products_product WHERE {visible}")
    last_page = max(1, (total + 19) // 20)
    product = t["products"][7]
    category = t["categories"][0]
    parent = one("SELECT parent_id FROM products_category WHERE id = %s", [category])
    narrow = one("SELECT sku FROM products_product WHERE id = %s", [product])
    product_with_reviews = one(f"SELECT id FROM products_product WHERE {visible} ORDER BY reviews_count DESC, id LIMIT 1")
    deep_order = one("SELECT max(id) FROM orders_order WHERE user_id = %s", [t["deep_customer"]["id"]])
    seller_order = one("SELECT max(order_id) FROM orders_sellerorderfulfillment WHERE seller_id = %s", [t["deep_seller"]["id"]])
    orders = one("SELECT count(*) FROM orders_order")
    p, o = "/api/products/products/", "/api/orders/orders/"
    return [
        ("storefront", "homepage content", None, "/api/content/homepage/"),
        ("storefront", "category tree", None, "/api/products/categories/"),
        ("storefront", "categories (flat)", None, "/api/products/categories/?flat=true"),
        ("storefront", "catalog, first page", None, p),
        ("storefront", "catalog, last page", None, f"{p}?page={last_page}"),
        ("storefront", "catalog, 100 per page", None, f"{p}?page_size=100"),
        ("storefront", "catalog, Persian", None, f"{p}?lang=fa"),
        ("storefront", "catalog, parent category", None, f"{p}?category={parent}"),
        ("storefront", "catalog, price range by price", None, f"{p}?min_price=300000&max_price=900000&ordering=price"),
        ("storefront", "catalog, in stock", None, f"{p}?in_stock=true"),
        ("storefront", "search, common word", None, f"{p}?search=print"),
        ("storefront", "search, one product", None, f"{p}?search={narrow}"),
        ("storefront", "search, no match", None, f"{p}?search=zzqxjk"),
        ("storefront", "search, two letters", None, f"{p}?search=zq"),
        ("storefront", "home, featured products", None, f"{p}?is_featured=true&page_size=8"),
        ("storefront", "home, newest products", None, f"{p}?ordering=-created_at&page_size=8"),
        ("storefront", "home, discounted products", None, f"{p}?has_discount=true&page_size=4"),
        ("storefront", "featured products", None, f"{p}featured/"),
        ("storefront", "product detail", None, f"{p}{product}/"),
        ("storefront", "related products", None, f"{p}{product}/related/"),
        ("storefront", "product reviews", None, f"/api/reviews/product-reviews/?product={product_with_reviews}"),
        ("storefront", "review summary", None, f"/api/reviews/product-reviews/summary/?product={product_with_reviews}"),
        ("storefront", "brands", None, "/api/products/brands/"),
        # The same public list as above, to show what a customer's or an administrator's token adds.
        ("customer", "brands, signed in", "customer", "/api/products/brands/"),
        ("admin", "brands, signed in with MFA", "admin", "/api/products/brands/"),
        ("customer", "profile", "customer", "/api/auth/profile/"),
        ("customer", "my permissions", "customer", "/api/rbac/my-permissions/"),
        ("customer", "cart", "customer", "/api/orders/cart/"),
        ("customer", "orders", "customer", o),
        ("customer", "orders (500 orders)", "deep_customer", o),
        ("customer", "order detail", "deep_customer", f"{o}{deep_order}/"),
        ("customer", "payments (500 orders)", "deep_customer", "/api/payments/payments/"),
        ("customer", "shipments (500 orders)", "deep_customer", "/api/shipping/shipments/"),
        ("customer", "notifications (500 orders)", "deep_customer", "/api/notifications/"),
        ("customer", "unread count (500 orders)", "deep_customer", "/api/notifications/unread-count/"),
        ("customer", "returns", "deep_customer", "/api/returns/requests/"),
        ("customer", "wishlist", "customer", "/api/products/wishlist/"),
        ("customer", "recently viewed", "customer", "/api/products/recently-viewed/"),
        ("seller", "seller orders, typical", "seller", f"{o}seller/"),
        ("seller", "seller orders, large", "deep_seller", f"{o}seller/"),
        ("seller", "seller order detail", "deep_seller", f"{o}{seller_order}/seller-detail/"),
        ("seller", "seller products, large", "deep_seller", f"{p}my_products/"),
        ("seller", "seller summary, large", "deep_seller", "/api/auth/seller/dashboard/"),
        ("seller", "analytics month, typical", "seller", "/api/analytics/seller/dashboard/?period=month"),
        ("seller", "analytics month, large", "deep_seller", "/api/analytics/seller/dashboard/?period=month"),
        ("seller", "analytics year, large", "deep_seller", "/api/analytics/seller/dashboard/?period=year"),
        ("seller", "analytics series year, large", "deep_seller", "/api/analytics/seller/timeseries/?period=year"),
        ("seller", "analytics products year, large", "deep_seller", "/api/analytics/seller/products/?period=year"),
        ("seller", "statement, large", "deep_seller", "/api/settlements/seller/statement/"),
        ("seller", "payout eligibility, large", "deep_seller", "/api/settlements/seller/payout-eligibility/?currency=IRR"),
        ("seller", "seller returns, large", "deep_seller", "/api/returns/requests/seller/"),
        ("admin", "platform dashboard, month", "admin", "/api/analytics/dashboard/?period=month"),
        ("admin", "platform dashboard, all time", "admin", "/api/analytics/dashboard/?period=all"),
        ("admin", "platform dashboard, delegated role", "analyst", "/api/analytics/dashboard/?period=month"),
        ("admin", "platform series, month", "admin", "/api/analytics/timeseries/?period=month"),
        ("admin", "platform breakdown, month", "admin", "/api/analytics/breakdown/?period=month"),
        ("admin", "platform breakdown, year", "admin", "/api/analytics/breakdown/?period=year"),
        ("admin", "operational alerts", "admin", "/api/analytics/alerts/"),
        ("admin", "financial cash flow, month", "admin", "/api/analytics/financial/?period=month"),
        ("admin", "financial cash flow, all time", "admin", "/api/analytics/financial/?period=all"),
        ("admin", "settlement alerts", "admin", "/api/settlements/admin/alerts/"),
        ("admin", "settlement balances", "admin", "/api/settlements/admin/balances/"),
        ("admin", "settlement readiness", "admin", "/api/settlements/admin/readiness/"),
        ("admin", "reconciliation report", "admin", "/api/settlements/admin/reconciliation/"),
        ("admin", "all orders, first page", "admin", o),
        ("admin", "all orders, deep page", "admin", f"{o}?page={max(1, orders // 20 - 1)}"),
        ("admin", "all payments", "admin", "/api/payments/payments/"),
        ("admin", "eligible shipments", "admin", "/api/shipping/shipments/eligible-orders/"),
        ("admin", "sellers", "admin", "/api/auth/admin/sellers/"),
        ("admin", "console users", "admin", "/api/rbac/console/users/"),
        ("admin", "console users, search", "admin", "/api/rbac/console/users/?search=print-buyer-7"),
        ("admin", "console products", "admin", "/api/rbac/console/products/"),
        ("admin", "console overview", "admin", "/api/rbac/console/overview/"),
        ("admin", "stock rows", "admin", "/api/inventory/stocks/"),
        ("admin", "low stock", "admin", "/api/inventory/stocks/low-stock/"),
        ("admin", "stock movements", "admin", "/api/inventory/stock-movements/"),
        ("admin", "support tickets", "admin", "/api/support/tickets/"),
        ("admin", "support summary", "admin", "/api/support/tickets/summary/"),
        ("admin", "observability stats, 24 hours", "admin", "/api/observability/stats/?window=24h"),
        ("admin", "observability stats, 7 days", "admin", "/api/observability/stats/?window=7d"),
        ("admin", "observability health", "admin", "/api/observability/health/"),
        ("admin", "request logs", "admin", "/api/observability/request-logs/"),
        ("export", "orders CSV, month", "admin", "/api/analytics/export/?report=orders&period=month"),
        ("export", "orders CSV, all time", "admin", "/api/analytics/export/?report=orders&period=all"),
        ("export", "payments CSV, month", "admin", "/api/analytics/export/?report=payments&period=month"),
        ("export", "payments CSV, all time", "admin", "/api/analytics/export/?report=payments&period=all"),
        ("export", "products CSV", "admin", "/api/analytics/export/?report=products"),
        ("export", "catalog CSV", "admin", "/api/products/export/"),
    ]


LITERAL = re.compile(r"'(?:[^']|'')*'|\b\d+(?:\.\d+)?\b")


class Recorder:
    def __init__(self):
        self.statements = []

    def __call__(self, execute, sql, params, many, context):
        started = time.perf_counter()
        try:
            return execute(sql, params, many, context)
        finally:
            self.statements.append((str(sql), params, (time.perf_counter() - started) * 1000))


class SerializationClock:
    """Time from model instances to JSON text, without the statements that serializers run on the way."""

    def __init__(self):
        self.ms, self.running, self.recorder = 0.0, False, None

    def watch(self):
        BaseSerializer.data = property(self.timed(BaseSerializer.data.fget))
        JSONRenderer.render = self.timed(JSONRenderer.render)

    def timed(self, function):
        def call(*args, **kwargs):
            if self.running or not self.recorder:
                return function(*args, **kwargs)
            self.running, first, started = True, len(self.recorder.statements), time.perf_counter()
            try:
                return function(*args, **kwargs)
            finally:
                self.running = False
                self.ms += (time.perf_counter() - started) * 1000 - sum(ms for _s, _p, ms in self.recorder.statements[first:])
        return call


CLOCK = SerializationClock()


def peak_memory_kib():
    with open("/proc/self/status") as handle:
        return int(next(line for line in handle if line.startswith("VmHWM")).split()[1])


def request(client, headers, path):
    recorder = CLOCK.recorder = Recorder()
    CLOCK.ms = 0.0
    cpu, wall = time.process_time(), time.perf_counter()
    with connection.execute_wrapper(recorder):
        response = client.get(path, **headers)
        body = b"".join(response.streaming_content) if response.streaming else response.content
    return {
        "status": response.status_code,
        "total_ms": (time.perf_counter() - wall) * 1000,
        "cpu_ms": (time.process_time() - cpu) * 1000,
        "bytes": len(body),
        "serialization_ms": CLOCK.ms,
        "statements": recorder.statements,
    }


def measure(client, headers, path):
    first = request(client, headers, path)  # warm-up: imports, connection, plan and page caches
    samples, started = [], time.perf_counter()
    if first["total_ms"] > SLOW_MS:
        samples.append(first if first["total_ms"] > 4 * SLOW_MS else request(client, headers, path))
    while first["total_ms"] <= SLOW_MS and len(samples) < MAX_REPETITIONS and (len(samples) < 3 or time.perf_counter() - started < BUDGET_SECONDS):
        samples.append(request(client, headers, path))
    last = samples[-1]
    database = [sum(ms for _s, _p, ms in s["statements"]) for s in samples]
    repeated = Counter(sql for sql, _p, _ms in last["statements"])
    slowest = max(last["statements"], key=lambda row: row[2], default=("", None, 0))
    totals = sorted(s["total_ms"] for s in samples)
    return {
        "status": last["status"], "samples": len(samples), "first_ms": round(first["total_ms"], 1), "queries": len(last["statements"]),
        "repeated_statement_max": max(repeated.values(), default=0),
        "total_ms": round(statistics.median(totals), 1), "min_ms": round(totals[0], 1), "max_ms": round(totals[-1], 1),
        "db_ms": round(statistics.median(database), 1),
        "cpu_ms": round(statistics.median(s["cpu_ms"] for s in samples), 1),
        "bytes": last["bytes"],
        "slowest_ms": round(slowest[2], 1),
        "slowest_sql": LITERAL.sub("?", slowest[0])[:300],
    }, last["statements"]


def below_one_second(client, headers, path):
    with connection.cursor() as cursor:
        cursor.execute("RESET jit")
        cursor.execute("SET statement_timeout = '2s'")  # Skip slow requests without waiting for them.
    # The better of two, because the first request of a process also loads the application.
    first = min((request(client, headers, path) for _ in range(2)), key=lambda sample: (sample["status"] != 200, sample["total_ms"]))
    with connection.cursor() as cursor:
        cursor.execute("SET statement_timeout = '60s'")
    return first["status"] == 200 and first["total_ms"] <= 1_000


def serialization(client, headers, path):
    """Medians of ten requests: how much of the time goes into serializers and JSON?"""
    if not below_one_second(client, headers, path):
        return None
    samples = [request(client, headers, path) for _ in range(10)]
    return {**{name: round(statistics.median(sample[name] for sample in samples), 1) for name in ("total_ms", "cpu_ms", "serialization_ms")},
            "db_ms": round(statistics.median(sum(ms for _s, _p, ms in sample["statements"]) for sample in samples), 1), "bytes": samples[-1]["bytes"]}


def jit_pairs(client, headers, path, count):
    """Both settings in turn on one connection, so that other work on the host affects them equally."""
    if not below_one_second(client, headers, path):
        return None
    samples = {"on": [], "off": []}
    for number in range(count):
        for setting in ("on", "off") if number % 2 else ("off", "on"):
            with connection.cursor() as cursor:
                cursor.execute(f"SET jit = {setting}")
            samples[setting].append(request(client, headers, path)["total_ms"])
    return {f"jit_{setting}_ms": round(statistics.median(values), 1) for setting, values in samples.items()}


def explain(statements, limit=2):
    """Plans of the slowest read statements of the last sample."""
    plans = []
    for sql, params, ms in sorted(statements, key=lambda row: -row[2])[:limit]:
        if ms < 5 or not sql.lstrip().upper().startswith(("SELECT", "WITH")) or " FOR " in sql[-40:]:
            continue
        with connection.cursor() as cursor:
            cursor.execute("EXPLAIN (ANALYZE, BUFFERS, SETTINGS) " + sql, params)
            plans.append({"ms": round(ms, 1), "sql": sql[:4000], "plan": [row[0] for row in cursor.fetchall()]})
    return plans


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--group")
    parser.add_argument("--match", help="only cases whose name contains this text")
    parser.add_argument("--plans", action="store_true", help="also save EXPLAIN ANALYZE of the slowest statements")
    parser.add_argument("--label", default="", help="suffix of the result file")
    parser.add_argument("--isolate", action="store_true", help="run every case in its own process and record its peak memory")
    parser.add_argument("--jit-pairs", type=int, default=0, metavar="N", help="compare both JIT settings in N pairs instead of measuring one")
    parser.add_argument("--serialization", action="store_true", help="time serializers and the JSON renderer instead")
    options = parser.parse_args()
    if options.serialization:
        CLOCK.watch()
    t = tokens()
    actors = {"customer": t["customers"][0], "seller": t["sellers"][0], **{k: t[k] for k in ("deep_customer", "deep_seller", "admin", "analyst")}}
    results, plans = [], {}
    with connection.cursor() as cursor:
        cursor.execute("SET statement_timeout = '60s'")  # Gunicorn stops a worker after 60 seconds.
    # The proxy headers production requires; without them every request is an HTTPS redirect.
    base = {"HTTP_HOST": "127.0.0.1", "HTTP_X_FORWARDED_PROTO": "https"}
    for group, name, actor, path in cases(t):
        if (options.group and group != options.group) or (options.match and options.match not in name):
            continue
        if options.isolate:
            subprocess.run([sys.executable, __file__, "--group", group, "--match", name, "--label", "isolated"], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            with open(f"{OUT}/api-{DATABASE}-isolated.json") as handle:
                child = json.load(handle)
            os.remove(f"{OUT}/api-{DATABASE}-isolated.json")
            row = {**child["results"][0], "peak_memory_mb": round(child["peak_memory_kib"] / 1024)}
            results.append(row)
            print(f"{name:<38}{row['status']} total={row['total_ms']:>9.1f} cpu={row['cpu_ms']:>8.1f} kB={row['bytes'] / 1000:>8.1f} peak={row['peak_memory_mb']} MiB", flush=True)
            continue
        headers = dict(base, **({"HTTP_AUTHORIZATION": f"Bearer {actors[actor]['access']}"} if actor else {}))
        if options.jit_pairs or options.serialization:
            client = Client(raise_request_exception=False)
            row = jit_pairs(client, headers, path, options.jit_pairs) if options.jit_pairs else serialization(client, headers, path)
            if row:
                results.append({"group": group, "name": name, **row})
                print(f"{name:<38}" + " ".join(f"{key}={value:>8.1f}" for key, value in row.items()), flush=True)
            continue
        row, statements = measure(Client(raise_request_exception=False), headers, path)
        results.append({"group": group, "name": name, "actor": actor or "anonymous", "path": path, **row})
        print(f"{group:<11}{name:<38}{row['status']} {row['samples']:>3}x q={row['queries']:<4}rep={row['repeated_statement_max']:<3}"
              f"total={row['total_ms']:>9.1f} db={row['db_ms']:>9.1f} cpu={row['cpu_ms']:>8.1f} kB={row['bytes'] / 1000:>8.1f}", flush=True)
        if options.plans:
            plans[name] = explain(statements)
    suffix = f"{DATABASE}{'-' + options.label if options.label else ''}"
    if options.jit_pairs or options.serialization:
        with open(f"{OUT}/{'jit-pairs' if options.jit_pairs else 'serialization'}-{suffix}.json", "w") as handle:
            json.dump({"database": DATABASE, "pairs": options.jit_pairs, "results": results} if options.jit_pairs else {"database": DATABASE, "results": results}, handle, indent=1)
        return
    with open(f"{OUT}/api-{suffix}.json", "w") as handle:
        json.dump({"database": DATABASE, "peak_memory_kib": peak_memory_kib(), "results": results}, handle, indent=1)
    if options.plans:
        with open(f"{OUT}/plans-{suffix}.json", "w") as handle:
            json.dump(plans, handle, indent=1)


if __name__ == "__main__":
    main()
