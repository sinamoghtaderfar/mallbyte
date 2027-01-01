# Independent remediation review · 29 December 2026

**Close Pre-Pillow engineering. Keep release and merge blocked.** No new material application defect was reproduced in R-01 through R-09. No corrective code PR is warranted. The next authorized change is the verified Pillow upgrade. Follow the [controlled sequence](integration.md), including #86 before #36.

## Reviewed heads

Links open the exact GitHub runs. Each draft passed ten jobs including backend. Dependency security failed on Pillow 13.0.0 and sqlparse 0.6.0, so Mallbyte CI Gate failed too. These are engineering verdicts, independent of merge permission.

| PR / CI | Reviewed head | Scope | Verdict | Basis |
| --- | --- | --- | --- | --- |
| [#76](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465093868) | `12f7525605997cfd4fac7f367adaf2ab6ba9777a` | R-08 | Approve | Explicit unlock in `finally` before close. Concurrent startup, failure and a surviving session covered. Migration, RBAC and scheduler setup unchanged. |
| [#77](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465104422) | `677b68dffb2f46dd75a2bcf5a55a944a491009f6` | R-09 | Approve | One transaction lock per batch. Locked rows are skipped and the age, state and protected-task filters apply again on delete. Runs can alternate batches. Retention stays off. |
| [#78](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465119254) | `1edb1d266c584c0d009a09b7e9e87de2607d1100` | R-02 | Approve | Native fetches share one deadline. 45/25/5 s remaining in the clock test. A slow fetch and a later invalid row both withhold the file. |
| [#79](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465130684) | `b3674f479c5d8385ca95a2b24a5b0e4ceb02ab74` | R-03 | Approve limits | Both eligibility and staff readiness GETs have admission and a read budget. Large reports can still time out pending PERF-02. |
| [#80](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465144348) | `1801dce62233323cff6d1f3fcbc06d41289753de` | R-05 | Approve | Only plots sit inside the boundary. All four locales have status text. Six English/Persian browser cases cover success, delay and failed chunks with amounts, navigation and a usable data table. |
| [#81](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465154605) | `da0a3d1bd9579a53ee009ddbdbdb543a99b4d188` | Ruff | Approve | The two digit pairs each have ten characters per side. The folding map, deletion set and SQL inputs match. Imports and an unused loop variable changed without removing assertions. |
| [#82](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52550823492) | `64b945c7299ef2591e63cb5aa7546ae997887853` | R-04 | Approve | One slot by default. Restored export and dashboard budgets pass. Independent measurement below. |
| [#83](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52467050407) | `7104f4efff317d34492b970613deb06018ba515d` | R-01, R-06 | Approve | No refund or payout writer bypassing the shared posting services found. See concurrency evidence below. |
| [#84](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52550833806) | `17fa17952986caa638398f8a691fe6b363a3ca71` | R-07 | Approve scope | Seller attribution and the final lock set survived the query rewrite. Large-store latency remains with PERF-02. |
| [#85](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52568621449) | `454dac1b2abcc8efe7af6284ecdc6e79b14202c3` | Evidence | Accept with updates | Retain the original results. Qualify the browser diagnosis and supersede the pending timeout decision. |
| [#86](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52575005298) | `e0f4e2bb20d10889bb25ee4eda08d9b58d7df927` | CI | Approve | Only `.github/workflows/backend-ci.yml:28` changed, from 20 to 30 minutes. [Backend](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52575005298/job/162676767301) passed 1,411 tests in a 931 s job. No test, failure condition, audit or gate changed. |

## Findings and evidence

**Medium · release blocker.** The [maintainer advisory](https://github.com/python-pillow/Pillow/security/advisories/GHSA-rr9w-vmjp-9cg9) names 13.1.0. The [reviewed advisory](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9) covers versions through 13.0.0 and lists no patch. [GitHub releases](https://github.com/python-pillow/Pillow/releases) and [PyPI](https://pypi.org/project/pillow/) still show 13.0.0. No direct ImageMath call was found in the candidate's Python sources. This does not clear the dependency gate. #37 supplies sqlparse 0.6.1 in the candidate.

**Informational · financial correctness.** In `settlements/services.py:48–61,264–301,384–418` both posting paths lock scoped accounts FOR SHARE in primary key order, then take transaction advisory locks in seller order. Refunds lock order, payment, return and allocations and recheck historical owners. Deleted accounts remain available for historical reversals and are excluded from new payouts. Checkout rechecks seller and exit status under locks before reserving inventory. Suspension and final closure require conflicting row locks. No shared-to-write account upgrade was found in these posting paths. Capture credits use order/payment locks and unique sources separately.

The [PostgreSQL regressions](evidence.md#red-and-green-per-correction) reproduced 40P01 and blocked checkout before #83. The combined run passed all 22 lock cases across both ledger settings, including reverse seller order, concurrent payouts, replays and rollback. Checkout and suspension tests cover stale ownership and reservation rollback. The bridge checks approval before posting. No new seller policy was added. Removing the advisory lock broke six of the first 20 cases in a separate mutation run. This cannot prove universal deadlock freedom. A hash collision could add contention. The payout write uses the same eligibility service when enabled, and evidence and balance checks when disabled. Neither write gets a report deadline.

**Informational · exports and closure.** The CSV tests check cursor cleanup, temporary files, connection reuse and SQL limits after cancellation. Both staging passes complete before HTTP success. A later transport interruption can still truncate the download, detectable by length. #84 uses the same historical item order IDs for shipments, returns and payments. A valid credit must match the allocation seller, while the outer check still catches either side of misattribution. Evidence counts use the same invalid rows as reasons. Sorted NOWAIT locks precede reassessment. Materializing one set of keys at a time costs memory.

**Medium · accepted performance limits.** Largest-store final closure still took 18.5–22.2 s, beyond the 15 s browser wait. Refresh before retrying. The 12 s read budget can still refuse eligibility. Keep PERF-02 after #36 and PERF-03 after PERF-02. A separate demo statistics experiment showed 22.83 s per payout check after vacuum versus 0.71 s after ANALYZE. Only demo generation refreshes its inventory tables. It can delay concurrent maintenance until commit. The extra VACUUM connection lives in the isolated test.

## Final admission measurement

DRF permissions precede the transaction. In `common/report_deadlines.py:24–42` CASE tries the account lock before a global slot without waiting. Concurrent tabs share that account limit. Commit or rollback releases both. Busy responses are localized 503s with `Retry-After: 5`. Timeouts offer no automatic retry. Only the paginated staff balance list explicitly skips the slot and retains its deadline. Stored history and queued work are separate. An export can hold the slot for 45 s. The browser serializes reports per session in each tab and drops stale queued requests. A combined PERF-06 read can use the same admission.

On the final combined tree, use an isolated migrated L copy (100,340 orders), PostgreSQL 16, Redis 7, Gunicorn on CPUs 0–2 and a generator on CPU 3. Use internal HTTP, one slot and a 12 s read limit. For each worker count, warm ordinary traffic for 4 s, run a 30 s baseline, then three 30 s mixed rounds and drain in-flight calls. Send a category GET every 250 ms. Two buyers clear, add and check out every 0.5 s after completion. Three sellers (28,700 / 288 / 288 entries) request yearly dashboard, series and top five products sequentially, stop on refusal or timeout and wait 2 s between pages.

| Workers / load | Visits (>1 s) | Purchases | Visit p95 | Checkout p95 | Full purchase p95 | Report HTTP 200 | Pages complete / busy / timeout | Ordinary failures |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 / baseline | 120 (0) | 81 | 0.24 | 0.24 | 0.37 | 0 | 0 / 0 / 0 | 0 |
| 3 / mixed | 360 (1) | 208 | 0.29–0.80 | 0.32–0.74 | 0.56–1.73 | 17 | 5 / 84 / 2 | 0 |
| 2 / baseline | 120 (0) | 83 | 0.20 | 0.22 | 0.39 | 0 | 0 / 0 / 0 | 0 |
| 2 / mixed | 360 (0) | 180 | 0.43–0.52 | 0.42–0.51 | 1.01–1.13 | 13 | 4 / 82 / 4 | 0 |

Times are seconds. Ranges span the three round p95s, using sorted index floor(0.95 × n). Checkout measures the POST alone. Each purchase checks all three responses. A page needs three successes. Busy and timeout counts are separate, including refusals after a prior successful call. Every busy response carried the expected retry header. Including warmup and baselines, the order count rose by exactly 570 to 100,910. The isolated database recorded zero deadlocks and had no advisory locks left after draining. The earlier [pre-fix runs](evidence.md#r-04-public-pages-and-purchases-beside-seller-reports-l) saw visit p95 above 23 s with three workers and above 28 s with two. These short warm runs support the storefront priority. They do not establish production capacity or fair access to reports.

## Candidate verification

`740563d7cdb0395be669f1f973c6682b7e7ca48b` contains #36–#74 and #76–#84. Recomputing each of nine integrations over `af176b2a2c91a3613ad004a4b86af942c6cb6c82` reproduced every tree, ending at `08cceab40f59f606bb4344897618c1ca75e6ffa4`. The [earlier conflict decisions](../validation.md#candidate-boundary) remain intact. #75, #85 and #86 are outside this local tree. It has no GitHub run.

Reused [logs](evidence.md) include 1,704 Django tests with autovacuum and a test-only fast hasher, 1,282 Vitest tests, 151 production-build Chromium tests with mocked APIs and one worker, and 46 isolated HTTP checks through mock refund and logout. Ruff, migration checks, strict schema, catalogs, build, both type checks and both npm audits passed. ESLint reported 10 warnings. Strict Python audit failed only on Pillow. The unchanged #57 dashboard assertion passed at ≤40 after failing at 41. The catalog export assertion is back to six.

**Low · development browser timing.** The split run passed 150/151. The trace for `auth-mfa.spec.ts:73` shows pending admin navigation at the 10 s assertion. Three development reruns and the production build passed. Cold compilation under memory pressure is plausible. The trace alone cannot establish that cause.

## Upgrade checklist

1. After authorization, confirm a supported stable artifact with the upstream fix on GitHub and PyPI for the runtime and CI platforms. Pin only that version in `backend/requirements/base.txt:12` on a dedicated branch. Check resolved wheels and rebuild the backend and worker images.
2. On the candidate with #38, run `python manage.py test apps.mediaopt --noinput -v 2` and affected accounts, content, products, returns and support tests in isolation. Check JPEG complexity, malformed EXIF, ICC, PNG 16-bit transparency, bounded output, WebP memory, private byte equality, access and worker derivatives.
3. Include #37 and #40. Run `python -m pip check`, `python -m pip_audit --strict --progress-spinner off -r requirements/production.txt` from backend, both npm audits and full application, browser and purchase-to-refund checks. Require green exact-head and combined CI, independent review and owner approval. Stop on failure and hold the release. Never waive an advisory.
4. Keep both policy switches off. [Power BI prerequisites](integration.md#power-bi-readiness) include consistent financial snapshots, adjudication or quarantine, signed reconciliation and separately approved extraction under load. Preserve the [synthetic unresolved counts](ownership-plan.md) of 47 / 2,018 / 341. Never infer ownership from today's products.
