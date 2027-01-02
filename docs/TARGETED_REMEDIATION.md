# Targeted financial, security and operational remediation

**2 January 2027 · Independent review requested · Merge and release blocked**

The five corrections are unmerged drafts. They preserve the [332-document review](DOCUMENTATION_SYNC_REPORT.md) and its historical results. The owner approved the specific Nginx image and digest. Pillow 13.1.0 is now published but the repository still pins vulnerable 13.0.0. A separate authorization, fresh validation and a green required gate are necessary.

## Revisions and scope

The starting point was the combined documentation in #103, including #102 and the review records in #87 and #101. The application reviewed in #100 was `3466d480ceb710c3b555cdb97ec8fe065c61d35d`. The [head inventory](#github-evidence) records all reviewed hashes and runs. Main remained at `4cd0cfdc0ad24e6bad92b383d18b398289ff1a13`.

| Draft and branch | Exact incremental commit | Parent | Integration point |
| --- | --- | --- | --- |
| #104 `fix/report-exports-and-ordering` | `d1543a90d0fb75c00470db3d1fb4ae91369dfdce` | #103 | After #52 and the #60, #70, #78 report work. Keep both deadline and cleanup tests |
| #105 `fix/financial-review-and-seller-statistics` | `d2f8f5263daa4d740d212f68d705b5e4bf04b90b` | #104 | Requires #36 ownership and capture evidence. Deliver the nullable API fields and all seller and staff clients together |
| #106 `fix/checkout-replay-after-response-loss` | `193a8b788b406862d0ca88d54a6acad82a70035e` | #105 | Uses the existing order replay contract, session checks and #66 cart serialization |
| #107 `fix/isolated-results-and-audit-recovery` | `282b7111825f8b50ae27f95a314770f654a646a0` | #106 | Align the settings, templates, root Compose and host preflight. Existing environments require a separate migration decision |
| #108 `fix/restrict-remote-container-privileges` | `3ce3f59b663a0581c99c31d222ca1b24c0687b79` | #107 | Validate the rendered roles after #107, retaining #47 DNS resolution and #55 and #69 compression behavior |

**Local combined revision** `a4e8b481f52f67b56b918948b457a3c93ce2b04a` has tree `ebba1be7a6010798f24e51bb104ea9bac469005d`. Its parent is #108. The only change is the approved #86 backend timeout from 20 to 30 minutes. To reproduce the tree on a disposable checkout, start at #108 and apply the one-commit diff of `e0f4e2bb20d10889bb25ee4eda08d9b58d7df927`. Compare the resulting tree and the backend workflow blob with the recorded tree and #86 respectively. Commit metadata can differ. The report is a separate documentation increment on #108 so the review diff contains no workflow changes.

## Finding decisions

