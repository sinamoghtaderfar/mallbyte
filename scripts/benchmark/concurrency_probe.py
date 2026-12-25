#!/usr/bin/env python3
"""What waits for what: request locks and worker occupancy, measured over HTTP.

Runs on the host with the standard library only, against the running stack:

    concurrency_probe.py --size l [--seconds 6] [--case locks|checkout|seller|reports|lists|session|timeout|mutual]

Four cases run only by name: lists reads all stock rows and movements page by page, as the stock
screen does, session uses up the hourly sign-in limit of its address, timeout lets Gunicorn end
a report that runs longer than its limit, and mutual lets two sellers buy from each other at the
same moment.
Gunicorn has three synchronous workers, so at most three requests run at once. Every case uses
at most three busy clients unless it studies a full worker pool. Clients send the next request
as soon as the previous one ends. Checkouts use separate synthetic customers and are cancelled.
"""

import argparse
import http.client
import json
import math
import os
import statistics
import subprocess
import sys
import threading
import time

from load import OUT, PROJECT, Line, docker

PORT = int(os.environ.get("BENCH_API_PORT", "18480"))
WAITING = ("SELECT count(*) FILTER (WHERE wait_event_type = 'Lock'), count(*) FILTER (WHERE state LIKE 'idle in transaction%') "
           "FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid();\n")


def call(connection, method, path, account=None, body=None):
    headers = {"Accept": "application/json"}
    if account:
        headers["Authorization"] = f"Bearer {account['access']}"
    if body is not None:
        headers["Content-Type"] = "application/json"
    started = time.perf_counter()
    connection.request(method, path, json.dumps(body) if body is not None else None, headers)
    response = connection.getresponse()
    data = response.read()
    return response.status, (time.perf_counter() - started) * 1000, data


def spread(values):
    values = sorted(values)
    if not values:
        return {"count": 0}
    return {"count": len(values), "median_ms": round(statistics.median(values), 1), "p95_ms": round(values[math.ceil(len(values) * 0.95) - 1], 1), "max_ms": round(values[-1], 1)}


class Case:
    """Named groups of clients that loop until the time is over, with lock waits sampled beside them."""

    def __init__(self, database, seconds):
        self.seconds, self.groups, self.failures, self.lock = seconds, {}, 0, threading.Lock()
        self.psql = Line(f"{PROJECT}-db-1", "psql", "-U", "bench", "-d", database, "-AtqX")

    def client(self, group, action, stop):
        connection = http.client.HTTPConnection("127.0.0.1", PORT, timeout=75)
        while not stop.is_set():
            try:
                status, elapsed, _ = action(connection)
            except (TimeoutError, OSError, http.client.HTTPException):
                status, elapsed = 0, 75_000
                connection.close()
            with self.lock:
                if status in (200, 201):
                    self.groups[group].append(elapsed)
                else:
                    self.failures += 1
        connection.close()

    def run(self, **groups):
        """groups: name=[action, ...], one client per action."""
        stop, self.groups, self.failures = threading.Event(), {name: [] for name in groups}, 0
        threads = [threading.Thread(target=self.client, args=(name, action, stop)) for name, actions in groups.items() for action in actions]
        for thread in threads:
            thread.start()
        waits, started = [], time.monotonic()
        while time.monotonic() - started < self.seconds:
            waits.append(int(self.psql.ask(WAITING).split("|")[0]))
            time.sleep(0.04)
        stop.set()
        for thread in threads:
            thread.join()
        elapsed = time.monotonic() - started
        return {**{name: {**spread(values), "per_second": round(len(values) / elapsed, 1)} for name, values in self.groups.items()},
                "failures": self.failures, "samples_with_lock_wait": round(sum(1 for n in waits if n) / len(waits), 2), "lock_waits_max": max(waits)}


def get(path, account=None):
    return lambda connection: call(connection, "GET", path, account)


def follow(path, account):
    """The next page of a list with every call, from the first one to the last and again."""
    place = {"next": path}

    def action(connection):
        status, elapsed, data = call(connection, "GET", place["next"], account)
        following = json.loads(data).get("next") if status == 200 else None
        place["next"] = following[following.index("/api/"):] if following else path
        return status, elapsed, data
    return action


def view(product, account=None):
    return lambda connection: call(connection, "POST", f"/api/products/products/{product}/add_view/", account, {})


def purchase(products, account):
    """Checkout latency only; filling the cart and cancelling happen around it."""
    address = {"receiver_name": "Benchmark buyer", "receiver_phone": "09120000000", "province": "Tehran", "city": "Tehran", "address": "Synthetic address 1", "postal_code": "1234567890"}
    turn = iter(range(10**9))

    def action(connection):
        call(connection, "POST", "/api/orders/cart/add/", account, {"product": products[next(turn) % len(products)], "quantity": 1})
        status, elapsed, data = call(connection, "POST", "/api/orders/orders/checkout/", account, address)
        if status == 201:
            body = json.loads(data)
            call(connection, "POST", f"/api/orders/orders/{body.get('id') or body['order']['id']}/cancel/", account, {})
        return status, elapsed, data
    return action


