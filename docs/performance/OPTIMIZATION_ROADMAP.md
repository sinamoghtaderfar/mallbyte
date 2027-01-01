# Optimization roadmap

> **1 January 2027.** The plan below was written before the work began. Except for PERF-02, PERF-03 and PERF-06, which wait for [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), its steps are implemented in draft pull requests. Nothing is merged. Results and limits are in the [performance status](STATUS.md), open work is in the [project roadmap](../ROADMAP.md).

A plan from the audit of 25 December 2026. Nothing in it is implemented. Each step names its [finding](FINDINGS_REGISTER.md), which holds the evidence, the affected code, the regression tests and the security and financial notes. S, M and L are the [datasets](BASELINE.md#data) with 1,000, 10,000 and 100,000 orders.

## The short version

1. **Four small corrections first (P0).** They end wrong or blocked pages and need no migration. The first one, a connection option, makes the platform dashboard ten times faster.
2. **Then eight changes to the slow paths (P1).** They stop pages from loading twice, remove the work that grows with the whole platform (refund evidence, payments export, catalog, search, staff screens), end requests without a time limit, and free checkout from the seller's own pages.
3. **Measure again with the same scripts.** Decide about P2 and P3 from those numbers.
4. **Power BI needs P0, the report items of P1, and two correctness tasks.** It does not need the rest. See the [exit criteria](#when-the-phase-is-complete).

```mermaid
flowchart LR
  P36[PR #36 merged] --> E[PERF-02 classify once<br/>PERF-03 payments export]
  J[PERF-01 JIT off] --> P36
  E --> T[PERF-10 time limits]
  D[PERF-18 load pages once]
  C[PERF-04 catalog page first] --> S[PERF-05 stored search text]
  L[PERF-25 staff screens read one page]
  T --> Q{Short tasks still wait?}
  Q -- yes --> W[PERF-13 second queue]
  P36 --> F[Financial snapshot consistency<br/>separate correctness task]
  F --> BI[Power BI]
  T --> BI
  O[PERF-07 order list<br/>PERF-08 session limit<br/>PERF-09 gateway address] --> BI
```

## P0: correct first

Independent of each other and of the open pull requests. JIT goes first, because PR #36 makes seller pages depend on it.

| Step | Change | From | To | Accept when | Rollback |
| ---: | --- | --- | --- | --- | --- |
| 1 | [PERF-01](FINDINGS_REGISTER.md#perf-01): connect with `jit=off` | Dashboard on L 44.8 s, on M 15.4 s | 4.3 s and 1.0 s (**measured**) | Month dashboard on L within 5 s, report bodies unchanged | Remove the option. No data changes. |
| 2 | [PERF-07](FINDINGS_REGISTER.md#perf-07): order the order list, with page controls for staff | Oldest orders on page 1, and staff cannot open page 2 | Newest first in 6 to 7 ms (**prototype**) | Every order appears once, newest first, and staff can reach all of them | Revert the queryset and the page |
| 3 | [PERF-08](FINDINGS_REGISTER.md#perf-08): own limit for session refresh | Signed out after 20 reloads per hour and address | Reloads keep the session | 100 reloads pass, the 21st password attempt is refused, and only 401 or 403 ends a session in the browser | Revert. The old limit returns. |
| 4 | [PERF-09](FINDINGS_REGISTER.md#perf-09): resolve or reload the API address | 502 after a container is replaced | No 502 | Ten replacements answer 200 without a manual step | Restore the nginx file or the release step |

## P1: remove the work that grows

| Step | Change | From | To | Accept when | Rollback |
| ---: | --- | --- | --- | --- | --- |
| 5 | [PERF-18](FINDINGS_REGISTER.md#perf-18): a refused session check leaves a visitor's page and requests alone | A visitor's home page sends 14 data requests | 7, and on L its largest paint comes after 1.8 instead of 2.4 s (**prototype**) | Each request is sent once, all session tests pass | Revert the condition |
| 6 | [PERF-02](FINDINGS_REGISTER.md#perf-02): classify refund evidence once per report | Up to 7 classifications, 1.2 s each on L | About half of the evidence time (**prototype**) | One classification per report, identical bodies on S, M and L | Revert. The rules themselves do not change. |
| 7 | [PERF-03](FINDINGS_REGISTER.md#perf-03): group the payments export | All time on L fails after 60 s | About 12 s (**estimate**) | Within 20 s, identical rows on M | Revert the function |
| 8 | [PERF-10](FINDINGS_REGISTER.md#perf-10): time limits that fit together | A statement can run without end | The database gives up before Gunicorn does | No statement outlives its request | Remove the setting |
| 9 | [PERF-04](FINDINGS_REGISTER.md#perf-04): page first, then add up stock | First page on L 797 ms | About 70 ms (**estimate** from the prototype) | 100 ms or less with the same products and stock | Revert the queryset |
| 10 | [PERF-05](FINDINGS_REGISTER.md#perf-05): store the folded search text | Common word on L 10.4 s | 0.25 s (**prototype**) | 500 ms or less, same products in the same order | Revert the query. The extra columns can stay until a later migration. |
| 11 | [PERF-11](FINDINGS_REGISTER.md#perf-11): checkout locks the seller's profile in shared mode | A checkout waits up to 7 s for a page of the seller on L, and two sellers who buy from each other get an error | Neither (**estimate**) | No lock wait in the seller case, 20 of 20 mutual checkouts succeed, suspensions still wait | Revert. The exclusive locks return. |
| 12 | [PERF-25](FINDINGS_REGISTER.md#perf-25): staff screens read one page | On M an order opened by staff is complete after 120 s, the shipment screen after 109 s and the stock screen never | One request per list, rows within 2 s (**estimate**) | On M each screen sends one request per list and shows its rows within 2 s, the order detail asks only for its own order | Revert the screens. The new API filters can stay. |

Step 5 fits well together with step 3, because both change the session code of the browser. Steps 6 and 7 touch the same code as PR #36 and start after it is merged. Steps 9, 10 and 12 can run in parallel with them. Step 11 changes documented locking and needs the owner's approval first.

## P2: worth doing, not urgent

Choose by the numbers of the repeated measurement.

| Change | Benefit | Depends on | Rollback |
| --- | --- | --- | --- |
| [PERF-06](FINDINGS_REGISTER.md#perf-06): seller analytics in SQL | Year of the largest seller on L from 5.1 s to about 1 s (**prototype**) | PR #36 | Revert the function |
| [PERF-12](FINDINGS_REGISTER.md#perf-12): stream the exports | Peak memory from up to 748 MiB to about that of an ordinary request (**estimate**) | Step 7 | Revert the view |
| [PERF-13](FINDINGS_REGISTER.md#perf-13): own queue for reports | Short tasks no longer wait for reports | Steps 1, 6 and 7, and a new measurement | Send reports to the old queue, then stop the second worker |
| [PERF-14](FINDINGS_REGISTER.md#perf-14): compress API responses | About nine tenths fewer bytes for lists, and about 0.4 s less transfer for a product list page on a slow phone line (**estimate**) | Nothing | Remove the nginx setting |
| [PERF-15](FINDINGS_REGISTER.md#perf-15): grouped dashboard counts | About 0.5 s less per dashboard on L (**estimate**) | Nothing | Revert the helper |
| [PERF-16](FINDINGS_REGISTER.md#perf-16): drop 22 duplicate indexes | 25 MB on L (**estimate**) | Migrations of the open pull requests | Create the index again, concurrently |
| [PERF-17](FINDINGS_REGISTER.md#perf-17): retention for the task log | A constant table size | Owner's retention period | Remove the table from the cleanup. Deleted rows are gone. |
| [PERF-19](FINDINGS_REGISTER.md#perf-19): upload limits | A bounded cost per account | PR #38, owner's numbers | Raise or remove the limit |
| [PERF-21](FINDINGS_REGISTER.md#perf-21): keep the space of a waiting page | Layout shift of cart, checkout, profile and orders from 0.34 to 0.82 down to 0.1 or less (**estimate**) | Nothing | Revert the frame |
| [PERF-22](FINDINGS_REGISTER.md#perf-22): header and footer in the layout of each area | Five API requests fewer per click of a signed-in user | PERF-18 and PERF-21, which change the same frame | Move the frame back into the pages |
| [PERF-23](FINDINGS_REGISTER.md#perf-23): general message instead of an HTML error page | A readable sentence when the API fails | Nothing | Revert the condition |
| [PERF-24](FINDINGS_REGISTER.md#perf-24): "not found" only after a 404 | Existing products stay in search engines while the API is busy | Nothing | Revert the condition |

## P3: optional

- Load the chart library after the page of the six report pages, about 109 kB of compressed JavaScript.
- Decide which of the 15 indexes of the request log its screens really use.
- Count product views in batches instead of one update of the product row per page view.
- Let browsers keep optimized pictures longer than 10 minutes. Their file names never get new content.
- Serve site and API from one origin. That removes the 4 to 7 permission requests of a signed-in page's first load.
- Run `k6 inspect` in the [static load test workflow](../../.github/workflows/loadtest-static-ci.yml).
- Pass the decoded evidence picture on instead of decoding it twice, once PR #38 is merged.

## Rules for every step

- One finding per pull request, with the test that fails before the change.
- Measure before and after with the script named in the finding, on the same dataset and host.
- Compare the content, not only the time. Reports, exports, prices and stock must be identical.
- Authorization, tenant isolation, locking of stock and money, API contracts, the four languages and accessibility stay as they are. A faster request that skips one of them is a defect.
- Add no cache, queue, replica or index without a measurement that asks for it.

## When the phase is complete

Power BI can start when all of these are true:

1. Steps 1 to 4 and 6 to 8 are merged and meet their acceptance criteria. Steps 5 and 9 to 12 serve the shop and its staff and do not block BI.
2. PR #36 is merged.
3. Financial snapshot consistency is implemented and tested as its own correctness task.
4. On the new revision, a consistent extraction of L beside ordinary traffic finishes within the limits of the [BI plan](../../business-intelligence/docs/architecture/TRD.md), and no request fails. At `4cd0cfdc` it took 14.3 of 120 seconds at most. Other requests took about 1.7 times as long while it ran, so run it at a quiet hour.
5. The request table was measured again on the new revision, and no request became slower beyond the variation between runs, which is up to 1.9 times for requests under a second.
6. The settings of the production database are recorded: JIT, memory, parallelism, connection limit and timeouts.

P2 and P3 are not conditions. The financial reconciliation and the BI certification stay separate gates, because speed says nothing about correct figures.
