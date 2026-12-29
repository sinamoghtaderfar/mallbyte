# Commerce pagination and query behavior

## Order lists (PERF-07)

`GET /api/orders/orders/` accepts an optional `status` from the order status
choices. Omit it for all statuses. Unknown values return 400. The server
applies visibility and status before counting and paging. The customer and
staff list and the separate seller list use descending creation time, then
descending primary key. Seller visibility still comes from the seller
queryset. Only the staff UI adds a new filter control flow. It requests
20 rows, uses the page links to enable navigation and resets to page one
when the status changes. Late responses from earlier selections are ignored.
Page numbers describe a stable dataset. Concurrent inserts may move rows
between requests.

On a synthetic copy of the audit data at `4cd0cfdc`, the newest order
moved from position 1,046 to 1. Walking all 53 pages returned each permitted
order once. Filtering for paid orders returned the database count of zero
instead of 1,046. The API now counts order lines in one grouped query
restricted to the authorized page. No migration or financial write is involved.

With production settings and the default server JIT policy, warm in-process
Django requests as staff on 100,340 orders measured as follows. Timings
include serialization and exclude network and browser time.

| Page | Samples per revision | Before, median ms (range) | After, median ms (range) |
| --- | ---: | ---: | ---: |
| 1 | 6 | 262 (226–325) | 48 (39–63) |
| 5,017 | 2 | 1,272 (1,203–1,342) | 177 (165–188) |

A follow-up replaced the custom status error with DRF's localized
`ChoiceField` validation. Empty and unknown statuses both return a field
error with code `invalid_choice`. On that revision the same probe measured
39 ms (37–41) on page one and 288 ms (281–294) on the last page. The small
last-page sample varies considerably between runs.

## Earlier pagination changes

> Historical backend change record. Branch references, rollout steps and measurements below describe that revision. See the [current release context](../../docs/architecture/CURRENT.md) before applying them.

This change is stacked on `fix/p0-commerce-permissions` (#39). No new migration
is required. Apply the dependency migrations before deploying this API version.

Two formerly unbounded collection actions now return the standard pagination
object (`count`, `next`, `previous`, `results`):

- `GET /api/orders/orders/seller/`
- `GET /api/shipping/shipments/eligible-orders/`

Frontends must read rows from `results` and follow `next`; the default page size
is 20 and `page_size` is capped at 100. Existing customer, manager and seller
ownership boundaries remain enforced.

Shipment eligibility is filtered in SQL before counting/slicing. Any unresolved line blocks new seller shipments pending [ownership review](HISTORICAL_SELLER_OWNERSHIP.md). A multi-seller
order stays eligible while any seller has paid/processing items and no active
shipment. Existing item-less orders keep the legacy one-active-shipment rule.
Cancelled/returned shipments do not permanently hide eligible orders.

Seller summaries/detail reuse the current seller's prefetched items and
fulfillment; they do not query each fulfillment twice or load another seller's
items into the response. Cart responses batch product and available inventory
reads. Order counts use an aggregate instead of loading every historical item.
Detail/action responses load event authors and return attachment/history authors
in batches, including when an action returns a freshly changed object.

Return creation accepts 1–100 distinct item entries (the refund-consistency PR
also rejects duplicates atomically). Oversized/empty arrays return HTTP 400
before executing the business workflow.

Regression tests compare database query counts for one versus several records,
check stable page boundaries, verify eligibility is filtered before pagination,
and preserve seller isolation and multi-seller shipping behavior. These checks
bound query growth, not production latency; production query plans and index
selectivity must still be monitored with realistic staging data.