def session_limit(customer):
    """Every full page load asks for a new access token once. How many fit into the default limit?"""
    connection, statuses = http.client.HTTPConnection("127.0.0.1", PORT, timeout=20), []

    def post(path, headers, body=None):
        connection.request("POST", path, body, headers)
        response = connection.getresponse()
        response.read()
        return response.status

    for _ in range(25):
        statuses.append(post("/api/auth/token/refresh/", {"Cookie": f"mallbyte_refresh={customer['refresh']}"}))
    sign_in = post("/api/auth/token/", {"Content-Type": "application/json"}, json.dumps({"email": "nobody@example.test", "password": "wrong"}))
    return {"refresh_statuses": statuses, "accepted_before_429": statuses.index(429) if 429 in statuses else None, "password_sign_in_from_same_address": sign_in}


def beyond_timeout(psql, admin):
    """The answer to a report that outlives Gunicorn's limit, and how long its statement runs on without a reader."""
    active = ("SELECT coalesce(round(max(extract(epoch FROM now() - query_start))::numeric, 1), 0) FROM pg_stat_activity WHERE state = 'active' "
              "AND backend_type = 'client backend' AND datname = current_database() AND pid <> pg_backend_pid();\n")
    started = time.monotonic()
    try:
        status = call(http.client.HTTPConnection("127.0.0.1", PORT, timeout=120), "GET", "/api/analytics/breakdown/?period=year", admin)[0]
    except (TimeoutError, OSError, http.client.HTTPException) as error:
        status = type(error).__name__
    answered = time.monotonic()
    while float(psql.ask(active)) and time.monotonic() - answered < 120:
        time.sleep(0.2)
    return {"status": status, "answered_after_seconds": round(answered - started, 1), "statement_ran_on_seconds": round(time.monotonic() - answered, 1)}


def mutual_checkouts(psql, shops, rounds):
    """Each checkout locks its buyer first and the sellers later. What happens when two sellers buy from each other?"""
    counter = "SELECT deadlocks FROM pg_stat_database WHERE datname = current_database();\n"
    (first, first_goods), (second, second_goods) = shops
    address = {"receiver_name": "Benchmark buyer", "receiver_phone": "09120000000", "province": "Tehran", "city": "Tehran", "address": "Synthetic address 1", "postal_code": "1234567890"}
    before, outcomes, together = int(psql.ask(counter)), [], threading.Barrier(2)

    def buy(account, goods):
        connection = http.client.HTTPConnection("127.0.0.1", PORT, timeout=75)
        for number in range(rounds):
            call(connection, "POST", "/api/orders/cart/clear/", account, {})
            call(connection, "POST", "/api/orders/cart/add/", account, {"product": goods[number % len(goods)], "quantity": 1})
            together.wait()
            status, elapsed, data = call(connection, "POST", "/api/orders/orders/checkout/", account, address)
            outcomes.append((status, elapsed))
            together.wait()
            if status == 201:
                body = json.loads(data)
                call(connection, "POST", f"/api/orders/orders/{body.get('id') or body['order']['id']}/cancel/", account, {})
        connection.close()

    threads = [threading.Thread(target=buy, args=(first, second_goods)), threading.Thread(target=buy, args=(second, first_goods))]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    time.sleep(2)  # PostgreSQL publishes its counters with a short delay.
    return {"rounds": rounds, "checkouts": {str(code): spread([ms for status, ms in outcomes if status == code]) for code in sorted({status for status, _ in outcomes})},
            "deadlocks": int(psql.ask(counter)) - before}


