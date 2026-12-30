# Inventory, shipping and order history pages

PERF-25 extends the order pagination in #45. Deploy the API changes before the web client. The unchanged page envelope has count, next, previous and results. The web client requests 20 rows per page and sends page numbers to known endpoints. It never follows a response URL. Filtering starts again at page one. Each mounted list owns its in-flight request and discards results on abort or session invalidation. The selected stock and transfer state are local to the account. A transfer uses the active warehouse selector and requests available stock for the source only.

## API behavior

* Inventory stocks accept `available=1` for positive unreserved stock. `summary=1` adds records, total, reserved, available and low across the inventory reader's full scope. Filtering affects count and rows only. Movements, transfers, warehouses and stocks have a stable primary-key tie-breaker. Existing action permissions and warehouse checks still apply on writes.
* Shipments accept status and order within the existing staff or customer queryset. `summary=1` adds totals for that user's visible shipments before UI filters. In transit includes shipped, in transit and out for delivery. `tracking=1` with an order includes detail on the current page. Eligible orders keep their own pager.
* Return requests accept order within the caller's queryset. The purchaser receives availability for that order across **all** prior claims and seller shipments. Counts exclude cancelled and rejected claims. Others receive no availability data. These are display hints. Return submission still rechecks the order in the existing transactional workflow. Invalid order IDs fail validation. No historical owner is derived from the current product.
* Page counts and summaries use separate queries under normal isolation. Concurrent edits can shift page boundaries. Review #36's historical ownership changes when combining the returns imports and shipping tests. Preserve both sets of access checks and tests.

## Reproduction on synthetic M

Use the #43 benchmark environment with a production Next build, Chromium, three API workers, the #47 local gateway and PostgreSQL JIT on. Use the same delivered order for staff and customer. Run the lists cases for order detail, shipments and stock. Capture the first inventory table row and the first shipment detail link with a MutationObserver. Repeat each case twice in new contexts, each followed by a warm reload. The database and OS caches stay populated. The #43 comparison is one historical cold browser sample. Times include browser startup work after navigation. Request counts below cover the affected lists. Byte totals include the entire page. Heap is the sampled JavaScript heap, not peak browser RSS.

| Screen | Prior list calls | New list calls | Cold time, ms | Warm time, ms | Cold bytes | Cold heap, MB |
| --- | ---: | --- | --- | --- | --- | --- |
| Shipments | 470 | 1 + 1 eligible page | 1357–1663 | 522–796 | 787933–793539 | 7 |
| Inventory | about 1910 | 1 each for stock, movements, transfers, warehouses | 1194–1807 | 598–724 | 794817–794847 | 8 |
| Staff order | 965 | 1 tracking + 1 return page | 1146–1546 | 623–1146 | 487944–490811 | 7 |
| Customer order | 8 | 1 tracking + 1 return page | 1644–2408 | 833–1250 | 389292–420661 | 6–7 |

List times measure the first row. Order times measure the end of API traffic. The second cold stock run finished rendering both tables at 2081 ms. The stock page still contains separate header and action permission reads. No browser exhausted memory. #43 observed a stock OOM at 391 seconds, a 90 MB shipments heap and 108913 ms to render all shipments. The new page deliberately renders one page. Desktop measurements predate the final RTL table containment change.

Check first, middle and last pages with the same synthetic bearer accounts and the #43 request recorder. M returned 5000 stocks in 9 SQL statements per page including the summary, 33200 movements in 8, 9400 shipments in 10 including the summary, and 480 returns in 8. Tracking a delivered order took 9 statements. Scoped return history took 8 for staff and 10 for the buyer. This M copy has five active warehouses and zero transfers. Mutation and permission tests cover transfers separately. Aggregation and deep offsets still depend on dataset size.

## Regression coverage

Run the inventory stock, movement, transfer and permission suites, eligible orders, multiseller shipping, customer returns, multiseller return security and module dependency checks. Run Vitest for inventory, shipments, orders and returns plus Playwright staff-pages and admin-order-pages. Verify off-page claims, an unauthorized order, status filtering and stale results after switching accounts.
