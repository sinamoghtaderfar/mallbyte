# Proposal: limits for picture and file uploads (PERF-19)

**Status:** approved on 27 December 2026 with every suggested number and built in the draft pull request [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65). It is not merged, switched off by default, and waits for the merge of [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38). The [implementation and test plan](PLAN_UPLOAD_LIMITS.md) lists the differences from this proposal, the way to activation and the remaining risks. The [problem in #38](#correct-first-in-38) that appeared during the measurements is corrected.

The rest of this document is the proposal as the owner read it.

[PERF-19](../FINDINGS_REGISTER.md#perf-19) found that one signed-in account can keep the web workers and the picture encoder busy, because neither the number of uploads nor the number of pictures of a product is limited.

## Decisions needed

| # | Question | Suggestion | Main reason |
| --- | --- | --- | --- |
| 1 | How many pictures may one account upload? | 200 per hour, and at most 20 per minute | About three times what a person can enter through the form in an hour. The worst case stays at 5 % of the web workers. |
| 2 | How many pictures may one product have? | 12 | Enough for a product page, and even the slowest twelve take half of the time that one request may take |
| 3 | How many files may one account attach to support tickets? | 30 per hour | Same order of size as the limit that exists for return evidence |
| 4 | Do staff accounts get other numbers? | No, the same numbers | They use the same forms. A bulk job by staff belongs in a command, not in the browser. |
| 5 | Does the limit for return evidence change? | No, it stays at 20 per hour | It exists and nobody reported a problem with it |
| 6 | Do the file sizes change? | No: 8 MiB per picture, 15 MiB per request | They already bound one request |
| 7 | How many product imports may one account start? | 6 per hour | An import of 1,000 rows occupies a web worker for 37 seconds. Six of them are 2 % of the web workers, and still 6,000 products an hour. |

Every number would be a setting with an environment variable, so that it can change without a release.

## What an upload costs

Measured by the [media audit](../MEDIA_AUDIT.md) for one picture. The web part applies once #38 is merged.

| Picture | Web worker, main | Web worker, #38 | Encoder in the task worker |
| --- | ---: | ---: | ---: |
| Ordinary photo, 6 megapixels, JPEG | 0.1 ms | 102 ms | 1.8 s |
| Largest photo, 16 megapixels, JPEG | 0.1 ms | 372 ms | 2.9 s |
| Largest photo, 16 megapixels, WebP | 0.8 ms | 2,412 ms and 433 MB | 3.4 s and 314 MB |
| Largest transparent cutout, PNG | 0.3 ms | 1,438 ms | 5.1 s |

Production runs three web workers, and one request may take 60 seconds before Gunicorn stops the worker.

Measured for this proposal: complete requests with the code of #38, one at a time, each in a process of its own that uses 161 MiB before the request. The data is synthetic and the computer is the one of the audit.

| One request | Size of the files | Time | Highest memory of the process |
| --- | ---: | ---: | ---: |
| New product, 1 ordinary photo, 6 megapixels, JPEG | 0.8 MB | 0.4 s | 211 MiB |
| New product, 12 ordinary photos | 9.7 MB | 1.5 s | 247 MiB |
| New product, 1 photo, 16 megapixels, JPEG | 1.6 MB | 0.5 s | 292 MiB |
| New product, 3 photos, 16 megapixels, JPEG | 4.9 MB | 1.1 s | 302 MiB |
| New product, 1 photo, 16 megapixels, WebP | 0.8 MB | 2.3 s | 438 MiB |
| The same with 4 photos | 3.4 MB | 7.3 s | **852 MiB** |
| The same with 8 photos | 6.7 MB | 15.5 s | **1,356 MiB** |
| The same with 12 photos | 10 MB | Not finished | **Ended at the limit of 1,536 MiB** |
| Import of 100 products without pictures | | 3.8 s | 164 MiB |
| Import of 1,000 products without pictures | | 37 s | 166 MiB |

## Correct first, in #38

Eight WebP files of 0.8 MB each, together 6.7 MB, need 1,356 MiB in one request with the code of #38. On `main` a request with twelve such files needs 193 MiB, because `main` stores a picture without decoding it in the web worker. One request of one approved seller can therefore end a web worker, and no limit per hour prevents that.

After its check #38 keeps the decoder of every WebP picture until the request ends. With a prototype that releases it, the complete request needs 412 MiB for one picture, 420 MiB for four and 448 MiB for twelve. The [separate issue](ISSUE_WEBP_UPLOAD_MEMORY.md) holds the evidence, the cause, the correction and the tests it needs. This proposal changes nothing in #38.

## Where files enter the platform

Read from the code at `4cd0cfdc`. "Pictures per request" is what the API accepts today, not what the web client sends.

| Route | Who | File | Pictures per request | Limit on the rate |
| --- | --- | --- | --- | --- |
| `POST`, `PUT`, `PATCH /api/products/products/` with nested `images` | Approved sellers | Product pictures | Up to 100, the number of files Django accepts in one form | None |
| `/api/products/product-images/` | Approved sellers | Product picture | 1 | None |
| `/api/products/bulk-upload/` | Approved sellers | CSV or XLSX, 8 MB, 1,000 rows, 64 MB unpacked | No pictures | None |
| `/api/products/categories/`, `/api/products/brands/` | Staff with catalog rights | Category picture, brand logo | 1 | None |
| `/api/auth/seller/store/` | Sellers | Store logo and banner | 2 | None |
| `/api/auth/profile/` | Every account | Profile picture. Without size and pixel limits on main, #38 adds them. | 1 | None |
| `/api/content/banners/` | Staff with content rights | Desktop and phone picture | 2 | None |
| `/api/support/tickets/<id>/attachments/` | Customers, sellers, staff | Picture, PDF or text file, 8 MiB | 1 | None |
| `/api/returns/requests/<id>/attachments/` | Customers | Picture, PDF or text file, 8 MiB | 1 | 20 per hour and account |
| Django admin | Staff, only where the admin site is switched on | The same model fields | Several | None |

The web client has four forms with a file: product pictures, category pictures, banners and support attachments. Each sends one picture per field. It has no form for store artwork, profile pictures, return evidence, several product pictures at once or the bulk import, so these routes are used only by other clients.

## Why these numbers

**Ordinary work.** The product form asks for a file, an alternative text and a position, one picture at a time. At a brisk 60 seconds per picture that is 60 pictures in an hour. An account that enters twelve new products with five pictures each stays at 60. This is an **estimate** from the form, not from usage data: the benchmark data has one picture per product, and the operational database was not read.

**Cost of an account at the limit.** All figures are **calculated** from the measurements above.

| Pictures per hour | Web workers, ordinary photos | Web workers, most expensive pictures | One of two encoder processes, ordinary photos | Most expensive pictures |
| ---: | ---: | ---: | ---: | ---: |
| 60 | 6 s, 0.1 % | 145 s, 1.3 % | 108 s, 3 % | 306 s, 9 % |
| **200** | 20 s, 0.2 % | 482 s, 4.5 % | 360 s, 10 % | 1,020 s, 28 % |
| 600 | 61 s, 0.6 % | 1,447 s, 13 % | 1,080 s, 30 % | 3,060 s, 85 % |

At 600 per hour a single account can fill most of one encoder process, and other sellers' pictures wait. At 200 two such accounts are needed to fill half of it.

**Per minute.** Without a second limit an account could spend its hour in two minutes. Twenty per minute is faster than a person can work, and costs at most 48 seconds of one web worker in that minute.

**Pictures per product.** Twelve of the most expensive pictures cost 12 × 2.4 = 29 seconds in one request, half of the 60 seconds a worker may take. The prototype above needed 25. From 25 on, a valid request would be stopped half way. The product page also returns every picture of a product, so the number bounds that answer as well. The memory of such a request depends on the correction in #38, not on this number: without it, eight large WebP pictures need 1,356 MiB.

**Imports.** One import can hold 1,000 rows and has no limit on its rate. Three accounts that import 1,000 rows at the same moment occupy all three web workers for at least 37 seconds (calculated), and nobody else gets an answer from the API. A limit per hour bounds the sum, not that moment. The lasting solution is to run imports in the task worker, which is a change of its own.

## How it would work

- **One limit for all routes.** A throttle in `apps/mediaopt` counts the files of a request and not the requests. A product with ten nested pictures therefore counts as ten.
- **Per account, never per address.** Every upload route needs a signed-in user, and the counter uses that account. Several people behind one office or mobile network address do not share a limit, and changing the address does not avoid it. If a route without sign-in is ever added, it must take the address from `apps/accounts/client_ip.py`, which trusts forwarded addresses only from the configured proxies.
- **Before the expensive part.** Django REST framework checks throttles before the view runs. A refused picture is neither decoded nor stored.
- **Exact under parallel requests.** Signing in to the API locks the row of the account for every changing request (ADR-0003), so two uploads of one account never count at the same time.
- **Pictures per product** are counted while the product row is locked, in the nested create and update and in `/api/products/product-images/`. Products that already have more keep their pictures. Only adding another one is refused.

What a person sees:

| Case | Answer | Text |
| --- | --- | --- |
| Too many uploads | 429 with `Retry-After` | The framework's text exists in English, Persian, German and Turkish, but gives the waiting time in seconds ("Expected available in 2843 seconds."). The change should add its own sentence with minutes to the four catalogs. |
| Too many pictures for the product | 400 with the field `images` | New sentence with the allowed number, in the four catalogs |

The web client already shows the text of both answers next to the form and keeps the chosen file, so the person can send it again later.

## What it does not do

- It does not replace the validation of #38 and weakens none of its checks.
- It is no answer to the open Pillow advisory. That stays a separate release blocker until a fixed version exists.
- It limits the cost per hour, not the number of requests that wait at the same moment. Requests of one account wait for each other on the lock of the account, and each waiting request occupies a web worker. A limit on parallel requests belongs in the gateway and is not part of this proposal.
- It does not move the bulk import out of the web worker.

## Before switching it on

1. Look at the real numbers. These two queries only read, and give the largest and the 99th percentile of pictures per product, and of pictures per account and hour in the last 90 days:

   ```sql
   SELECT max(n), percentile_disc(0.99) WITHIN GROUP (ORDER BY n)
   FROM (SELECT count(*) AS n FROM products_productimage GROUP BY product_id) AS per_product;

   SELECT max(n), percentile_disc(0.99) WITHIN GROUP (ORDER BY n)
   FROM (SELECT count(*) AS n FROM products_productimage i JOIN products_product p ON p.id = i.product_id
         WHERE i.created_at > now() - interval '90 days'
         GROUP BY p.seller_id, date_trunc('hour', i.created_at)) AS per_hour;
   ```

2. Choose numbers clearly above both results. The second query misses deleted pictures.
3. Correct #38 and merge it first, then this change.

## Tests and acceptance

- The request over the limit answers 429, and the picture over the limit of a product answers 400. Nothing is stored in either case.
- A request with the largest allowed number of large WebP pictures stays below 500 MiB (needs the correction in #38).
- A request with several pictures counts each of them.
- Another account on the same address is not affected.
- Two parallel requests of one account cannot pass the limit together.
- `apps/products/tests/test_catalog_integrity.py`, `apps/support/tests/test_private_attachments.py` and the tests of #38 stay green.

## Rollback

Raise the numbers, or leave the settings empty, which switches the limits off. No data changes. The counters live in the cache and expire within an hour.
