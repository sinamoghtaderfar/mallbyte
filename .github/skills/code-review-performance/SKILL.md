---
name: code-review-performance
description: Reviews Mallbyte diffs and investigates performance. Use when asked to review a patch/PR, assess regression risk, trace a reported slowdown, measure query/runtime impact, judge an index or cache, or plan a load, stress, spike or soak test.
---

# Code review and performance

Review only the changed scope against the stated intent. Do not turn a focused review into a repository-wide audit.

## Review workflow

1. Record the base and the exact head SHA. Read the complete diff, classify changes and state the intended behavior.
2. Trace changed paths through callers, persistence, API contracts and tests. Check authorization, money and historical data, concurrency, migrations, error/empty states, compatibility and translated routes.
3. Report only actionable findings with file/line evidence, trigger, impact and correction. Separate blocking findings from suggestions, and confirmed behavior from assumptions and unexecuted checks.
4. Mark a problem that already exists on the base as pre-existing. A failed required check still blocks the merge.
5. In a follow-up, check the corrections. Do not start another round without a new material finding. Do not post GitHub comments unless asked.

## Performance workflow

1. Record the baseline: workload, metric (query count, p95 latency, throughput, CPU or memory), revision, data size, cache state, environment, runs and spread. Without a recorded run, write "not measured".
2. Look for N+1 access by comparing query counts for one and many rows, as in `backend/apps/orders/tests/test_commerce_query_performance.py`. Read `EXPLAIN (ANALYZE, BUFFERS)` on realistic disposable data before adding an index.
3. Know the shared limits: one user's unsafe requests run one at a time, Celery has one queue, permissions are read live on purpose, and Redis serves broker, cache and results.
4. Change one thing, then repeat the same measurement and confirm unchanged rows, order, totals and access. Leave a query-count test or another cheap guard.
5. `backend/ops/loadtest/catalog-smoke.js` checks the catalogue, `marketplace.js` beside it runs mixed traffic on a local benchmark stack. Load, stress, spike and soak tests need an agreed target, isolated staging and the owner's authorization. Thresholds in the scripts are not a service level. `docs/performance/STATUS.md` holds the state of every measured finding.

## References and checks

Use `.github/skills/security-authorization/SKILL.md`, `.github/skills/data-integrity/SKILL.md`, and `.github/skills/testing-debugging/SKILL.md` as relevant. Review `docs/architecture/FINDINGS_REGISTER.md`, `backend/docs/LOAD_AND_LAUNCH.md` and `backend/config/tests/test_module_dependencies.py` for known boundaries.

Run `git diff --check`, focused tests, `npm run lint`/`npm run typecheck` for frontend, and `ruff check` for backend code as applicable. Report commands and actual outcomes.
