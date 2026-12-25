# Backend and API audit

**Measured, main**, 25 December 2026, unless a line says otherwise. S, M and L are the [three datasets](BASELINE.md#data). The [request table](results/README.md) lists every measured request with its queries, database time and size. Slow statements are explained in the [database audit](DATABASE_AUDIT.md).

## Result

- Ordinary requests are healthy. A customer's cart, orders, payments, shipments and notifications and the product page take between 13 and 100 ms, and they do not grow when the data grows a hundred times. Staff lists do grow, because they count and sort every row, but their first pages stay under half a second on L.
- A few slow reports stop the shop, because three synchronous workers serve all traffic. On M, three open cash flow reports made the product list wait 30 seconds.
- A page reload asks for a new session, and the API allows 20 of those per hour and address. After that a signed-in user looks signed out.
- The user-row lock of [ADR-0003](../architecture/adr/0003-request-scoped-transaction.md) costs little and works as designed. Parallel reads of one user are not slowed down, and their parallel writes wait for each other on purpose.
- Checkout also takes the seller's row, and exclusively. It therefore waits for the seller's own pages, and two sellers who buy from each other at the same moment run into a deadlock.

## What a request costs

Medians on L with server defaults, one request at a time, without Gunicorn and nginx. Database time and Python CPU time overlap a little, because reading results uses both.

| Request | Total ms | Database ms | Python CPU ms | Queries | kB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Brands, visitor | 14 | 5 | 10 | 4 | 8.4 |
| Unread notifications | 18 | 7 | 10 | 5 | 0.0 |
| Cart | 32 | 11 | 19 | 7 | 0.6 |
| Product detail | 40 | 13 | 30 | 14 | 1.5 |
| Orders of a customer with 500 | 45 | 18 | 29 | 8 | 4.7 |
| Order detail | 62 | 24 | 43 | 12 | 2.7 |
| Catalog, first page | 797 | 755 | 49 | 7 | 12.0 |
| Platform dashboard, month | 44,844 | 42,283 | 2,591 | 135 | 5.1 |
| Orders CSV, all time | 14,243 | 1,972 | 12,487 | 7 | 21,128 |

Ordinary requests spend more time in Python than in PostgreSQL. Their throughput is therefore limited by CPU, and faster queries would not change it much. The slow requests are the opposite, except for the exports.

**Serializers.** Turning rows into JSON is a small part of that. Of the 25 requests that return rows within 100 ms, 24 spend 2 to 16 ms on serializers and the JSON renderer, and the median share is 17 %. The exception is the category tree with 46 of 71 ms, which no page of the web client asks for. A hundred catalog products instead of 20 take 29 ms instead of 6, and a page of support tickets takes 53 ms, the most of all. A faster serializer would not change any finding.

**Fixed cost.** The same public list of brands costs a visitor 14 ms and a signed-in customer 29 ms on L (14 and 43 ms on M). The difference is three short queries, which check the account and lock its row, and the Python work around them. An administrator needs two more queries for the MFA device and no more time (27 ms). Permissions come from the database on every check, by design, so a withdrawn right ends at once.

**Signing in.** On M, a password sign-in keeps a worker busy for 0.9 seconds, and a refused one for 1.0. Nearly all of that is CPU time, because Django hashes passwords slowly on purpose. That protects them if the table is ever stolen, so it is no finding, and the limit of 20 attempts per hour and address keeps the total small. Renewing a session takes 16 to 23 ms, and refusing the session request of a visitor 5 ms.

**Repeated queries.** The customer, seller and staff lists have no query that repeats per row. The order detail reads the caller's permissions four times, which is a third of its 12 queries. The platform dashboard does repeat: [`count_by_choices`](../../backend/apps/analytics/services/common.py) runs one `COUNT` for every status value, which explains most of its 135 queries. On L without JIT, one dashboard took 3.0 seconds, 2.2 of them in the database. Its four evidence statements took 1.1 seconds and more than 100 of these counts took 0.7 seconds, half of that on the payments table.

**Existing guards.** Fifteen test modules count queries, for example those of [orders](../../backend/apps/orders/tests/test_commerce_query_performance.py), [stock](../../backend/apps/products/tests/test_saleable_stock.py) and [refund evidence](../../backend/apps/analytics/tests/test_refund_evidence_reporting_v2.py). They keep lists from asking once per row, and this audit found them effective. They cannot see how expensive a single statement is, so none of the slow requests here fails a test.

**Logging.** Every API request inserts one row into [`RequestLog`](../../backend/apps/observability/middleware.py) after the response is built. That takes 1.5 to 2 ms, and a failed insert does not fail the request.

## One user, several requests

A request with a Bearer token holds the caller's user row until it commits: shared for reads, exclusive for writes. This keeps a request and a concurrent change of the caller's rights in order. The measurement uses three clients at most, because Gunicorn has three workers.

| Case on L | Median ms | p95 ms | Requests per second | Samples with a lock wait |
| --- | ---: | ---: | ---: | ---: |
| Reads, one client | 37 | 65 | 23.2 | 0 % |
| Reads, three clients of one user | 52 | 101 | 50.7 | 0 % |
| Reads, three users | 54 | 88 | 51.6 | 0 % |
| Writes, one client | 40 | 58 | 23.4 | 0 % |
| Writes, three clients of one user | 99 | 142 | 28.1 | 99 % |
| Writes, three users | 72 | 156 | 34.6 | 0 % |

Three parallel reads are as fast for one user as for three users. Before the shared lock was introduced they were not, as the [Phase 5 record](../architecture/FINDINGS_REGISTER.md) shows (**historical**). Three parallel writes of one user run one after another.

This is intended serialization and needs no correction. Two consequences are worth knowing:

- A long report holds its reader's row for as long as it runs. On M, a write of the same administrator waited 16.2 seconds beside one report. Another user's write took 48 ms.
- `lock_timeout` is 0, so a waiting request waits until Gunicorn ends it.

## Checkouts wait for the seller

[Checkout](../../backend/apps/orders/serializers.py) locks, in this order: the cart, its lines, the sellers' user rows, the products, the seller profiles and the stock rows. It keeps all of them until the request commits. The locks on the seller's user row and profile are the same for every buyer of that seller. (The [integrity record](../../backend/docs/CHECKOUT_INTEGRITY.md) names the products before the seller accounts. This is the order in the code.)

| Case on L | Checkout, median ms | p95 ms | Checkouts per second | Samples with a lock wait |
| --- | ---: | ---: | ---: | ---: |
| One buyer | 96 | 160 | 3.5 | 0 % |
| Three buyers of one seller | 169 | 309 | 6.4 | 33 % |
| Three buyers of three sellers | 172 | 479 | 5.3 | 0 % |
| Two buyers of the largest seller | 130 | 246 | 5.2 | 7 % |
| The same, while that seller loads a year of analytics | 5,718 | 7,093 | 0.3 | 96 % |
| Two buyers of other sellers, while the largest seller loads a year of analytics | 157 | 339 | 3.7 | 0 % |

**Buyers hardly slow each other down.** Three buyers of one seller are served as fast as three buyers of three sellers, because a checkout holds its locks for about a tenth of a second.

**The seller slows them down.** Every request of the seller holds the seller's user row in shared mode until it ends, and a checkout wants the same row exclusively. While the largest seller waits for the yearly analytics, nobody can buy from that shop: the checkouts take as long as the report. Faster analytics ([PERF-06](FINDINGS_REGISTER.md#perf-06)) shorten that time.

**Two sellers who buy from each other get an error.** A purchase holds the buyer's row and then asks for the seller's. When two sellers buy from each other at the same moment, each waits for the other. In 20 of 20 attempts on M, PostgreSQL ended one of the two after a second and its checkout answered 500. The other one succeeded. The failed request leaves nothing behind, because it is rolled back as a whole.

**Proposed correction:** lock only the seller's profile, in shared mode, as [PERF-11](FINDINGS_REGISTER.md#perf-11) describes.

## A few reports can stop the shop

Each Gunicorn worker handles one request at a time, and the [production image](../../backend/Dockerfile.production) starts three. A financial report occupies one of them until it is finished.

On M, one client asked for the product list again and again while cash flow reports ran beside it:

| Running beside it | Product list, median ms | p95 ms | Time per report |
| --- | ---: | ---: | ---: |
| Nothing | 132 | 197 | |
| One report | 146 | 206 | 17.5 s |
| Two reports | 199 | 289 | 25.7 s |
| Three reports | 30,252, one request | | 30.7 s |

With one worker left, the shop is only a little slower. With none left, it stops: the product list was answered when the first report ended. A browser gives up after half that time. One administrator reaches this state alone, because the start page sends two reports at once and a reload sends two more.

The same case with `jit=off`:

| Running beside it | Product list, median ms | p95 ms | Time per report |
| --- | ---: | ---: | ---: |
| Nothing | 144 | 266 | |
| One report | 172 | 240 | 1.7 s |
| Two reports | 219 | 320 | 2.2 s |
| Three reports | 1,004 | 2,110 | 2.7 s |

The cause remains, but on M it no longer hurts. On L a report still takes 2.3 to 15 seconds without JIT, so the corrections of the statements matter there.

The time limits do not fit together either:

| Layer | Limit | Source |
| --- | ---: | --- |
| Browser | 15 s | [client.ts](../../frontend/src/lib/api/client.ts) |
| Gunicorn worker | 60 s | [Dockerfile.production](../../backend/Dockerfile.production) |
| Gateway | 65 s | [mallbyte-api.conf](../../backend/deploy/nginx/mallbyte-api.conf) |
| PostgreSQL statement | none | server default |

**Measured, main:** the platform breakdown for one year needs about 95 seconds on L. The gateway answered 502 after 62 seconds, because Gunicorn had killed the worker by then. The browser would have given up after 15. The statement kept running in PostgreSQL for another 4 seconds, although nobody was waiting for it any more.

**Proposed correction:** first make the reports fast ([PERF-01](FINDINGS_REGISTER.md#perf-01) to [PERF-03](FINDINGS_REGISTER.md#perf-03)). Then bound what remains: a `statement_timeout` for web connections below the Gunicorn limit, and the existing scheduled report path for long exports. More workers alone would only raise the number of reports needed to block the shop.

## Page reloads use up the sign-in limit

Every full page load asks for a new session through `POST /api/auth/token/refresh/`, also for visitors who never signed in. The endpoint shares its [limit](../../backend/config/settings/production.py) with password sign-in: 20 requests per hour and IP address in production.

**Measured, main**, with the production limit: the first 20 refreshes from one address succeeded and the next five answered 429. A password sign-in from the same address then answered 429 as well.

The [auth provider](../../frontend/src/features/auth/auth-provider.tsx) treats every failed refresh as the end of the session. After 20 page loads in an hour, a signed-in user therefore appears signed out until the limit frees up. A timeout has the same effect, as the [report pages](FRONTEND_AUDIT.md#report-pages) showed. People behind one company or mobile network address share the 20 requests. A click on a link does not reload the page and does not count. A search in the header does, because its form [loads the page in full](FRONTEND_AUDIT.md#a-click-inside-the-application-builds-the-frame-again).

**Proposed correction:** give the refresh endpoint its own limit, counted per session instead of per address, and keep the strict limit for password sign-in. In the [auth provider](../../frontend/src/features/auth/auth-provider.tsx), treat 429 and network errors as "try again", and end the session only on 401 or 403. Password sign-in, OTP and MFA keep their limits.

## Exports are built in memory

The [analytics exports](../../backend/apps/analytics/views.py) collect every row, build the whole CSV file in memory and send it at the end. Peak memory of a fresh process that runs one export on L:

| Export | Time | Size | Peak memory |
| --- | ---: | ---: | ---: |
| Catalog CSV | 16.9 s | 8.0 MB | 748 MiB |
| Orders CSV, all time | 12.2 s | 21.1 MB | 657 MiB |
| Products CSV | 11.7 s | 11.3 MB | 576 MiB |
| Payments CSV, month | 15.5 s | 2.0 MB | 229 MiB |
| Orders CSV, month | 0.9 s | 1.7 MB | 206 MiB |

A process that serves ordinary requests needs 167 to 175 MiB. Neither the browser nor Gunicorn waits longer for a larger export, so exports stop working at some size. The settlement exports already stream their rows.

**Proposed correction:** stream the rows with the pattern of the settlement exports, and send long exports to the existing scheduled report.

## Responses are not compressed

Neither nginx nor Django compresses an API response. Sizes on L in kB, and the same bodies after `gzip -6`:

| Response | Sent today | Compressed | Smaller |
| --- | ---: | ---: | ---: |
| Orders CSV, month | 1,749 | 133 | 92 % |
| Product list, 100 per page | 59.7 | 2.6 | 96 % |
| Categories, 20 per page | 23.6 | 2.3 | 90 % |
| Product list, 20 per page | 12.0 | 0.9 | 93 % |
| Notifications | 9.4 | 0.7 | 92 % |
| Orders of a customer | 4.7 | 0.5 | 89 % |
| Product detail | 1.5 | 0.7 | 52 % |

The demo catalog repeats its texts, so real data will shrink less. A visitor's product list page currently receives 97 kB of API answers, headers included. The simulated phone line needs half a second for that, and would need about 0.1 seconds with compression (**estimate**).

**Proposed correction:** `gzip` for JSON and CSV at the gateway, except for `/api/auth/`. See [PERF-14](FINDINGS_REGISTER.md#perf-14).

## Synchronous work in requests

| Work | Where | Assessment |
| --- | --- | --- |
| Mail delivery | OTP, password reset and email verification | Outside the request transaction, as [ADR-0003](../architecture/adr/0003-request-scoped-transaction.md) describes. It still occupies a worker. **Not measured**, because the benchmark sends no mail. |
| Image checks | product, brand, seller and evidence uploads | See the [media audit](MEDIA_AUDIT.md) |
| Exports | platform, catalog and settlement CSV files | See above |
| Product views | one `UPDATE` of the product per product page | 2.7 ms on L. See the [database audit](DATABASE_AUDIT.md#indexes-and-writes) |
| Image variants, scheduled reports, audits | Celery | Already asynchronous |
