#!/usr/bin/env python3
"""Reduce the raw benchmark results to the sanitized files in docs/performance/results/.

    summarize.py            read .local/benchmark/out/, write docs/performance/results/

It writes five JSON files and README.md, the table of every measured request.

Raw results hold sign-in tokens, full statements and per-second samples, so they stay outside
Git. This script copies only named numeric fields and synthetic labels. It fails when a value
looks like a token or an address. Runs on the host with the standard library.
"""

import json
import os
import re
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = Path(os.environ.get("BENCH_STATE", ROOT / ".local/benchmark")) / "out"
TARGET = ROOT / "docs/performance/results"
REQUEST_FIELDS = ("status", "samples", "queries", "total_ms", "min_ms", "max_ms", "db_ms", "cpu_ms", "bytes")
SECRET = re.compile(r"eyJ[\w-]{10,}|[\w.+-]+@[\w-]+\.\w+|(?:password|secret|token)\"\s*:", re.IGNORECASE)


def read(name):
    path = RAW / name
    return json.loads(path.read_text()) if path.exists() else None


def pick(row, fields):
    return {name: row[name] for name in fields if name in row}


def requests():
    """One row per request, with a column per dataset and variant. The latest measurement wins.

    Runs labelled check-... repeat a request only to read its plan, so they are left out."""
    table = {}
    for path in sorted(RAW.glob("api-bench_*.json"), key=lambda path: path.stat().st_mtime):
        database, _, label = path.stem.removeprefix("api-bench_").partition("-")
        if label.startswith("check-"):
            continue
        for row in json.loads(path.read_text())["results"]:
            variant = next((name for name in ("pr36-jitoff", "pr36", "jitoff") if label.endswith(name) or label.startswith(name)), "")
            column = f"{database}-{variant}".rstrip("-")
            entry = table.setdefault(row["name"], {**pick(row, ("group", "name", "actor")), "path": re.sub(r"\d{3,}", "<id>", row["path"]), "runs": {}})
            entry["runs"][column] = pick(row, REQUEST_FIELDS)
    return list(table.values())


def loads():
    """Every load run: the k6 results by request name and the resources beside them."""
    runs = []
    for path in sorted(RAW.glob("load-*.json")):
        raw = json.loads(path.read_text())
        if raw["label"].startswith("trial"):
            continue
        runs.append({**pick(raw, ("label", "options", "started", "waited_for_idle_seconds", "exit_code", "stopped_by", "resources", "database_totals", "slices")), "k6": raw.get("k6")})
    return runs


def copies():
    """Files that are already numeric summaries."""
    patterns = ("prototype", "concurrency", "celery", "redis", "media", "db", "exports", "restore", "jit-pairs", "gzip", "signin", "serialization")
    names = sorted(p.name for pattern in patterns for p in RAW.glob(f"{pattern}-*.json") if "-check-" not in p.name)
    return {name.removesuffix(".json"): shortened(read(name)) for name in names}


def shortened(report):
    """Statement statistics keep the kind of statement and its tables instead of the text."""
    if not isinstance(report, dict) or "statements" not in report:
        return report
    return {**report, "statements": [
        {**statement(row["query"]), **{key: value for key, value in row.items() if isinstance(value, (int, float))}} for row in report["statements"]]}


def statement(sql):
    tables = sorted(set(re.findall(r'(?:FROM|JOIN|INTO|UPDATE) "(\w+)"', sql))) or re.findall(r'"(\w+)"\."', sql)[:1]
    return {"kind": "count" if "COUNT(*)" in sql[:20] else sql.split()[0].lower(), "tables": tables}


STEP = re.compile(r"^(\s*)(?:->\s+)?(.*?)\s+\(cost=[\d.]+\.\.([\d.]+) rows=(\d+) width=\d+\)(?: \(actual time=[\d.]+\.\.([\d.]+) rows=(\d+) loops=(\d+)\))?")


