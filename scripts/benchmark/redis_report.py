"""What the benchmark's Redis holds and how hard it works, as JSON. Runs in the tools container.

    redis_report.py [--label text]    keys by purpose with memory and expiry, server counters, commands

Key names are reduced to their purpose, because throttle and verification keys contain
addresses and account ids. Run it before and after a workload to see growth.
"""

import argparse
import json
import os
import re
from collections import defaultdict
from urllib.parse import urlsplit

from redis import Redis

OUT = os.environ.get("BENCH_OUT", "/out")
ROLES = {0: "broker", 1: "cache", 2: "results"}


def purpose(key):
    key = key.decode("utf-8", "replace")
    key = re.sub(r"^:\d+:", "", key)  # Django's cache version prefix
    throttle = re.match(r"throttle_([a-z_]+?)_", key)
    if key.startswith("throttle_"):
        return f"throttle ({throttle.group(1) if throttle else 'unscoped'})"
    if key.startswith("email_verify_"):
        return "pending email verification"
    if key.startswith("celery-task-meta-"):
        return "task result"
    if key.startswith("_kombu.binding"):
        return "queue binding"
    return re.sub(r"[0-9a-f]{8}-[0-9a-f-]{27}|\d+", "*", key)[:60]


def database(number):
    client = Redis(host=HOST, port=PORT, db=number)
    groups = defaultdict(lambda: {"keys": 0, "bytes": 0, "without_expiry": 0, "longest_expiry_seconds": 0})
    for key in client.scan_iter(count=1000):
        group = groups[purpose(key)]
        ttl = client.ttl(key)
        group["keys"] += 1
        group["bytes"] += client.memory_usage(key) or 0
        group["without_expiry"] += ttl == -1
        group["longest_expiry_seconds"] = max(group["longest_expiry_seconds"], ttl)
    return {"role": ROLES[number], "keys": client.dbsize(), "groups": dict(sorted(groups.items()))}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--label", default="now")
    options = parser.parse_args()
    client = Redis(host=HOST, port=PORT)
    info, commands = client.info(), client.info("commandstats")
    chosen = ("redis_version", "uptime_in_seconds", "used_memory", "used_memory_peak", "used_memory_rss", "maxmemory", "maxmemory_policy", "connected_clients",
              "blocked_clients", "total_commands_processed", "keyspace_hits", "keyspace_misses", "expired_keys", "evicted_keys", "rejected_connections",
              "total_connections_received", "rdb_last_bgsave_status", "aof_enabled", "latest_fork_usec")
    busiest = sorted(((name.removeprefix("cmdstat_"), row) for name, row in commands.items()), key=lambda item: -item[1]["usec"])[:10]
    report = {
        "server": {name: info.get(name) for name in chosen},
        "commands": {name: {"calls": row["calls"], "microseconds_each": row["usec_per_call"]} for name, row in busiest},
        "databases": [database(number) for number in ROLES],
    }
    with open(f"{OUT}/redis-{options.label}.json", "w") as handle:
        json.dump(report, handle, indent=1)
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    address = urlsplit(os.environ["CACHE_REDIS_URL"])
    HOST, PORT = address.hostname, address.port or 6379
    main()