def stocked(database, seller):
    """Products of one seller with enough stock for repeated checkouts."""
    sql = f"""SELECT coalesce(json_agg(id), '[]') FROM (SELECT p.id FROM products_product p JOIN inventory_stock s ON s.product_id = p.id
              WHERE p.seller_id = {int(seller)} AND p.status = 'approved' AND p.is_active AND s.quantity - s.reserved_quantity >= 10 ORDER BY p.id LIMIT 40) t"""
    return json.loads(docker("exec", f"{PROJECT}-db-1", "psql", "-U", "bench", "-d", database, "-AtqXc", sql))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--size", choices="sml", default="l")
    parser.add_argument("--seconds", type=float, default=6)
    parser.add_argument("--case", choices=("locks", "checkout", "seller", "reports", "lists", "session", "timeout", "mutual"))
    parser.add_argument("--label", default="", help="suffix of the result file")
    options = parser.parse_args()
    database = f"bench_{options.size}"
    if docker("exec", f"{PROJECT}-web-1", "printenv", "DB_NAME") != database:
        sys.exit(f"Run stack.sh up {options.size} first.")
    accounts = json.loads((OUT / f"tokens-{database}.json").read_text())
    customers, sellers, admin, products = accounts["customers"], accounts["sellers"], accounts["admin"], accounts["products"]
    case, results = Case(database, options.seconds), {}

    def record(name, **groups):
        results[name] = case.run(**groups)
        print(name, json.dumps(results[name]), flush=True)

    if options.case == "session":
        results["session"] = session_limit(customers[0])
        print(json.dumps(results["session"]))
    elif options.case == "timeout":
        results["timeout"] = beyond_timeout(case.psql, admin)
        print(json.dumps(results["timeout"]))
    elif options.case == "mutual":
        shops = [(shop, stocked(database, shop["id"])) for shop in sellers]
        results["mutual"] = mutual_checkouts(case.psql, [(shop, items) for shop, items in shops if items][:2], 20)
        print(json.dumps(results["mutual"]))
    else:
        record("warm-up", reads=[get("/api/auth/profile/", customers[i]) for i in range(3)])
    if options.case in (None, "locks"):
        profile = "/api/auth/profile/"
        record("reads, one client", reads=[get(profile, customers[0])])
        record("reads, three clients of one user", reads=[get(profile, customers[0])] * 3)
        record("reads, three users", reads=[get(profile, customers[i]) for i in range(3)])
        record("writes, one client", writes=[view(products[0], customers[0])])
        record("writes, three clients of one user", writes=[view(products[i], customers[0]) for i in range(3)])
        record("writes, three users", writes=[view(products[i], customers[i]) for i in range(3)])
        record("writes, three users on one product", writes=[view(products[0], customers[i]) for i in range(3)])
        record("writes, three visitors on one product", writes=[view(products[0])] * 3)
    if options.case in (None, "checkout", "seller"):
        shops = [(shop, stocked(database, shop["id"])) for shop in [accounts["deep_seller"], *sellers]]
        shops = [(shop, items) for shop, items in shops if items]
        (one, goods), (_two, goods_two), (_three, goods_three) = shops[:3]
        orders, analytics = "/api/orders/orders/seller/", get("/api/analytics/seller/dashboard/?period=year", one)
    if options.case in (None, "checkout"):
        record("checkouts, one buyer", checkouts=[purchase(goods, customers[0])])
        record("checkouts, three buyers of one seller", checkouts=[purchase(goods, customers[i]) for i in range(3)])
        record("checkouts, three buyers of three sellers", checkouts=[purchase(items, customers[i]) for i, items in enumerate((goods, goods_two, goods_three))])
        record("seller reads alone", seller_reads=[get(orders, one)])
        record("seller reads while two buyers buy from that seller", seller_reads=[get(orders, one)], checkouts=[purchase(goods, customers[i]) for i in range(2)])
        record("seller reads while two buyers buy elsewhere", seller_reads=[get(orders, one)], checkouts=[purchase(items, customers[i]) for i, items in enumerate((goods_two, goods_three))])
    if options.case in (None, "seller"):
        # The analytics request takes seconds for a large shop, so give this case at least 20 seconds.
        record("checkouts, two buyers of the large seller", checkouts=[purchase(goods, customers[i]) for i in range(2)])
        record("the same while that seller loads yearly analytics", checkouts=[purchase(goods, customers[i]) for i in range(2)], analytics=[analytics])
        record("two buyers of other sellers while the large seller loads yearly analytics", checkouts=[purchase(items, customers[i]) for i, items in enumerate((goods_two, goods_three))], analytics=[analytics])
    if options.case in (None, "reports"):
        catalog, report = get("/api/products/products/?page=2"), get("/api/analytics/financial/?period=all", admin)
        record("catalog alone", catalog=[catalog])
        record("report alone", reports=[report])
        for count in (1, 2, 3):
            record(f"catalog beside {count} financial report{'s' if count > 1 else ''}", catalog=[catalog], reports=[report] * count)
        record("write of the reporting admin beside one report", writes=[view(products[0], admin)], reports=[report])
        record("write of another user beside one report", writes=[view(products[0], customers[0])], reports=[report])
    if options.case == "lists":
        catalog = get("/api/products/products/?page=2")
        record("catalog alone", catalog=[catalog])
        for count in (1, 2):
            record(f"catalog beside {count} open stock screen{'s' if count > 1 else ''}", catalog=[catalog], stock_rows=[follow("/api/inventory/stocks/", admin) for _ in range(count)],
                   movements=[follow("/api/inventory/stock-movements/", admin) for _ in range(count)])
    case.psql.close()
    (OUT / f"concurrency-{options.case or 'all'}-{database}{'-' + options.label if options.label else ''}.json").write_text(json.dumps(results, indent=1))


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        sys.exit(error.stderr)
