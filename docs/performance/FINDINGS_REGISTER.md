# Performance findings register

> **1 January 2027.** This register keeps the original problems, causes and criteria. What has been done about each finding since then is in the [performance status](STATUS.md).

Confirmed findings of the audit of 25 December 2026, and the suspicions its measurements disproved. Line numbers refer to `4cd0cfdc`. S, M and L are the [three datasets](BASELINE.md#data), and labels such as **Measured** and **Prototype** are explained in the [README](README.md#how-to-read-the-numbers). The [roadmap](OPTIMIZATION_ROADMAP.md) puts the corrections in order. Commands in the "Reproduce" rows are short forms, and the [README](README.md#reproduce) shows how to start each script.

## Scales

| Term | Meaning |
| --- | --- |
| Severity high | An ordinary function fails, is wrong, or takes many seconds at a realistic data size, or one user can block others |
| Severity medium | A cost or a risk that grows with data or traffic and is noticeable today in some cases |
| Severity low | Waste without a noticeable effect today |
| Confidence high | Measured, and the cause was proven by changing only that cause |
| Confidence medium | Measured, and the cause follows from the query plan or the code |
| Complexity small | One place, no data change |
| Complexity medium | Several places or a migration |

No product document defines a response time target. The acceptance numbers below are proposals for the benchmark host and its datasets, not production targets.

## Overview

| ID | Finding | Severity | Confidence | Priority |
| --- | --- | --- | --- | --- |
| [PERF-01](#perf-01) | PostgreSQL compiles report statements for longer than it runs them | High | High | P0 |
| [PERF-02](#perf-02) | One report classifies all refund evidence up to seven times | High | High | P1 |
| [PERF-03](#perf-03) | The payments export scans all refunds once per payment | High | Medium | P1 |
| [PERF-04](#perf-04) | The catalog adds up all stock before it takes a page | High | High | P1 |
| [PERF-05](#perf-05) | Search folds names while it reads | High | High | P1 |
| [PERF-06](#perf-06) | Seller analytics adds up rows in Python | Medium | High | P2 |
| [PERF-07](#perf-07) | The order list has no order | High | High | P0 |
| [PERF-08](#perf-08) | Page reloads use up the sign-in limit | High | High | P0 |
| [PERF-09](#perf-09) | The gateway keeps the address of a replaced API container | High | High | P0 |
| [PERF-10](#perf-10) | A few long requests occupy every web worker | High | High | P1 |
| [PERF-11](#perf-11) | Checkout locks seller accounts exclusively | High | High | P1 |
| [PERF-12](#perf-12) | Exports are built in memory | Medium | High | P2 |
| [PERF-13](#perf-13) | Long reports block the only queue | Medium | High | P2 |
| [PERF-14](#perf-14) | API responses are not compressed | Medium | High | P2 |
| [PERF-15](#perf-15) | Dashboards run one count per status | Medium | Medium | P2 |
| [PERF-16](#perf-16) | 22 indexes exist twice | Low | High | P2 |
| [PERF-17](#perf-17) | The task log is never cleaned up | Medium | High | P2 |
| [PERF-18](#perf-18) | A visitor's page loads its data twice | High | High | P1 |
| [PERF-19](#perf-19) | Upload rate and pictures per product have no limit | Medium | High | P2 |
| [PERF-20](#perf-20) | The load test script could not start | Low | High | Fixed here |
| [PERF-21](#perf-21) | Signed-in pages jump when the session is known | Medium | High | P2 |
| [PERF-22](#perf-22) | Each page builds its own header and footer | Low | High | P2 |
| [PERF-23](#perf-23) | An HTML error page is shown letter by letter | Medium | High | P2 |
| [PERF-24](#perf-24) | A busy API makes an existing product "not found" for search engines | Medium | High | P2 |
| [PERF-25](#perf-25) | Staff screens read whole lists, one page after the other | High | High | P1 |

## Confirmed findings

<a id="perf-01"></a>
### PERF-01: PostgreSQL compiles report statements for longer than it runs them

| | |
| --- | --- |
| Class | Confirmed performance bottleneck |
| Component | Database connections of the API and the workers |
| Code | [base.py:117](../../backend/config/settings/base.py#L117) and [production.py:31](../../backend/config/settings/production.py#L31) set no JIT option. The affected statements come from [refund_evidence.py:378](../../backend/apps/settlements/refund_evidence.py#L378), [:409](../../backend/apps/settlements/refund_evidence.py#L409), [:420](../../backend/apps/settlements/refund_evidence.py#L420) and [filters.py:83](../../backend/apps/products/filters.py#L83). |
| Reproduce | `api_probe.py --group admin` on L, once with server defaults and once with `BENCH_PGOPTIONS="-c jit=off"` |
| Baseline | Dashboard for one month: 15.4 s on M and 44.8 s on L. Reconciliation report: 96.1 s on L. One request at a time. |
| Cause | The planner overestimates these statements. Above a cost of 100,000 PostgreSQL compiles them, and the compilation takes 10 to 40 times as long as the execution. |
| Business impact | Finance and platform screens exceed the browser's 15 seconds from 10,000 orders on. A few of these requests stop the shop ([PERF-10](#perf-10)). |
| Correction | Open application connections with `jit=off`, or set it on the database role |
| Expected | **Measured** with `jit=off`: dashboard 1.0 s on M and 4.3 s on L, reconciliation 15.4 s on L. The [mixed load](LOAD_TEST_RESULTS.md#mixed-traffic-on-m) with 25 VUs completes only without JIT. |
| Complexity | Small, one connection option |
| Security | No effect |
| Financial correctness | No effect. Five reports returned identical content with and without JIT. |
| Regression tests | A test that the application's connection reports `jit` as `off`. The existing suites of analytics and settlements stay green. |
| Depends on | Nothing. Ship it before or with [PR #36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), which runs the same statements for every seller. |
| Accept when | On L the month dashboard answers within 5 s, `pg_stat_statements` shows no compiled functions for application statements, and the five report bodies are unchanged |

<a id="perf-02"></a>
### PERF-02: One report classifies all refund evidence up to seven times

| | |
| --- | --- |
| Class | Confirmed performance bottleneck |
| Component | Settlement evidence rules and their callers |
| Code | [refund_evidence.py:159](../../backend/apps/settlements/refund_evidence.py#L159) and [:409](../../backend/apps/settlements/refund_evidence.py#L409), called from [financial.py:241](../../backend/apps/analytics/financial.py#L241), [exports.py:195](../../backend/apps/analytics/services/exports.py#L195), [settlements/views.py:56](../../backend/apps/settlements/views.py#L56) and [reconciliation.py:64](../../backend/apps/settlements/reconciliation.py#L64) |
| Reproduce | `api_probe.py --group admin --plans` lists the statements. `prototype.py --match evidence` compares both ways. |
| Baseline | 4 classifications for the dashboard, 6 for the series and 7 for reconciliation. One takes 1.2 s on L without JIT. |
| Cause | Every figure asks for the valid refunds again. The over-refund rule starts from all payments, so its cost follows the number of payments and not of refunds. |
| Business impact | Report time grows with the whole platform, also for a report about one day |
| Correction | Classify once per request or report and pass the identifiers on. Restrict the over-refund rule to payments that have refunds. |
| Expected | **Prototype**: three figures in 1.1 s instead of 2.3 s on L without JIT, with the same totals |
| Complexity | Medium. The rules stay in one module, and the callers change. |
| Security | No effect |
| Financial correctness | Sensitive. The rules must keep failing closed, and all figures of one report must use the same result, which also removes a source of inconsistency inside a report. |
| Regression tests | `apps/settlements/tests/test_refund_evidence_*.py`, `apps/analytics/tests/test_refund_evidence_*.py`, and a new query-count test per report |
| Depends on | PR #36, which adds callers. Snapshot consistency stays a separate task. |
| Accept when | Each report runs one classification statement, its body is identical to the previous version on S, M and L, and the month dashboard on L takes 3 s or less without JIT |

<a id="perf-03"></a>
### PERF-03: The payments export scans all refunds once per payment

| | |
| --- | --- |
| Class | Confirmed performance bottleneck |
| Component | Platform CSV export and scheduled payments report |
| Code | [exports.py:195-213](../../backend/apps/analytics/services/exports.py#L195) |
| Reproduce | `api_probe.py --group export --match payments` on M and L |
| Baseline | One month on L: 36.7 s, or 15.1 s without JIT. All time on L: fails after 60 s in both cases. |
| Cause | Two correlated subqueries per payment. PostgreSQL answers one of them with a full scan of all confirmed refunds. |
| Business impact | The all-time export cannot be downloaded at 100,000 orders. The scheduled report has no 60-second limit and blocks a worker process instead ([PERF-13](#perf-13)). |
| Correction | Total the valid and invalid refunds once per payment, then join them |
| Expected | **Estimate**: the time of the orders export for a similar number of rows, about 12 s for all time on L |
| Complexity | Small, one function |
| Security | No effect. Keep the spreadsheet escaping of [exports.py](../../backend/apps/common/exports.py). |
| Financial correctness | Sensitive. Amounts, the count of invalid confirmations and the cutoff must stay the same per row. |
| Regression tests | `apps/analytics/tests/test_refund_count_and_export_contract.py`, `test_refund_evidence_reporting_v2.py`, and a new test that the number of statements and scans does not grow with payments |
| Depends on | [PERF-01](#perf-01). Best done together with [PERF-02](#perf-02). |
| Accept when | The all-time export on L finishes within 20 s, and its content on M is identical to the current export |

<a id="perf-04"></a>
### PERF-04: The catalog adds up all stock before it takes a page

| | |
| --- | --- |
| Class | Confirmed performance bottleneck |
| Component | Product listing, filters and home page |
| Code | [querysets.py:51-64](../../backend/apps/products/querysets.py#L51) |
| Reproduce | `prototype.py --match catalog` and `api_probe.py --group storefront` on L |
| Baseline | First page: 57, 108 and 797 ms on S, M and L. Newest products on the home page: 1,187 ms on L. |
| Cause | The query joins stock and warehouses for every visible product and groups them, then sorts and keeps 20 |
| Business impact | The most visited pages slow down with every added product, and one listing keeps a CPU core busy for most of a second |
| Correction | Select the page first, then read stock for its products. Use `EXISTS` for the stock filter. |
| Expected | **Prototype**: 20 ms instead of 726 ms for the statement on L, with the same products and stock |
| Complexity | Medium. The same queryset also serves filters, search and the catalog export. |
| Security | Keep the visibility filter in the first step |
| Financial correctness | No effect on prices. The stock figure must match, because it decides whether a product can be bought. |
| Regression tests | `apps/products/tests/test_saleable_stock.py`, `test_visibility_and_ownership.py`, `test_category_filtering.py`, and a comparison of all pages before and after |
| Depends on | Nothing |
| Accept when | The first and last page, the stock filter and the three home page lists answer within 100 ms on L with unchanged content |

<a id="perf-05"></a>
### PERF-05: Search folds names while it reads

| | |
| --- | --- |
| Class | Confirmed performance bottleneck |
| Component | Storefront search |
| Code | [filters.py:83-101](../../backend/apps/products/filters.py#L83), [views.py:299-322](../../backend/apps/products/views.py#L299), [search.py](../../backend/apps/localization/search.py) |
| Reproduce | `prototype.py --match search` on L, and `api_probe.py --match search` |
| Baseline | On L: 10.4 s for a word that half the catalog contains, 2.8 s for two letters, 2.7 s for one exact product |
| Cause | Names and SKUs are folded in every query, and the stored folded text exists only for descriptions. Patterns of one or two letters cannot use a trigram index at all. |
| Business impact | Search is unusable at 50,000 products for common words, and every such request holds a web worker for seconds |
| Correction | Store the folded name and SKU as generated columns with trigram indexes, rank on them, and page before aggregating stock |
| Expected | **Prototype** on L: 0.25 s instead of 11.0 s for the common word, 43 ms instead of 2.6 s for one product, and 51 ms instead of 9.6 s for two letters, with the same products, order and totals |
| Complexity | Medium, with a migration that adds generated columns and rewrites the product table once |
| Security | No effect |
| Financial correctness | No effect |
| Regression tests | `apps/localization/tests/test_search.py`, `apps/products/tests/test_translations.py`, and a fixed list of terms in all four languages whose results stay the same |
| Depends on | [PERF-04](#perf-04), which changes the same listing |
| Accept when | On L a common word takes 500 ms or less and one product 100 ms or less, with the same products in the same order |

<a id="perf-06"></a>
### PERF-06: Seller analytics adds up rows in Python

| | |
| --- | --- |
| Class | Confirmed performance bottleneck |
| Component | Seller dashboard |
| Code | [seller_services.py:71-217](../../backend/apps/analytics/seller_services.py#L71) |
| Reproduce | `prototype.py --match "seller analytics"` and `api_probe.py --group seller` |
| Baseline | The seller with 9,400 orders waits 2.0 s for a month and 6.6 s for a year on L. The median seller with 94 orders waits 61 ms. |
| Cause | Every sold line of the period is loaded and added up in Python |
| Business impact | The best sellers get the slowest dashboard |
| Correction | Grouped statements for the totals and the series |
| Expected | **Prototype**: 0.96 s instead of 5.1 s for a year on L, and 0.43 s without JIT, with the same totals |
| Complexity | Medium |
| Security | The seller filter must stay in every statement |
| Financial correctness | Sensitive: gross, discount, refund and rounding must match the current figures exactly |
| Regression tests | `apps/analytics/tests/test_seller_analytics_api.py`, `test_financial_hardening.py`, and a comparison for all sellers of M |
| Depends on | PR #36, which changes the same module |
| Accept when | The large seller's year takes 1 s or less on L without JIT, and the figures of all sellers on M are identical |

<a id="perf-07"></a>
### PERF-07: The order list has no order

| | |
| --- | --- |
| Class | Confirmed correctness risk |
| Component | Customer and staff order list |
| Code | [orders/views.py:206](../../backend/apps/orders/views.py#L206), and [admin/orders/page.tsx:44](../../frontend/src/app/%5Blocale%5D/%28admin%29/admin/orders/page.tsx#L44) for the staff page |
| Reproduce | Request `/api/orders/orders/` as an administrator on S and compare the first with the last page |
| Baseline | 53 pages on S. The oldest orders are on page 1, and the newest order is on page 53. The staff page shows page 1 only. It has no page controls, and its status filter looks only at those 20 orders. |
| Cause | Django drops the model's default ordering from a query with an aggregate, so the statement has no `ORDER BY` |
| Business impact | A customer with more than 20 orders finds the newest one on the last page. Staff see the 20 oldest orders and cannot reach any other order from their list. PostgreSQL may also repeat or skip a row between pages. |
| Correction | Sort by creation time and primary key, and count the lines only for the orders of the page. Give the staff page the page controls of the other lists, and move its status filter to the API, which has none yet. |
| Expected | **Prototype** on L with the right order: 6 to 7 ms for the first page and about 0.5 s for the last one. Only adding a sort to the current query takes 1,250 ms for the first page. |
| Complexity | Small, one queryset and one page |
| Security | The ownership filter is unchanged |
| Financial correctness | No figure changes |
| Regression tests | A new test with more than one page: newest first, every order exactly once. A test of the staff page with two pages and a status. `apps/orders/tests/test_commerce_query_performance.py` and `test_commerce_permissions.py` stay green. |
| Depends on | Nothing |
| Accept when | The new test passes, the first page stays under 100 ms on L, and staff can page through every order |

<a id="perf-08"></a>
### PERF-08: Page reloads use up the sign-in limit

| | |
| --- | --- |
| Class | Confirmed correctness risk, availability |
| Component | Session refresh |
| Code | [accounts/views.py:833](../../backend/apps/accounts/views.py#L833), [production.py:85](../../backend/config/settings/production.py#L85), [auth-provider.tsx:45-68](../../frontend/src/features/auth/auth-provider.tsx#L45) |
| Reproduce | `concurrency_probe.py --size m --case session`. For the timeout, `pages.cjs --match "platform analytics,finance overview"` on M with server defaults |
| Baseline | 20 refreshes per hour and address succeed. The 21st answers 429, and so does a password sign-in from the same address. Separately, when reports kept every web worker busy, the session request ran into the browser's time limit and a signed-in administrator saw "Sign in required". While Redis is down the session request answers 500, with the same effect. |
| Cause | The refresh endpoint shares its limit with password sign-in. Every full page load and every search in the header calls it, also for visitors who never signed in. The browser treats any failure, including 429, 500 and a timeout, like an expired session. |
| Business impact | A signed-in user appears signed out after 20 page loads or searches in an hour. People behind one shared address reach the limit together. |
| Correction | A separate limit for refresh, counted per session. In the browser, end the session only on 401 or 403, and offer a retry after any other failure. |
| Expected | Reloads no longer sign anyone out |
| Complexity | Small on both sides |
| Security | Sensitive. Password sign-in, OTP and MFA keep their strict limits, and keep refusing when Redis is down. A refresh needs a valid cookie, so its own limit protects capacity and not passwords. |
| Financial correctness | No effect |
| Regression tests | `apps/accounts/tests/test_session_revocation.py`, `test_client_ip.py`, `auth-provider.test.tsx`, and new tests for the separate limit and for 429, 500 and a timeout in the browser |
| Depends on | Nothing |
| Accept when | 100 reloads in an hour keep the session, the 21st password attempt from one address still answers 429, and no answer except 401 and 403 ends a session in the browser |

<a id="perf-09"></a>
### PERF-09: The gateway keeps the address of a replaced API container

| | |
| --- | --- |
| Class | Confirmed correctness risk, availability |
| Component | nginx gateway and release procedure |
| Code | [mallbyte-api.conf:43](../../backend/deploy/nginx/mallbyte-api.conf#L43), [mallbyte-server.py:310](../../scripts/mallbyte-server.py#L310), [PRODUCTION_RUNBOOK.md](../../backend/docs/PRODUCTION_RUNBOOK.md) |
| Reproduce | Start the benchmark stack, recreate `web` and the workers while `gateway` keeps running, then request `/healthz/` through the gateway |
| Baseline | The API containers were replaced five times while the gateway kept running. Twice `web` got another address, and both times the gateway answered 502 to every request until nginx was reloaded. All containers reported healthy. In the other three cases the address stayed the same and nothing failed. |
| Cause | nginx resolves the name `web` once, when it loads its configuration. A recreated container can get another address, and neither the runbook nor the release script reloads nginx. |
| Business impact | A release can leave the whole shop answering 502 while every container reports healthy, because the gateway checks only itself |
| Correction | Reload nginx after `web` is replaced, or let nginx resolve the name again. The [`resolve` parameter](https://nginx.org/en/docs/http/ngx_http_upstream_module.html) needs a shared memory zone and a resolver, and is part of open source nginx since 1.27.3. Compose can also [restart a dependent service](https://docs.docker.com/compose/how-tos/startup-order) with `restart: true`. |
| Expected | No 502 after a release |
| Complexity | Small |
| Security | The gateway keeps its header rules. A resolver must be Docker's internal one. |
| Financial correctness | No effect |
| Regression tests | A check in the gateway workflow that recreates `web` and requests `/healthz/` through the gateway |
| Depends on | Nothing. The production release path itself was not executed in this audit. |
| Accept when | Ten recreations in a row answer 200 through the gateway within 10 seconds, without a manual step |

<a id="perf-10"></a>
### PERF-10: A few long requests occupy every web worker

| | |
| --- | --- |
| Class | Confirmed performance bottleneck |
| Component | Gunicorn, gateway, database connection and browser limits |
| Code | [Dockerfile.production](../../backend/Dockerfile.production) (3 synchronous workers, 60 s), [mallbyte-api.conf:53](../../backend/deploy/nginx/mallbyte-api.conf#L53), [client.ts:27](../../frontend/src/lib/api/client.ts#L27) |
| Reproduce | `concurrency_probe.py --size m --case reports` and `--size l --case timeout`. Under traffic: `load.py --label stress --size m --profile stress --vus 60 --seconds 90` |
| Baseline | On M, three cash flow reports at once made a product list request wait 30.3 s instead of 0.13 s. On L, one administrator's start page did the same to the next page load. In the [stress run](LOAD_TEST_RESULTS.md#stress) on M, two visitors of the platform dashboard stopped all answers for 17 s. The breakdown for one year on L ended with 502 after 62 s, and its statement ran on for 4 s. |
| Cause | One request per worker, no upper limit for a statement, and limits that do not fit together: the browser gives up after 15 s, Gunicorn after 60 s, PostgreSQL never |
| Business impact | Three open report tabs can stop the storefront for everyone |
| Correction | First [PERF-01](#perf-01) to [PERF-03](#perf-03). Then a `statement_timeout` for web connections below Gunicorn's limit, and long exports only as scheduled reports. |
| Expected | **Measured** with `jit=off` on M: 1.0 s beside three reports, and the same stress traffic reaches 100 VUs instead of stopping at 41. The rest follows from [PERF-02](#perf-02) and [PERF-03](#perf-03). |
| Complexity | Small for the limits, medium for moving long exports |
| Security | Reduces what one staff account can cause |
| Financial correctness | A cancelled report must fail visibly and never return partial figures |
| Regression tests | A test that a statement over the limit answers with an error and rolls back. The export tests of analytics. |
| Depends on | [PERF-01](#perf-01) to [PERF-03](#perf-03), otherwise a limit would only turn slow reports into failed ones |
| Accept when | Beside two running reports on M the listing stays under 500 ms, and no statement outlives its request |

<a id="perf-11"></a>
### PERF-11: Checkout locks seller accounts exclusively

| | |
| --- | --- |
| Class | Confirmed correctness risk and performance bottleneck |
| Component | Checkout |
| Code | [orders/serializers.py:736](../../backend/apps/orders/serializers.py#L736) and [:748](../../backend/apps/orders/serializers.py#L748) |
| Reproduce | `concurrency_probe.py --size l --case seller --seconds 20` and `--size m --case mutual` |
| Baseline | On L, while the largest seller loads a year of analytics, checkouts from that shop take 5.7 s instead of 0.13 s. Checkouts from other shops take 0.16 s at the same time. On M, two sellers bought from each other at the same moment: in 20 of 20 rounds PostgreSQL reported a deadlock, one checkout answered 500 after a second, and the other one succeeded. |
| Cause | Checkout locks the seller's user row and profile exclusively, only to read whether the seller may sell. Every request holds its caller's user row until it ends, a read in shared mode and a purchase exclusively. So a checkout waits for the seller's reads, and two sellers who buy from each other wait for each other. |
| Business impact | Nobody can buy from a shop while its owner waits for a long page. The larger the shop, the longer the wait. With PR #36 a typical seller's page holds the row for 20 s on L, or 1.1 s without JIT. A seller who is also a customer can get an error instead of an order. |
| Correction | Lock only the seller's profile, in shared mode, and read the account after that. Approval and offboarding already lock the profile. A suspension by a super administrator locks only the user row today ([super_admin.py:213](../../backend/apps/rbac/super_admin.py#L213)) and has to lock the profile too. Locking the user row in shared mode would end the waiting but not the deadlock. |
| Expected | **Estimate**: checkouts of a busy seller take as long as those of other sellers, and sellers can buy from each other |
| Complexity | Medium. Few lines change, but the lock order needs concurrency tests. |
| Security | Sensitive. A suspended seller must not receive a new order, so a suspension and a checkout must keep waiting for each other. |
| Financial correctness | Sensitive. Stock and product rows keep their exclusive locks. |
| Regression tests | `apps/orders/tests/test_checkout_integrity.py`, `apps/accounts/tests/test_seller_offboarding.py`, and new tests with a suspension and a checkout at the same time |
| Depends on | The owner's approval, because [CHECKOUT_INTEGRITY.md](../../backend/docs/CHECKOUT_INTEGRITY.md) records the lock order. That record names the products before the seller accounts, and the code does it the other way round. |
| Accept when | The seller case shows no lock wait between a seller's reads and checkouts, 20 of 20 mutual checkouts succeed, and a suspension waits for a running checkout and the other way round |

<a id="perf-12"></a>
### PERF-12: Exports are built in memory

| | |
| --- | --- |
| Class | Confirmed performance bottleneck |
| Component | Platform and catalog CSV exports |
| Code | [analytics/views.py:158-205](../../backend/apps/analytics/views.py#L158), [products/views.py:598](../../backend/apps/products/views.py#L598), [analytics/tasks.py](../../backend/apps/analytics/tasks.py) |
| Reproduce | `api_probe.py --group export --isolate` on L |
| Baseline | Up to 748 MiB for one export, against 167 to 175 MiB for a process that serves ordinary requests |
| Cause | Rows are collected in a list and written to one response object |
| Business impact | Two exports at the same time can exceed the memory of a small server, and the user sees nothing until the file is complete |
| Correction | Stream the rows, as the settlement exports already do |
| Expected | **Estimate**: memory close to an ordinary request, and a first byte within a second or two |
| Complexity | Medium. Errors after the first byte need a decision. |
| Security | Keep the export permission and the spreadsheet escaping |
| Financial correctness | The content must stay the same. A streamed file that breaks off must be recognizable as incomplete. |
| Regression tests | `apps/analytics/tests/test_analytics_export_api.py`, `test_refund_count_and_export_contract.py` |
| Depends on | [PERF-03](#perf-03) for the payments export |
| Accept when | The all-time orders export on L stays under 250 MiB with identical content |

<a id="perf-13"></a>
### PERF-13: Long reports block the only queue

| | |
| --- | --- |
| Class | Confirmed performance bottleneck |
| Component | Celery worker, [ARCH-010](../architecture/FINDINGS_REGISTER.md) |
| Code | [analytics/tasks.py](../../backend/apps/analytics/tasks.py), [base.py:263](../../backend/config/settings/base.py#L263) (30-minute limit), [compose.production.yaml](../../backend/compose.production.yaml) |
| Reproduce | `celery_probe.py contention --reports 2 --type payments` on M and L |
| Baseline | Two payments reports on M: short tasks wait 13 s at the median and 25 s at most. The same on L: the reports were not finished after 587 s, and no other task had started. With one free process the wait is 6 ms. |
| Cause | One queue for all tasks, and as many long reports as worker processes. One schedule creates up to seven reports at once. A report killed after 30 minutes is started again without a limit. |
| Business impact | Unpaid orders keep their stock reserved for longer. Image variants, security notices and other reports are late. |
| Correction | [PERF-01](#perf-01) to [PERF-03](#perf-03) first, and a limit for the attempts of a killed report. Then measure again. If short tasks still wait, run reports in a second queue with its own process. |
| Expected | **Estimate**: with reports of about 12 s, a short task waits seconds instead of minutes |
| Complexity | Small for the code, medium for operation, because a second worker needs memory and monitoring |
| Security | No effect |
| Financial correctness | No effect. Reports stay idempotent through their lease. |
| Regression tests | `apps/analytics/tests/test_scheduled_reports_api.py`, `apps/observability/tests_hardening/test_schedule_registry.py` |
| Depends on | [PERF-03](#perf-03) |
| Accept when | Beside a full set of scheduled reports on L, a short task starts within 5 s |

<a id="perf-14"></a>
### PERF-14: API responses are not compressed

| | |
| --- | --- |
| Class | Confirmed performance bottleneck |
| Component | nginx gateway |
| Code | [mallbyte-api.conf](../../backend/deploy/nginx/mallbyte-api.conf) has no `gzip` setting, and Django has no compression middleware |
| Reproduce | `curl -H "Accept-Encoding: gzip"` through the gateway and compare with `gzip -c` |
| Baseline | JSON and CSV leave the gateway uncompressed. On L a page of 20 products has 12.0 kB instead of 0.9, the categories 23.6 instead of 2.3, and the orders CSV of a month 1,749 instead of 133. |
| Cause | Compression was never configured |
| Business impact | Slower lists on mobile connections and more traffic. An outer proxy or CDN may already compress in production, which is **not verified**. |
| Correction | `gzip` for JSON and CSV at the gateway |
| Expected | **Estimate**: about nine tenths fewer bytes for lists with the demo data, and less of a saving with real texts. On the simulated phone a visitor's product list receives its answers about 0.4 s sooner. |
| Complexity | Small |
| Security | Leave `/api/auth/` uncompressed, so that no response mixes secrets with input that an attacker controls |
| Financial correctness | No effect |
| Regression tests | A header check in the gateway workflow |
| Depends on | Nothing |
| Accept when | JSON over 1 kB arrives compressed, and authentication responses do not |

<a id="perf-15"></a>
### PERF-15: Dashboards run one count per status

| | |
| --- | --- |
| Class | Confirmed performance bottleneck |
| Component | Platform dashboard |
| Code | [common.py:111](../../backend/apps/analytics/services/common.py#L111) |
| Reproduce | `api_probe.py --group admin --match dashboard` |
| Baseline | 135 queries for one dashboard. On L without JIT, more than 100 of them are such counts and take 0.7 of 3.0 seconds, half of that on the payments table. |
| Cause | `count_by_choices` runs a separate `COUNT` for each possible value |
| Business impact | Most of the dashboard's queries, and part of its remaining time once JIT is off |
| Correction | One grouped statement per field, with zero for missing values |
| Expected | **Estimate**: about 0.5 s less on L, because each table is read once per field instead of once per value |
| Complexity | Small, one helper |
| Security | No effect |
| Financial correctness | Counts must stay the same, including the zeros |
| Regression tests | `apps/analytics/tests/test_dashboard_analytics_api.py`, and a new query-count test |
| Depends on | Nothing |
| Accept when | The dashboard runs 40 queries or fewer and returns the same body on M |

<a id="perf-16"></a>
### PERF-16: 22 indexes exist twice

| | |
| --- | --- |
| Class | Confirmed waste, small measured impact |
| Component | Database schema |
| Code | For example [orders/models.py:223](../../backend/apps/orders/models.py#L223), [accounts/models.py:518](../../backend/apps/accounts/models.py#L518), [payments/models.py:127](../../backend/apps/payments/models.py#L127), [products/models.py:209](../../backend/apps/products/models.py#L209). `db_report.py schema` prints all pairs. |
| Reproduce | `db_report.py schema` |
| Baseline | 22 pairs, 24.7 MB of 788 MB of indexes on L |
| Cause | `Meta.indexes` repeats an index that a unique field, `db_index` or a foreign key creates anyway |
| Business impact | A little more work for each insert, and larger backups |
| Correction | Remove one of each pair with `RemoveIndexConcurrently` |
| Expected | **Estimate**: 25 MB less on L. No request becomes noticeably faster. |
| Complexity | Medium, because of migrations in eleven apps |
| Security | No effect |
| Financial correctness | Unique constraints stay. Only the copy goes. |
| Regression tests | `makemigrations --check`, and a test that no two indexes have the same definition |
| Depends on | The migrations of the pending pull requests, to avoid conflicts |
| Accept when | `db_report.py schema` reports no duplicates and the request table shows no slower request |

<a id="perf-17"></a>
### PERF-17: The task log is never cleaned up

| | |
| --- | --- |
| Class | Confirmed growth risk |
| Component | Observability |
| Code | [signals.py](../../backend/apps/observability/signals.py) writes, [services.py:728](../../backend/apps/observability/services.py#L728) cleans other tables only |
| Reproduce | Read `cleanup_old_observability_logs`. `db_report.py cleanup` measures the cleanup that exists. |
| Baseline | 48 rows in the 20 minutes of the soak run, from the fixed schedules alone. That is 3,456 rows per day, and 1.3 million rows or 0.8 GB per year (**estimate**, at the measured 645 bytes per row with indexes). |
| Cause | The table was left out of the retention |
| Business impact | The table and its backups grow forever, and the observability screens that read it get slower |
| Correction | Apply the request log's retention to it, and delete in batches |
| Expected | **Estimate**: a constant size of about 105,000 rows with 30 days of retention |
| Complexity | Small |
| Security | Task results are already scrubbed |
| Financial correctness | No effect. Audit rows of money movements are other tables. |
| Regression tests | `apps/observability/tests_hardening/test_observability_hardening.py`, extended with task rows |
| Depends on | The owner's decision about the retention period |
| Accept when | Rows older than the retention are gone after one cleanup, whose memory does not grow with the table |

<a id="perf-18"></a>
### PERF-18: A visitor's page loads its data twice

| | |
| --- | --- |
| Class | Confirmed performance bottleneck |
| Component | Every storefront page opened without a session |
| Code | [client.ts:78](../../frontend/src/lib/api/client.ts#L78) ends the session after every refused check. [session-storage.ts:103](../../frontend/src/lib/auth/session-storage.ts#L103) then raises the session number, and [client.ts:51](../../frontend/src/lib/api/client.ts#L51) drops every answer that still carries the old one. [auth-provider.tsx:40](../../frontend/src/features/auth/auth-provider.tsx#L40) and [:85](../../frontend/src/features/auth/auth-provider.tsx#L85) rebuild the page. |
| Reproduce | `pages.cjs --match "home,product list,product detail"` and read `repeated_calls` in the result |
| Baseline | The home page sends 14 data requests where 7 are enough, the product list 12 instead of 6, and the product page 13 instead of 9. On L the requests of one home page take 8.2 s together, and those of one product list 5.5 s. |
| Cause | Every full page load asks for a session. A visitor has none, and the API answers 401. The web client treats that like a sign-out: it drops the answers that are still under way and rebuilds the whole page, although a visitor has no private data. |
| Business impact | Visitors see the content later and see the page jump. The API answers twice as many requests as the page needs, including the slowest storefront lists. |
| Correction | When no access token was in memory, a refused check changes neither the page nor the session number. Sign-out, an expired session and a change in another tab keep today's behaviour. **Skipping only the rebuild breaks pages.** In that prototype the product page showed "Could not load product", because its answer was dropped and nobody asked again. |
| Expected | **Prototype** in the browser, compared with a control run: every request is sent once. On L the requests of the home page then take 3.6 s together, and those of the product list 1.9 s. The largest paint comes after 1.8 and 2.0 s instead of 2.4 and 2.9 s, and on a repeat visit after 1.4 and 2.4 s instead of 2.6 and 3.0 s. |
| Complexity | Small, one condition |
| Security | Sensitive. The rebuild and the new session number remove private data after a sign-out. Both must stay for every case in which an access token existed. |
| Financial correctness | No effect |
| Regression tests | `auth-provider.test.tsx`, `session-recovery.test.tsx`, `session-lifecycle.test.ts` and `client.test.ts`, and a new test that a guest's page is mounted once and keeps the answers of its first requests |
| Depends on | Nothing. Do it together with [PERF-08](#perf-08), which changes the same file. |
| Accept when | A visitor's home page, product list and product page send every data request once, and all session tests pass |

<a id="perf-19"></a>
### PERF-19: Upload rate and pictures per product have no limit

| | |
| --- | --- |
| Class | Confirmed correctness risk, availability |
| Component | Uploads |
| Code | [products/serializers.py:379](../../backend/apps/products/serializers.py#L379). Only [customer_workflows.py:29](../../backend/apps/returns/customer_workflows.py#L29) has an upload limit. |
| Reproduce | Read the throttles of the upload views. Not tested to exhaustion, on purpose. |
| Baseline | On main one picture costs a worker process 0.3 to 5.1 s and up to 314 MB. With PR #38 it also costs a web worker 0.02 to 2.4 s. Neither the rate nor the number per product is limited. |
| Cause | The limit was added for return evidence only |
| Business impact | One account can keep web workers and the encoder busy |
| Correction | One upload limit per user for all routes, and a maximum number of pictures per product |
| Expected | A bounded cost per account |
| Complexity | Small |
| Security | Improves availability. The checks of [PR #38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) stay as they are. |
| Financial correctness | No effect |
| Regression tests | `apps/products/tests/test_catalog_integrity.py`, `apps/support/tests/test_private_attachments.py`, and new tests for both limits |
| Depends on | PR #38, which changes the same upload code. The owner decides the numbers. |
| Accept when | The request over the limit answers 429 or 400, and ordinary seller work never reaches a limit |

<a id="perf-20"></a>
### PERF-20: The load test script could not start

| | |
| --- | --- |
| Class | Confirmed tooling defect, corrected in this change |
| Component | [catalog-smoke.js](../../backend/ops/loadtest/catalog-smoke.js) |
| Code | The script imported `k6/url`, which k6 does not provide |
| Reproduce | `k6 inspect` on the script at `4cd0cfdc` with k6 0.57.0, 1.8.3 or 2.4.0 ends with exit code 107 |
| Baseline | The [static check](../../.github/workflows/loadtest-static-ci.yml) passed, because it tests only the JavaScript syntax |
| Cause | No job ever loaded the script in k6 |
| Business impact | The documented smoke test before a launch did not run |
| Correction | Done: a strict pattern replaces the module and still refuses hosts with credentials. Open: `k6 inspect` in the static workflow. |
| Expected | **Measured**: the script runs, see the [smoke result](LOAD_TEST_RESULTS.md) |
| Complexity | Small |
| Security | The guard against external hosts is unchanged in effect |
| Financial correctness | No effect |
| Regression tests | The static workflow, and `k6 inspect` as a follow-up |
| Depends on | Nothing |
| Accept when | `k6 inspect` succeeds in CI |

<a id="perf-21"></a>
### PERF-21: Signed-in pages jump when the session is known

| | |
| --- | --- |
| Class | Confirmed performance bottleneck, visible to the user |
| Component | Page frame and route guards of the account, checkout and workspace pages |
| Code | [protected-route.tsx:30](../../frontend/src/features/auth/components/protected-route.tsx#L30) shows one line of text while it waits, like the other guards in that folder. [shell-frame.tsx:22-34](../../frontend/src/components/layout/shell-frame.tsx#L22) adds the side navigation only after the identity is known. |
| Reproduce | `pages.cjs --profile desktop --match "cart,checkout,profile,orders,admin home"` and read `cls` and `shifts` in the result |
| Baseline | Layout shift at 1440 pixels and on the simulated phone: cart 0.34 and 0.55, checkout 0.45 and 0.82, profile 0.38 and 0.67, orders 0.42 and 0.52, administrator's start page 0.46 and 0.13. Up to 0.1 is [good, more than 0.25 is poor](https://web.dev/articles/cls). |
| Cause | Until the session request is answered, the page is one line high and the footer stands inside the visible area. Then the navigation and the content appear and push everything away. |
| Business impact | Text and buttons move at the moment the user starts to read or click |
| Correction | Let the waiting state keep the space: a frame chosen from the route alone, an empty place for the navigation and a minimum height for the content |
| Expected | **Estimate**: 0.1 or less on these pages, because the footer no longer moves inside the visible area |
| Complexity | Small to medium: one frame and six guards |
| Security | The empty frame may depend on the route, never on an assumed role. Links and content still appear only after the identity is known. |
| Financial correctness | No effect |
| Regression tests | `account-navigation.test.tsx`, the guard tests, and a browser test of the layout shift at 390 and 1440 pixels in English and Persian |
| Depends on | Nothing |
| Accept when | The cumulative layout shift is 0.1 or less on cart, checkout, profile, orders and the workspace start pages, on desktop and phone |

<a id="perf-22"></a>
### PERF-22: Each page builds its own header and footer

| | |
| --- | --- |
| Class | Confirmed performance bottleneck, small |
| Component | Page frame of the storefront, account, seller and warehouse pages |
| Code | 35 page files under [app/[locale]](../../frontend/src/app/%5Blocale%5D) render `SiteShell` themselves, for example [profile/page.tsx](../../frontend/src/app/%5Blocale%5D/%28customer%29/profile/page.tsx). The [admin layout](../../frontend/src/app/%5Blocale%5D/%28admin%29/admin/layout.tsx) renders it once for all its pages. |
| Reproduce | `pages.cjs --journeys`, then read `api_calls` in the result |
| Baseline | One click from the order list to the profile sends seven API requests. Five of them belong to the header and footer: permissions, unread notifications, cart and two menus. A visitor's click from the home page to the product list repeats the two menus. |
| Cause | Another page is another React component, so the old frame is removed and a new one is built. Each new header asks for its data again. |
| Business impact | About 0.1 s of a web worker (96 ms on M) per click of a signed-in user, and a header that is empty for a moment |
| Correction | Render the frame in the layout of each route group, as the admin area does. [Next.js keeps a layout](https://github.com/vercel/next.js/blob/v16.4.5/docs/01-app/04-glossary.mdx) while its pages change. |
| Expected | **Estimate**: a click asks only for the data of the new page |
| Complexity | Small to medium. The pages differ only in the `promotions` banner. |
| Security | The header must still change at once when the identity changes, so the rebuild after a sign-out stays |
| Financial correctness | No effect |
| Regression tests | `site-header.test.tsx`, the cart and notification tests, and a browser test that counts the requests of a click |
| Depends on | [PERF-18](#perf-18) and [PERF-21](#perf-21), which change the same frame |
| Accept when | A click between two account pages sends no header or menu request |

<a id="perf-23"></a>
### PERF-23: An HTML error page is shown letter by letter

| | |
| --- | --- |
| Class | Confirmed correctness risk, user interface |
| Component | Error messages of the web client |
| Code | [errors.ts:53](../../frontend/src/lib/api/errors.ts#L53), `formatApiErrorData`. 68 files show its result through `getApiErrorMessage`. |
| Reproduce | Answer the product request of the listing with status 500 and Django's HTML error page, and open `/en/products` |
| Baseline | The page shows "Could not load products", followed by every character of the HTML with its position: `0: < 1: ! 2: d 3: o 4: c` and so on. The API really sends such a page: after an unexpected error Django answers 500 with `text/html`, and with the header that lets the browser read it. A 502 of the gateway has no such header, so there the browser shows its general network message. |
| Cause | The function expects a JSON object. A text has numbered entries as well, one per character. |
| Business impact | When the API fails, users see several lines of characters instead of a sentence that tells them to try again |
| Correction | Use the body only when it is an object. Otherwise show the general message that already exists for a failed request. |
| Expected | "Something went wrong while processing the request." |
| Complexity | Small, one condition |
| Security | The message no longer repeats the body of an unexpected answer |
| Financial correctness | No effect |
| Regression tests | `errors.test.ts` with an HTML body for 500 and 502 |
| Depends on | Nothing |
| Accept when | An HTML answer shows the general message in all four languages |

<a id="perf-24"></a>
### PERF-24: A busy API makes an existing product "not found" for search engines

| | |
| --- | --- |
| Class | Confirmed correctness risk |
| Component | Title and description of the product page, built by the web server |
| Code | [products/[id]/page.tsx:15-39](../../frontend/src/app/%5Blocale%5D/products/%5Bid%5D/page.tsx#L15) |
| Reproduce | On M with server defaults, open three platform dashboards and request a product page while they run, once with the user agent of a browser and once with that of Bingbot |
| Baseline | Idle: the product's title after 0.1 to 0.2 s. Beside the three dashboards: the title "Page not found" and `noindex` after 3.1 s, with status 200, for both user agents. After the dashboards the right title came back. |
| Cause | The web server waits at most three seconds for the product. It treats a timeout and every error like a product that does not exist. |
| Business impact | A crawler that visits during an overload or a release is told to remove an existing product from its index. Visitors see a wrong title in the browser tab. |
| Correction | Treat only the answer 404 as missing. After any other failure keep the general title and leave out `noindex`. The [CMS page](../../frontend/src/app/%5Blocale%5D/pages/%5Bslug%5D/page.tsx) already separates the two cases. |
| Expected | No existing product is marked `noindex` |
| Complexity | Small, one function |
| Security | No effect. A hidden product still answers 404 and stays out of the index. |
| Financial correctness | No effect |
| Regression tests | A new test of `generateMetadata` with the answers 200, 404 and 503 and with a timeout |
| Depends on | Nothing. [PERF-01](#perf-01) makes the case rarer, but a release can still cause it. |
| Accept when | Only the answer 404 produces `noindex` |

<a id="perf-25"></a>
### PERF-25: Staff screens read whole lists, one page after the other

| | |
| --- | --- |
| Class | Confirmed performance bottleneck |
| Component | The stock, shipment and warehouse transfer screens, the order detail, the return form and a customer's list of returns |
| Code | The loops: [inventory/api.ts:171](../../frontend/src/features/inventory/api.ts#L171), [shipments/api.ts:139](../../frontend/src/features/shipments/api.ts#L139) and [returns/api.ts:29](../../frontend/src/features/returns/api.ts#L29). The costly users: [admin-inventory-list.tsx:98](../../frontend/src/features/inventory/components/admin-inventory-list.tsx#L98), [admin-shipments-list.tsx:115](../../frontend/src/features/shipments/components/admin-shipments-list.tsx#L115), [order-shipment-tracking.tsx:50](../../frontend/src/features/shipments/components/order-shipment-tracking.tsx#L50) and [eligibility.ts:53](../../frontend/src/features/returns/eligibility.ts#L53) |
| Reproduce | `pages.cjs --lists --profile desktop --runs 1 --limit 420` on M, and `concurrency_probe.py --size m --case lists --seconds 12` |
| Baseline | On M the shipment screen sends 470 list requests and is complete after 109 s. An order opened by staff sends 965 and is complete after 120 s. The stock screen sends 1,910 for 38,200 rows. The answers took six minutes, and then the page ran out of its 3 GiB of memory before it showed a row. While a stock screen loads, the API answers 3.4 instead of 7.5 product lists per second. |
| Cause | The screens filter, search and add up in the browser, so they need every row. They follow the link to the next page with 20 rows at a time. The order detail reads all shipments its reader may see, and all returns, to find those of one order. It does so twice for shipments. The customer who placed the order may see few of them: the same page then sends 8 list requests and is complete after 3.3 s. |
| Business impact | Staff wait minutes for a screen, and longer with every order and stock movement. The stock screen reads everything again after each adjustment. A customer's order page grows with that customer's orders: 52 list requests and 4.1 s with 500 orders on L. |
| Correction | Show one page with page controls, like the other lists. Send search and filters to the API, which already offers warehouse, product, low stock, movement type and text search. Get the four totals above the stock table from one summary request. Give the shipment and return lists a filter for one order, and let the order detail use it once. |
| Expected | **Estimate**: one request per list, and rows within 2 s at every size. The first page of the stock and movement lists takes 54 to 294 ms on M and L today. |
| Complexity | Medium: three screens, one summary and two filters |
| Security | The filters work inside the reader's own rows. The API must apply the ownership rule first, as it does today. |
| Financial correctness | No effect. The totals of the stock screen must equal those of all rows. |
| Regression tests | `admin-inventory-list.test.tsx`, `admin-shipments-list.test.tsx`, `order-shipment-tracking.test.tsx`, `multi-seller-api.test.ts`, `apps/inventory/tests/test_stock_api_hardening.py`, and new tests: a second page is asked for only after a click, and the order filter never shows another customer's shipment |
| Depends on | Nothing. [PERF-07](#perf-07) gives the staff order page the same controls. |
| Accept when | On M each of these screens sends one request per list and shows its rows within 2 s, and the order detail asks only for the shipments and returns of its order |

## Pending pull requests

Observations on open pull requests, measured alone on their exact heads. They are not findings of `main`.

| Pull request | Observation | Consequence |
| --- | --- | --- |
| #36 at `2f2776c4` | Seller analytics, statements and payout eligibility now classify refund evidence. A typical seller's month on L takes 20.1 s, or 1.1 s without JIT. Payout eligibility takes 107.5 s, or 10.0 s without JIT. | [PERF-01](#perf-01) before or with it, [PERF-02](#perf-02) after it |
| #38 at `cab23825` | An upload is now decoded inside the request. That takes 20 ms for a small JPEG photo and 2.4 s with 433 MB of memory for the largest WebP picture. An accepted private picture is decoded twice. | Accept the cost of the security correction. Avoid the second decode later. |

## Disproved suspicions

Each row was a plausible cause before the audit. The measurements showed otherwise.

| Suspicion | What was measured |
| --- | --- |
| A customer's pages slow down as the shop grows | Cart, orders, order detail, payments, shipments, notifications and the product page take 13 to 100 ms on S, M and L alike, although L holds 100 times the orders. Only the page of one order sends more requests the more orders the same customer has ([PERF-25](#perf-25)). |
| Lists run one query per row | No measured request needs more than one additional query on L compared with S. The dashboard repeats per status value instead ([PERF-15](#perf-15)). |
| The slow requests miss an index | Every foreign key has one, and no plan of a slow request asks for another. The causes are compilation, repeated work, folded text and aggregates over everything. |
| The user-row lock slows down one user's parallel reads | With three clients on L, 52 ms for one user and 54 ms for three |
| Request logging costs too much | 1.5 to 2 ms per request |
| Redis is a bottleneck or serves stale data | 2.8 MB at its peak, no eviction and no refused connection. No product list, permission or financial figure is cached. |
| Short background tasks overload the worker | It finishes 15.7 of them per second, and the schedules send about two per minute |
| Storefront visitors download the chart library | Only the chart pages and the administrator's start page load it |
| Buyers of one seller limit the checkout throughput | Three buyers of one seller check out in 169 ms, three buyers of three sellers in 172 ms. What delays them is the seller's own long requests ([PERF-11](#perf-11)). |
| Without JIT other requests become slower or reports change | In ten alternating pairs each, 73 fast requests on M took 0.99 times as long and 58 on L 0.98 times. Five reports returned identical content. |
| BI needs a read replica | At 100,000 orders one consistent extraction takes 9.9 of the planned 120 seconds, and 14.3 at most beside traffic. A quiet hour is enough to keep it away from shoppers. |

## Hypotheses that need more evidence

| Hypothesis | Why it is open |
| --- | --- |
| Search and listing need a cache | Correct [PERF-04](#perf-04) and [PERF-05](#perf-05) first, then measure |
| The web tier needs more workers or threads | Not a correction for slow reports. Decide after the P1 items with production traffic. |
| 66 indexes are unused | The audit did not run every request. Production statistics decide. |
| The host's swap influenced some results | Swap was nearly full before the audit, and swap traffic during the runs was negligible |
