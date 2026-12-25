#!/usr/bin/env python3
"""Run one k6 profile against the benchmark stack and record what every component used.

Runs on the host with the standard library only:

    load.py --label load-10 --size l --vus 10 --seconds 60 [--mix mixed] [--profile steady]
    load.py --label soak --size m --vus 5 --seconds 1200 --slices 4     also compares the quarters of the run

It waits until the stack is idle, because an overloaded stack goes on with requests whose
clients are gone. Once per second it samples container CPU and memory (cgroup v2), host memory and swap traffic,
PostgreSQL sessions and waits, and the Celery queue. It stops the load generator, and nothing
else, when the host or the database reaches a stop condition. The result goes to
.local/benchmark/out/load-<label>.json.
"""

import argparse
import http.client
import json
import os
import statistics
import subprocess
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PROJECT = os.environ.get("BENCH_PROJECT", "mallbyte-bench")
OUT = Path(os.environ.get("BENCH_STATE", ROOT / ".local/benchmark")) / "out"
K6_IMAGE = os.environ.get("BENCH_K6_IMAGE", "grafana/k6:2.4.0")
SERVICES = ("web", "db", "redis", "gateway", "edge", "celery_worker", "celery_beat", "frontend")

# Stop conditions. They protect the host and are not performance targets.
MIN_AVAILABLE_MB = 1500
MAX_SWAP_PAGES_PER_SECOND = 5000  # 20 MB/s, sustained
MAX_DB_SESSIONS = 80  # of 100
SUSTAINED_SAMPLES = 5
IDLE_LIMIT_SECONDS = 180

DATABASE_SAMPLE = """SELECT json_build_object(
  'sessions', count(*) FILTER (WHERE backend_type = 'client backend' AND pid <> pg_backend_pid()),
  'active', count(*) FILTER (WHERE state = 'active' AND pid <> pg_backend_pid()),
  'idle_in_transaction', count(*) FILTER (WHERE state LIKE 'idle in transaction%'),
  'lock_waits', count(*) FILTER (WHERE wait_event_type = 'Lock'),
  'longest_transaction_s', coalesce(round(extract(epoch FROM max(now() - xact_start) FILTER (WHERE pid <> pg_backend_pid()))::numeric, 2), 0))
  FROM pg_stat_activity WHERE datname = current_database();
"""
DATABASE_TOTALS = """SELECT json_build_object('commits', xact_commit, 'rollbacks', xact_rollback, 'blocks_read', blks_read,
  'blocks_hit', blks_hit, 'temp_bytes', temp_bytes, 'deadlocks', deadlocks, 'rows_inserted', tup_inserted, 'rows_updated', tup_updated,
  'size', pg_database_size(datname)) FROM pg_stat_database WHERE datname = current_database();
"""

# Server-side latency per slice of a long run, from the application's own request log.
SLICES = """SELECT coalesce(jsonb_agg(s ORDER BY s.slice), '[]') FROM (
  SELECT width_bucket(extract(epoch FROM created_at), {begin}, {end}, {count}) AS slice, count(*) AS requests, count(*) FILTER (WHERE status_code >= 500) AS server_errors,
  percentile_disc(ARRAY[0.5, 0.95, 0.99]) WITHIN GROUP (ORDER BY duration_ms) AS ms
  FROM observability_requestlog WHERE created_at >= to_timestamp({begin}) AND created_at < to_timestamp({end}) GROUP BY 1) s;
"""


