# Integration and validation record

## Candidate boundary

The base is `4cd0cfdc0ad24e6bad92b383d18b398289ff1a13`. The P2 worktree at `da2fdd01` supplied the earlier stack. Its dependency chains include #44 → #49 → #60, #45 → #52, #46 → #48 → #58 → #61, #47 → #55, #50 → #51 and #59 → #62. The local combination incorporated the final #38, #64 and #65 revisions, #37, #39–43, #63, #36 and the corrections through #73. Every listed head was verified with Git ancestry. These PRs all target main, so a child's GitHub diff can include its parent.

- **Full regression baseline** `4a0339eb5eade33a083e2ea78369d07a8cf0e20a` with #36–73. The application code was already present at `c6cdc8a05e34b283b8c0af7baf753646265c2564`. Two follow-up commits added measurement notes. Frontend type checks and production build used the same frontend tree before the last backend-only changes.
- **Final local integration** `af176b2a2c91a3613ad004a4b86af942c6cb6c82` adds [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74) at `58d6abb29ddb9c70807936455db37419a4db75f9`. Its four-file delta changes seller report timing, regression coverage and the runbook. The combined tree and raw logs stay local. The documentation branch has no application code.
- **Conflict decisions.** Keep both scoped order filtering and ownership helpers in returns, and both shipment regressions. Keep generated search and pagination imports alongside lazy spreadsheet imports. In `seller_services.py` keep #36 attribution filters and the fallback's `limited = True` inside the new checked iteration. Keep both sets of test imports. Inspect the remaining overlap in the [review handoff](handoff.md).

## Local checks

| Area | Evidence and result |
| --- | --- |
| Backend | `python manage.py test --noinput --keepdb -v 2` passed **1,653** tests in 1,018.045 s on the full baseline. The disposable container copy used a fast password hasher for the large suite. No repository or deployed setting was changed. PostgreSQL, Redis, broker, results, storage and mail were isolated. |
| Final seller delta | 23/23 PostgreSQL tests on the separate branch with normal hashing, Django check and focused Ruff passed. On the final combination, 194 of 273 analytics and financial reconciliation tests passed initially. All 79 errors were Role.DoesNotExist on a reused test database with zero role rows. A newly migrated isolated test database passed all 79 affected tests in 273.229 s. Both combined runs used the disposable fast hasher. Production build, checks, localization, strict schema validation and scoped Ruff passed on the final delta. |
| Frontend | Next.js 16.4.5 production build, `npm run typecheck`, E2E `tsc --noEmit` and lint passed. ESLint reported 10 warnings. Vitest passed **1,265** tests in 138 files, 436.03 s. Chromium Playwright passed **145** cases in 18.8 min with one worker. Browser cases include mocked services, supplemented by live synthetic journeys. Session refusal, expiry, logout across tabs, account changes, navigation, responsive layouts and RTL have regression coverage. |
| Contracts | Django system checks, migration drift and applied migration check, strict spectacular validation with warnings fatal, localization catalogs and CI-scoped Ruff passed. The first final drift command lacked its default test database. Repeated on migrated S with `makemigrations --check --dry-run` and `migrate --check`, both exit 0. |
| Additional lint | **Failed** full `ruff check .` with 10 findings. Nine on unchanged files in accounts tests, accounts URLs, localization search and RBAC utilities. #52 adds B007 at `backend/apps/returns/tests/test_customer_return_workflows.py:88`. Preserve the three iterations if cleaning up this test. No exclusions added. |
| Operational | Production API and frontend builds passed. Docker gateway replacement served the new upstream within the 10 s check without reloading nginx. This is one integration smoke test. [P0](p01.md) records all ten forced replacement runs, including transient 502s and timeouts. Redis, a single Beat dispatcher and Celery worker delivery were checked. No shared workers were used. |
| Journey | **46/46** checks passed against isolated services with mock payments. Two sellers, one buyer, blocked foreign reads, reservation, payment, stock, partial and complete shipment, private evidence, refusal without provider evidence, single restock, refund, reports, staff downloads, notifications, private ticket and token invalidation. The net fell from 2,250,000 to 1,250,000. Two scheduled reports appeared via the worker. No live funds moved. |
| Concurrent checkout | On a dedicated S clone, two stocked sellers cleared their own carts with DELETE, added one opposite-seller item and synchronized at each of 20 rounds. **40/40** HTTP 201, median 124.4 ms, p95 159.0 ms, max 1,236.2 ms. PostgreSQL deadlock counter delta 0. The earlier #36 ledger and stock verification is in [P1](p01.md). This sample alone cannot prove freedom from lock waits. |
| Image and policy | Full suite included private evidence, bounded public processing, the 12 × 16 MP WebP subprocess with a peak below 500 MiB, task eligibility and upload admission. See [policy review](uploads.md) for historical memory, refusal and concurrency limits. Separate Redis validation passed 46 cases. Both switches remain disabled. |
| Dependency checks | `pip check` passed. Strict production pip-audit failed on Pillow 13.0.0 alone after sqlparse 0.6.1. npm lockfile audits with production only and including development dependencies both found zero vulnerabilities. See [CI evidence](revisions.md). |

