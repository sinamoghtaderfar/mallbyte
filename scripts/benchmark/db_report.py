"""Schema and statement facts of a benchmark database, as JSON. Runs in the tools container.

    db_report.py schema       sizes, duplicate and overlapping indexes, unindexed foreign keys, update cost
    db_report.py reset        forget the recorded statements and index use
    db_report.py statements   the statements recorded since the last reset
    db_report.py extract      one consistent read-only export of the reporting tables, discarded
    db_report.py writes       insert and update cost of the hottest tables, rolled back
    db_report.py cleanup      time and memory of the daily log cleanup for half of the request log, rolled back
"""

import argparse
import json
import os
import re
import resource
import time

import django

django.setup()

from django.conf import settings  # noqa: E402
from django.db import connection, transaction  # noqa: E402

OUT = os.environ.get("BENCH_OUT", "/out")
DATABASE = settings.DATABASES["default"]["NAME"]


def rows(sql, params=None):
    with connection.cursor() as cursor:
        cursor.execute(sql, params)
        names = [column[0] for column in cursor.description]
        return [dict(zip(names, row, strict=True)) for row in cursor.fetchall()]


INDEXES = """
    SELECT c.relname AS "table", i.relname AS "index", x.indisunique AS "unique", x.indisprimary AS "primary", pg_relation_size(i.oid) AS bytes,
           coalesce(s.idx_scan, 0) AS scans, x.indkey::text AS keys, x.indclass::text AS classes, x.indoption::text AS options, am.amname AS method,
           coalesce(pg_get_expr(x.indpred, x.indrelid), '') AS predicate, coalesce(pg_get_expr(x.indexprs, x.indrelid), '') AS expressions,
           (SELECT string_agg(a.attname, ', ' ORDER BY k.n) FROM unnest(x.indkey::int2[]) WITH ORDINALITY k(attnum, n) LEFT JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = k.attnum) AS columns
    FROM pg_index x JOIN pg_class i ON i.oid = x.indexrelid JOIN pg_class c ON c.oid = x.indrelid JOIN pg_am am ON am.oid = i.relam
    JOIN pg_namespace n ON n.oid = c.relnamespace LEFT JOIN pg_stat_user_indexes s ON s.indexrelid = i.oid
    WHERE n.nspname = 'public' ORDER BY 1, 2"""


def schema():
    indexes = rows(INDEXES)
    plain = [i for i in indexes if not i["predicate"] and not i["expressions"] and i["method"] == "btree"]
    duplicates, overlaps, patterns = [], [], []
    for one in plain:
        for other in plain:
            if one is other or one["table"] != other["table"] or one["primary"] or one["unique"]:
                continue
            same_kind = one["classes"] == other["classes"][: len(one["classes"])]
            facts = {"table": one["table"], "index": one["index"], "columns": one["columns"], "covered_by": other["index"], "bytes": one["bytes"]}
            if one["keys"] == other["keys"] and same_kind and one["options"] == other["options"] and (other["unique"] or one["index"] > other["index"]):
                duplicates.append(facts)
            elif other["keys"].startswith(one["keys"] + " ") and same_kind:
                overlaps.append({**facts, "covering_columns": other["columns"]})
        if one["index"].endswith("_like"):
            patterns.append({"table": one["table"], "index": one["index"], "bytes": one["bytes"]})
    return {
        "tables": rows("""SELECT relname AS "table", n_live_tup AS rows, pg_table_size(relid) AS table_bytes, pg_indexes_size(relid) AS index_bytes,
                          (SELECT count(*) FROM pg_index WHERE indrelid = relid) AS indexes, n_tup_ins AS inserted, n_tup_upd AS updated, n_tup_hot_upd AS hot_updated, n_dead_tup AS dead
                          FROM pg_stat_user_tables ORDER BY pg_total_relation_size(relid) DESC LIMIT 30"""),
        "index_count": len(indexes), "index_bytes": sum(i["bytes"] for i in indexes),
        "duplicate_indexes": duplicates, "overlapping_indexes": overlaps, "pattern_indexes": patterns,
        "foreign_keys_without_index": rows("""SELECT conrelid::regclass::text AS "table", conname AS "constraint", (SELECT attname FROM pg_attribute WHERE attrelid = conrelid AND attnum = conkey[1]) AS "column"
                          FROM pg_constraint k WHERE contype = 'f' AND connamespace = 'public'::regnamespace
                          AND NOT EXISTS (SELECT 1 FROM pg_index x WHERE x.indrelid = k.conrelid AND x.indkey[0] = k.conkey[1] AND x.indpred IS NULL) ORDER BY 1"""),
        "never_scanned": [{"table": i["table"], "index": i["index"], "columns": i["columns"], "bytes": i["bytes"]} for i in indexes if not i["scans"] and not i["unique"] and i["bytes"] > 8192 * 10],
    }


def reset():
    rows("SELECT pg_stat_reset()")
    with connection.cursor() as cursor:
        cursor.execute("CREATE EXTENSION IF NOT EXISTS pg_stat_statements")
        cursor.execute("SELECT pg_stat_statements_reset()")
    return {"reset": True}