class Line:
    """A process that answers one line per request, so a sample does not start a container exec."""

    def __init__(self, *command):
        self.process = subprocess.Popen(["docker", "exec", "-i", *command], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
        self.lock = threading.Lock()  # The sampler thread and the main thread share one session.

    def ask(self, text):
        with self.lock:
            self.process.stdin.write(text)
            self.process.stdin.flush()
            return self.process.stdout.readline().strip()

    def close(self):
        self.process.stdin.close()
        self.process.wait(timeout=10)


def docker(*args):
    return subprocess.run(["docker", *args], check=True, capture_output=True, text=True).stdout.strip()


def cgroup(container):
    return Path(f"/sys/fs/cgroup/system.slice/docker-{docker('inspect', '-f', '{{.Id}}', container)}.scope")


def cgroup_sample(path):
    try:
        stat = dict(line.split() for line in (path / "cpu.stat").read_text().splitlines())
        memory = dict(line.split() for line in (path / "memory.stat").read_text().splitlines())
        # Anonymous memory is the process footprint; page cache is reclaimable.
        return int(stat["usage_usec"]), int(memory["anon"]) // 1024, int((path / "memory.current").read_text()) // 1024
    except FileNotFoundError:
        return None


def host_sample():
    memory = {line.split(":")[0]: int(line.split()[1]) for line in Path("/proc/meminfo").read_text().splitlines()}
    paging = dict(line.split() for line in Path("/proc/vmstat").read_text().splitlines())
    cpu = [int(x) for x in Path("/proc/stat").read_text().split("\n", 1)[0].split()[1:]]
    return {"available_mb": memory["MemAvailable"] // 1024, "swap_free_mb": memory["SwapFree"] // 1024,
            "swap_pages": int(paging["pswpin"]) + int(paging["pswpout"]), "busy": sum(cpu) - cpu[3] - cpu[4], "total": sum(cpu)}


class Sampler(threading.Thread):
    def __init__(self, database, containers, stop_load):
        super().__init__(daemon=True)
        self.paths = {name: cgroup(container) for name, container in containers.items()}
        self.psql = Line(f"{PROJECT}-db-1", "psql", "-U", "bench", "-d", database, "-AtqX")
        self.redis = Line(f"{PROJECT}-redis-1", "redis-cli", "-n", "0")
        self.stop_load, self.done, self.rows, self.stopped_by = stop_load, threading.Event(), [], None

    def run(self):
        started, breaches = time.monotonic(), {}
        while not self.done.is_set():
            tick = time.monotonic()
            row = {"t": round(tick - started, 2), "host": host_sample(), "containers": {n: cgroup_sample(p) for n, p in list(self.paths.items())},
                   "db": json.loads(self.psql.ask(DATABASE_SAMPLE.replace("\n", " ") + "\n")), "queue": int(self.redis.ask("LLEN celery\n").split()[-1])}
            self.rows.append(row)
            previous = self.rows[-2] if len(self.rows) > 1 else row
            swap_rate = (row["host"]["swap_pages"] - previous["host"]["swap_pages"]) / max(row["t"] - previous["t"], 0.5)
            for reason, breached in (("available host memory", row["host"]["available_mb"] < MIN_AVAILABLE_MB), ("swap traffic", swap_rate > MAX_SWAP_PAGES_PER_SECOND),
                                     ("database sessions", row["db"]["sessions"] > MAX_DB_SESSIONS)):
                breaches[reason] = breaches.get(reason, 0) + 1 if breached else 0
                if breaches[reason] >= SUSTAINED_SAMPLES and not self.stopped_by:
                    self.stopped_by = reason
                    self.stop_load()
            self.done.wait(max(0, 1 - (time.monotonic() - tick)))

    def totals(self):
        return json.loads(self.psql.ask(DATABASE_TOTALS.replace("\n", " ") + "\n"))

    def slices(self, begin, end, count, offset):
        """Requests and resources for equal parts of the measured time. `offset` is the wall clock at sample time zero."""
        width = (end - begin) / count
        found = json.loads(self.psql.ask(SLICES.format(begin=offset + begin, end=offset + end, count=count).replace("\n", " ") + "\n"))
        return [{**part, **summary(self.rows, begin + (part["slice"] - 1) * width, begin + part["slice"] * width)} for part in found]

    def finish(self):
        self.done.set()
        self.join()
        self.psql.close()
        self.redis.close()


def wait_until_idle(database):
    """Seconds until the work of an earlier run is done: no active statement, and a health check answers at once."""
    psql, started, quiet, since = Line(f"{PROJECT}-db-1", "psql", "-U", "bench", "-d", database, "-AtqX"), time.monotonic(), 0, 0.0
    while quiet < 3 and time.monotonic() - started < IDLE_LIMIT_SECONDS:
        elapsed = time.monotonic() - started
        try:
            connection = http.client.HTTPConnection("127.0.0.1", int(os.environ.get("BENCH_API_PORT", "18480")), timeout=1)
            connection.request("GET", "/healthz/")
            healthy = connection.getresponse().status == 200
        except (OSError, http.client.HTTPException):
            healthy = False
        finally:
            connection.close()
        idle = healthy and not json.loads(psql.ask(DATABASE_SAMPLE.replace("\n", " ") + "\n"))["active"]
        quiet, since = (quiet + 1, since if quiet else elapsed) if idle else (0, IDLE_LIMIT_SECONDS)
        time.sleep(0.5)
    psql.close()
    return round(since, 1)


def summary(rows, start, end):
    """Use of each component between two sample times."""
    window = [r for r in rows if start <= r["t"] <= end]
    first, last = window[0], window[-1]
    elapsed = last["t"] - first["t"]
    containers = {}
    for name in first["containers"]:
        points = [r["containers"][name] for r in window if r["containers"][name]]
        if len(points) > 1:
            containers[name] = {"cpu_cores": round((points[-1][0] - points[0][0]) / 1e6 / elapsed, 2), "anon_mb_start": points[0][1] // 1024,
                                "anon_mb_max": max(p[1] for p in points) // 1024, "memory_mb_max": max(p[2] for p in points) // 1024}
    db = {key: {"median": statistics.median(r["db"][key] for r in window), "max": max(r["db"][key] for r in window)} for key in first["db"]}
    return {
        "seconds": round(elapsed, 1), "containers": containers, "database": db, "queue_max": max(r["queue"] for r in window),
        "host": {"cpu_busy_share": round((last["host"]["busy"] - first["host"]["busy"]) / max(last["host"]["total"] - first["host"]["total"], 1), 2),
                 "available_mb_min": min(r["host"]["available_mb"] for r in window), "swap_free_mb_min": min(r["host"]["swap_free_mb"] for r in window),
                 "swap_pages": last["host"]["swap_pages"] - first["host"]["swap_pages"]},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--label", required=True)
    parser.add_argument("--size", choices="sml", default="l")
    parser.add_argument("--profile", choices=("steady", "stress", "spike"), default="steady")
    parser.add_argument("--mix", choices=("mixed", "browse", "commerce", "full"), default="mixed")
    parser.add_argument("--vus", type=int, default=1)
    parser.add_argument("--seconds", type=int, default=30)
    parser.add_argument("--think", type=float, default=1)
    parser.add_argument("--script", default="marketplace.js")
    parser.add_argument("--slices", type=int, default=0, help="compare this many equal parts of a steady run")
    options = parser.parse_args()
    database = f"bench_{options.size}"
    serving = docker("exec", f"{PROJECT}-web-1", "printenv", "DB_NAME")
    if serving != database:
        sys.exit(f"The API serves {serving}. Run stack.sh up {options.size} first.")

    waited = wait_until_idle(database)
    generator = f"{PROJECT}-k6"
    running = set(docker("ps", "--format", "{{.Names}}").split())
    containers = {name: f"{PROJECT}-{name}-1" for name in SERVICES if f"{PROJECT}-{name}-1" in running}
    result_file = OUT / f"k6-{options.label}.json"
    result_file.unlink(missing_ok=True)
    environment = {"BASE_URL": "http://127.0.0.1:8080", "ACCOUNTS": f"/out/tokens-{database}.json", "RESULT": f"/out/{result_file.name}", "PROFILE": options.profile,
                   "MIX": options.mix, "VUS": options.vus, "SECONDS": options.seconds, "DURATION": f"{options.seconds}s", "THINK": options.think}
    # The generator shares the edge container's network, so no traffic crosses the Docker proxy, and has its own CPU.
    docker("create", "--name", generator, "--rm", "--network", f"container:{PROJECT}-edge-1", "--cpuset-cpus", os.environ.get("BENCH_LOAD_CPUS", "3"),
           "--memory", "768m", "--user", str(os.getuid()), "-v", f"{ROOT}/backend/ops/loadtest:/scripts:ro", "-v", f"{OUT}:/out",
           *(part for key, value in environment.items() for part in ("-e", f"{key}={value}")), K6_IMAGE, "run", "--quiet", "--no-usage-report", f"/scripts/{options.script}")
    sampler = Sampler(database, containers, lambda: subprocess.run(["docker", "stop", "-t", "20", generator], capture_output=True))
    before = sampler.totals()
    sampler.start()
    started, clock = time.monotonic(), time.time()
    load = subprocess.Popen(["docker", "start", "-a", generator], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    time.sleep(1)
    try:
        sampler.paths["k6"] = cgroup(generator)
        output = load.communicate()[0]
    except (KeyboardInterrupt, subprocess.CalledProcessError):
        subprocess.run(["docker", "stop", "-t", "5", generator], capture_output=True)
        output = load.communicate()[0]
    duration = time.monotonic() - started
    after = sampler.totals()
    parts = sampler.slices(9, 8 + options.seconds, options.slices, clock) if options.slices else []
    sampler.finish()

    k6 = json.loads(result_file.read_text()) if result_file.exists() else None
    # The steady profile discards its first eight seconds, as the script does.
    begin, end = (9, 8 + options.seconds) if options.profile == "steady" and options.script == "marketplace.js" else (1, duration)
    report = {
        "label": options.label, "options": vars(options), "started": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - duration)),
        "exit_code": load.returncode, "stopped_by": sampler.stopped_by, "waited_for_idle_seconds": waited, "resources": summary(sampler.rows, begin, end),
        "database_totals": {key: after[key] - before[key] for key in after}, "slices": parts, "k6": k6, "k6_output": output[-3000:], "samples": sampler.rows,
    }
    (OUT / f"load-{options.label}.json").write_text(json.dumps(report))

    print(f"{options.label}: exit {load.returncode}, stopped by {sampler.stopped_by or 'nothing'}, {duration:.0f} s, started after waiting {waited} s for an idle stack")
    for name, stats in (k6 or {}).get("scenarios", {}).items():
        duration_ms, count = stats["duration"] or {}, (stats["requests"] or {}).get("count", 0)
        length = {"before": 25, "spike": 20, "recovery": 15, "after": 30}.get(name, options.seconds)
        print(f"  {name:<9}{count:>6} requests {count / length:>6.1f}/s failed {(stats['failed'] or {}).get('rate', 0):.2%} "
              + " ".join(f"{key}={duration_ms.get(key, 0):.0f}" for key in ("med", "p(95)", "p(99)", "max")))
        if options.profile == "steady":
            for route, values in sorted(stats["routes"].items(), key=lambda item: -item[1]["p(95)"]):
                print(f"    {route:<18}{values['count']:>6} med={values['med']:>7.0f} p95={values['p(95)']:>7.0f} max={values['max']:>7.0f}")
    print("  " + json.dumps(report["resources"]))
    print("  " + json.dumps(report["database_totals"]))
    for part in parts:
        print("  " + json.dumps(part))
    if k6 is None:
        print(output[-3000:])


if __name__ == "__main__":
    main()
