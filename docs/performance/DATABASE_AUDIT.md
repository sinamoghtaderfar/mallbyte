# Database audit

**Measured, main**, PostgreSQL 16.16 with server defaults, 25 December 2026. Times are medians in milliseconds unless a unit is given. S, M and L are the [three datasets](BASELINE.md#data) with 1,000, 10,000 and 100,000 orders. The [request table](results/README.md) lists every request.

## Result

Six causes explain almost every slow request. None of them is a missing index.

| # | Cause | Where it shows | L today | L corrected | Evidence for the correction |
| --- | --- | --- | ---: | ---: | --- |
| 1 | PostgreSQL compiles large statements before running them | platform reports, settlement alerts, reconciliation | 41,000 to 96,000 | 2,300 to 15,400 | **Measured** with `jit=off` |
| 2 | One request classifies all refund evidence several times | the same requests | included above | about half of the remaining evidence time | **Prototype** |
| 3 | The payments export scans all refunds once per payment | payments CSV | more than 60 s, fails | not measured | Plan analysis |
| 4 | The catalog adds up the stock of every product to show 20 | listing, home page, filters | 726 | 20 | **Prototype**, same rows and totals |
| 5 | Search folds every product name while it reads | storefront search | 2,700 to 10,400 | 40 to 250 | **Prototype**, same rows and order |
| 6 | Seller analytics adds up its rows in Python | seller dashboard | 2,000 to 6,600 | 960, or 430 without JIT | **Prototype**, same totals |

A seventh finding is about correctness, not speed: the [order list has no order](#the-order-list-has-no-order).

## JIT compilation costs more than the queries

PostgreSQL's just-in-time compiler turns a statement into machine code when the planner's cost estimate exceeds `jit_above_cost`, which is 100,000 by default. The [PostgreSQL documentation](https://www.postgresql.org/docs/16/jit-decision.html) warns that compiling short queries often costs more than it saves.

The [refund evidence rules](../../backend/apps/settlements/refund_evidence.py) hit that case. They check 14 conditions per confirmed refund. Django repeats a condition everywhere its flag is used, so the summary statement grows to 53 `SELECT`s and 25,658 characters. The planner then estimates a cost of 57 million for work that takes about 1.5 seconds. On S, the payments export spent 12,934 of its 12,963 ms in the compiler to report on 1,078 payments.

| Request | S, JIT | S, off | M, JIT | M, off | L, JIT | L, off |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Platform dashboard, month | 864 | 1,177 | 15,383 | 1,014 | 44,844 | 4,306 |
| Platform series, month | 1,269 | 884 | 16,661 | 1,511 | 56,124 | 2,351 |
| Platform breakdown, year | 1,200 | 1,185 | 18,604 | 1,784 | 94,818 | 14,152 |
| Financial cash flow, month | 696 | 725 | 15,382 | 758 | 50,321 | 2,342 |
| Settlement alerts | 7,954 | 1,891 | 20,926 | 1,148 | 41,511 | 3,623 |
| Reconciliation report | 7,420 | 1,426 | 29,905 | 2,285 | 96,072 | 15,384 |
| Payments CSV, month | 14,709 | 581 | 13,940 | 843 | 36,739 | 15,126 |
| Search, one product | 96 | not run | 190 | 179 | 2,692 | 252 |

The threshold explains the jump between S and M: once the estimate passes it, a request pays about 13 seconds whatever its data volume. The search passes it only on L. Its two values on M come from the alternating pairs described below, because single runs vary more than the two settings differ. On L, two parallel workers compile the same statement as well.

Planning is not the problem. It takes 1 to 3 ms at the median, and 63 ms for the largest evidence statement, whose compilation takes 12.7 seconds.

The reports do not change. Cash flow, dashboard, alerts, reconciliation and the all-time payments export on M returned identical content with and without JIT, apart from their generation timestamps.

**Proposed correction:** open the application's connections with `jit=off`, either in the connection [`OPTIONS`](../../backend/config/settings/base.py) or as a setting of the database role. A future reporting role needs the same setting, because it would run similar statements.

Fast requests do not pay for it. 73 requests on M and 58 on L ran in ten alternating pairs with and without JIT. Without it they took 0.99 and 0.98 times as long at the median. Single requests moved by a factor of 0.8 to 1.4 in both directions, which is within the [variation between runs](BASELINE.md#how-long-requests-take). The three that had slowed most were repeated with twenty pairs. The request log on L then took 1.03 times as long and a customer's orders on M 0.99 times. The staff's order list on M took 1.16 times as long in one repetition and 0.88 times in the next.

## Refund evidence is classified again and again

Each figure of a report asks for the classification separately, so one request runs it several times:

| Request | Statements that classify all refunds |
| --- | ---: |
| Reconciliation report | 7 |
| Platform series, platform breakdown | 6 |
| Platform dashboard, cash flow, settlement alerts | 4 |
| Payments CSV | 1, but for every exported payment |

One classification takes 1.2 seconds on L without JIT, and Python needs another 50 to 110 ms to build each statement. Two properties make it grow with the whole platform instead of with the requested period:

- [`_payments_refunded_above_capture`](../../backend/apps/settlements/refund_evidence.py) starts from every payment and looks up its refunds: 107,800 lookups on L to judge 4,800 refunds. Starting from payments that have a refund would read 4,800.
- The report's data-quality block is all-time by contract, so a one-day report also classifies every refund ever confirmed.

**Prototype:** reading the valid identifiers once and reusing them in three later reads returned the same totals in half the time: 2,261 ms became 1,129 ms on L, and 561 ms became 186 ms on M, both without JIT.

**Proposed correction:** classify once per request or report, pass the identifiers on, and limit the over-refund check to payments that have refunds. The classification must stay in one place and keep failing closed. This changes no rule, only how often it runs.

## The payments export is quadratic

The [export](../../backend/apps/analytics/services/exports.py) attaches two correlated subqueries to every payment row: the validated refund total and the number of invalid confirmations. For the second one PostgreSQL chooses a sequential scan of all confirmed refunds, once per exported payment.

| Export | Payments × refunds | Rows read and rejected | Execution without JIT |
| --- | --- | ---: | ---: |
| M, month | 870 × 480 | 0.4 million | 0.2 s |
| M, all time | 10,780 × 480 | 5.2 million | 2.5 s |
| L, month | 8,700 × 4,800 | 41.8 million | 12.7 s |
| L, all time | 107,800 × 4,800 | 517 million (**estimate**) | stopped at 60 s |

The all-time export fails on L with and without JIT, because Gunicorn ends a request after 60 seconds and the probe uses the same limit. The scheduled version of the report has no such limit and would keep a Celery process busy instead.

**Proposed correction:** compute valid and invalid totals once, grouped by payment, and join them to the exported rows.

## The catalog aggregates everything to show one page

[`catalog_queryset`](../../backend/apps/products/querysets.py) joins stock and warehouses to every visible product, groups the result, and only then sorts and takes 20 rows. The home page does this for its featured and newest products as well.

| Listing | S | M | L |
| --- | ---: | ---: | ---: |
| First page | 57 | 108 | 797 |
| Last page | 45 | 119 | 908 |
| In stock only | 58 | 114 | 984 |
| Home page, newest products | 46 | 125 | 1,187 |

**Prototype:** selecting the page first and then reading stock for those 20 products returned the same products and stock figures in 20 ms instead of 726 ms on L, and in 13 ms instead of 78 ms on M.

**Proposed correction:** page first, aggregate second. Filters that depend on stock (`in_stock`) need an `EXISTS` condition instead of the aggregate. Prices, visibility and the public stock figure stay the same.

## Search folds text while it reads

Search compares folded text, so that Persian and Arabic letter forms or Turkish and German letters match. Descriptions are folded once and stored in a generated column. Names and SKUs are folded inside each query. That works while a trigram index narrows the candidates, and fails in two cases:

- **Common words.** "print" matches 26,000 of 50,000 products. PostgreSQL reads the whole table and folds 50,000 names, which takes about 2 seconds. It does so twice, once for the count and once for the page, and then folds and ranks all 26,000 matches.
- **One or two letters.** A pattern shorter than three letters contains no trigram, so [no trigram index can narrow it](https://www.postgresql.org/docs/16/pgtrgm.html). Every search box request with two letters reads the whole catalog: 300 ms on M, 2,820 ms on L.

A search for one exact product is fast without JIT (252 ms on L) and slow with it (2,692 ms).

**Prototype:** folded names and SKUs came from temporary tables, which stand in for stored columns, and stock was added up for the page only. It returned the same products, order, stock figures and totals.

| Search | M today | M stored text | L today | L stored text | L today, JIT off | L stored text, JIT off |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Common word | 815 | 41 | 10,956 | 246 | 7,948 | 272 |
| One product | 138 | 27 | 2,594 | 43 | 177 | 36 |
| Two letters, no match | 557 | 13 | 9,611 | 51 | 6,380 | 70 |

"Today" runs the count and the page. The API skips the page when nothing matches, which is why the two-letter request itself takes 2,820 ms. An earlier series on M took 655 ms for the one product, about as long as reading the whole table. All later ones took 117 to 195 ms and used the trigram index. The plan of the slow series was not saved, so its reason is **not verified**.

**Proposed correction:** store the folded name and SKU as generated columns, as the description already is, rank on stored text, and page before aggregating stock. Decide in the product whether one- and two-letter searches should run at all.

## Seller analytics runs in Python

[`get_seller_analytics`](../../backend/apps/analytics/seller_services.py) streams every sold line of the period and adds the amounts up in Python. The large synthetic seller has 9,400 orders.

| Period | S | M | L |
| --- | ---: | ---: | ---: |
| Month | 62 | 133 | 2,036 |
| Year | 84 | 412 | 6,621 |
| Series, year | 93 | 590 | 4,813 |

**Prototype:** two grouped statements returned the same gross, discount, refund and unit totals in 964 ms instead of 5,055 ms, and in 433 ms instead of 4,060 ms without JIT. A typical seller with 94 orders waits 61 ms today and has no problem.

[PR #36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) changes this module and adds the refund evidence check to it. See [PR #36 needs the JIT correction first](#pr-36-needs-the-jit-correction-first).

## The order list has no order

`OrderViewSet` counts the lines of each order with an aggregate. Django leaves the model's default ordering out of a grouped query, so the statement has no `ORDER BY`, and Django REST framework warns about it on every call.

The effect is visible on S, where primary keys follow the date. The staff list has 53 pages. The first page shows the oldest orders, from 25 to 28 December 2025. The newest order, from 25 December 2026, is on the last page. PostgreSQL returns the rows by ascending primary key at the moment, and nothing guarantees even that.

The [order list page](../../frontend/src/features/orders/components/orders-list.tsx) sorts only the page it received. Someone with more than 20 orders therefore does not find the newest one on the first page. Without a defined order, PostgreSQL may also return a row on two pages or on none.

**Prototype**, first page of the staff list, median:

| Query | M | L |
| --- | ---: | ---: |
| Today, no order | 5 | 6 |
| Sorted, lines still counted with an aggregate | 113 | 1,250 |
| Sorted, lines counted in a subquery | 7 | 6 |

The last two returned the same orders and counts.

**Proposed correction:** sort by creation time and primary key, and count the lines only for the orders of the page. Adding only a sort would turn a wrong list into a slow one. No other list endpoint combines an aggregate with the default ordering.

## Lists count and sort every row

Each paginated list first counts all matching rows and then reads one page. A customer has few rows, so this costs nothing there. Staff and large sellers notice it:

| Request | S | M | L | What takes the time on L |
| --- | ---: | ---: | ---: | --- |
| All orders, first page | 39 | 64 | 298 | 264 ms to count over the join with the order lines |
| All orders, one of the last pages | 52 | 171 | 1,695 | 1,396 ms to build and skip almost 100,000 orders |
| Settlement readiness | 34 | 182 | 1,530 | three counts over all order lines, payments and orders. The largest compares every order column because of [`distinct()`](../../backend/apps/settlements/readiness.py) |
| Seller orders, large seller | 61 | 91 | 310 | the same [`distinct()`](../../backend/apps/orders/views.py), once for the count and once for the page |
| Seller returns, large seller | 68 | 95 | 283 | the same [`distinct()`](../../backend/apps/returns/views.py) |
| Support tickets | 86 | 133 | 446 | joining all 5,000 tickets with orders and accounts, then sorting them by their last change |
| Stock rows | 32 | 54 | 294 | sorting by product name and warehouse name, which live in other tables |
| Observability, seven days | 46 | 65 | 629 | adding up one week of request logs |

The storefront rarely reaches late pages, so this is a second-priority finding, with two exceptions. The order list needs the [correction above](#the-order-list-has-no-order) anyway, and the same change should cover its count and its late pages. And some staff screens [read every page of a list](FRONTEND_AUDIT.md#long-lists-and-tables) ([PERF-25](FINDINGS_REGISTER.md#perf-25)), so they pay for the late pages each time: on M the first ten pages of the shipment list take 116 ms each, and the last ten 292 ms.

**Prototypes on L**, with the same rows and totals as today's way:

| List | Today's way | Prototype | What changes |
| --- | ---: | ---: | --- |
| Staff orders, last page, newest first | 1,644 | 386 to 605 | the page first, then the lines of its twenty orders |
| Seller orders, large seller | 211 | 127 | `EXISTS` instead of a join with `distinct()` |
| Readiness, paid orders without an allocation | 541 | 159 | the same |

Counting the lines in a subquery repairs the first page of the order list, but not the late ones: PostgreSQL then counts the lines of every order it skips, which takes 1,634 ms. Taking the page first solves both.

## PR #36 needs the JIT correction first

**Measured, PR #36** at `2f2776c4`, alone, on a copy of M. The pull request rightly checks the refund evidence behind seller figures. Every seller request then runs the classification.

| Request | main | PR #36 | PR #36, JIT off |
| --- | ---: | ---: | ---: |
| Analytics month, typical seller | 83 | 2,212 | 423 |
| Analytics month, large seller | 133 | 1,981 | 1,006 |
| Analytics series year, large seller | 590 | 4,968 | 1,281 |
| Settlement statement, large seller | 42 | 3,241 | 1,267 |
| Payout eligibility, large seller | 62 | 4,411 | 1,437 |

On L the difference decides whether the request works at all, because Gunicorn ends it after 60 seconds:

| Request on L | main | PR #36 | PR #36, JIT off |
| --- | ---: | ---: | ---: |
| Analytics month, typical seller | 61 | 20,119 | 1,129 |
| Payout eligibility, large seller | 389 | 107,512 | 10,005 |

Without JIT the cost still grows with all refunds of the platform, so the [repeated classification](#refund-evidence-is-classified-again-and-again) matters here too.

This is no reason to change or delay the pull request, which fixes attribution. It is a reason to ship the JIT correction before or together with it, and to classify only the refunds of the seller who asks.

## What the plans show

`EXPLAIN (ANALYZE, BUFFERS)` ran for the slowest statements of each request. [plans.json](results/plans.json) lists the 149 that took 20 ms or more. The reports have saved plans on S and M, the other requests on L as well. Typical ones follow. Times are in milliseconds, and the row counts belong to the step that selects the main rows.

| Statement | Planner's cost | Rows expected | Rows found | Planning | Execution | Compiling, part of the execution |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Refund evidence of a report, M | 977,299 | 480 | 480 | 37 | 12,894 | 12,789 |
| Settlement alerts, count, M | 90,057,018 | 478 | 0 | 16 | 6,427 | 6,261 |
| Payments export, month, M | 323,020,539 | 860 | 870 | 32 | 12,832 | 12,519 |
| Seller analytics, year, L | 852,331 | 3,411 | 27,900 | 1 | 2,376 | 1,355 |
| Catalog, first page, L | 19,400 | 50,000 | 50,000 | 3 | 491 | none |
| Search, common word, L | 647,743 | 43,750 | 26,000 | 3 | 7,373 | 2,351 |
| Search, one product, L | 641,711 | 43,750 | 1 | 5 | 3,069 | 2,973 |
| Search, two letters, count, L | 14,934 | 418 | 0 | 1 | 2,825 | none |

- **The high costs of the reports come from subqueries, which the planner counts once per row.** The evidence statement has 184 steps, and 87 of them never ran on M. The expected work is far larger than the real one, and this estimate starts the compiler.
- **Every search looks equally large to the planner.** Its condition has three alternatives: the product, its brand and its translations. PostgreSQL assumes that each of them matches half of the rows, so it always expects seven eighths of the catalog: 43,750 products on L and 4,375 on M, whether 26,000 match or none. It also charges the ranking for all of them. On L that lifts the cost of every search over the JIT threshold, on M it does not. Ranking on stored text ([PERF-05](FINDINGS_REGISTER.md#perf-05)) removes most of that cost.
- **Compile time hides in ordinary steps.** PostgreSQL adds it to the first steps that run compiled code. A scan of 480 returns then seems to take 12.4 seconds. Read the `JIT` part at the end of a plan first.
- **The catalog plan is right and still slow.** All 50,000 products are joined, sorted and grouped to show 20. No index changes that, only a query that takes the page first ([PERF-04](FINDINGS_REGISTER.md#perf-04)).
- **No slow statement waits for a missing index.** Sequential scans appear where a statement needs most of a table or computes a function for each row. The payments export is the exception. It scans all refunds once per payment, and the [correction](#the-payments-export-is-quadratic) is to group them once.

## Indexes and writes

On L the database has 735 indexes. They take 788 MB of its 1,312 MB. Every foreign key has one, and no slow request in this audit was caused by a missing index.

| Group on L | Indexes | Size | Meaning |
| --- | ---: | ---: | --- |
| Exact duplicate of another index | 22 | 24.7 MB | A `Meta.indexes` entry repeats a unique, `db_index` or foreign key index, for example on [`Order.order_number`](../../backend/apps/orders/models.py). One of each pair can go. |
| Leading columns of a wider index | 102 | 67.9 MB | Mostly automatic foreign key indexes beside a wider one. These are candidates only, because the small index can still suit a plan better. |
| Pattern index (`_like`) | 92 | 102.7 MB | Django adds it to every indexed text column. It serves prefix searches only. |
| Not scanned by the tested requests | 66 | 270.5 MB | No proof that they are useless, because the audit did not run every request. |

The groups overlap. The exact list comes from `db_report.py schema`.

Indexes also cost time on every write. Mean of 300 single statements on L, each rolled back, including a 0.15 ms round trip:

| Statement | Time | Indexes on the table |
| --- | ---: | ---: |
| Reserve stock | 1.06 ms | 9 |
| Insert a request log row | 1.15 ms | 15 |
| Count a product view | 2.66 ms | 17 |

None of these is slow. Two of them happen very often: the API writes one request log row per request, and one product row per product page view. A request log row takes 576 bytes on disk after bulk loading, 70 % of it in indexes, and about 0.7 kB when requests write the rows one by one.

**Proposed correction:** remove the 22 duplicates in one migration that drops them concurrently. Decide about the request log's indexes from the queries its screens really run. Leave the other groups alone until production statistics exist.

## Connections, locks and transactions

Observed once per second during all load runs, and in the [concurrency cases](BACKEND_AUDIT.md#one-user-several-requests):

| Question | Measured |
| --- | --- |
| Connections | At most 6 at once, with two Celery processes and Beat. Each of the three web workers keeps one, for 60 seconds between requests. PostgreSQL allows 100. |
| Transaction length | A request is one transaction, so a report keeps it open until it is finished: up to 32 seconds in the mixed load on M, 4 seconds without JIT. Searches on L held one for up to 17 seconds. |
| Lock waits | None in the browsing and mixed runs and in the 20-minute soak. In the purchase runs 2 of 501 samples showed one waiting request. |
| Deadlocks | None in the load runs. Two sellers who buy from each other at the same moment produce one [every time](FINDINGS_REGISTER.md#perf-11). |
| Limits | None. `statement_timeout`, `lock_timeout` and `idle_in_transaction_session_timeout` are 0, so only Gunicorn ends a request that waits or runs too long. |
| Temporary files | While browsing L, one statement needed more than `work_mem` (4 MB): the home page's list of featured products writes 2.2 MB to disk per call. [PERF-04](FINDINGS_REGISTER.md#perf-04) removes that sort. |

The number of connections and the isolation level are therefore no bottleneck. The length of report transactions is one, because each of them occupies a worker and a row lock.

**Row versions.** PostgreSQL writes a new version of a row for every update, and vacuum removes the old ones later. The [soak](LOAD_TEST_RESULTS.md#soak) shows how the busiest tables cope:

| Table on M | Updates in 20 minutes | Without touching an index | Dead rows before and after | Size before and after |
| --- | ---: | ---: | ---: | ---: |
| Products, one update per product view | 999 | 991 | 234 and 249 | 17.8 and 17.8 MB |
| Stock | 218 | 0 | 126 and 344 | 1.70 and 1.70 MB |
| Orders | 117 | 0 | 1,934 and 2,050 | 6.72 and 6.79 MB |

Counting product views is the most frequent update, and PostgreSQL reuses the space at once. Automatic vacuum also ran on the task log and the request log during the soak. The orders table had not reached its threshold, which is 20 % of the rows plus 50 by default. Row versions are no bottleneck at this rate.

## Consistent extraction and recovery

**Extraction for BI.** The [BI plan](../../business-intelligence/docs/architecture/TRD.md) proposes one `REPEATABLE READ READ ONLY` transaction that copies the reporting tables, limited to 30 seconds per statement and 120 seconds in total. On L, 13 tables with 230.7 MB of CSV took 9.9 seconds, and the slowest table took 2.7 seconds. Six extractions beside three VUs that browsed L (JIT off) took 9.2 to 14.3 seconds, and the slowest table 3.8.

No request failed or waited for a lock during these extractions, but the shop became slower while they ran. Requests typically took 1.7 times as long, for example 1.6 instead of 1.1 seconds for the product list and 80 instead of 66 ms for a product. Both sides need the CPU of this small host. An extraction at a quiet hour avoids the effect, and the corrections of [catalog](FINDINGS_REGISTER.md#perf-04) and [search](FINDINGS_REGISTER.md#perf-05) reduce it.

**Backup and restore.** With the options of [postgres-backup.sh](../../backend/ops/postgres-backup.sh) and [postgres-restore-staging.sh](../../backend/ops/postgres-restore-staging.sh), L took 27 seconds to dump into a 93.5 MB file, 94 seconds to restore and 12 seconds to analyse. Seven order, payment, ledger and stock tables were identical afterwards. How much data a failure can lose depends on how often backups run, and the repository does not record that decision.

## Not covered

- A managed production database can have other JIT, memory and parallelism settings. Record them before applying these results.
- Table bloat after months of updates and replication were not measured. The datasets were loaded in bulk, and the longest run took 20 minutes.
- Everything fits in memory at these sizes: the largest set is 1.3 GB. Disk-bound behaviour starts later and was not measured.
