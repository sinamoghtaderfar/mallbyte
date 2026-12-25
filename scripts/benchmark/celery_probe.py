"""Queue behaviour of the benchmark worker, measured from the platform's own task log.

Runs in the tools container while the worker runs (stack.sh workers <size>):

    celery_probe.py burst --tasks 500        backlog drain and recovery after a sudden burst
    celery_probe.py contention --reports 2   wait of short tasks while long reports hold the workers
    celery_probe.py expiry --orders 250      cost and pace of reservation expiry
    celery_probe.py schedule --minutes 20    start intervals of the periodic tasks, and what their log costs

Wait is the time from sending a task to its recorded start. Every task here is one of the
application's own tasks. The expiry case places real checkouts for synthetic customers and moves
only their reservation deadline into the past.
"""

import argparse
import json
import math
import os
import statistics
import time
from collections import defaultdict
from datetime import timedelta

import django

django.setup()

from django.conf import settings  # noqa: E402
from django.db import connection  # noqa: E402
from django.test import Client  # noqa: E402
from django.utils import timezone  # noqa: E402
from redis import Redis  # noqa: E402

from apps.accounts.models import User  # noqa: E402
from apps.analytics.models import AnalyticsGeneratedReport  # noqa: E402
from apps.analytics.tasks import analytics_ping, generate_analytics_report  # noqa: E402
from apps.observability.models import CeleryTaskLog  # noqa: E402
from apps.orders.models import Order  # noqa: E402
from apps.orders.tasks import expire_pending_orders  # noqa: E402

OUT = os.environ.get("BENCH_OUT", "/out")
DATABASE = connection.settings_dict["NAME"]
broker = Redis.from_url(settings.CELERY_BROKER_URL)


def finished(sent, deadline=120):
    """Task log rows of the sent tasks, once all of them have ended."""
    limit = time.monotonic() + deadline
    depth = []
    while time.monotonic() < limit:
        depth.append(broker.llen("celery"))
        rows = CeleryTaskLog.objects.filter(task_id__in=list(sent), finished_at__isnull=False)
        if rows.count() == len(sent):
            return {row.task_id: row for row in rows}, depth
        time.sleep(0.25)
    return {row.task_id: row for row in rows}, depth


def spread(values):
    values = sorted(values)
    if not values:
        return None
    return {"count": len(values), "median": round(statistics.median(values), 3), "p95": round(values[math.ceil(len(values) * 0.95) - 1], 3), "max": round(values[-1], 3)}


def waits(sent, rows):
    return spread((rows[key].started_at - moment).total_seconds() for key, moment in sent.items() if key in rows)


def burst(options):
    sent, started = {}, timezone.now()
    for _ in range(options.tasks):
        moment = timezone.now()
        sent[analytics_ping.delay().id] = moment
    published = (timezone.now() - started).total_seconds()
    rows, depth = finished(sent)
    drained = (max(row.finished_at for row in rows.values()) - started).total_seconds()
    # One task after the backlog shows whether the wait returns to normal.
    moment = timezone.now()
    probe = {analytics_ping.delay().id: moment}
    after, _ = finished(probe, 10)
    return {"tasks": options.tasks, "completed": len(rows), "publish_seconds": round(published, 2), "drain_seconds": round(drained, 2),
            "tasks_per_second": round(len(rows) / drained, 1), "queue_depth_max": max(depth), "wait_seconds": waits(sent, rows), "wait_after_recovery_seconds": waits(probe, after)}


def contention(options):
    owner = User.objects.get(email="bench-admin@example.test")
    reports = [AnalyticsGeneratedReport.objects.create(report_type=options.type, period="all", generated_by=owner) for _ in range(options.reports)]
    long, short = {}, {}
    for report in reports:
        moment = timezone.now()
        long[generate_analytics_report.delay(str(report.pk)).id] = moment
    # The short tasks a customer would notice, sent while the reports run.
    until = time.monotonic() + options.seconds
    while time.monotonic() < until and CeleryTaskLog.objects.filter(task_id__in=list(long), finished_at__isnull=False).count() < len(long):
        moment = timezone.now()
        short[expire_pending_orders.delay().id] = moment
        time.sleep(1)
    rows, depth = finished({**long, **short}, options.deadline)
    for report in reports:
        report.refresh_from_db()
    return {"reports": options.reports, "report_type": options.type, "report_rows": [report.rows_count for report in reports], "report_status": [report.status for report in reports],
            "report_seconds": [round(rows[key].duration_ms / 1000, 1) for key in long if key in rows], "short_task_wait_seconds": waits(short, rows), "queue_depth_max": max(depth)}


