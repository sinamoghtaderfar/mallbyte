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

## Stored search fields (PERF-05)

PostgreSQL generates folded names for products, product translations and
brands, folded SKUs and weighted simple-config vectors from the original
columns. The generated fields cover inserts, updates, bulk writes and old
writers. A UNION of matching IDs preserves substring matches and prevents
duplicates. Only published translations can match. A left join to the unique
published translation for the active language provides its rank. Product
name and SKU keep weight A, brand B and descriptions only affect membership.
Filter, count and order before pagination. Keep the public scope and ordering
when loading the selected IDs, without repeating the search. No new API keys.

**Upgrade.** Rehearse on a copy, back up and verify restore, allow temporary
space for heap and index rewrites plus WAL, drain long transactions and
schedule a maintenance window. Apply products 0015 before starting new
readers. Set a short migration lock timeout (3 s in rehearsal). Each of the
three tables is rewritten once with ACCESS EXCLUSIVE held until commit.
Analyze those tables afterwards. Keep 0014's expression indexes for rolling
compatibility. The new GIN indexes require pg_trgm at migration time. Matching
also works without them. Verify index use, write latency and disk headroom.
To roll back, first revert readers to the parent, check the migration plan,
then migrate products to 0014 during maintenance. Dropping generated columns
also drops their indexes and may leave free space inside existing pages.

**Isolated L evidence.** PostgreSQL 16, JIT on, 50,000 products, 15,000
translations, 901 brands. Initial migration 21.33 s. A full pg_dump/restore
followed by reversal (3.65 s) and reapplication (19.58 s) produced zero
differences from direct recomputation. Initial heap growth was about 10.6 MiB.
Total relation size including indexes fell after compaction on the original
copy. On the restored copy reapplying added about 9.1 MiB including indexes
over the just-reversed schema. Neither number predicts production disk needs.
Five rolled-back bulk rename samples showed median ms per batch of 400
products 138 → 194, 100 brands 14 → 42, 200 translations 31 → 51.

Production-settings Django client, same nine request bodies compared by
digest against 4cd0cfdc. The audit's print query matched 26,000 products.
Ranking initially probed translations 26,000 times. EXPLAIN ANALYZE on the
restored copy showed one scan per ranking join and a 184 ms page statement.
First call including process warm-up 1437 ms, then median 350 ms (272–397,
five calls). A single SKU took 55 ms warm. A two-letter miss took 91 ms.
The signed-in price-sorted second page with stock filtering took 542 ms
(one warm sample). No database or OS cache flush. Bulk-write samples and
search measurements used separate copies. Check actual deployment latency.
