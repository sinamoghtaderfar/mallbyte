# Performance evidence for the combined candidate

## Scope and reproducibility

The workload follows [#43](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/README.md) using isolated copies of the established synthetic datasets. The laptop has an i5-6300U, two cores, four threads and about 15 GiB RAM. Swap was nearly full. The validation queue ran expensive jobs sequentially and sampled host memory, swap activity and container use. PostgreSQL 16 used a 1.5 GiB limit and JIT off. No database or OS cache flush was attempted. The [measured values](samples.json) exclude identity material, SQL text, response bodies and browser storage.

S, M and L have 500, 5,000 and 50,000 products and 1,046, 11,803 and 100,340 orders respectively. All passed the benchmark's five structural checks. **Full financial reconciliation failed on all three.** Read the [ownership findings](validation.md) before interpreting any report timings. Old missing ownership evidence makes these fixtures unsuitable for financial acceptance. Retain them only for diagnostic comparisons. Do not repair them from present-day product owners.

For Django requests, use the paths, synthetic roles and recorder in `scripts/benchmark/api_probe.py`. Send one request at a time through the Django client with HTTPS proxy headers. Keep the configured application deadlines unchanged. Capture status, rendered SHA-256, elapsed milliseconds and statement count. Each series has a first call and five repeats for public paths or three for authenticated paths. Stop a case on error. Use the repeat median and keep the first value separate. Only the first route in each fresh tools process also bears initial URL resolution, after Django initialization. L home lists ran in a separate process starting at featured. The final seller correction has a separate diagnostic in the validation record. The other routes and the frontend were unchanged by it.

## Four revisions on L

Times are milliseconds. The first three columns reproduce the [#63 historical alternating rounds](https://github.com/sinamoghtaderfar/mallbyte/blob/4562daddb17a60235ec8a08a05cbd69f5afe7891/docs/performance/p2/results/README.md). Those stacks preceded #36 and omitted other security branches. The fourth column comes from the current host run. It is a comparison across runs with different report dates, sample counts and ownership rules. Differences under the audit's observed 1.9× variation for fast requests need replication. The new timing for the first page of orders warrants a paired follow-up on an approved fixture before attributing it to a branch.

| Request | Main | P0 + P1 | Through P2 | Combined warm | Combined statements |
| --- | ---: | ---: | ---: | ---: | ---: |
| Catalog first | 658 / 627 | 98 / 72 | 80 / 65 | 88.1 | 7 |
| Last | 1,231 / 933 | 134 / 116 | 183 / 118 | 120.8 | 7 |
| In stock | 877 / 917 | 105 / 123 | 109 / 114 | 127.4 | 7 |
| 100 products | 634 / 723 | 197 / 124 | 170 / 173 | 133.8 | 7 |
| Persian catalog | 657 / 633 | 89 / 130 | 134 / 62 | 61.7 | 7 |
| Common search | 10,117 / 10,603 | 340 / 312 | 315 / 338 | 249.0 | 7 |
| Home featured | 165 / 153 | 50 / 66 | 52 / 53 | 85.5 | 7 |
| Home newest | 573 / 573 | 53 / 54 | 50 / 51 | 103.5 | 7 |
| Home discounts (empty) | 28 / 29 | 34 / 28 | 28 / 37 | 43.0 | 2 |
| All orders first | 397 | 38 / 42 | 42 / 38 | 83.9 | 9 |
| Monthly platform | 44,414 | 3,407 / 3,019 | 2,892 / 3,310 | 2,795.8 | 38 |
| Reconciliation | 96,210 | 503 at 12,116 / 12,024 | 503 at 12,022 / 12,018 | **503 at 12,031.8**, first only | 22 |
| Large seller month | 2,121 / 2,344 | 1,302 / 932 | 952 / 1,123 | **503 at 32,861.8** before cursor fix, first only | 13 |

Relative to the mean of the historical main rounds, the first-page and common-word warm medians fell about 86% and 98%. No attribution of small improvements to individual changes follows from these cross-run observations. The seller report still fails. The earlier **32.16 s** median with #36 and #44 remains relevant. See [the deadline trace](validation.md) for what changed.

## PERF-04 and search compatibility

Each cell gives first call / warm median in ms. The compact table covers all six PERF-04 criteria. The 100-item page is an additional stress case.

| Route | S | M | L |
| --- | ---: | ---: | ---: |
| First page | 464.8 / 50.3 | 425.5 / 44.4 | 445.6 / 88.1 |
| Last page | 58.5 / 62.1 | 54.7 / 45.4 | 138.8 / 120.8 |
| In stock | 49.1 / 60.2 | 93.0 / 48.8 | 123.6 / 127.4 |
| Featured | 32.6 / 34.1 | 34.8 / 47.9 | 740.4 / 85.5 |
| Newest | 52.7 / 45.6 | 33.9 / 52.2 | 132.6 / 103.5 |
| Discounts | 14.5 / 13.1 | 24.1 / 16.6 | 44.8 / 43.0 |
| 100 items | 91.4 / 78.3 | 121.4 / 112.2 | 131.6 / 133.8 |
| Search print | 106.5 / 73.9 | 123.4 / 88.3 | 313.8 / 249.0 |
| Monthly platform | 1,187.7 / 776.9 | 1,378.7 / 825.4 | 4,458.1 / 2,795.8 |
| All orders first | 43.7 / 38.6 | 40.8 / 43.9 | 75.6 / 83.9 |

**Partial.** The 100 ms goal still fails for L deep offset, stock and newest products. Fresh-process first pages also miss. Eight L response hashes matched the retained #50 results, covering these six cases, the 100-item page and Persian listing. Public bodies were stable within each run. Common search still found 26,000 L matches. German and Turkish queries for print took 255.4 and 255.2 ms warm. A previous combined run had a 588 ms English median and 973.7 ms outlier. Do not infer a 500 ms guarantee. The Persian common-word path also participated in the projection trial. Positive translations and visibility require the language fixtures described in [P1](p01.md). In two M dashboard reads the only differing fields were the three moving filter timestamps. Full fixed-window financial parity remains a separate requirement.

On L with JIT off, the candidate plan sample showed first-page count / page execution at 19.35 / 1.09 ms, last page 41.74 / 86.22, stock 65.19 / 1.44 and 100 items 31.66 / 3.36. The last offset still visits 50,000 candidates. Aggregation after selection only needs the chosen page. The stock count must consider eligible warehouse inventory across the filtered population. The middle-page sample was 19.77 / 58.40 ms. Plans are observations on a populated cache.

A scratch `only()` projection of list and related display fields alternated baseline and trial for eight pairs per path on L. All body hashes and seven-statement counts matched. Median times moved from 155.2 to 139.6 ms for 100, 103.3 to 101.6 for first, 123.9 to 124.1 for stock, 148.8 to 153.4 for last and 331.7 to 397.4 for Persian search. No consistent gain justified a field whitelist. Keep #50 and #51 together. No stale stock cache, approximate count, different pagination contract or extra index was introduced.

## PERF-25 staff screens

Use the production Next.js build and #43 Chromium harness on M. Start a new browser context, navigate to the English admin route, observe the first data row or detail link with MutationObserver, then reload. Count API requests separately from OPTIONS. Heap is a sampled JS heap in MB. The earlier two pairs used the running workers. The last pair started with a restarted API and visited orders first. The other screens inherited worker warming. Neither series isolates the effect of #73.

| Screen | Earlier cold / warm ms | Restart series cold / warm ms | API calls each load | OPTIONS cold / warm | Heap cold / warm |
| --- | --- | --- | ---: | ---: | ---: |
| Orders | 2,837 and 1,140 / 782 and 703 | 3,330 / 899 | 8 | 5 / 0 | 7 / 12 |
| Shipments | 1,289 and 1,420 / 729 and 704 | 1,441 / 561 | 9 | 6 / 0 | 8 / 12 |
| Inventory | 1,395 and 1,137 / 674 and 730 | 1,496 / 936 | 12 | 8 / 0 | 8 / 13 |
| Returns | 1,210 and 815 / 545 and 576 | 886 / 482 | 8 | 5 / 0 | 7 / 8 |

**Partial.** One request per active list held. The API totals include independent session, permission and header work. Shipments load eligible orders separately. Inventory reads stock, movements, transfers and active warehouses. The two permission reads serve separate guards. The bounded M probe passed summary, page and related-order checks. Prior scope and query counts are in [P1](p01.md). The M dataset has zero transfers. On a 390 × 844 phone profile with 4× CPU slowdown, 150 ms latency and 1.6 Mbps download, inventory was 4,627 / 1,862 ms and returns 4,914 / 1,720 ms. Cold visits exceed the two-second target. No universal cold-start claim is supported.

For #73, fresh Python processes timed the first authenticated M inventory call after Django setup. Eager imports took 1,828, 1,387 and 1,294 ms. Deferred imports took 1,156, 915 and 764 ms, a **34% lower median**. Repeats were 73, 81, 77 versus 120, 116, 84 ms. Each returned 200 and 7,470 bytes. The import test failed with both packages present and passed after the change. The first spreadsheet operation now pays the import cost. Revert #73 and restart workers to restore eager imports. Keep all permission, file and deadline checks in either case.