def plans():
    """Execution plans in short: the planner's expectation, what happened, and the four steps that took longest.

    The first plan of a request on a dataset counts. Texts and conditions of statements stay in the raw files."""
    found = {}
    for path in sorted(RAW.glob("plans-bench_*.json"), key=lambda path: path.stat().st_mtime):
        size, _, label = path.stem.removeprefix("plans-bench_").partition("-")
        for request, entries in json.loads(path.read_text()).items():
            # A streamed statement spends its time while its rows are read, which the request's own clock misses.
            slow = [row for row in map(plan, entries) if max(row["ms_in_request"], row["execution_ms"]) >= 20]
            if slow:
                found.setdefault((size, "off" if label.startswith("jitoff") else "on", request), slow)
    return [{"dataset": size, "jit": jit, "request": request, **row} for (size, jit, request), rows in found.items() for row in rows]


def plan(entry):
    def value(pattern, scale=float):
        match = next((match for match in (re.search(pattern, line) for line in entry["plan"]) if match), None)
        return scale(match[1]) if match else None

    steps = [{"depth": len(m[1]), "step": m[2], "cost": float(m[3]), "expected_rows": int(m[4]), "rows": int(m[6] or 0), "loops": int(m[7] or 0), "ms": float(m[5] or 0) * int(m[7] or 0)}
             for m in (STEP.match(line) for line in entry["plan"]) if m]
    above = []
    for step in steps:
        # The time of a step includes the steps below it. Loops and parallel processes are added up.
        step["own_ms"] = step["ms"]
        while above and above[-1]["depth"] >= step["depth"]:
            above.pop()
        if above:
            above[-1]["own_ms"] = max(0.0, above[-1]["own_ms"] - step["ms"])
        above.append(step)
    longest = sorted(steps, key=lambda step: -step["own_ms"])[:4]
    return {**statement(entry["sql"]), "ms_in_request": entry["ms"], "cost": steps[0]["cost"], "steps": len(steps), "planning_ms": value(r"Planning Time: ([\d.]+)"), "execution_ms": value(r"Execution Time: ([\d.]+)"),
            "jit_ms": value(r"Timing: .*Total ([\d.]+) ms"), "jit_functions": value(r"Functions: (\d+)", int), "longest_steps": [pick(step, ("step", "expected_rows", "rows", "loops", "own_ms")) for step in longest]}


def pages():
    """Page loads with their medians, and single clicks from page to page without."""
    keep = ("profile", "name", "path", "actor", "runs", "source", "journey", "cold", "warm", "script_errors")
    kinds = ("html", "js", "css", "fonts", "images", "data", "xhr")
    detail = ("full_page_loads", "preflights", "requests", "bytes", "api_finished_ms", "out_of_memory_ms", "table_rows", "table_complete_ms", "dom_nodes", "heap_mb", "idle", "repeated_calls", "shifts", "alerts", "direction", "overflow_px")
    rows = {}
    for path in sorted(RAW.glob("pages-*.json")):
        rows[path.stem.removeprefix("pages-")] = [
            {**pick(row, keep), "path": re.sub(r"\d{3,}", "<id>", row["path"]), "transfer": pick(row["detail"], kinds), **pick(row["detail"], detail),
             "api_calls": calls(row["detail"]["api_calls"]), "lcp_element": row["detail"].get("lcp_element", "")[:40]}
            for row in json.loads(path.read_text())]
    return rows


def calls(rows):
    """The API requests of one page. A page with more than 60 gets one line per address."""
    rows = [{**row, "call": re.sub(r"\d{3,}", "<id>", row["call"])} for row in rows]
    if len(rows) <= 60:
        return rows
    groups = {}
    for row in rows:
        groups.setdefault(row["call"].partition("?")[0], []).append(row)
    times = {call: [row["ms"] for row in group if row["ms"] is not None] for call, group in groups.items()}
    return [{"call": call, "requests": len(group), "start_ms": min(row["start_ms"] for row in group), "end_ms": max(row["start_ms"] + (row["ms"] or 0) for row in group),
             **({"median_ms": statistics.median(times[call])} if times[call] else {}), "bytes": sum(row["bytes"] for row in group)} for call, group in groups.items()]