def statements():
    found = rows("""SELECT calls, round(total_exec_time::numeric, 1)::float AS total_ms, round(mean_exec_time::numeric, 2)::float AS mean_ms, round(max_exec_time::numeric, 1)::float AS max_ms,
                    round(mean_plan_time::numeric, 2)::float AS plan_ms, rows, shared_blks_hit AS hit, shared_blks_read AS read, temp_blks_written AS temp_written, jit_functions,
                    round((jit_generation_time + jit_inlining_time + jit_optimization_time + jit_emission_time)::numeric, 1)::float AS jit_ms, query
                    FROM pg_stat_statements s JOIN pg_database d ON d.oid = s.dbid WHERE d.datname = current_database() ORDER BY total_exec_time DESC LIMIT 40""")
    for row in found:
        row["query"] = re.sub(r"\s+", " ", row["query"])[:400]
    return {"statements": found}


REPORTING = ["orders_order", "orders_orderitem", "payments_payment", "settlements_itemallocation", "settlements_confirmedrefund", "settlements_refundallocation",
             "settlements_sellerledgerentry", "returns_returnrequest", "returns_returnitem", "returns_returnstatushistory", "products_product", "accounts_seller", "inventory_stockmovement"]


class Discard:
    size = 0

    def write(self, data):
        self.size += len(data)


def extract():
    """The snapshot that the BI specification describes: one REPEATABLE READ, READ ONLY transaction."""
    report, started = {}, time.perf_counter()
    connection.ensure_connection()
    raw = connection.connection
    raw.set_session(isolation_level="REPEATABLE READ", readonly=True, autocommit=False)
    try:
        with raw.cursor() as cursor:
            for name in REPORTING:
                sink, begin = Discard(), time.perf_counter()
                cursor.copy_expert(f'COPY (SELECT * FROM "{name}") TO STDOUT WITH (FORMAT csv, HEADER)', sink)
                report[name] = {"rows": cursor.rowcount, "bytes": sink.size, "seconds": round(time.perf_counter() - begin, 2)}
        raw.rollback()
    finally:
        raw.close()
        connection.connection = None
    return {"seconds": round(time.perf_counter() - started, 2), "bytes": sum(r["bytes"] for r in report.values()), "tables": report}


def writes():
    """Single-row cost of the hottest writes with the current indexes. Everything is rolled back."""
    from django.apps import apps

    result = {}

    def timed(name, count, action):
        with transaction.atomic():
            started = time.perf_counter()
            for number in range(count):
                action(number)
            result[name] = {"statements": count, "mean_ms": round((time.perf_counter() - started) / count * 1000, 3)}
            transaction.set_rollback(True)

    products = list(apps.get_model("products.Product").objects.order_by("?").values_list("pk", flat=True)[:300])
    stocks = list(apps.get_model("inventory.Stock").objects.filter(product_id__in=products).values_list("pk", flat=True))
    with connection.cursor() as cursor:
        def run(sql, params):
            cursor.execute(sql, params)

        timed("round_trip", 300, lambda n: run("SELECT %s", [n]))
        timed("product_view_counter", 300, lambda n: run("UPDATE products_product SET views_count = views_count + 1 WHERE id = %s", [products[n % len(products)]]))
        timed("stock_reservation", 300, lambda n: run("UPDATE inventory_stock SET reserved_quantity = reserved_quantity + 1, last_updated = now() WHERE id = %s AND quantity > reserved_quantity", [stocks[n % len(stocks)]]))
        timed("request_log_insert", 300, lambda n: run("""INSERT INTO observability_requestlog (id, request_id, method, path, query_string, status_code, duration_ms, user_agent, response_size_bytes, metadata, created_at)
              VALUES (gen_random_uuid(), md5(random()::text), 'GET', '/api/products/products/', '', 200, 20, 'benchmark', 4000, '{}', now())""", []))
    return result


def cleanup():
    """The application's own cleanup task on the older half of the request log."""
    from apps.observability.services import cleanup_old_observability_logs

    before = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    with transaction.atomic():
        started = time.perf_counter()
        deleted = cleanup_old_observability_logs(days=15, audit_days=365)
        seconds = time.perf_counter() - started
        transaction.set_rollback(True)
    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    return {**deleted, "seconds": round(seconds, 1), "peak_memory_mib": peak // 1024, "extra_memory_mib": (peak - before) // 1024}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=("schema", "reset", "statements", "extract", "writes", "cleanup"))
    parser.add_argument("--label", default="")
    options = parser.parse_args()
    if not DATABASE.startswith("bench_"):
        raise SystemExit("db_report.py runs only on the bench_* databases.")
    result = {"database": DATABASE, **globals()[options.command]()}
    if options.command != "reset":
        with open(f"{OUT}/db-{options.command}{'-' + options.label if options.label else ''}-{DATABASE}.json", "w") as handle:
            json.dump(result, handle, indent=1, default=str)
    print(json.dumps(result, indent=1, default=str)[:6000])


if __name__ == "__main__":
    main()
