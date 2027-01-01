#!/usr/bin/env python3
"""What a session refresh and a password sign-in cost. Runs in the API image: stack.sh run signin_probe.py

The sign-in account exists only inside a transaction that is rolled back. The hourly limit is
raised in this process, because the probe asks more often than a visitor may. The limit is still
checked in Redis for every request, so its cost is included.
"""

import json
import secrets
import statistics
import time

import django

django.setup()

from django.conf import settings  # noqa: E402
from django.contrib.auth import get_user_model  # noqa: E402
from django.db import connection, transaction  # noqa: E402
from django.test import Client  # noqa: E402

from apps.accounts.throttles import AuthIPRateThrottle  # noqa: E402

DATABASE = connection.settings_dict["NAME"]
HEADERS = {"HTTP_HOST": "127.0.0.1", "HTTP_X_FORWARDED_PROTO": "https"}


def measure(call, count):
    call()  # warm-up
    rows = []
    for _ in range(count):
        statements = []

        def timed(execute, sql, params, many, context, statements=statements):
            started = time.perf_counter()
            try:
                return execute(sql, params, many, context)
            finally:
                statements.append((time.perf_counter() - started) * 1000)

        cpu, wall = time.process_time(), time.perf_counter()
        with connection.execute_wrapper(timed):
            status = call().status_code
        rows.append(((time.perf_counter() - wall) * 1000, (time.process_time() - cpu) * 1000, sum(statements), len(statements), status))
    total, cpu, database, queries, _ = (statistics.median(column) for column in zip(*rows, strict=True))
    return {"status": rows[-1][4], "samples": count, "total_ms": round(total, 1), "cpu_ms": round(cpu, 1), "db_ms": round(database, 1), "queries": round(queries)}


def main():
    AuthIPRateThrottle.THROTTLE_RATES = {**AuthIPRateThrottle.THROTTLE_RATES, "auth_ip": "100000/hour"}
    with open(f"/out/tokens-{DATABASE}.json") as handle:
        accounts = json.load(handle)
    results = {}

    def report(name, call, count):
        results[name] = measure(call, count)
        print(name, results[name], flush=True)

    for name, account in (("refresh, visitor", None), ("refresh, customer", accounts["deep_customer"]), ("refresh, administrator", accounts["admin"])):
        client = Client(raise_request_exception=False)
        if account:
            client.cookies[settings.AUTH_REFRESH_COOKIE_NAME] = account["refresh"]
        report(name, lambda client=client: client.post("/api/auth/token/refresh/", **HEADERS), 15)
    with transaction.atomic():
        email, right = "bench-signin@example.test", secrets.token_urlsafe(16)
        get_user_model().objects.create_user(email=email, password=right, full_name="Benchmark sign-in", email_verified=True)
        client = Client(raise_request_exception=False)
        for name, word in (("sign-in, accepted", right), ("sign-in, refused", secrets.token_urlsafe(16))):
            report(name, lambda word=word: client.post("/api/auth/token/", {"email": email, "password": word}, **HEADERS), 7)
        transaction.set_rollback(True)
    with open(f"/out/signin-{DATABASE}.json", "w") as handle:
        json.dump(results, handle, indent=1)


if __name__ == "__main__":
    main()
