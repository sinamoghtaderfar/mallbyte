# Performance status

Verified on 1 January 2027. One entry for every finding of the audit of 25 December 2026, the corrections R-01 to R-09, the optional P3 items and the frontend work. The measurements stay in the [dated records](#records) and are never rewritten; this page only says what they prove today.

**In short**

- **Every correction is awaiting merge.** `main` still behaves as the audit found it.
- 12 of 25 findings met their target. 10 are built with limits, and one of them (PERF-13) misses its target. 3 (PERF-02, PERF-03, PERF-06) are not started because they need [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) on `main`.
- Mobile laboratory targets of the frontend are missed: blocking time and score on both measured pages, the largest paint on the product list. See the [frontend section](#frontend).
- Nothing was measured in production. There is no production.

The state words are defined in the [project status](../PROJECT_STATUS.md#status-terms).

## How to read the figures

| Distinction | Meaning here |
| --- | --- |
| Data | Only synthetic data. S, M and L hold about 1,000, 10,000 and 100,000 orders and 500, 5,000 and 50,000 products. No figure describes real customers |
| Hardware | One laptop: Intel i5-6300U, 2 cores and 4 threads, about 15 GiB memory. PostgreSQL 16 was limited to 1.5 GiB, the API to 3 Gunicorn workers and 1 GiB |
| Cold and warm | "First call" includes process start or an empty browser. "Warm" is a repetition. The database and operating system caches were never emptied |
| Spread | Repetitions below one second differ by up to 1.9 times. A small difference proves nothing |
| Laboratory and field | All browser figures come from Chromium or Lighthouse on that laptop. Real users, real devices and a content network were never measured |
| Local and CI | Times come from local runs. GitHub CI proves that tests pass at the exact commit, not how fast anything is |
| Target | The audit proposed the targets for this host. They are not production goals |
| Revision | Most figures were taken on the branch of the finding. The combined candidate can differ, and the entry says so where it was measured |

## Overview

| Finding | Priority | Problem | Corrected by | Target | Release status |
| --- | --- | --- | --- | --- | --- |
| [PERF-01](#perf-01) | P0 | Report statements are compiled longer than they run | [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44) | Met | Awaiting merge |
| [PERF-07](#perf-07) | P0 | The order list has no order | [#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45) | Met | Awaiting merge |
| [PERF-08](#perf-08) | P0 | Page reloads use up the sign-in limit | [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46) | Met | Awaiting merge |
| [PERF-09](#perf-09) | P0 | The gateway keeps the address of a replaced API container | [#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47) | Met | Awaiting merge |
| [PERF-02](#perf-02) | P1 | One report classifies all refund evidence up to seven times | - | **Not started** | Blocked by [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) |
| [PERF-03](#perf-03) | P1 | The payments export scans all refunds once per payment | - | **Not started** | Blocked by [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), after PERF-02 |
| [PERF-04](#perf-04) | P1 | The catalog sums all stock before it takes a page | [#50](https://github.com/sinamoghtaderfar/mallbyte/pull/50) | Partly met | Awaiting merge |
| [PERF-05](#perf-05) | P1 | Search folds names while it reads | [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51) | Met warm | Awaiting merge |
| [PERF-10](#perf-10) | P1 | A few long requests occupy every web worker | [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49), [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74), [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78), [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79), [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) | Partly met | Awaiting merge |
| [PERF-11](#perf-11) | P1 | Checkout locks seller accounts exclusively | [#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53), [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) | Partly met | Awaiting merge |
| [PERF-18](#perf-18) | P1 | A visitor's page loads its data twice | [#48](https://github.com/sinamoghtaderfar/mallbyte/pull/48) | Met | Awaiting merge |
| [PERF-25](#perf-25) | P1 | Staff screens read whole lists | [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52), [#73](https://github.com/sinamoghtaderfar/mallbyte/pull/73) | Partly met | Awaiting merge |
| [PERF-06](#perf-06) | P2 | Seller analytics adds up rows in Python | - | **Not started** | Blocked by [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) |
| [PERF-12](#perf-12) | P2 | Exports are built in memory | [#60](https://github.com/sinamoghtaderfar/mallbyte/pull/60), [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70) | Partly met | Awaiting merge |
| [PERF-13](#perf-13) | P2 | Long reports block the only queue | [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62), [#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68) | **Not met**, only restarts are limited | Awaiting merge |
| [PERF-14](#perf-14) | P2 | API responses are not compressed | [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55), [#69](https://github.com/sinamoghtaderfar/mallbyte/pull/69) | Met | Awaiting merge |
| [PERF-15](#perf-15) | P2 | Dashboards run one count per status | [#57](https://github.com/sinamoghtaderfar/mallbyte/pull/57) | Met | Awaiting merge |
| [PERF-16](#perf-16) | P2 | 22 indexes exist twice | [#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59) | Partly met | Awaiting merge |
| [PERF-17](#perf-17) | P2 | The task log is never cleaned up | [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64), [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77) | Built | Awaiting merge, **off by default** |
| [PERF-19](#perf-19) | P2 | Upload rate and pictures per product have no limit | [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65), [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) | Built | Awaiting merge, **off by default** |
| [PERF-21](#perf-21) | P2 | Signed-in pages jump when the session is known | [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58) | Partly met | Awaiting merge |
| [PERF-22](#perf-22) | P2 | Each page builds its own header and footer | [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61), [#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66) | Met | Awaiting merge |
| [PERF-23](#perf-23) | P2 | An HTML error page is shown letter by letter | [#54](https://github.com/sinamoghtaderfar/mallbyte/pull/54) | Met | Awaiting merge |
| [PERF-24](#perf-24) | P2 | A busy API makes a product "not found" for search engines | [#56](https://github.com/sinamoghtaderfar/mallbyte/pull/56) | Met | Awaiting merge |
| [PERF-20](#perf-20) | Tool | The load test script could not start | [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43), [#67](https://github.com/sinamoghtaderfar/mallbyte/pull/67) | Met | Awaiting merge |

"Accept when" below is the criterion of the [audit register](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/FINDINGS_REGISTER.md), which also holds the code locations and the steps to reproduce each finding. Evidence without another source is from the reviewed tables for [P0 and P1](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/p01.md) and [P2](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/p2.md).

## P0

<a id="perf-01"></a>
### PERF-01: reports spend their time in the JIT compiler

| | |
| --- | --- |
| Root cause | The planner overestimates the report statements. Above its cost limit PostgreSQL compiles them, which takes 10 to 40 times as long as running them |
| Correction | [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44) at [`4b94d7ed`](https://github.com/sinamoghtaderfar/mallbyte/commit/4b94d7ed3317184db8ccb072b114810f04af55af) sets JIT per connection, off by default (`DB_JIT`) |
| Evidence, warm | Month dashboard: L 50.8 → 2.9 s, M 18.1 → 2.3 s. Reconciliation on L 95.2 → 15.8 s. Compiled functions 7,091 → 0. Response bodies identical |
| Accept when | L month dashboard within 5 s, no compiled functions, unchanged bodies: **met** |
| Remaining limits | With [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) the month of the largest seller still took 32.2 s (29.97 to 32.97 s). The deadline of PERF-10 refuses such reports after 12 s. PERF-02 is the cure |
| Depends on | Nothing. First application change of the integration |

<a id="perf-07"></a>
### PERF-07: the order list has no order

| | |
| --- | --- |
| Root cause | Django drops the default ordering of a query that aggregates, so the statement had no `ORDER BY` |
| Correction | [#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45) at [`a5ccfbe9`](https://github.com/sinamoghtaderfar/mallbyte/commit/a5ccfbe947a33677bf92e7b5dd008aedd062314c) orders newest first with a stable tie-breaker, filters the status on the server and pages the staff screen |
| Evidence | First page on L 262 → 39 ms, last page 1,272 → 288 ms. All 1,046 orders of S appear exactly once over 53 pages |
| Accept when | Test passes, first page below 100 ms on L, staff can reach every order: **met** |
| Remaining limits | Concurrent edits can shift page boundaries. Deep pages stay slower than the first |
| Depends on | Nothing. Before [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52) |

<a id="perf-08"></a>
### PERF-08: reloads use up the sign-in limit

| | |
| --- | --- |
| Root cause | Session renewal shared the limit of password sign-in, and every full page load renews. The browser treated every failure like an expired session |
| Correction | [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46) at [`271625c1`](https://github.com/sinamoghtaderfar/mallbyte/commit/271625c1b82b91499a30161ee2ea762c0197170c) gives renewal its own limits, 120 per minute and address and 180 per hour and session, and ends a session only on 401 or 403 |
| Evidence | 100 of 100 reloads in two tabs succeeded, renewal median 41 ms. The 21st wrong password still answers 429 |
| Accept when | 100 reloads in an hour keep the session, the password limit is unchanged: **met** |
| Remaining limits | Counters can be approximate under very high concurrency |
| Depends on | Nothing. Before [#48](https://github.com/sinamoghtaderfar/mallbyte/pull/48) |

<a id="perf-09"></a>
### PERF-09: the gateway keeps a stale address

| | |
| --- | --- |
| Root cause | nginx resolved the name `web` once, when it loaded its configuration |
| Correction | [#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47) at [`40fb1d99`](https://github.com/sinamoghtaderfar/mallbyte/commit/40fb1d99de6934b96cf01bb415713b250a1afdd5) resolves the upstream through Docker DNS at run time |
| Evidence | 10 of 10 forced replacements recovered 0.01 to 0.40 s after the API was ready. All 302 later requests succeeded |
| Accept when | Ten replacements answer within 10 s without a manual step: **met after readiness** |
| Remaining limits | With one API instance each replacement still interrupts service for 7.3 to 10.7 s (54 answers 502 and 10 timeouts in the test). Needs nginx 1.27.3 or newer |
| Depends on | Nothing. Before [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55). The production release path itself has never run |

## P1

<a id="perf-02"></a>
### PERF-02: refund evidence is classified again for every figure

| | |
| --- | --- |
| Root cause | Every figure of a report asks for the valid refunds again: 4, 6 and 7 times for dashboard, series and reconciliation. The over-refund rule starts from all payments |
| Correction | **None. Not started** |
| Evidence | About 1.2 s for each classification on L without JIT |
| Accept when | One classification per report, identical bodies on S, M and L, L month dashboard within 3 s without JIT. The pre-Pillow plan adds a separate measurement for the largest seller |
| Consequence today | Large seller reports are refused after 12 s in the candidate. Payout checks take 6 to 11 s on L, closing the largest store about 20 s |
| Depends on | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) on `main`. Mandatory before Power BI. Snapshot consistency stays a separate task |

<a id="perf-03"></a>
### PERF-03: the payments export scans all refunds per payment

| | |
| --- | --- |
| Root cause | Two correlated subqueries per payment. PostgreSQL answers one with a full scan of all confirmed refunds |
| Correction | **None. Not started** |
| Evidence | The all-time export on L fails at 60 s with and without JIT. One month takes 36.7 s with and 15.1 s without JIT |
| Accept when | All-time export on L within 20 s, identical content on M |
| Consequence today | No complete payments export on L. The payments part of PERF-12 stays open |
| Depends on | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), after or together with PERF-02. Mandatory before Power BI |

<a id="perf-04"></a>
### PERF-04: the catalog sums all stock before it takes a page

| | |
| --- | --- |
| Root cause | The query joined and grouped stock for every visible product, then sorted and kept 20 |
| Correction | [#50](https://github.com/sinamoghtaderfar/mallbyte/pull/50) at [`1ceeeb6b`](https://github.com/sinamoghtaderfar/mallbyte/commit/1ceeeb6ba5cc72443fc6574d86abba069ec01145) applies filters, order and page first and sums stock only for the page |
| Evidence, warm on L | First page 642 → 63 ms, last page 1,541 → 85 ms, in stock 1,130 → 112 ms, 100 items 960 → 116 ms. In the combined candidate: first page 88 ms, last page 121, in stock 127, 100 items 134, newest first 104 ms |
| Accept when | First and last page, stock filter and the home lists within 100 ms on L with unchanged content: **partly met** |
| Remaining limits | Deep pages, long pages, the stock filter and newest-first order stay slightly above 100 ms. The first call after a start took 1.5 s |
| Depends on | Nothing. Before [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51) |

<a id="perf-05"></a>
### PERF-05: search folds names while it reads

| | |
| --- | --- |
| Root cause | Names and article numbers were folded in every query. Patterns of one or two letters cannot use a trigram index |
| Correction | [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51) at [`f46a5993`](https://github.com/sinamoghtaderfar/mallbyte/commit/f46a5993095a72e3f4f29208538fb18c1297540f) stores folded names and search vectors as generated columns (migration `products.0015`) |
| Evidence, warm on L | Common word 15.3 → 0.35 s, one product 8.7 s → 55 ms. In the combined candidate the common word took 249 ms |
| Accept when | Common word within 500 ms, one product within 100 ms, same products in the same order: **met warm** |
| Remaining limits | The first call took 1.4 s. The migration rewrites three tables under an exclusive lock (21 s on L) and needs a maintenance window. Renaming many products becomes slower |
| Depends on | [#50](https://github.com/sinamoghtaderfar/mallbyte/pull/50) |

<a id="perf-10"></a>
### PERF-10: long requests occupy every web worker

| | |
| --- | --- |
| Root cause | One request per worker and limits that do not fit together: the browser gives up after 15 s, Gunicorn after 60 s, PostgreSQL never |
| Correction | [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49) at [`40bc07a4`](https://github.com/sinamoghtaderfar/mallbyte/commit/40bc07a4f3cdbb07d331375b48518dac16d060b1) adds deadlines and admission (`REPORT_*`), [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74) at [`58d6abb2`](https://github.com/sinamoghtaderfar/mallbyte/commit/58d6abb29ddb9c70807936455db37419a4db75f9) one budget for all row loops, [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79) at [`b3674f47`](https://github.com/sinamoghtaderfar/mallbyte/commit/b3674f479c5d8385ca95a2b24a5b0e4ceb02ab74) includes payout checks (R-03), [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78) at [`1edb1d26`](https://github.com/sinamoghtaderfar/mallbyte/commit/1edb1d266c584c0d009a09b7e9e87de2607d1100) covers the statement export (R-02), [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) at [`64b945c7`](https://github.com/sinamoghtaderfar/mallbyte/commit/64b945c7299ef2591e63cb5aa7546ae997887853) admits one report at a time (R-04) |
| Evidence | Product list beside three reports on M 1,829 → 177 ms warm. Public pages beside seller reports on L: 95 % within 23 to 27 s → 0.27 to 0.78 s, purchases in 30 s 8 → 203. The second reviewer measured 0.29 to 0.80 s |
| Accept when | Listing below 500 ms beside two reports on M, no statement outlives its request: **partly met** |
| Remaining limits | Large reports are refused instead of slow (503). One export can hold the only slot for 45 s. First calls after a restart took 1.5 to 2.2 s |
| Depends on | [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44). Release [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49) only with [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78), [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79) and [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82), and [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) with its frontend |

<a id="perf-11"></a>
### PERF-11: checkout locks seller accounts exclusively

| | |
| --- | --- |
| Root cause | Checkout locked the seller's account exclusively only to read whether the seller may sell |
| Correction | [#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53) at [`1586a241`](https://github.com/sinamoghtaderfar/mallbyte/commit/1586a241787c3a57dfe21fd2d0b8161b4e276ba2) takes shared account locks in a fixed order, [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) at [`7104f4ef`](https://github.com/sinamoghtaderfar/mallbyte/commit/7104f4efff317d34492b970613deb06018ba515d) makes refunds and payouts use the same protocol (R-01, R-06) |
| Evidence | Mutual purchases of two sellers: 20 of 20 rounds with a deadlock → 0 of 20. Checkout beside the seller's yearly report on L about 5.7 s → 170 ms. Checkout beside a payout 11.86 → 0.47 s and 5.39 → 0.20 s |
| Accept when | No lock wait between a seller's reads and checkouts, 20 of 20 mutual checkouts, suspension ordered both ways: **partly met** |
| Remaining limits | The mixed load still showed lock waits in 9 % of the samples. Two payouts of one seller wait for each other. No general proof against deadlocks |
| Depends on | Release [#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53) only with [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) once [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) is in |

<a id="perf-18"></a>
### PERF-18: a visitor's page loads its data twice

| | |
| --- | --- |
| Root cause | A visitor has no session, and the client treated the 401 of the first renewal like a sign-out: it dropped running answers and rebuilt the page |
| Correction | [#48](https://github.com/sinamoghtaderfar/mallbyte/pull/48) at [`bf390dac`](https://github.com/sinamoghtaderfar/mallbyte/commit/bf390dac4219161cbb45ce3901b77c525e84b465) keeps the running public requests |
| Evidence | Data requests on L: home 14 → 7, catalog 12 → 6, product 13 → 9. Every address is requested once |
| Accept when | Every data request once, session tests pass: **met** |
| Remaining limits | Two samples per condition are too few to claim a faster first paint |
| Depends on | [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46) |

<a id="perf-25"></a>
### PERF-25: staff screens read whole lists

| | |
| --- | --- |
| Root cause | The screens filtered and summed in the browser and therefore fetched every page, 20 rows at a time |
| Correction | [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52) at [`f13fbb50`](https://github.com/sinamoghtaderfar/mallbyte/commit/f13fbb502e2dac0c8b587ba679e2f1d416705456) pages the lists and sums on the server, [#73](https://github.com/sinamoghtaderfar/mallbyte/pull/73) at [`2a9f4eab`](https://github.com/sinamoghtaderfar/mallbyte/commit/2a9f4eabbc0b88874bb3ae9f846c0df5c4ed7501) loads spreadsheet libraries only when needed |
| Evidence on M | List requests: shipments 470 → 1 (and one page of eligible orders), order detail 965 → 2, inventory about 1,910 → 4. Shipments visible after 109 s → 1.4 to 1.7 s cold |
| Accept when | One request per list and rows within 2 s: **partly met** |
| Remaining limits | The first visit after a server restart took up to 3.4 s. The returns status filter still covers only the loaded page |
| Depends on | [#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45), and [#73](https://github.com/sinamoghtaderfar/mallbyte/pull/73) after [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70) |

## P2

<a id="perf-06"></a>
### PERF-06: seller analytics adds up rows in Python

| | |
| --- | --- |
| Root cause | Every sold line of the period is loaded and added up in Python |
| Correction | **None. Not started.** A prototype on older ownership rules took 0.43 s |
| Evidence | The largest seller's year took 6.6 s on L in the audit |
| Accept when | The same year within 1 s on L without JIT, identical figures for every seller on M |
| Depends on | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36). Part of the remaining work as far as report times still need it after PERF-02 |

<a id="perf-12"></a>
### PERF-12: exports are built in memory

| | |
| --- | --- |
| Root cause | Rows were collected in a list and written to one response object |
| Correction | [#60](https://github.com/sinamoghtaderfar/mallbyte/pull/60) at [`fdb138f1`](https://github.com/sinamoghtaderfar/mallbyte/commit/fdb138f1cbb1aa299fd4798a58334cdc10432ee4) reads and stages rows in blocks, [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70) at [`a356a650`](https://github.com/sinamoghtaderfar/mallbyte/commit/a356a65051fa87531abec51bbb709b9c32dfed95) stops spreadsheets at the deadline |
| Evidence on L | All-time orders export 656 → 167 MiB with the same checksum. Failed downloads under load 3 of 8 → 0 of 8 |
| Accept when | All-time orders export below 250 MiB, identical content: **met for orders, open for payments** |
| Remaining limits | The payments export still builds its rows in memory |
| Depends on | [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49). The payments part needs PERF-03 |

<a id="perf-13"></a>
### PERF-13: long reports block the only queue

| | |
| --- | --- |
| Root cause | One queue for all tasks, up to seven reports per schedule, and a killed report was started again without a limit |
| Correction | [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62) at [`d9fd4581`](https://github.com/sinamoghtaderfar/mallbyte/commit/d9fd4581eaa3152948ef9fef728bd4fd514e4540) stops after three attempts (migration `analytics.0005`), [#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68) at [`60c2a57d`](https://github.com/sinamoghtaderfar/mallbyte/commit/60c2a57d199314d3b9b7b8429b80551f3133ce21) keeps that limit when a recovery lookup fails |
| Evidence | Eight restarts of a killed report → three. With two reports running on L, a short task waited up to 18.5 and 18.9 s |
| Accept when | A short task starts within 5 s beside a full set of reports on L: **not met** |
| Remaining limits | A separate queue is a decision that waits for a new measurement after PERF-02 and PERF-03 |
| Depends on | [#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59) before [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62). The queue decision needs PERF-03 |

<a id="perf-14"></a>
### PERF-14: API responses are not compressed

| | |
| --- | --- |
| Root cause | Compression was never configured |
| Correction | [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55) at [`1dad2118`](https://github.com/sinamoghtaderfar/mallbyte/commit/1dad2118a179acb9e3506739720f950ca644d959) compresses JSON and CSV under `/api`, never under `/api/auth`. [#69](https://github.com/sinamoghtaderfar/mallbyte/pull/69) at [`99e7382e`](https://github.com/sinamoghtaderfar/mallbyte/commit/99e7382e938777d9b6619cbd4e12e609432f5575) tests and documents the exact scope |
| Evidence | 100 products 59,666 → 2,847 bytes, catalog CSV 8.0 → 1.1 MB. All 19 compared answers identical after decoding |
| Accept when | JSON above 1 kB compressed, authentication answers not: **met** |
| Remaining limits | A proxy in front of the gateway was not part of the test |
| Depends on | [#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47) |

<a id="perf-15"></a>
### PERF-15: one count per status

| | |
| --- | --- |
| Root cause | `count_by_choices` ran one `COUNT` for every possible value |
| Correction | [#57](https://github.com/sinamoghtaderfar/mallbyte/pull/57) at [`b3413c77`](https://github.com/sinamoghtaderfar/mallbyte/commit/b3413c77e2f098a4792cb8e85102b8631577d5a3) groups the counts |
| Evidence | Month dashboard 135 → 34 statements, 38 together with [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49) and 39 with delegation. Identical bodies on M and L |
| Accept when | 40 statements or fewer, same body on M: **met** |
| Remaining limits | No reliable gain in time. Says nothing about a consistent snapshot |
| Depends on | Nothing. Keep the limit when combining with [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) |

<a id="perf-16"></a>
### PERF-16: 22 indexes exist twice

| | |
| --- | --- |
| Root cause | `Meta.indexes` repeated indexes that a unique field, `db_index` or a foreign key creates anyway |
| Correction | [#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59) at [`978e5bcd`](https://github.com/sinamoghtaderfar/mallbyte/commit/978e5bcd298c9ef5e64f97f20f181bae17bc08ba) removes 19 of 22 with nine migrations |
| Evidence on L | All 518 constraints kept, 14 MB freed. Forward 5.6 s, reverse 35.1 s, forward again 15.0 s |
| Accept when | No duplicates and no slower request: **partly met** |
| Remaining limits | Two indexes of `orders` wait for [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) and one of `products` for [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51) |
| Depends on | Before [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62) |

<a id="perf-17"></a>
### PERF-17: the task log is never cleaned up

| | |
| --- | --- |
| Root cause | The table was left out of the retention |
| Correction | [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64) at [`54f8cdb4`](https://github.com/sinamoghtaderfar/mallbyte/commit/54f8cdb4341804032dc6bbcb7d66715773b87b17) deletes finished rows after 30 days and failed ones after 90 in batches of 5,000, [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77) at [`677b68df`](https://github.com/sinamoghtaderfar/mallbyte/commit/677b68dffb2f46dd75a2bcf5a55a944a491009f6) lets only one cleanup run (R-09) |
| Evidence | 1,148,827 rows removed in 230 batches and 55 s with 1.8 MiB extra memory and 472 MB of write-ahead log. 4,647 repeated deliveries kept their rows |
| Accept when | Old rows are gone after one cleanup with constant memory: **built, off by default** (`OBSERVABILITY_TASK_LOG_RETENTION_ENABLED`) |
| Remaining limits | The files of the table stay large until an operator rebuilds it. Rows that are locked during the run wait for the next one |
| Depends on | Preview, verified backup and the owner's separate approval |

<a id="perf-19"></a>
### PERF-19: uploads have no limit

| | |
| --- | --- |
| Root cause | A limit existed only for return evidence |
| Correction | [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65) at [`3fd10646`](https://github.com/sinamoghtaderfar/mallbyte/commit/3fd106468c2ffa6197c412dd1c7d3c6ba87b76e6) limits uploads per account and pictures per product, [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) at [`4244cda1`](https://github.com/sinamoghtaderfar/mallbyte/commit/4244cda1b5f6cf5debda10cfe3cc4a15ca2b4bd7) checks both windows in one Redis transaction |
| Evidence | Median of a small upload 36.0 → 39.3 ms. The 20 most expensive pictures of one minute still need 41 to 44 s of processing |
| Accept when | Over the limit answers 429 or 400, ordinary seller work never reaches it: **built, off by default** (`UPLOAD_LIMITS_ENABLED`) |
| Remaining limits | See [file uploads](../security/FILE_UPLOADS.md#remaining-limits) |
| Depends on | [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38), a check of the real catalog and the owner's separate approval |

<a id="perf-21"></a>
### PERF-21: signed-in pages jump

| | |
| --- | --- |
| Root cause | Until the session is known the page was one line high, then navigation and content pushed everything away |
| Correction | [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58) at [`6c051de4`](https://github.com/sinamoghtaderfar/mallbyte/commit/6c051de4e11d708b2e6fd718419ef0e6d3e473ef) reserves the frame of the page |
| Evidence | Worst shift on seven pages 0.808 → 0.012. The final frontend revision stayed at or below 0.014 on 24 pages |
| Accept when | 0.1 or less on cart, checkout, profile, orders and the workspace start pages: **partly met** |
| Remaining limits | 0.16 on a phone in cart and checkout with a global banner, 0.102 on the inventory screen of a phone, both measured at [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58) |
| Depends on | [#48](https://github.com/sinamoghtaderfar/mallbyte/pull/48) |

<a id="perf-22"></a>
### PERF-22: each page builds its own header and footer

| | |
| --- | --- |
| Root cause | Another page was another component, so the frame was removed, built again and asked for its data again |
| Correction | [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61) at [`1cf3a2a9`](https://github.com/sinamoghtaderfar/mallbyte/commit/1cf3a2a9f7bd1c1a0f38a8d67153f411cb4150ce) keeps the frame mounted, [#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66) at [`442e419a`](https://github.com/sinamoghtaderfar/mallbyte/commit/442e419a48e20e8d2d1ab44bb00fcbd2fb7fb6d3) stops a late refresh from overwriting a newer cart |
| Evidence | Requests from orders to profile 7 → 2, over ten measured steps 71 → 36 |
| Accept when | A click between two account pages sends no header or menu request: **met** |
| Remaining limits | The content of the first seller page appears 0.1 to 0.3 s later |
| Depends on | [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58). Release [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61) only with [#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66) |

<a id="perf-23"></a>
### PERF-23: an HTML error page is shown letter by letter

| | |
| --- | --- |
| Root cause | The error helper expected an object and read a text as numbered entries |
| Correction | [#54](https://github.com/sinamoghtaderfar/mallbyte/pull/54) at [`60ba668f`](https://github.com/sinamoghtaderfar/mallbyte/commit/60ba668f1955455b9e79dd41687b3fc19d80b81c) shows the general message |
| Evidence | Correct in all four languages in the browser test |
| Accept when | An HTML answer shows the general message in four languages: **met** |
| Depends on | Nothing |

<a id="perf-24"></a>
### PERF-24: a busy API removes products from search engines

| | |
| --- | --- |
| Root cause | The web server waited three seconds and treated every error like a missing product |
| Correction | [#56](https://github.com/sinamoghtaderfar/mallbyte/pull/56) at [`943f1d52`](https://github.com/sinamoghtaderfar/mallbyte/commit/943f1d5222d029643a7af795d029d7704ab18516) sets `noindex` only after a 404 |
| Evidence | Existing products keep canonical and language links during 503, timeout and gateway errors |
| Accept when | Only the answer 404 produces `noindex`: **met** |
| Remaining limits | A missing product with a valid number still answers HTTP 200 with `noindex`. The sitemap can omit products for up to an hour |
| Depends on | Nothing |

<a id="perf-20"></a>
### PERF-20: the load test script could not start

| | |
| --- | --- |
| Root cause | A wrong import, and no job ever loaded the script in k6 |
| Correction | [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43) at [`d9cb9fa1`](https://github.com/sinamoghtaderfar/mallbyte/commit/d9cb9fa14080ddc1157f4c3f1928b8782f90e592) fixes the script, [#67](https://github.com/sinamoghtaderfar/mallbyte/pull/67) at [`08e03da7`](https://github.com/sinamoghtaderfar/mallbyte/commit/08e03da71c1fce68eaf45f4d34708561440d3194) loads both scripts in CI |
| Evidence | `k6 inspect` fails for the old script and succeeds for the new one |
| Accept when | `k6 inspect` succeeds in CI: **met** |
| Depends on | Nothing |

## Corrections after the independent review

The review of [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44) to [#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53) and [#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66) to [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75) found nine defects. The [remediation record](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/README.md) holds causes and measurements, the [final review](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/final-review.md) the second opinion. All are awaiting merge.

| Finding | Problem | Correction | Result | State |
| --- | --- | --- | --- | --- |
| R-01, high | Purchases waited for a payout of the same seller | [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) at [`7104f4ef`](https://github.com/sinamoghtaderfar/mallbyte/commit/7104f4efff317d34492b970613deb06018ba515d) | 11.86 → 0.47 s and 5.39 → 0.20 s | Completed |
| R-02 | The statement export got its full time again for every block | [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78) at [`1edb1d26`](https://github.com/sinamoghtaderfar/mallbyte/commit/1edb1d266c584c0d009a09b7e9e87de2607d1100) | 4.45 → 2.52 s with a budget of 2.5 s | Completed |
| R-03 | Payout checks had no limit | [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79) at [`b3674f47`](https://github.com/sinamoghtaderfar/mallbyte/commit/b3674f479c5d8385ca95a2b24a5b0e4ceb02ab74) | Same deadline and slot as other reports | **Limited**: the calculation is as slow as before (PERF-02) |
| R-04, high | Seller reports occupied all web workers | [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) at [`64b945c7`](https://github.com/sinamoghtaderfar/mallbyte/commit/64b945c7299ef2591e63cb5aa7546ae997887853) | Purchases in 30 s beside reports 8 → 203 | **Limited**: one report at a time, others are refused |
| R-05 | A missing chart file removed the whole page | [#80](https://github.com/sinamoghtaderfar/mallbyte/pull/80) at [`1801dce6`](https://github.com/sinamoghtaderfar/mallbyte/commit/1801dce62233323cff6d1f3fcbc06d41289753de) | Only the plot shows a note, the table stays | Completed |
| R-06 | A refund and a purchase could deadlock | [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) at [`7104f4ef`](https://github.com/sinamoghtaderfar/mallbyte/commit/7104f4efff317d34492b970613deb06018ba515d) | Proven in both orders | Completed |
| R-07 | The check before closing a store took 17 to 19 s | [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) at [`17fa1795`](https://github.com/sinamoghtaderfar/mallbyte/commit/17fa17952986caa638398f8a691fe6b363a3ca71) | Last step 45 → 14 s for an ordinary store, 25 → 20 s for the largest | **Limited**: the rest is PERF-02. The browser stops waiting after 15 s |
| R-08 | `initialize_platform` met its own lock | [#76](https://github.com/sinamoghtaderfar/mallbyte/pull/76) at [`12f75256`](https://github.com/sinamoghtaderfar/mallbyte/commit/12f7525605997cfd4fac7f367adaf2ab6ba9777a) | 14 of 600 repetitions → 0 | Completed |
| R-09 | Two cleanups could run after a lost session | [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77) at [`677b68df`](https://github.com/sinamoghtaderfar/mallbyte/commit/677b68dffb2f46dd75a2bcf5a55a944a491009f6) | Every batch takes the lock in its own transaction | Completed, off by default |
| Code style | Ten Ruff findings | [#81](https://github.com/sinamoghtaderfar/mallbyte/pull/81) at [`da0a3d1b`](https://github.com/sinamoghtaderfar/mallbyte/commit/da0a3d1bd9579a53ee009ddbdbdb543a99b4d188) | 0 in the combined tree | Completed |

## P3: optional items

Decided in the [P3 record](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/p3.md). None is a condition for a release or for Power BI.

| Item | Decision | State |
| --- | --- | --- |
| Chart code in the first document | [#72](https://github.com/sinamoghtaderfar/mallbyte/pull/72) at [`0ceaf275`](https://github.com/sinamoghtaderfar/mallbyte/commit/0ceaf275bcdd1c57881bd5d85cb3d0891cf6cc3c) loads plots later, [#80](https://github.com/sinamoghtaderfar/mallbyte/pull/80) at [`1801dce6`](https://github.com/sinamoghtaderfar/mallbyte/commit/1801dce62233323cff6d1f3fcbc06d41289753de) protects each plot. 29 to 31 % less script on six report pages | Completed, awaiting merge. Release both together |
| Syntax and start check of the load scripts | [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43), [#67](https://github.com/sinamoghtaderfar/mallbyte/pull/67) | Completed, awaiting merge |
| Indexes of the request log | Keep. Real usage statistics are missing | Deferred |
| Direct writes of product views | Keep. 2.7 ms on average, and buffering would lose views | Closed without change |
| Longer browser cache for pictures | Keep ten minutes. The repair procedure can rewrite the same address | Deferred |
| One origin for web and API | Needs TLS routing and a common build | Owner decision |
| Duplicate check of private pictures | Possible only after [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) | Deferred |

## Frontend

The baseline is the backend candidate `740563d7`, the final revision is `3466d480` ([#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100)). The [independent review](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-independent-review-2026-12.md#performance-evidence) repeated the main measurements on its own. Five cold visits per build in alternating order, 390 px wide, 3 times slower processor, 80 ms latency, 5 Mbit/s. Medians:

| Page | Measure | Baseline | Final | Assessment |
| --- | --- | ---: | ---: | --- |
| Home | Largest paint | 2,920 ms | 700 ms | Verified improvement |
| Home | Blocking time | 694 ms | 408 ms | Likely improvement, ranges overlap |
| Home | Layout shift | 0.021 | 0 | Verified improvement |
| Home | Requests | 42 | 33 | Verified improvement |
| Product list | Largest paint | 648 ms | 840 ms | No clear change |
| Product list | Blocking time | 555 ms | 454 ms | Likely improvement, ranges overlap |
| Product list | Requests | 56 | 39 | Verified improvement |
| Product | Largest paint | 2,264 ms | 2,428 ms | No clear change |
| Product | Layout shift | 0.312 | 0 | Verified improvement |
| Product | Requests | 48 | 41 | Verified improvement |

**Targets that are not met.** Lighthouse mobile medians of three runs at [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96), from the [validation record](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-validation-2026-12.md#mobile-follow-up-on-the-final-candidate):

| Target | Home | Product list |
| --- | ---: | ---: |
| Performance score 90 or more | 85 | 74 |
| Blocking time 200 ms or less | 571 ms | 593 ms |
| Largest paint 2.5 s or less | 1.2 s, met | 3.51 s |

- Lighthouse was not repeated on `3466d480`. [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99) and [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) change only a placeholder and the wrapping of buttons.
- Interaction time in the field (INP) and real devices were never measured. The runs of these drafts used prepared answers. Pages with the real API were measured in the audit ([#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43)) and for P2 ([#63](https://github.com/sinamoghtaderfar/mallbyte/pull/63)), both at older revisions.
- The published gains in blocking time of 18.5 % and 59.2 % compare [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96) with [#94](https://github.com/sinamoghtaderfar/mallbyte/pull/94), not with the baseline.

These misses are documented and do not reopen the closed frontend phase.

## Load, recovery and extraction

Measured once in the audit of `4cd0cfdc` on the same laptop. Details: [load tests](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/LOAD_TEST_RESULTS.md) and [database audit](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/DATABASE_AUDIT.md#consistent-extraction-and-recovery).

| Question | Result |
| --- | --- |
| Mixed traffic on M without JIT | Completes up to 25 simultaneous users, about 25 requests per second |
| Endurance | 20 minutes, 16,030 requests, 95 % within 600 ms, no failure |
| Database backup and restore on L | Dump 27 s and 93.5 MB, restore 94 s, statistics 12 s |
| Reading 13 reporting tables on L | 9.9 s, 230.7 MB. Ordinary requests beside it were about 1.7 times slower |

## Open points without approval

Known, not scheduled and not to be started without the owner: deleting the request log in batches, a limit for simultaneous uploads at the gateway, product imports in the worker, ending the statement of a killed worker, rebuilding tables after a cleanup (`VACUUM FULL`). Two defects that these measurements revealed, an Excel export that fails on a control character and best products that change places, are confirmed in the [synchronization report](../DOCUMENTATION_SYNC_REPORT.md#confirmed-findings).

## Records

| Record | Revision | Use |
| --- | --- | --- |
| [Audit](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/README.md) with [register](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/FINDINGS_REGISTER.md) and [roadmap](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/OPTIMIZATION_ROADMAP.md) | [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43) at [`d9cb9fa1`](https://github.com/sinamoghtaderfar/mallbyte/commit/d9cb9fa14080ddc1157f4c3f1928b8782f90e592), measured on `4cd0cfdc` | Original problem, cause and targets. Frozen |
| [P2 report](https://github.com/sinamoghtaderfar/mallbyte/blob/4562daddb17a60235ec8a08a05cbd69f5afe7891/docs/performance/p2/README.md) | [#63](https://github.com/sinamoghtaderfar/mallbyte/pull/63) at [`4562dadd`](https://github.com/sinamoghtaderfar/mallbyte/commit/4562daddb17a60235ec8a08a05cbd69f5afe7891) | Measurements of [#54](https://github.com/sinamoghtaderfar/mallbyte/pull/54) to [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62), [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64) and [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65) |
| [Pre-Pillow review](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/README.md) | [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75) at [`e17c748a`](https://github.com/sinamoghtaderfar/mallbyte/commit/e17c748ab47dfd3be562f6ba1ba26fc339f1f6fe) | Evidence of P0 to P3, origin and upload analysis |
| [Remediation](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/README.md), [final review](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/final-review.md) | [#85](https://github.com/sinamoghtaderfar/mallbyte/pull/85) at [`454dac1b`](https://github.com/sinamoghtaderfar/mallbyte/commit/454dac1b2abcc8efe7af6284ecdc6e79b14202c3), [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) at [`23656968`](https://github.com/sinamoghtaderfar/mallbyte/commit/23656968cfffd9a1b81b01ef56384bd4937eb043) | R-01 to R-09, integration order, second opinion |
| [Frontend validation](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-validation-2026-12.md), [independent review](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-independent-review-2026-12.md) | [#97](https://github.com/sinamoghtaderfar/mallbyte/pull/97) at [`23edc804`](https://github.com/sinamoghtaderfar/mallbyte/commit/23edc8047c18d5d4ca87e453dcf520a583788153), [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55) | Frontend measurements and verdicts |

All records are on unmerged branches. The links point to the exact commits, so they stay valid after a merge.
