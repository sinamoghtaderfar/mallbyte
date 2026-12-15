---
name: mallbyte-performance
description: "Measure and reduce Mallbyte query growth, lock waits, API latency, bundle or rendering costs. Use debugging when diagnosing a correctness failure without a cost baseline."
---

# Mallbyte Performance

Choose one workload, observable metric and correctness constraint. Record revision, role, dataset size, locale, cache state and environment. Work on synthetic data. Never load-test a live or shared target without explicit authorization.

1. Reproduce before optimizing. For an API compare query count, timings and returned rows as cardinality increases. Separate database time, actor lock waits, serialization and transport. For UI compare identical routes and data with browser network and rendering traces, including cold versus warm navigation.
2. Use [commerce query tests](../../../backend/apps/orders/tests/test_commerce_query_performance.py) as a baseline. The seller list compares one and six orders with at most one extra query. Check a second page and mixed ownership. Inspect per-row serializer lookups and hidden relations before adding joins.
3. Keep authorization and eligibility filters before pagination. Scope prefetches, verify aggregate cardinality and preserve deterministic ordering. Compare plans on disposable PostgreSQL. Avoid caching live permissions, removing request locks or leaking user data across locale or account keys.
4. For client regressions inspect [route namespaces](../../../frontend/src/i18n/namespaces.ts), duplicate fetches and media sizes. Keep accessibility and layout behavior intact. See [load planning](../../../backend/docs/LOAD_AND_LAUNCH.md) before proposing a wider experiment.

## Evidence

For commerce, from isolated `backend/` run the paired cost and access checks.

```sh
python manage.py test apps.orders.tests.test_commerce_query_performance apps.orders.tests.test_commerce_permissions --noinput
```

For browser changes run `npm run build` from `frontend/` and compare the same trace in a prepared local production build. Return comparable before and after measurements, variability, unchanged outputs and regression coverage. Query counts alone cannot establish latency or capacity.
