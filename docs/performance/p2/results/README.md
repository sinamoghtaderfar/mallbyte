# Measurements of the P2 work

These files hold selected fields of the raw results. The raw files contain sign-in tokens of synthetic accounts and stay outside Git. All data is synthetic. The conditions are those of the [audit](../../BASELINE.md), and the [report](../README.md#performance-comparison) explains the three versions.

| File | Content |
| --- | --- |
| `requests.json` | 82 requests of the audit on L, two rounds for each version, one round for the staff requests of `main`. `total_ms`, `db_ms` and `cpu_ms` are medians of one round. `repeated_total_ms` holds the later rounds of twelve requests. |
| `pages.json` | Ten pages on desktop and phone, and ten steps between pages, on M with the production builds. `cold` is a first visit, `warm` the second one. Four private pages have two more rounds without `main`. Rounds 5 and 6 are the candidate after the correction of #58, see `commit`. |
| `visible.json` | First visits: when header and heading become visible, when the session request starts and when the last answer arrives. Every visit in milliseconds. `series` separates the phone from the desktop and the measurements before the correction of #58 from those after it, because only visits of one series ran in alternating order. |
| `load.json` | Load runs of 30 seconds after 8 seconds of warm-up, three for each version and number of users |
| `queue.json` | Waiting time of short background tasks while two reports run, with the memory of the worker |
| `exports.json` | Every export alone in its own process, before and after PERF-12, with memory, size and checksum. The rows with a commit were measured at that commit. The others are older than the last edits of #60, which changed only the Excel export. |
| `uploads.json` | Time and memory of single upload requests with the code of #38, for the [proposal](../PROPOSAL_UPLOAD_LIMITS.md) and the [issue about WebP pictures](../ISSUE_WEBP_UPLOAD_MEMORY.md) |
| `webp-memory.json` | Memory of upload requests with #38 before and after its correction: 28 single requests, each in a process of its own, and several requests at the same moment on three workers, for the [issue about WebP pictures](../ISSUE_WEBP_UPLOAD_MEMORY.md#resolution) |
| `task-log-retention.json` | PERF-17: preview, first cleanup of a year, an ordinary day, a killed run and its continuation on synthetic rows, and a real worker with the switch off and on. `expired` counts the rows that are due, `audit` the rows of the financial audit tasks. |
| `upload-limits.json` | PERF-19 with the limits off and on: twelve large pictures, the cost of counting, answers in four languages, parallel requests, an ordinary seller, a customer beside an account that uploads without a pause, the first twenty large pictures of an account, and uploads without Redis |
| `combined.json` | Exports through the gateway, answer sizes, database storage and parallel checkouts of the three versions |
| `findings.json` | PERF-14 answer sizes, PERF-16 migration times, PERF-21 layout shift of 40 private pages and, for the final commit too, of seven, PERF-22 steps between pages |
| `full-stack.json` | The check of the complete stack: services, steps of the workflow `monorepo-ci`, and the 46 checks of one purchase from the application of two sellers to the refund |
| `full-stack-2.json` | The same check of the second candidate, with the upload limits and the retention of task logs switched on, and 18 checks of these two |
| `ci.json` | GitHub Actions at the commit of each pull request, job by job, with the advisories that the failed audit names |

## All requests on L

Median milliseconds of one request at a time through the full Django stack, without Gunicorn and nginx. Both rounds are shown, and in the second round the versions ran in the opposite order. Each version used its own setting for JIT: on for `main`, off since #44. One number of statements means that all versions send the same.

### Storefront, anonymous

| Request | Statements | Main | P0 and P1 | Candidate |
| --- | ---: | ---: | ---: | ---: |
| homepage content | 7 | 58 / 33 | 29 / 30 | 31 / 36 |
| category tree | 7 | 73 / 61 | 64 / 71 | 69 / 74 |
| categories (flat) | 5 | 19 / 19 | 21 / 19 | 19 / 18 |
| catalog, first page | 7 | 658 / 627 | 98 / 72 | 80 / 65 |
| catalog, last page | 7 | 1,231 / 933 | 134 / 116 | 183 / 118 |
| catalog, 100 per page | 7 | 634 / 723 | 197 / 124 | 170 / 173 |
| catalog, Persian | 7 | 657 / 633 | 89 / 130 | 134 / 62 |
| catalog, parent category | 9 | 100 / 95 | 46 / 46 | 113 / 46 |
| catalog, price range by price | 7 | 362 / 446 | 104 / 107 | 113 / 98 |
| catalog, in stock | 7 | 877 / 917 | 105 / 123 | 109 / 114 |
| search, common word | 7 | 10,117 / 10,603 | 340 / 312 | 315 / 338 |
| search, one product | 7 | 2,931 / 2,540 | 65 / 72 | 60 / 82 |
| search, no match | 2 | 100 / 50 | 23 / 31 | 24 / 29 |
| search, two letters | 2 | 2,842 / 2,864 | 85 / 89 | 79 / 82 |
| home, featured products | 7 | 165 / 153 | 50 / 66 | 52 / 53 |
| home, newest products | 7 | 573 / 573 | 53 / 54 | 50 / 51 |
| home, discounted products | 2 | 28 / 29 | 34 / 28 | 28 / 37 |
| featured products | 7 | 235 / 171 | 62 / 52 | 56 / 57 |
| product detail | 14 | 50 / 59 | 36 / 38 | 41 / 42 |
| related products | 8 | 77 / 82 | 87 / 123 | 70 / 102 |
| product reviews | 3 | 17 / 24 | 27 / 27 | 17 / 17 |
| review summary | 4 | 10 / 10 | 18 / 12 | 10 / 13 |
| brands | 4 | 14 / 14 | 21 / 15 | 16 / 15 |

### Customer

| Request | Statements | Main | P0 and P1 | Candidate |
| --- | ---: | ---: | ---: | ---: |
| brands, signed in | 7 | 32 / 27 | 39 / 30 | 27 / 28 |
| profile | 8 | 30 / 28 | 31 / 36 | 29 / 33 |
| my permissions | 5 | 27 / 27 | 24 / 28 | 34 / 23 |
| cart | 6 | 32 / 29 | 26 / 34 | 34 / 41 |
| orders | 8 / 9 / 9 | 47 / 51 | 42 / 42 | 42 / 50 |
| orders (500 orders) | 8 / 9 / 9 | 49 / 45 | 42 / 50 | 41 / 44 |
| order detail | 12 | 56 / 57 | 54 / 59 | 54 / 54 |
| payments (500 orders) | 9 | 50 / 60 | 76 / 52 | 50 / 63 |
| shipments (500 orders) | 9 | 68 / 70 | 78 / 66 | 73 / 54 |
| notifications (500 orders) | 6 | 33 / 51 | 28 / 58 | 32 / 41 |
| unread count (500 orders) | 5 | 20 / 26 | 18 / 28 | 26 / 32 |
| returns | 7 | 44 / 40 | 35 / 41 | 52 / 48 |
| wishlist | 5 | 30 / 22 | 21 / 23 | 25 / 22 |
| recently viewed | 8 | 38 / 30 | 35 / 37 | 42 / 33 |

### Seller

| Request | Statements | Main | P0 and P1 | Candidate |
| --- | ---: | ---: | ---: | ---: |
| seller orders, typical | 10 | 63 / 62 | 68 / 60 | 101 / 72 |
| seller orders, large | 10 | 333 / 281 | 291 / 358 | 300 / 264 |
| seller order detail | 9 | 45 / 58 | 45 / 35 | 36 / 37 |
| seller products, large | 12 | 148 / 168 | 71 / 55 | 53 / 53 |
| seller summary, large | 5 | 26 / 28 | 27 / 23 | 24 / 22 |
| analytics month, typical | 12 / 16 / 16 | 60 / 62 | 70 / 84 | 76 / 72 |
| analytics month, large | 12 / 16 / 16 | 2,121 / 2,344 | 1,302 / 932 | 952 / 1,123 |
| analytics year, large | 12 / 16 / 16 | 5,445 / 5,363 | 4,048 / 4,695 | 4,628 / 4,435 |
| analytics series year, large | 10 / 14 / 14 | 5,524 / 5,215 | 4,589 / 4,232 | 4,513 / 4,404 |
| analytics products year, large | 10 / 13 / 13 | 5,233 / 5,321 | 4,423 / 4,035 | 4,123 / 4,324 |
| statement, large | 8 / 12 / 12 | 67 / 64 | 74 / 74 | 112 / 73 |
| payout eligibility, large | 9 | 485 / 486 | 426 / 461 | 443 / 381 |
| seller returns, large | 9 | 250 / 264 | 294 / 278 | 219 / 200 |

### Staff

| Request | Statements | Main | P0 and P1 | Candidate |
| --- | ---: | ---: | ---: | ---: |
| brands, signed in with MFA | 9 | 29 | 26 / 30 | 35 / 32 |
| platform dashboard, month | 135 / 139 / 38 | 44,414 | 3,407 / 3,019 | 2,892 / 3,310 |
| platform dashboard, all time | 127 / 131 / 35 | 61,635 | 5,982 / 5,175 | 6,173 / 5,136 |
| platform dashboard, delegated role | 136 / 140 / 39 | 47,643 | 4,148 / 3,578 | 2,564 / 2,880 |
| platform series, month | 25 / 29 / 29 | 53,850 | 2,437 / 2,270 | 2,788 / 2,702 |
| platform breakdown, month | 81 / 85 / 85 | 57,790 | 3,284 / 3,037 | 3,169 / 3,497 |
| platform breakdown, year | 81 / 85 / 85 | 99,109 | 8,707 / 8,909 | 9,177 / 9,719 |
| operational alerts | 28 / 32 / 32 | 269 | 378 / 355 | 197 / 210 |
| financial cash flow, month | 18 / 22 / 22 | 43,209 | 2,034 / 1,973 | 2,532 / 2,064 |
| financial cash flow, all time | 18 / 22 / 22 | 61,442 | 4,499 / 4,584 | 4,511 / 4,129 |
| settlement alerts | 17 / 21 / 21 | 42,960 | 3,831 / 3,544 | 4,265 / 3,459 |
| settlement balances | 8 / 12 / 12 | 156 | 195 / 168 | 177 / 300 |
| settlement readiness | 9 | 1,195 | 970 / 1,021 | 970 / 1,131 |
| reconciliation report | 39 / 40 / 39 | 96,210 | 12,116 / 12,024 (503) | 12,022 / 12,018 (503) |
| all orders, first page | 8 / 9 / 9 | 397 | 38 / 42 | 42 / 38 |
| all orders, deep page | 8 / 9 / 9 | 1,203 | 213 / 202 | 232 / 308 |
| all payments | 9 | 51 | 91 / 80 | 73 / 50 |
| eligible shipments | 7 | 40 | 37 / 44 | 38 / 41 |
| sellers | 8 | 64 | 60 / 64 | 72 / 76 |
| console users | 12 | 419 | 245 / 216 | 246 / 237 |
| console users, search | 9 | 120 | 120 / 110 | 120 / 154 |
| console products | 8 | 34 | 81 / 91 | 50 / 49 |
| console overview | 16 | 47 | 79 / 111 | 98 / 65 |
| stock rows | 8 | 325 | 392 / 310 | 282 / 255 |
| low stock | 8 | 95 | 121 / 102 | 89 / 88 |
| stock movements | 8 | 93 | 64 / 62 | 81 / 65 |
| support tickets | 11 | 245 | 280 / 232 | 206 / 245 |
| support summary | 11 | 50 | 63 / 32 | 39 / 70 |
| observability stats, 24 hours | 16 | 51 | 60 / 39 | 36 / 60 |
| observability stats, 7 days | 16 | 694 | 454 / 401 | 631 / 434 |
| observability health | 6 | 22 | 16 / 17 | 28 / 17 |
| request logs | 7 | 105 | 63 / 82 | 88 / 67 |