Numbers follow the [original findings](DOCUMENTATION_SYNC_REPORT.md#possible-defects). “Corrected” describes this candidate, pending independent review.

| ID | Verdict | Evidence and scope |
| --- | --- | --- |
| 1 | Corrected in #105 with an owner decision outstanding | Stale demo order counts reproduced. Count recorded participation once per seller and order. The two unverified amounts are nullable. Existing closure and payout checks remain authoritative |
| 2 | Corrected in #104 | A vertical tab reached the Excel writer and raised `IllegalCharacterError`. Remove invalid XML characters before checking for formula prefixes |
| 3 | Corrected in #104 | Tied inventory leaders lacked a stable cutoff. Append product ID after quantity |
| 4 | Corrected in #105 | A new signed capture requiring review had no alert. Schedule an authorized in-app notice only after commit |
| 5 | Deferred by scope | Commission editing needs an approved commercial policy, permission model and audit trail |
| 6 | Already corrected externally | Main now requires the strict gate. No ruleset edit was needed |
| 7 | Open release prerequisite | Read-only environment inventory still had no `production` environment. Owner must configure protection and approval before any deployment |
| 8 | Corrected in #107 for templates and validation | Cache and results shared a logical database. Isolated tests confirm separate stores. No live loss was established or migration performed |
| 9 | Corrected in #108 for the remote roles | Default capabilities and privilege escalation were permitted. Runtime restrictions verified locally. Target-host permissions remain unverified |
| 10 | Corrected in #107 | Audit environment overrides were ignored. Startup and preflight now enforce bounded values |
| 11 | Owner decision | Schema and Swagger remain publicly reachable. [Policy options](security/README.md#schema-access-decision) are documented. Business API checks still apply |
| 12 | Corrected in #104 | Missing optional filters reproduced on three list schemas. Detail views and runtime handlers remain unchanged |
| 13 | Deferred by scope | Native confirmation dialogs remain. No redesign |
| 14 | Confirmed and corrected in #106 for a mounted attempt | Lost response led to an empty cart and no confirmation. No duplicate charge was observed. Recovery has explicit lifetime limits |
| 15 | Confirmed and corrected in #104 | Product and category ties changed the selected prefix. Add stable IDs after the existing sort keys |
| 16 | Drift confirmed and corrected in #108 | Cached 1.30.6 differed from approved 1.30.9. Both meet the DNS feature floor. No incompatible host outage was reproduced |

## Financial behavior

**Seller isolation.** [Recorded ownership](../backend/apps/orders/ownership.py) uses checkout evidence and consistent allocation evidence. Missing or contradictory ownership cannot route an old order to today's product owner. A multi-seller order counts once for each attributable seller, including pending and cancelled orders. This count cannot measure revenue. The [serializer](../backend/apps/accounts/serializers.py) makes one grouped read for a page with either ledger setting. The two-seller fixture expected 2 and 1 from a shared pending order, a cancelled order and an unattributed paid line.

**Money and closure.** Keep merchandise, captured payments, confirmed refunds, ledger liabilities and eligible payout distinct by currency. The profile lacks a single verified currency, sales definition and cutoff. `total_sales` and `balance` return JSON null. Clients must display unavailability, never coerce null to zero, and retain scoped report permissions. External clients assuming non-null decimals need review. A nonzero legacy balance can still conservatively hold an exit even if stale. A zero value cannot grant clearance. Reconcile unresolved evidence under the existing locked checks before proceeding. No ledger rewrite, inferred historical ownership, new commission policy or payout authorization was introduced. See [finance](finance/README.md#candidate-amendment-2-january-2027).

**Checkout.** The [mounted form](../frontend/src/features/orders/components/checkout-form.tsx) submits a random UUID as the existing optional body field `idempotency_key`. It compares user, session generation, cart, line snapshot and submitted details. Reconciled empty carts offer explicit confirmation of the original request. The server checks its user-scoped replay record and payload under the cart lock. A different payload under the same key is rejected. A fresh logical purchase needs a fresh key. The browser never automatically retries or stores the attempt in persistent storage. Reloading, leaving the form or changing sessions loses the key. Check order history before another purchase. The server can replay only while it retains the record. There is no cross-tab or cross-device recovery guarantee. See the [replay contract](../backend/docs/CHECKOUT_INTEGRITY.md#candidate-amendment-2-january-2027).

**Manual capture review.** Under the payment lock a newly created `capture_requires_review` event registers one robust post-commit callback. [Recipients](../backend/apps/settlements/review_notices.py) must be active, undeleted staff or superusers and pass the live payment management check. The urgent message carries no gateway reference, customer or bank data. Muted notification preferences, missing authorized staff, process interruption or delivery failure can leave a receipt without an alert. There is no durable delivery retry. Inspect the event trail, including older receipts and later successful captures, before taking action. A signed receipt or notice alone moves no money.

## Validation

### RED and GREEN evidence

Each row refers to the incremental parent and correction in the [revision table](#revisions-and-scope). Focused counts overlap the full suites and must not be added to them. Tests used synthetic data. PostgreSQL 16, Redis 7, task and mail settings, file storage and the browser server were isolated from development services.

| Draft | Before the correction | After the correction |
| --- | --- | --- |
| #104 | Two tests produced an Excel error and seven failed tie assertions. For 12 equal groups, IDs 2, 3, 4, 5, 1 displaced the expected ascending prefix. Three schema subtests independently failed | 24 focused tests passed. [Report ties](../backend/apps/analytics/tests/test_report_ties.py) use limits 5, 6, 5 and check revenue. [Spreadsheet tests](../backend/apps/analytics/tests/test_export_rows.py) preserve row count, source text and failure cleanup. [OpenAPI tests](../backend/config/tests/test_openapi_commerce.py) and strict generation passed |
| #105 | Three backend failures covered stale counts of 92 and 92, missing authorized notices and no delivery attempt. One seller UI test failed | 39 backend tests plus a two-test follow-up passed, including a one-query page check. 178 frontend tests passed. [Seller fixture](../backend/apps/accounts/tests/test_seller_figures.py) and [receipt tests](../backend/apps/settlements/tests/test_review_notices.py) exercise both ledger settings and transaction boundaries respectively |
| #106 | A mocked dropped reply showed an empty cart. The unit test saw an absent key. After server commit an unkeyed second request returned 400 | 16 Django and 232 frontend tests passed. Two focused Chromium tests passed with one worker. [Browser test](../frontend/e2e/checkout-replay.spec.ts) and [PostgreSQL test](../backend/apps/orders/tests/test_checkout_integrity.py) validate separate halves of the failure |
| #107 | Seven preflight assertions failed, with a follow-on missing-exception error. Requested 6 attempts and 7,200 seconds still yielded 4 and 1,800 | 19 host checks, 19 Django checks and 50 adjacent checks passed. [Limits](../backend/config/tests/test_operational_limits.py), [audit claims](../backend/apps/settlements/tests/test_audit_recovery.py) and real Redis probes passed |
| #108 | 13 policy subtests failed on the inherited role and image settings | Both [policy tests](../scripts/test_container_policy.py) passed, covering those cases. The approved image passed configuration, recovery and compression checks |

The first Excel and tie reproduction ran with the QA image's sqlparse 0.6.0. Subsequent Django checks used the repository pin 0.6.1. The intermediate workbook assertion was corrected for CR normalization by the XML reader. The raw sanitizer still has to preserve CR, LF and tab exactly. Mid-write failure injection preserves the original cleanup assertions after a vertical tab ceased to be an error.

### Financial and export checks

- The lost-response test committed one order, then retried both ways. With the original key it returned the existing order ID. One allocation and two reserved units remained, with no payment or ledger posting. The concurrent same-key test also requires one order. The browser test uses mocked requests, while the independent Django test writes through the real checkout API. No real provider participated.
- A tampered capture returned 403 without a receipt. Two review-required deliveries returned 409 and generated one generic alert per authorized recipient after commit. Ordinary staff were excluded. Rollback discarded the event and callback. Forced delivery failure left one durable receipt and the same financial state.
- The full PostgreSQL run covers seller reassignment, unresolved ownership, suspension, exit clearances, partial and full refunds, currency isolation, competing confirmations, reversed seller lock order, purchases during refunds and concurrent payouts. The checked scenarios establish regression coverage. They do not certify every historical record or provide a production reconciliation.
- Product export is the XLSX path. [Shared cell sanitization](../backend/apps/common/exports.py) precedes formula detection. English, German, Turkish, Persian and supplementary characters survive. An additional candidate probe wrote and reopened 2,501 generated rows with an invalid control preceding a formula prefix. All names reopened as protected text and 2,501 × 1,250 summed to 3,126,250. Numeric, decimal and date inputs kept their types. This was an in-memory writer probe, separate from the database-backed endpoint test.
- Orders, financial reports and seller statements use CSV. Preserve their existing scope, totals, separate statement escaping, streaming, deadline, cancellation, cursor and temporary-file tests. No fetch limit or deadline changed. List-only parameter types, allowed values and defaults are in [API contracts](../backend/docs/OPENAPI_CONTRACTS.md#candidate-amendment-2-january-2027).

### Combined suite evidence

| Exact GitHub head | Django | Vitest, 143 files | Chromium | Successful jobs |
| --- | --- | --- | --- | --- |
| [#104](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53221881465) | 1,707 | 1,293 | 169 | 12/14 |
| [#105](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53222633773) | 1,711 | 1,294 | 169 | 12/14 |
| [#106](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53222954053) | 1,712 | 1,295 | 170 | 12/14 |
| [#107](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53223284813) | 1,715 | 1,295 | 170 | 12/14 |
| [#108](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53223815895) | Cancelled | 1,295 | 170 | 11/14 |

**Backend evidence.** The [#107 full run](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53223284813/job/164818813686) passed 1,715 tests in 986.801 seconds. From that head to the candidate, Django applications, configuration, tests, requirements, development Dockerfile, Compose inputs and environment example are identical. The application and configuration trees are `15d9d04b0df2096a3b86b5149b677992b2f440be` and `a659ce8c21d83503d13378e48c48b17ab0e0f9cc`. The updated staging manifest is read by the report-slot test. That test passed on #108.

GitHub's [#108 backend annotation](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53223815895/job/164820540037) explicitly identifies the 20-minute job limit. The job lasted 1,217 seconds including cancellation. Its log contains the same first 1,647 test names as #107, ending with the concurrent return-claim test. There is no final Django success result on #108. The [#86 backend job](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52575005298/job/162676767301) succeeded. Its 30-minute workflow blob `64c0f8a53949b8bb71854b33fd5918079ecaa51b` matches the local candidate. A new complete CI run remains mandatory on the eventual integration head.

On the local combined revision the 68 remaining tests were selected by subtracting the #108 log names from the full #107 manifest. All 68 passed in 137.393 seconds using Django 5.2.20 and the isolated PostgreSQL and Redis services. The executed names matched the missing set exactly. These include the financial lock, audit claim, capture receipt, return concurrency and OpenAPI tests. The full-suite success belongs to #107. The local supplement closes the coverage gap without turning the cancelled run into a pass.

**Frontend and production builds.** The frontend tree `e4e358dfe96492395b9e1d07d7b3be0525cad1c9` is identical on #108 and the local candidate. The [frontend job](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53223815895/job/164820539806) passed Vitest, lint, type checks and Next.js production build with 181 static pages. The [hosted browser job](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53223815895/job/164820539918) passed all 170 tests using two hosted workers. The local Playwright 1.58.2 Chromium runner used one worker with the development server and mocked APIs. The 2,800 MiB container reached its memory limit after 91 successes. Docker recorded an OOM kill. The first affected navigation returned an empty response and later connections were refused. The interrupted run and traces were retained. Two fresh, sequential groups passed the remaining 42 and 37 cases under the same cap. Comparing the successful test names against the collected list verified 170 distinct passes with no missing cases. No timing threshold was changed.

The [monorepo integration](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53223815895/job/164820539827) passed with real API rendering. The [production API](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53223815895/job/164820539826) and [standalone frontend](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53223815895/job/164820539808) image jobs, static quality, gateway, staging recovery and load-script checks passed. Local candidate checks passed for Django system checks, migration drift, strict OpenAPI generation, Ruff on apps and config, and 24 offline Python script tests. No live load or deployment was performed.

### Dependencies and gate

- Local `npm ci` succeeded. Lockfile audits with `--omit=dev` and `--include=dev` both reported zero vulnerabilities. The two #108 npm jobs also passed.
- A clean Python virtual environment with writable `HOME=/tmp` in the disposable API image passed `python -m pip check`. The command `python -m pip_audit --strict --progress-spinner off -r requirements/production.txt --format json` inspected 61 resolved packages and exited 1. The sole finding was Pillow 13.0.0, GHSA-rr9w-vmjp-9cg9. sqlparse was 0.6.1. A fresh audit with the same environment after publication of Pillow 13.1.0 produced the same result. A prior home-directory error and an empty dependency result were discarded as invalid. No ignores, exceptions or automatic fixes were used.
- On 2 January [PyPI published 13.1.0](https://pypi.org/project/pillow/13.1.0/) with 84 non-yanked files, including a CPython 3.13 Linux x86-64 wheel. The [maintainer advisory](https://github.com/python-pillow/Pillow/security/advisories/GHSA-rr9w-vmjp-9cg9) identifies 13.1.0 as patched. At inspection the [general advisory index](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9) still had no first patched version. The affected mode-I ImageMath division or modulo path was absent in the application search. This does not clear the audit. No dependency was changed or tested against 13.1.0 in this mission.
- [Protect Main Branch](https://github.com/sinamoghtaderfar/mallbyte/rules/28203588) was active with a required PR, resolved conversations, zero minimum approvals, strict up-to-date **Mallbyte CI Gate** from GitHub Actions (15368), no bypass actors, no deletion or force push. No requested rule is missing. See [verification](ci-gate.md#verification-on-2-january-2027). No settings were changed.

### Operational checks

**Redis and audit recovery.** On isolated Redis 7, a queued test message in database 0 and a Celery result in 2 survived removal of the test key in cache 1. No database was flushed. Distinct database numbers do not isolate memory or availability. Confirm provider support for logical databases, aliases and credentials. A database-zero-only service needs separately approved endpoints. Pause dispatch, drain workers, wait for old results to be consumed or expire, and keep the old store. Align every role before resuming. Never copy active results or clear quota, throttle, admission or session keys. Follow the [cutover and rollback procedure](operations/README.md#redis-and-audit-settings).

`FINANCIAL_AUDIT_MAX_ATTEMPTS` defaults to 4 total attempts and accepts 1–10. `FINANCIAL_AUDIT_LEASE_SECONDS` defaults to 1,800 and accepts 60–86,400. The override probe read 6 and 7,200. Tests cover invalid values, competing claims, fresh and stale owners, failed runs, exhaustion and recovery. A short lease may repeat computation and a long lease delays recovery. Review in-flight claims before changing either setting. No running policy or recovery schedule was activated. See [environment settings](operations/ENVIRONMENT.md#redis-and-background-jobs).

**Runtime.** The isolated staging-derived stack used a production API image, synthetic TLS and disposable services. It collected 159 static files and passed dependency, scheduler, worker and media probes. One Beat dispatcher held the lock. Worker and Beat exited cleanly. A dump restored to a fresh database showed 154 migration records. This does not prove target-host recovery, media restore or off-site retention.

- API, worker and Beat ran as UID 1000 and the gateway as UID 101. Effective capabilities were zero and `NoNewPrivs` was 1. Application roots were read-only and temporary paths writable. Initialization uses the web role. The existing frontend restrictions were retained.
- Staging, production and gateway tests use `nginx:1.30.9-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce`. This [stable version](https://nginx.org/en/download.html) exceeds the [1.27.3 resolution requirement](https://nginx.org/en/docs/http/ngx_http_upstream_module.html#resolve) and includes [upstream fixes](https://nginx.org/en/security_advisories.html). Recheck the digest and advisories before any rollout.
- `nginx -t` passed with a benign warning about the user directive under a non-root master. Static and public media, API health and gateway health returned 200. Public media included CSP. Private media and analytics, returns and support attachment probes returned 404. The gateway had no private volume. A 16 MiB body returned 413 under the 15 MiB limit. Django regression coverage includes private originals and authorized return attachments. JSON and CSV compression passed, excluding authentication responses.
- The [gateway job](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53223815895/job/164820539830) and local replacement fixture passed. Changing the real isolated API container's address produced one initial 3-second timeout after readiness, then five consecutive HTTP 200 responses with no manual reload. Zero HTTP 502 responses were observed in that probe. No persistent stale address was demonstrated. A single replacement cannot establish zero downtime.
- The operator must verify volume ownership and mappings for UID 1000, public read access for UID 101, no private gateway access, writable temporary directories, buffering memory and target-host health checks. Stop if incompatible. Do not repair permissions on live data during diagnosis. Retain the last compatible secure image and manifests as a pair. See [runtime paths](operations/README.md#gateway).

## Controlled integration

This was a private Git object and index rehearsal using `git merge-tree`. No shared branch changed. The following order covers the 73 existing heads exactly once. It excludes the future Pillow change and does not authorize integration.

1. Obtain separate approval for the Pillow pin. Validate it with #38, including private byte preservation, JPEG limits, grayscale transparency, WebP memory and upload rejection. Build one dependency-security unit with #37 → #40 → #95 → #98 and that pin. Require the complete green gate on this unit before proceeding.
2. Apply #102 → #44 → #86 → #36 → #84 → #53 → #83 → #49 → #79 → #60 → #70 → #78 → #73 → #74 → #82 → #45 → #52 → #81 → #46.
3. Continue #48 → #58 → #61 → #66 → #47 → #55 → #69 → #50 → #51 → #38 → #65 → #71 → #59 → #62 → #68 → #54 → #56 → #57 → #72 → #80 → #64 → #77 → #76.
4. Continue #88 → #89 → #90 → #91 → #92 → #93 → #94 → #96 → #97 → #99 → #100 → #101. Skip the duplicate dependency patches identified below.
5. Apply #39 → #41 → #42 → #43 → #63 → #67 → #75 → #85 → #87 → #103. Keep both synchronization increments intact.
6. Apply only the incremental ranges #103..#104 → #104..#105 → #105..#106 → #106..#107 → #107..#108 and then the documentation-only increment. The [revision table](#revisions-and-scope) identifies the actual parents. Do not reapply entire stacked PR diffs or the local #86 copy.

**Rehearsal results.** The six conflict points were #74, #45, #52, #51, #38 and #65. Reuse the reviewed resolutions from `740563d7cdb0395be669f1f973c6682b7e7ca48b` only for the [recorded conflict files](PR_INTEGRATION_REGISTER.md#known-conflicts). Recheck both sides on any changed base. The first 68 heads reproduced tree `d9273a921fac0f9e8a7bef73d4da58821965d6f3`, exactly #103 plus the #86 workflow. All five new increments applied without new conflicts and reproduced the combined tree. A further rehearsal of the 14 Markdown files retained the #86 workflow and changed no application or infrastructure file. The report PR description records the final tree including documentation.

Stable patch IDs matched for #95 and its #96 copy (`abb16586e55897355093c8903f9b81de4718f513`), #98 and its #99 copy (`f6e19741d4739bf40563228a1117f96ad89ce227`), and #86 and the local validation copy (`1d85fc00c6f3ba1b0ab6ea9bee9937c5f5a1c771`). The gate must pass at each future main-targeting revision. A different head, Pillow pin or resolution requires a new rehearsal. Stop on any unexplained financial difference, isolation failure, cancelled job or red gate.

## Release boundary and rollback

**Before integration.** Obtain independent review of these five increments. Authorize the dependency change separately. Review the resolved tree and all untrusted upload paths, rerun the audits and require green CI. No rule relaxation or advisory exception is permissible. The documentation review targets #108 to isolate the Markdown changes. The [PR workflow](../.github/workflows/pr-ci-gate.yml) targets main only. A missing run on another base provides no acceptance evidence.

**Before release.** Keep the [mandatory roadmap](ROADMAP.md#mandatory-before-release). Rehearse migrations `orders.0006` and `products.0015` on a disposable restore. PERF-02 and PERF-03 wait for #36 on main. Preserve the later PERF-06 decision, remaining payment report and queue work, historical ownership decision or quarantine, Financial Snapshot Consistency and signed reconciliation. Verify operator approvals, protected production environment, host command, certificates, mail, outer proxy, media restore and staging smoke tests. Neither staging nor production was changed. BI and production extraction remain blocked by the [readiness checklist](../business-intelligence/docs/READINESS_CHECKLIST.md).

**Owner decisions.** Confirm the consumer rollout of nullable fields before integration. Define any future sales metric, currency and cutoff separately. Adjudicate unresolved ownership or stale exit holds from evidence. Review payment notification preferences and assign manual receipt review coverage. Decide schema exposure, Redis topology and drain window, audit policy and target-host filesystem permissions before operation. No new retention, quota, schedule, payment provider or deployment policy was activated.

**If a regression appears.** Stop the affected unit. Preserve order keys, reservations, receipts, ledger and audit rows. Reconcile server state before retrying any purchase. Roll back seller clients with their serializer. If notification dispatch must be withdrawn, continue manual event review. Withhold an unsafe export instead of returning partial or executable cells. For Redis, drain and reconcile active work before reverting settings to verified isolated stores. Retain the last secure compatible manifest and image together. Any reversal requires a reviewed change and the normal gate.

**Optional later work.** Native dialog replacement and additional gateway capacity may be evaluated separately. Commission management requires its own financial and permission design. There is no authorization here for new optimization, storage controls or a BI implementation.

## Targeted handoff for Claude

Review the five parent-to-child diffs above, then compare the reproduced tree with the local candidate. Use the existing [regression evidence](#validation) first. Prioritize material defects with a file, line, reproduction and impact.

1. For #104, test control removal before formula detection, Unicode and cell types, cleanup after an injected error, tied prefixes, and exact list-only OpenAPI definitions.
2. For #105, inspect per-seller evidence, null consumers and legacy holds with either ledger setting. Verify live permission checks, rollback, muted recipients, duplicate signed messages and callback failures. Check that the alert cannot authorize money movement.
3. For #106, try a lost reply after commit, changed payload, cart or account, concurrent retries and a remount. Distinguish the mounted guarantee from the documented loss of browser state.
4. For #107, check logical Redis separation, alias limits, drain and rollback safety, invalid settings, lease ownership and bounded recovery. Do not touch shared stores.
5. For #108, review the approved digest, writable paths, public and private mounts, body limit, DNS replacement and worker shutdown. Verify that #86 contributes only the time limit. Record external blockers separately from implementation findings.

## GitHub evidence

Read-only snapshot on 2 January 2027, before publication of this report. All 73 PRs were open drafts targeting main. Each run was matched to its exact head SHA. Links in the third column open the corresponding run and show successful jobs over total jobs. **Every listed run failed both the Python audit and Mallbyte CI Gate.** The last column lists additional failures or cancellations. The 54 runs with 12 jobs predate the two npm jobs on their branches. Historical checks reflect dependency data at run time.

| Draft | Head SHA | Jobs passed | Additional issue |
| --- | --- | --- | --- |
| [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) | `2f2776c4ff61f47a80eac6f28de98f7af2ceeb6b` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51251719104) | — |
| [#37](https://github.com/sinamoghtaderfar/mallbyte/pull/37) | `d5e02915dbe62c26b6166b478ddb12757bfb5c31` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51263027557) | — |
| [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) | `466dde3c45911177f7fe636a79f3498ae70cee0f` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52166051310) | — |
| [#39](https://github.com/sinamoghtaderfar/mallbyte/pull/39) | `cf24bd0592d26a3e048fc4ea6a958f12eff21079` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51431159787) | — |
| [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) | `da1e73c2d3614c0db921cf203596c8034c5900cf` | [12/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51465996919) | — |
| [#41](https://github.com/sinamoghtaderfar/mallbyte/pull/41) | `432037f0ce9fd1e68f1986863a1ee2fe008303a4` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51608778907) | — |
| [#42](https://github.com/sinamoghtaderfar/mallbyte/pull/42) | `8008a8ccd6d6c5c3f7c61ea3609f593a6c36377e` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51627126596) | — |
| [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43) | `d9cb9fa14080ddc1157f4c3f1928b8782f90e592` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51811209618) | — |
| [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44) | `4b94d7ed3317184db8ccb072b114810f04af55af` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51815936815) | — |
| [#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45) | `a5ccfbe947a33677bf92e7b5dd008aedd062314c` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51850164841) | — |
| [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46) | `271625c1b82b91499a30161ee2ea762c0197170c` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51819111612) | — |
| [#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47) | `40fb1d99de6934b96cf01bb415713b250a1afdd5` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51850295555) | — |
| [#48](https://github.com/sinamoghtaderfar/mallbyte/pull/48) | `bf390dac4219161cbb45ce3901b77c525e84b465` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51880294653) | — |
| [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49) | `40bc07a4f3cdbb07d331375b48518dac16d060b1` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51881087109) | — |
| [#50](https://github.com/sinamoghtaderfar/mallbyte/pull/50) | `1ceeeb6ba5cc72443fc6574d86abba069ec01145` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51881800856) | — |
| [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51) | `f46a5993095a72e3f4f29208538fb18c1297540f` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51950246411) | — |
| [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52) | `f13fbb502e2dac0c8b587ba679e2f1d416705456` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51953370882) | — |
| [#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53) | `1586a241787c3a57dfe21fd2d0b8161b4e276ba2` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51985456419) | — |
| [#54](https://github.com/sinamoghtaderfar/mallbyte/pull/54) | `60ba668f1955455b9e79dd41687b3fc19d80b81c` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51992045568) | — |
| [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55) | `1dad2118a179acb9e3506739720f950ca644d959` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51994091256) | — |
| [#56](https://github.com/sinamoghtaderfar/mallbyte/pull/56) | `943f1d5222d029643a7af795d029d7704ab18516` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51997380718) | — |
| [#57](https://github.com/sinamoghtaderfar/mallbyte/pull/57) | `b3413c77e2f098a4792cb8e85102b8631577d5a3` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52046859466) | — |
| [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58) | `6c051de4e11d708b2e6fd718419ef0e6d3e473ef` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52081705924) | — |
| [#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59) | `978e5bcd298c9ef5e64f97f20f181bae17bc08ba` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52025039716) | — |
| [#60](https://github.com/sinamoghtaderfar/mallbyte/pull/60) | `fdb138f1cbb1aa299fd4798a58334cdc10432ee4` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52032644966) | — |
| [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61) | `1cf3a2a9f7bd1c1a0f38a8d67153f411cb4150ce` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52084237745) | — |
| [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62) | `d9fd4581eaa3152948ef9fef728bd4fd514e4540` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52072238085) | — |
| [#63](https://github.com/sinamoghtaderfar/mallbyte/pull/63) | `4562daddb17a60235ec8a08a05cbd69f5afe7891` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52185575766) | — |
| [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64) | `54f8cdb4341804032dc6bbcb7d66715773b87b17` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52178641037) | — |
| [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65) | `3fd106468c2ffa6197c412dd1c7d3c6ba87b76e6` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52182598399) | — |
| [#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66) | `442e419a48e20e8d2d1ab44bb00fcbd2fb7fb6d3` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52210908832) | — |
| [#67](https://github.com/sinamoghtaderfar/mallbyte/pull/67) | `08e03da71c1fce68eaf45f4d34708561440d3194` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52210937245) | — |
| [#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68) | `60c2a57d199314d3b9b7b8429b80551f3133ce21` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52211114312) | — |
| [#69](https://github.com/sinamoghtaderfar/mallbyte/pull/69) | `99e7382e938777d9b6619cbd4e12e609432f5575` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52211141079) | — |
| [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70) | `a356a65051fa87531abec51bbb709b9c32dfed95` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52308554807) | — |
| [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) | `4244cda1b5f6cf5debda10cfe3cc4a15ca2b4bd7` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52309602016) | — |
| [#72](https://github.com/sinamoghtaderfar/mallbyte/pull/72) | `0ceaf275bcdd1c57881bd5d85cb3d0891cf6cc3c` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52310307030) | — |
| [#73](https://github.com/sinamoghtaderfar/mallbyte/pull/73) | `2a9f4eabbc0b88874bb3ae9f846c0df5c4ed7501` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52310745649) | — |
| [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74) | `58d6abb29ddb9c70807936455db37419a4db75f9` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52433785613) | — |
| [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75) | `e17c748ab47dfd3be562f6ba1ba26fc339f1f6fe` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52435444628) | — |
| [#76](https://github.com/sinamoghtaderfar/mallbyte/pull/76) | `12f7525605997cfd4fac7f367adaf2ab6ba9777a` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465093868) | — |
| [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77) | `677b68dffb2f46dd75a2bcf5a55a944a491009f6` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465104422) | — |
| [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78) | `1edb1d266c584c0d009a09b7e9e87de2607d1100` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465119254) | — |
| [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79) | `b3674f479c5d8385ca95a2b24a5b0e4ceb02ab74` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465130684) | — |
| [#80](https://github.com/sinamoghtaderfar/mallbyte/pull/80) | `1801dce62233323cff6d1f3fcbc06d41289753de` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465144348) | — |
| [#81](https://github.com/sinamoghtaderfar/mallbyte/pull/81) | `da0a3d1bd9579a53ee009ddbdbdb543a99b4d188` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465154605) | — |
| [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) | `64b945c7299ef2591e63cb5aa7546ae997887853` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52550823492) | — |
| [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) | `7104f4efff317d34492b970613deb06018ba515d` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52467050407) | — |
| [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) | `17fa17952986caa638398f8a691fe6b363a3ca71` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52550833806) | — |
| [#85](https://github.com/sinamoghtaderfar/mallbyte/pull/85) | `454dac1b2abcc8efe7af6284ecdc6e79b14202c3` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52568621449) | — |
| [#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86) | `e0f4e2bb20d10889bb25ee4eda08d9b58d7df927` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52575005298) | — |
| [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) | `23656968cfffd9a1b81b01ef56384bd4937eb043` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52582452869) | — |
| [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) | `ad18ff5d1257b5d58ba22f462b86553482c7cb18` | [12/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52638725161) | — |
| [#89](https://github.com/sinamoghtaderfar/mallbyte/pull/89) | `7cfbe1c399a6452b0eaa92b6aa7999d95fb66ff0` | [11/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52639083548) | Django cancelled |
| [#90](https://github.com/sinamoghtaderfar/mallbyte/pull/90) | `b1248baf38a18f260bb626832845299955d3c476` | [12/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52639134469) | — |
| [#91](https://github.com/sinamoghtaderfar/mallbyte/pull/91) | `289b1f4a0e20ab5b1952f60901d7d6f0d25a9527` | [12/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52640304462) | — |
| [#92](https://github.com/sinamoghtaderfar/mallbyte/pull/92) | `263c62cf4198c94ac537aed450d4221d010e58d6` | [10/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52669457057) | full npm audit failed, Django cancelled |
| [#93](https://github.com/sinamoghtaderfar/mallbyte/pull/93) | `eaaaec20cd135f3d11259fcb9afd3e385ad59116` | [11/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52672879309) | full npm audit failed |
| [#94](https://github.com/sinamoghtaderfar/mallbyte/pull/94) | `e869eda3fc5540453d276cd3ab7f9a9a866aebf5` | [10/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52673579174) | full npm audit failed, Django cancelled |
| [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) | `29f7fdb7d2295135342a95db1ad26b5a29417da8` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52818758199) | — |
| [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96) | `d566360766c62ac8f4aeb5447c0761edd80bdebb` | [11/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52819865500) | full npm audit failed |
| [#97](https://github.com/sinamoghtaderfar/mallbyte/pull/97) | `23edc8047c18d5d4ca87e453dcf520a583788153` | [11/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52824699105) | full npm audit failed |
| [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98) | `0935451fcd019856cfa755680f99e40bc6eb8541` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52877065386) | — |
| [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99) | `0615f59f8b2bb1787b19b093852dc87b9f46fb44` | [12/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52878418803) | — |
| [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) | `3466d480ceb710c3b555cdb97ec8fe065c61d35d` | [12/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52883343946) | — |
| [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) | `f5994ce7fb83383e61c39940e284111ade819e55` | [11/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52890485796) | Django cancelled |
| [#102](https://github.com/sinamoghtaderfar/mallbyte/pull/102) | `9af788a1d3a25e8fc9f5dc0be3098aed637b9041` | [10/12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53215645971) | — |
| [#103](https://github.com/sinamoghtaderfar/mallbyte/pull/103) | `eb771e8573db4c11edf350434d7cae6660b8182d` | [12/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53215647351) | — |
| [#104](https://github.com/sinamoghtaderfar/mallbyte/pull/104) | `d1543a90d0fb75c00470db3d1fb4ae91369dfdce` | [12/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53221881465) | — |
| [#105](https://github.com/sinamoghtaderfar/mallbyte/pull/105) | `d2f8f5263daa4d740d212f68d705b5e4bf04b90b` | [12/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53222633773) | — |
| [#106](https://github.com/sinamoghtaderfar/mallbyte/pull/106) | `193a8b788b406862d0ca88d54a6acad82a70035e` | [12/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53222954053) | — |
| [#107](https://github.com/sinamoghtaderfar/mallbyte/pull/107) | `282b7111825f8b50ae27f95a314770f654a646a0` | [12/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53223284813) | — |
| [#108](https://github.com/sinamoghtaderfar/mallbyte/pull/108) | `3ce3f59b663a0581c99c31d222ca1b24c0687b79` | [11/14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/53223815895) | Django cancelled |