def expiry(options):
    """Abandoned checkouts, then the application's expiry task on their expired reservations."""
    with open(f"{OUT}/tokens-{DATABASE}.json") as handle:
        accounts = json.load(handle)
    client, orders = Client(raise_request_exception=False), []
    address = {"receiver_name": "Benchmark buyer", "receiver_phone": "09120000000", "province": "Tehran", "city": "Tehran", "address": "Synthetic address 1", "postal_code": "1234567890"}
    checkout_ms = []
    for number in range(options.orders):
        buyer = accounts["customers"][number % len(accounts["customers"])]
        headers = {"HTTP_HOST": "127.0.0.1", "HTTP_X_FORWARDED_PROTO": "https", "HTTP_AUTHORIZATION": f"Bearer {buyer['access']}", "content_type": "application/json"}
        client.post("/api/orders/cart/clear/", {}, **headers)
        client.post("/api/orders/cart/add/", {"product": accounts["stocked_products"][number % len(accounts["stocked_products"])], "quantity": 1}, **headers)
        started = time.perf_counter()
        response = client.post("/api/orders/orders/checkout/", address, **headers)
        if response.status_code == 201:
            body = response.json()
            orders.append(body.get("id") or body["order"]["id"])
            checkout_ms.append((time.perf_counter() - started) * 1000)
    Order.objects.filter(pk__in=orders).update(reservation_expires_at=timezone.now() - timedelta(minutes=1))
    runs = []
    while Order.objects.filter(pk__in=orders, status=Order.StatusChoices.PENDING_PAYMENT).exists() and len(runs) < 20:
        before = Order.objects.filter(pk__in=orders, status=Order.StatusChoices.PENDING_PAYMENT).count()
        moment = timezone.now()
        sent = {expire_pending_orders.delay().id: moment}
        rows, _ = finished(sent)
        left = Order.objects.filter(pk__in=orders, status=Order.StatusChoices.PENDING_PAYMENT).count()
        runs.append({"expired": before - left, "seconds": round(next(iter(rows.values())).duration_ms / 1000, 2)})
    return {"orders": len(orders), "checkout_ms": spread(checkout_ms), "runs": runs}


def schedule(options):
    """Periodic tasks of the last minutes: seconds between two starts, and run time."""
    seen = defaultdict(list)
    recent = CeleryTaskLog.objects.filter(started_at__gte=timezone.now() - timedelta(minutes=options.minutes)).order_by("started_at")
    for name, started, duration, status in recent.values_list("task_name", "started_at", "duration_ms", "status"):
        seen[name].append((started, duration or 0, status))
    tasks = {}
    for name, runs in seen.items():
        gaps = [(later[0] - earlier[0]).total_seconds() for earlier, later in zip(runs, runs[1:], strict=False)]
        tasks[name] = {"runs": len(runs), "not_successful": sum(run[2] != "success" for run in runs), "seconds_between_starts": spread(gaps), "duration_ms": spread([run[1] for run in runs])}
    with connection.cursor() as cursor:
        cursor.execute("SELECT count(*), pg_total_relation_size('observability_celerytasklog') FROM observability_celerytasklog")
        rows, size = cursor.fetchone()
    return {"minutes": options.minutes, "tasks": tasks, "task_log_rows": rows, "task_log_bytes": size}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("burst").add_argument("--tasks", type=int, default=500)
    blocked = sub.add_parser("contention")
    blocked.add_argument("--reports", type=int, default=2)
    blocked.add_argument("--type", default="orders")
    blocked.add_argument("--seconds", type=int, default=60)
    blocked.add_argument("--deadline", type=int, default=180, help="seconds to wait for the reports after that")
    sub.add_parser("expiry").add_argument("--orders", type=int, default=250)
    sub.add_parser("schedule").add_argument("--minutes", type=int, default=20)
    parser.add_argument("--label", default="", help="suffix of the result file")
    options = parser.parse_args()
    result = {"database": DATABASE, "command": options.command, **{"burst": burst, "contention": contention, "expiry": expiry, "schedule": schedule}[options.command](options)}
    suffix = f"-{options.label}" if options.label else ""
    with open(f"{OUT}/celery-{options.command}-{DATABASE}{suffix}.json", "w") as handle:
        json.dump(result, handle, indent=1)
    print(json.dumps(result, indent=1))


if __name__ == "__main__":
    main()
