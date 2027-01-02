---
name: mallbyte-performance
description: Performance measurement and optimization for Mallbyte. Use when a request, query, task, page or image job is slow, when a query count grows with the data, when choosing or judging an index, a cache or a queue, or when planning a load, stress, spike or soak test, a capacity statement or a before-and-after comparison.
---

# Mallbyte performance

Measure, change one thing, measure again. A statement about speed, capacity or cost needs a recorded run. Without one, say "not measured".

## 1. Record the baseline

| Field | Example |
| --- | --- |
| Workload | Seller order list, first page |
| Metric | Query count, database time, p95 latency, throughput, CPU or memory, task duration, bundle size, LCP |
| Revision and environment | Commit, container limits, PostgreSQL version |
| Data | Row counts and their distribution, synthetic |
| State | Cold or warm cache, first or repeated navigation, concurrency |
| Runs | Number of runs, median and spread |
| Must not change | Result rows, order, permissions, totals |

Use an isolated environment. A developer laptop can compare two versions of the same code. It cannot prove production capacity.

## 2. Choose the tool

| Question | Tool |
| --- | --- |
| Do queries grow with rows? | `CaptureQueriesContext` or `assertNumQueries` with one row and with many, as in `backend/apps/orders/tests/test_commerce_query_performance.py` |
| Why is this query slow? | `EXPLAIN (ANALYZE, BUFFERS)` on realistic row counts |
| Does the index help? | The plan with and without it, the rows removed by the filter, and the write cost it adds |
| Is a lock the delay? | `pg_stat_activity` and `pg_locks` while two sessions compete |
| Is the page slow? | Browser network and rendering trace of a production build, `npm run build` output |
| Does the service hold under load? | `backend/ops/loadtest/catalog-smoke.js` for the catalogue, `backend/ops/loadtest/marketplace.js` for mixed traffic on a local benchmark stack |

Read a plan from the slowest node: compare estimated with actual rows, check whether a sequential scan reads far more than it returns, and look for sorts that spill to disk. A small test table hides all of this because PostgreSQL scans it anyway.

## 3. Know the existing costs

- One user's unsafe requests run one after another, because the Bearer transaction locks the user row (ADR-0003). Parallel writes in a benchmark therefore need different users.
- Serializer fields that follow relations are the usual N+1 source. The seller order list may add at most one query between one and six orders.
- Permissions are read from the database on every check, on purpose. Do not cache them.
- Celery has one queue and a 30-minute task limit, so a long report delays other tasks. Beside two reports on the large synthetic dataset a short task waited up to 18.9 s (PERF-13).
- Image work runs in the worker. Its limits are in `docs/media-optimization.md`.
- Redis holds the broker, the cache and the results. A cache entry needs a key per language and actor scope, a lifetime and an invalidation on every write path.
- Most API requests write an observability record. The recorded benchmark found that cost small (ARCH-009), so measure before you blame it.

## 4. Change the cheapest correct thing

Work in this order: remove needless work, fix the query, select fewer columns or rows, add an index, precompute, cache, then move work to a task. Keep access filters before pagination, a deterministic order and the same totals. A new queue, replica or datastore is an architecture decision that needs measured evidence and the owner's approval.

## Load tests

| Type | Question it answers |
| --- | --- |
| Smoke | Does the script and the path work at minimal load? |
| Load | Are targets met at the expected traffic? |
| Stress | Where does it break, and how? |
| Spike | Does it survive a sudden rise and recover? |
| Soak | Does memory, storage, connection count or queue depth creep over hours? |

- The thresholds of the smoke script (errors below 1 %, p95 below 1,200 ms) are a starting gate, not a service level. Recorded results come from one laptop with synthetic data. No staging result exists.
- The other types need an agreed target, representative synthetic data and an isolated staging host. `backend/docs/LOAD_AND_LAUNCH.md` lists the conditions.
- Never set `ALLOW_EXTERNAL_LOAD` or aim at a shared or production host unless the owner authorizes that host and that time.
- Record throughput, latency percentiles, error rate, CPU, memory, database connections and queue depth together. Latency alone hides a failing server.

## 5. Guard the result

Add the cheapest check that would catch a relapse: a query-count test, a bounded page size or a plan check for one critical query. Wall-clock assertions in unit tests are unreliable, so leave timing to a dedicated run.

## Report

Give baseline and result side by side, with the same data, state and number of runs, the unchanged correctness checks, the cost of the change and what was not measured. When the difference is within the spread of the runs, report no measurable change.

## Common failure patterns

- An improvement claimed from the shape of the code.
- A development server, an empty database or a single run used as evidence.
- An index added without checking that the planner uses it.
- A cache that hides an N+1 and later serves another user's or another language's data.
- A faster query that returns different rows for a different role.

## Deeper references

`backend/docs/COMMERCE_PAGINATION_AND_QUERIES.md`, `backend/docs/CMS_QUERY_AND_WRITE_INTEGRITY.md`, `docs/architecture/FINDINGS_REGISTER.md` (ARCH-004, ARCH-009, ARCH-010), `docs/performance/STATUS.md` (state, evidence and limits of every finding).