## Migration and data checks

Migrations applied to synthetic S, M and L clones. A fresh copy of S with no traffic exercised Django MigrationExecutor against the main migration targets then back to the combined leaves. All 12 migrations reversed in 37.21 s and reapplied in 4.90 s. They cover orders 0006, products 0015, analytics 0004–0005 and the other eight duplicate-index migrations. After reapplication, 3,047 order lines, 500 products, 632 constraints and 956 indexes matched the starting counts. No invalid indexes appeared. Counts do not establish reversible historical data. Reversing ownership columns after real writes can destroy evidence. Preserve them on application rollback and rehearse forward repair with backups. Budget for index rebuilds, lock waits and the generated search write costs described in [P1](p01.md).

### Ownership findings

A fresh demo fixture passed the zero-finding assertion in `backend/apps/analytics/tests/test_marketplace_demo.py:138`. The preserved benchmark copies have a different history. The standard scaled-fixture checks had zero total, subtotal, stock movement, captured payment and future-order discrepancies. Full offline `dataset.py verify` including `reconciliation_report()` then **exited 1** for each copy. No records were repaired. These older independently exercised datasets are not nested samples.

| Dataset | Full verification findings | Count without either ownership source | Order status of affected lines | Reconciliation time |
| --- | ---: | ---: | --- | ---: |
| S | 47 | 47 | 46 cancelled, 1 pending payment | 1.69 s |
| M | 2,018 | 2,018 | 2,018 cancelled | 4.29 s |
| L | 341 | 341 | 341 cancelled | 30.09 s |

The total in each dataset was exactly accounted for by `unresolved_item_ownership` at `backend/apps/settlements/reconciliation.py:334,377–378,466`. Reproduce with `historical_items().filter(historical_seller_id=None)`, count lines with both checkout seller and financial allocation absent, then group by order status. This uses the same ownership rule as #36. The rows have insufficient historical evidence. They are neither a new monetary mismatch nor proof that production has the same condition. Keep them out of seller views. Never suppress the finding or populate them from mutable catalog data. Require authoritative disposition and fresh approved fixtures before financial acceptance. Offline timings do not change HTTP deadlines.

### Seller report deadline

**Medium, PERF-10 integration issue corrected in #74.** In the combined tree before correction, `backend/apps/analytics/seller_views.py:39` entered a 12 s read budget. `backend/apps/analytics/seller_services.py:140,157,181` iterated snapshots, refunds and unallocated items. A named cursor issued native FETCH commands without re-entering the Django execute wrapper. A single Django call for the L large seller's monthly dashboard returned 503 at 32.862 s. A separate trace measured 32.030 s including setup, with 30.755 s spent fetching rows. Each slow fetch (8.053, 8.623, 8.099, 5.980 s) individually fit the original budget.

Using the callback from #70, the changed handler checks the remaining budget as rows arrive and renews SQL limits at roughly one-second intervals. The queryset, batch size, live permissions, ownership and monetary rules remain unchanged. The clock-controlled API regression in `backend/apps/analytics/tests/test_seller_analytics_api.py` formerly observed four 12,000 ms limits. It now observes 12,000 → 7,000 → 2,000 ms, returns `report_timeout` without currencies and reuses the connection successfully.

The same L failure path after correction stopped after **two** fetches, 6.934 and 5.018 s. Total native fetch time fell to 11.952 s and the response arrived in 12.709 s including setup. This is a diagnostic of cancellation on an existing failure. **The response is still 503.** It does not satisfy the seller report performance target. Rendering, work between checks and time outside the handler have no hard end-to-end bound. Rolling back #74 restores the repeated-fetch exposure. Leave the SQL optimization for PERF-06 after #36.

## Exports on L

Run each path through the authenticated Django client in a fresh process, consume the whole response into a temporary file and capture process high-water RSS before parsing the file for verification. The configured 45 s export budget remained in force. All three returned HTTP 200 with correct Content-Length. Compare with [#63 export records](https://github.com/sinamoghtaderfar/mallbyte/blob/4562daddb17a60235ec8a08a05cbd69f5afe7891/docs/performance/p2/results/exports.json).

| Export | Rows | Bytes | Seconds | Peak MiB before #60 / P2 / combined | Matching SHA-256 prefix |
| --- | ---: | ---: | ---: | ---: | --- |
| Orders, all time | 100,340 | 21,198,742 | 16.05 | 656 / 167 / 117 | `84b3007a67cbd678` file |
| Catalog CSV | 50,000 | 8,008,746 | 11.59 | 596–597 / 170 / 122 | `4ecadcfcc6da129f` file |
| Catalog Excel | 50,000 | 2,325,936 | 23.72 | 699 / 171 / 140 | `2b070e41d0456556` sorted row values |

XLSX packaging varies. Compare decoded cell values, header and newest-first ordering. The catalog header digest matched across the two formats. Sorting for the historical row digest cannot certify tie ordering. Lower process peaks include changed import timing. No conclusion about simultaneous downloads or all-time payments follows from these three samples.