def rounded(value):
    if isinstance(value, dict):
        return {key: rounded(item) for key, item in value.items()}
    if isinstance(value, list):
        return [rounded(item) for item in value]
    return round(value, 3) if isinstance(value, float) else value


def lines(data):
    """One record per line: small files, readable diffs."""
    if isinstance(data, dict):
        return "{\n" + ",\n".join(f"{json.dumps(key)}: {json.dumps(item, ensure_ascii=False)}" for key, item in data.items()) + "\n}\n"
    return "[\n" + ",\n".join(json.dumps(item, ensure_ascii=False) for item in data) + "\n]\n"


COLUMNS = (("s", "S"), ("m", "M"), ("l", "L"), ("l-jitoff", "L, JIT off"))
FILES = [
    "## Files", "", "| File | One record per |", "| --- | --- |",
    "| [requests.json](requests.json) | Request of the tables above, with minimum, maximum and CPU time, and with the measurements of pull request #36 |",
    "| [load.json](load.json) | Load run: k6 results by request name, resources of each container and database counters. Exit code 99 means that a stop condition of k6 ended the run. The runs named `recovery` started while the stack was still busy with an overloaded run. |",
    "| [pages.json](pages.json) | Page and browser profile: medians of cold and warm loads, transferred bytes, and every API request of the last cold load. Pages that read whole lists have one line per list. |",
    "| [plans.json](plans.json) | Statement of a request above that took 20 ms or more: the planner's cost and expected rows beside the real rows, the time to plan, compile and run it, and the four steps that took longest. Reports have plans on S and M only. |",
    "| [probes.json](probes.json) | Single measurement: prototypes, locks, queue, Redis, images, indexes, serialization, extraction and restore |",
]
TITLES = {"storefront": "Storefront, anonymous", "customer": "Customer", "seller": "Seller", "admin": "Staff", "export": "Exports"}


def request_tables(rows):
    """The generated page that lists every measured request."""
    def cell(run):
        if not run:
            return ""
        return f"{run['total_ms']:,.0f}" if run["status"] == 200 else f"{run['status']} after {run['total_ms'] / 1000:.0f} s"

    page = ["# Measured requests", "", "Generated by [summarize.py](../../../scripts/benchmark/summarize.py) from the raw results. Do not edit it by hand.", "",
             "**Measured, main.** Median milliseconds of one request at a time through the full Django stack, without Gunicorn and nginx. S, M and L are the "
             "[three datasets](../BASELINE.md#data). \"JIT off\" repeats L with the connection option `-c jit=off`. The last three columns describe L with server defaults.", ""]
    for group, title in TITLES.items():
        page += [f"## {title}", "", "| Request | " + " | ".join(name for _, name in COLUMNS) + " | Queries | Database ms | Response kB |", "| --- |" + " ---: |" * (len(COLUMNS) + 3)]
        for row in rows:
            if row["group"] == group:
                large = row["runs"].get("l") or {}
                facts = [f"{large[key] / scale:,.{digits}f}" if key in large else "" for key, scale, digits in (("queries", 1, 0), ("db_ms", 1, 0), ("bytes", 1000, 1))]
                page.append(f"| {row['name']} | " + " | ".join([cell(row["runs"].get(key)) for key, _ in COLUMNS] + facts) + " |")
        page.append("")
    return "\n".join(page + FILES).rstrip() + "\n"


def main():
    TARGET.mkdir(parents=True, exist_ok=True)
    measured = requests()
    (TARGET / "README.md").write_text(request_tables(measured))
    for name, data in {"requests": measured, "load": loads(), "probes": copies(), "pages": pages(), "plans": plans()}.items():
        text = lines(rounded(data))
        found = SECRET.search(text)
        if found:
            sys.exit(f"{name}: refusing to write a value that looks like a credential or an address: {found.group()[:12]}...")
        (TARGET / f"{name}.json").write_text(text)
        print(f"{name}.json", len(text), "bytes")


if __name__ == "__main__":
    main()
