---
name: mallbyte-performance
description: "Use when a Mallbyte query, request, task, page or image job is slow, when query counts grow with data, when judging an index, cache or queue, or when planning a load, stress, spike or soak test. Use debugging when diagnosing a correctness failure without a cost baseline."
---

# Mallbyte Performance

Choose one workload, one metric (query count, p95 latency, throughput, CPU or memory) and a correctness constraint. Record revision, role, dataset size, locale, cache state, environment, number of runs and spread. Work on synthetic data. A statement about speed or capacity needs a recorded run. Without one, write "not measured".

1. Reproduce before optimizing. For an API compare query count, timings and returned rows as cardinality increases. Separate database time, actor lock waits, serialization and transport. For UI compare identical routes and data with browser network and rendering traces, including cold versus warm navigation.
2. Use [commerce query tests](../../../backend/apps/orders/tests/test_commerce_query_performance.py) as a baseline. The seller list compares one and six orders with at most one extra query. Check a second page and mixed ownership. Look for N+1 access through serializer fields and hidden relations before adding joins.
3. Keep authorization and eligibility filters before pagination. Scope prefetches, verify aggregate cardinality and preserve deterministic ordering. Compare `EXPLAIN (ANALYZE, BUFFERS)` on disposable PostgreSQL with realistic row counts, and keep an index only when the plan uses it and its write cost is justified. Avoid caching live permissions, removing request locks or leaking user data across locale or account keys.
4. Check shared limits. One user's unsafe requests run one at a time. Celery has one queue with a 30-minute limit, so long reports can delay other work. Redis serves broker, cache and results. [Image processing](../../../docs/media-optimization.md) runs in the worker.
5. For client regressions inspect [route namespaces](../../../frontend/src/i18n/namespaces.ts), duplicate fetches and media sizes. Keep accessibility and layout behavior intact.
6. Name the load test by its question: expected traffic (load), breaking point (stress), sudden rise (spike) or slow growth over hours (soak). The [smoke script](../../../backend/ops/loadtest/catalog-smoke.js) checks the catalogue. The [marketplace script](../../../backend/ops/loadtest/marketplace.js) runs mixed traffic against a local benchmark stack only. Recorded results come from one laptop with synthetic data, none from staging. Read [load planning](../../../backend/docs/LOAD_AND_LAUNCH.md) and the [status of the findings](../../../docs/performance/STATUS.md) first. Never load-test a live or shared target without explicit authorization.

## Evidence

For commerce, from isolated `backend/` run the paired cost and access checks.

```sh
python manage.py test apps.orders.tests.test_commerce_query_performance apps.orders.tests.test_commerce_permissions --noinput
```

For browser changes run `npm run build` from `frontend/` and compare the same trace in a prepared local production build. Return comparable before and after measurements, variability, unchanged outputs and a regression guard such as a query-count test. Query counts alone cannot establish latency or capacity.
