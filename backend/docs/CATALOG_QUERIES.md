# Catalog list queries

The public list, featured products and the seller's own list use
`CatalogPagination` with the standard page size and response envelope.
Visibility and workspace checks still belong to the view. Count the filtered
query without loading stock totals. The in-stock predicate tests for a
positive unreserved quantity in an active warehouse before slicing.

Select sorted IDs inside the SQL statement that loads the page. The outer
query retains the same order, including the primary key tie-breaker, and
loads stock for the selected IDs in the same statement snapshot. Physical
and reserved totals include inactive warehouses. Available stock excludes
them. Images and published translations are prefetched in batches. Other
callers of `catalog_queryset` keep their existing aggregate behavior.
Counts and prefetches are separate statements. Checkout still revalidates
availability under locks.

## PERF-04 measurements

Against 4cd0cfdc on synthetic L (50,000 products, PostgreSQL 16, JIT on),
compare the storefront cases in the audit's `api_probe.py` using the production
Django client, a warm-up and three timed reads. All 18 sampled response bodies
matched byte for byte, including brand, category, price, ordering, Persian,
stock, middle and last pages and authenticated customer, seller and staff reads.
The signed-in cases had just one timed sample each.

| Request | Before median ms | After median ms |
| --- | ---: | ---: |
| Page 1 | 641.6 | 62.7 |
| Last page | 1540.6 | 84.8 |
| In stock | 1129.5 | 111.5 |
| Home featured / newest / discounted | 162 / 701.5 / 32.3 | 63 / 59.7 / 47.6 |

EXPLAIN ANALYZE showed 20 aggregated products instead of 50,000 and
525.31 → 1.02 ms execution for the first page statement. The request still
used seven Django queries. The exact in-stock count took 73 ms and the
100-row page took 116 ms end to end. Both exceeded the 100 ms goal.
There were no discounted products on this dataset. Timing excludes HTTP
transport and is specific to this host and dataset.
