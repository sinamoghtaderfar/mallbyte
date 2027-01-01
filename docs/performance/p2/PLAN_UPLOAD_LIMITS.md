# Upload limits: implementation and regression-test plan (PERF-19)

> **1 January 2027.** The approved numbers still apply, and the limits are still off. The counting was changed later: [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) reserves all counters of a request in one Redis transaction, so a refused request uses up nothing. Present behavior and known gaps: [file uploads](../../security/FILE_UPLOADS.md#limits-per-account).

27 December 2026. The owner approved the numbers of the [proposal](PROPOSAL_UPLOAD_LIMITS.md) on this day. The limits are built and tested in the draft pull request [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65). They are not merged and not active anywhere.

| | |
| --- | --- |
| Waits for | [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38), which waits for a fixed Pillow release |
| Branch | `feat/upload-limits`, two commits on the head of #38. The second one corrects a number in the documentation. The commits of #38 are unchanged. |
| Switch | `UPLOAD_LIMITS_ENABLED`, off by default |
| Rules for operators | [Upload limits](https://github.com/sinamoghtaderfar/mallbyte/blob/3fd106468c2ffa6197c412dd1c7d3c6ba87b76e6/docs/media-optimization.md#upload-limits) in the branch |

## Approved numbers and where they apply

| Limit | Number | Routes |
| --- | ---: | --- |
| Images per account and minute | 20 | Products with nested images, single product images, store logo and banner, profile picture, categories, brands, CMS banners. They share one counter. |
| Images per account and hour | 200 | The same |
| Images per product | 12 | Nested create and update, and single product images |
| Support attachments per account and hour | 30 | Ticket attachments |
| Product imports per account and hour | 6 | Bulk upload |
| Return evidence per account and hour | 20 | Unchanged. It existed before and does not depend on the switch. |

8 MiB per image and 15 MiB per request are unchanged. Staff accounts have the same limits.

## What changed against the proposal

| Proposal | Built | Reason |
| --- | --- | --- |
| The lock on the account makes the count exact | Atomic counters. Each request adds its files first and compares then. | The limit has to hold without that lock too, because a later change may remove it (ARCH-004) |
| A limit per minute and per hour | The same, for any minute and any hour, counted in twelve slices | With whole minutes an account could send 20 files before the full minute and 20 after it |
| 400 only for a full product | Also for a request with more files than a limit allows | Waiting would never help |
| Not mentioned | The parser decides whether a request has files, not the name of the content type | The API accepts `multipart/*` and stores its files. A check of the name would have been a way around the limit. |
| Empty settings switch the limits off | One switch, and five numbers with a checked range | A wrong number stops the start instead of removing a limit |

## Way to activation

Every step needs the one before it. Steps 1, 2, 3, 6 and 7 need the owner.

1. A Pillow release that fixes GHSA-rr9w-vmjp-9cg9, in a pull request of its own, together with #37. The gate has to be green without an exception.
2. Run part A of the test plan on #38 with that release, then review and merge #38.
3. Bring the branch of #65 up to date with `main`, run parts A and B, review and merge it. Its diff then shows only its own commits. If #51 is merged first, keep both sides in the import lines of `products/models.py` and `products/views.py`, without `SearchFold` in the second file.
4. Compare the numbers with the real catalog. The documentation has two queries that only read.
5. Give the web service at least 1.5 GiB for three workers.
6. Switch the limits on in staging and run part C there.
7. Switch them on in production. Look at the answers with status 429 in the request log during the first days. An ordinary seller should never see one.

To go back, set the switch to `false` and deploy. No data changes, and the counters disappear within 65 minutes.

## Regression-test plan

### Part A: checks of an image (#38)

| Test | Expected |
| --- | --- |
| `python manage.py test apps.mediaopt` | All pass, among them the eight memory tests. They do not use names inside Pillow, so they also judge a new release. |
| Support, returns, content and products suites | All pass |
| One request with twelve WebP images of 16 megapixels, in a process of its own | 201, twelve images stored, less than 500 MiB. Measured with Pillow 13.0.0: 449 MiB. |
| Three such requests at the same moment, three workers, 1.5 GiB | Three times 201, no worker killed. Measured: 1,088 MiB, 42 to 47 seconds. |

### Part B: the limits (#65)

| Area | Test in `apps/mediaopt/test_upload_limits.py` |
| --- | --- |
| Switch and numbers | Off by default with the approved numbers, every number can change, a wrong value stops the start |
| Every entry point | All API routes are inspected. One that takes files without a limit makes the test fail. |
| Files, not requests | 14 image routes, several files in one field, several fields |
| Ways around | Other content types, another address, deleting, the edge between two minutes |
| Other accounts | Not affected on the same address |
| Permissions | 401 and 403 as before, and they use nothing up. An image for another seller's product counts, returns 404 and is not stored. |
| Answers | 429 with a `Retry-After` that is true to the second, 400 for a full product and for an impossible request, four languages |
| Existing products | More than twelve images stay, and can be described, replaced and deleted |
| Ordinary work | Twelve new products with five images each in an hour |
| Parallel requests | Six at once share exactly the free places, and two at once cannot pass the limit of a product. Real PostgreSQL and Redis. |
| Return evidence | 20 per hour, with the switch on and off |

Besides: the complete backend and frontend suites, the tests of the host script, OpenAPI, catalogs and migrations check, and CI.

### Part C: the running system

| Check | Expected, and measured on 27 December 2026 with synthetic data |
| --- | --- |
| 13 images for one product, 21 files in one request, and the 21st file of a minute, in four languages | 400, 400 and 429 with `Retry-After` |
| Eight requests with three images each at the same moment | Six accepted, two refused |
| A seller who creates six products with thirty photos in two minutes | No refusal |
| 31 attachments and 7 imports | The last one of each gets 429 |
| Twelve large WebP images with the limits on | 201 with 450 MiB |
| Redis not reachable | Uploads fail with 500, other requests work |

All numbers are in [`results/upload-limits.json`](results/upload-limits.json).

## Risks that remain with the limits on

One account uploaded over four connections without a pause, and a customer read the catalog meanwhile. This is what the customer waited:

| Images | Limits off | Limits on |
| --- | ---: | ---: |
| Ordinary photos of 6 megapixels, median of 30 seconds, two runs each | 383 and 381 ms | 189 and 168 ms |
| WebP images of 16 megapixels, median of the first 60 seconds | 3.6 s | 3.3 s |

| Risk | Size | What would bound it. None of this is approved. |
| --- | --- | --- |
| One account holds all workers in its first minute | 20 of the most expensive images take 41 to 44 seconds. Its other requests wait for the lock on the account, and each of them holds a worker. | A limit on simultaneous uploads in the gateway. A limit inside Django comes too late, because sign-in takes the lock before any limit runs (ARCH-004). |
| Several accounts decode at once | About 250 MiB in each worker | Decode only one large image at a time in all workers, with an advisory lock. That bounds the memory, not the wait. |
| Decoding in the web worker | Up to 2.4 seconds for one image, 47 seconds for twelve in three workers at once | Check images in the task worker. The answer to an upload would then come before the check, which changes the API. |
| Product imports | 37 seconds of a web worker for 1,000 rows, at most six times an hour | Run imports in the task worker |
| Refused requests | Receiving and parsing up to 15 MiB each | A request limit in the gateway |
| Storage | About 1.7 GB per account and hour | A quota per account |
| Many accounts | Each one has limits of its own | Registration and approval of sellers, which this change does not touch |

These limits do not replace a fixed Pillow. The advisory stays a separate release blocker.
