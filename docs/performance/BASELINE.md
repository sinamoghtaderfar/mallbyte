# Baseline

**Measured, main**, 25 December 2026. This page fixes the conditions behind every number in the audit. See [how to read the numbers](README.md#how-to-read-the-numbers).

## Revision

| Item | Value |
| --- | --- |
| Baseline | `4cd0cfdc0ad24e6bad92b383d18b398289ff1a13`, the head of `origin/main` when the audit started |
| Images | [Dockerfile.production](../../backend/Dockerfile.production) and the [frontend image](../../frontend/Dockerfile.production), built from that commit |
| Pull requests | #36 to #42 are not merged and not part of any main measurement. #36 and #38 were measured separately from their exact heads: `2f2776c4ff61f47a80eac6f28de98f7af2ceeb6b` and `cab2382587daf28264006ead41ed8800633c0d1a`. |

## Host

| Item | Value |
| --- | --- |
| CPU | Intel Core i5-6300U, 2 cores with 2 threads each, 3 MiB L3, governor `powersave`, steady at about 2.0 GHz under load |
| Memory | 15 GiB, of which 5.6 to 6.3 GiB was available. The 4 GiB swap was nearly full before the audit started. |
| Storage | 477 GB SATA SSD, `mq-deadline`, about 350 GB free |
| System | Ubuntu 26.04 LTS, kernel 7.0.0-31, cgroup v2 |
| Docker | Engine 29.7.2, Compose 5.4.0, overlayfs |
| Other workloads | The development stack `mallbyte-dev`, several idle QA stacks and an editor. They used 10 to 25 % of the CPU and were not changed. |

The host suits comparisons between two versions of the same work. Its absolute numbers describe a laptop.

## Software

| Component | Version | Component | Version |
| --- | --- | --- | --- |
| Python | 3.13.18 | PostgreSQL | 16.16 (Alpine) |
| Django | 5.2.20 | Redis | 7.4.12 |
| Django REST framework | 3.18.3 | nginx | 1.30.6 |
| Celery | 5.7.0 | Node.js | 22.24.0 |
| Gunicorn | 25.3.0 | Next.js | 16.4.5 |
| Pillow | 13.0.0 | k6 | 2.4.0 |

## Limits of the benchmark stack

The [Compose file](../../scripts/benchmark/compose.yaml) pins the application and its services to CPUs 0 to 2. The load generator uses CPU 3, which shares a physical core with CPU 1.

| Service | Command | Memory limit |
| --- | --- | ---: |
| web | Gunicorn, 3 sync workers, 60 s timeout (image default) | 1 GiB |
| db | PostgreSQL with server defaults | 1.5 GiB |
| redis | server defaults, no `maxmemory` | 256 MiB |
| celery_worker | prefork, 2 processes | 1 GiB |
| celery_beat | singleton scheduler | 256 MiB |
| gateway | the repository's [nginx configuration](../../backend/deploy/nginx/mallbyte-api.conf) | 128 MiB |
| edge | nginx in the role of the trusted HTTPS proxy | 128 MiB |
| frontend | Next.js standalone server | 512 MiB |
| browser, outside the stack | Chromium in the Playwright container on CPUs 2 and 3, or on all CPUs for the [screens with whole lists](FRONTEND_AUDIT.md#long-lists-and-tables) | 1,500 MiB, or 3 GiB for whole lists |

PostgreSQL keeps its defaults on purpose, because no file in the repository sets them: `shared_buffers` 128 MB, `work_mem` 4 MB, `random_page_cost` 4, `max_connections` 100, `jit` on with `jit_above_cost` 100,000, and no `statement_timeout`, `lock_timeout` or `idle_in_transaction_session_timeout`. Only measurement aids were added: `pg_stat_statements`, `track_io_timing` and TLS, which [production settings](../../backend/config/settings/production.py) require. A managed production database can have other values, so its settings must be recorded before these results are applied to it.

## Data

The repository's own [marketplace demo seeder](../../docs/marketplace-demo.md) created the base. [dataset.py](../../scripts/benchmark/dataset.py) completed it and derived two larger sets from it. Every derived key and value comes from a fixed offset or a hash of the base row, so the same base always gives the same data. All people, addresses and references are synthetic. The payment and refund records are simulated and are no evidence of a real provider.

| Records | Small | Medium (×10) | Large (×100) |
| --- | ---: | ---: | ---: |
| Database size | 47 MB | 163 MB | 1,312 MB |
| Users | 212 | 2,084 | 20,804 |
| Sellers | 10 | 91 | 901 |
| Products | 500 | 5,000 | 50,000 |
| Categories, warehouses | 60, 5 | 60, 5 | 60, 5 |
| Brands | 10 | 91 | 901 |
| Stock rows | 500 | 5,000 | 50,000 |
| Carts | 78 | 744 | 6,004 |
| Orders | 1,000 | 10,000 | 100,000 |
| Order lines | 3,000 | 30,000 | 300,000 |
| Payments | 1,078 | 10,780 | 107,800 |
| Confirmed refunds | 48 | 480 | 4,800 |
| Seller ledger entries | 2,878 | 28,780 | 287,800 |
| Confirmed payouts | 10 | 100 | 1,000 |
| Shipments | 940 | 9,400 | 94,000 |
| Returns | 48 | 480 | 4,800 |
| Stock movements | 3,320 | 33,200 | 332,000 |
| Reviews | 1,500 | 15,000 | 150,000 |
| Support tickets | 50 | 500 | 5,000 |
| Notifications | 2,870 | 28,700 | 287,000 |
| Request log rows | 5,024 | 50,024 | 500,024 |

Copies add sellers, customers, products and orders. One seller and one customer are shared by all copies, so they grow with the platform: in the large set they own 9,400 orders and 500 orders. The median seller has 94 orders and the median customer 3. Every order has three lines, and 93 % of orders are delivered, 6 % cancelled and 1 % shipped.

Before each set was measured, `dataset.py verify` found no order whose totals differ from its lines, no stock level that differs from its movements, no captured order without exactly one successful payment and no order in the future. The application's own financial reconciliation reported no finding on any of the three sets. The consistency checks were repeated on all three sets at the end of the audit, with the same result. The reconciliation was not repeated.

The probes that place orders added to these counts: S ended with 46 more orders, M with 1,803 and L with 340. All but one of them are cancelled, and they do not change any conclusion.

## How the numbers were taken

| Measurement | Repetitions | State at the start |
| --- | --- | --- |
| Single request | One warm-up, then 3 to 15 repetitions, median. Requests over 5 seconds run once after the warm-up, and those over 20 seconds run only once. | Warm process, connection and database cache |
| Prototype | Both ways in one process, two to five repetitions each, median. The results of both ways are compared. | Warm |
| Load stage | 8 seconds that are not counted, then 30 seconds, three runs | Warm, see [clean starts](LOAD_TEST_RESULTS.md#what-was-simulated) |
| Page | Three cold loads in new browser contexts, each followed by a warm load, median | Warm servers. Cold means an empty browser cache. |
| [Screen with a whole list](FRONTEND_AUDIT.md#long-lists-and-tables) | One cold load, because some take minutes | Warm servers, empty browser cache |
| Image | Three runs per picture, one picture per process, median | Warm process |
| Queue and lock cases | One run of 6 to 20 seconds per case with many requests, or one burst | Warm |

Single requests run inside the API image without a load generator. Beside the load stages, k6 used at most 0.03 CPU cores and 37 MB, so it did not distort them. The page browser needs far more, and it shares the CPUs with the servers.

## How long requests take

Medians in milliseconds, one request at a time, without Gunicorn and nginx. The [request table](results/README.md) has all of them.

| Request | S | M | L |
| --- | ---: | ---: | ---: |
| Brands, visitor | 12 | 14 | 14 |
| Product detail | 34 | 34 | 40 |
| Cart | 24 | 34 | 32 |
| Orders of a customer (500 on L) | 39 | 50 | 45 |
| Order detail | 56 | 57 | 62 |
| Seller orders, typical seller | 81 | 72 | 72 |
| Seller analytics month, typical seller | 66 | 83 | 61 |
| All orders for staff, first page | 39 | 64 | 298 |
| Catalog, first page | 57 | 108 | 797 |
| Home page, newest products | 46 | 125 | 1,187 |
| Search, one product | 96 | 170 | 2,692 |
| Search, common word | 114 | 1,068 | 10,404 |
| Orders CSV, all time | 187 | 1,068 | 14,243 |
| Platform dashboard, month | 864 | 15,383 | 44,844 |
| Reconciliation report | 7,420 | 29,905 | 96,072 |

A request below one second varies by up to 1.9 times between runs, because the laptop shares its two cores with other work. The audit therefore draws conclusions only from larger differences or from paired measurements.
