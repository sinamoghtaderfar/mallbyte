# Performance and architecture audit

> **1 January 2027.** Most findings are corrected in draft pull requests, and three have not been started. The [performance status](STATUS.md) gives the state, pull request, result and remaining limit of every finding. The audit below is the evidence of 25 December 2026 and stays unchanged.

Measured on 25 December 2026 against `main` at [`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13) with synthetic data on a development laptop. The audit changed no application code, model, migration, dependency or setting. It repaired one tool, the k6 script of the launch smoke test, which could not start ([PERF-20](FINDINGS_REGISTER.md#perf-20)). Start with the [optimization roadmap](OPTIMIZATION_ROADMAP.md) for what to do next, or with the [findings register](FINDINGS_REGISTER.md) for the evidence.

| Document | Question it answers |
| --- | --- |
| [Baseline](BASELINE.md) | Which revision, host, limits and data were measured, and how fast is each request? |
| [Database](DATABASE_AUDIT.md) | Which statements are slow, why, and what would each correction change? |
| [Backend](BACKEND_AUDIT.md) | What does a request cost, what waits for what, and where do timeouts apply? |
| [Redis and Celery](REDIS_CELERY_AUDIT.md) | Is Redis or the shared queue a bottleneck? |
| [Media](MEDIA_AUDIT.md) | What do upload validation and image processing cost, on `main` and in PR #38? |
| [Frontend](FRONTEND_AUDIT.md) | What do pages download, run and request? |
| [Load tests](LOAD_TEST_RESULTS.md) | How does the stack behave under smoke, load, stress, spike and soak profiles? |
| [Architecture assessment](ARCHITECTURE_ASSESSMENT.md) | Which structural findings have a measured cost, and is the platform ready for BI? |
| [Findings register](FINDINGS_REGISTER.md) | Every confirmed finding, and every suspicion the measurements disproved |
| [Optimization roadmap](OPTIMIZATION_ROADMAP.md) | What to change first, with acceptance criteria and rollback |
| [results/](results/) | The numbers behind the tables, as sanitized JSON |

## How to read the numbers

Every number carries one of these labels, in the text or in its table heading.

| Label | Meaning |
| --- | --- |
| **Measured, main** | Observed at `4cd0cfdc` with the environment in the [baseline](BASELINE.md) |
| **Measured, PR #n** | Observed on the exact head of an open pull request, alone, in its own database |
| **Prototype** | A read-only experiment that returned the same result another way. It estimates an effect and is not an implementation. |
| **Historical** | Recorded earlier on another revision, cited with its source |
| **Estimate** | Calculated from measurements. It still needs a measurement after the change. |
| **Not verified** | Nobody measured it |

Three limits apply everywhere:

- The host is a two-core laptop that also ran a development stack. It shows which work is expensive and how cost grows with data. It does not show production capacity, and nothing here should be extrapolated to it.
- Virtual users are looping clients. They are not simultaneous requests and not customers.
- Page measurements come from a laboratory browser. They are not field data from real visitors.

## Reproduce

The benchmark stack in [scripts/benchmark/](../../scripts/benchmark/) runs the production images and settings in its own Compose project, `mallbyte-bench`, with separate PostgreSQL, Redis, media, network and loopback ports. Its throwaway secrets, sign-in tokens and raw results stay in the ignored directory `.local/benchmark/`. It needs Docker, about 8 GB of free disk and 5 GB of free memory.

From the repository root, build the stack and the three datasets. This takes about 20 minutes.

```sh
B=scripts/benchmark/stack.sh
$B build                            # production API and frontend images of this checkout
$B init                             # throwaway secrets and a database certificate
$B migrate
$B seed "$(date +%F)"               # the repository's marketplace demo seeder; "last month" reports need today's date
$B up s
$B run dataset.py augment           # reviews, tickets, translations and a customer with many orders
$B run dataset.py verify
$B scale m 10
$B scale l 100
for size in s:5000 m:50000 l:500000; do
  export BENCH_DB=bench_${size%:*}
  $B run dataset.py request-logs --rows ${size#*:}
  $B run dataset.py identities      # benchmark accounts and their tokens
  $B run dataset.py verify --skip-reconciliation
done
unset BENCH_DB
```

Then repeat single measurements. Each one writes a JSON file to `.local/benchmark/out/`. Run one at a time, because they compete for the same CPUs.

| Question | Command |
| --- | --- |
| Cost of every request | `BENCH_DB=bench_l $B run api_probe.py --group admin` (also `storefront`, `customer`, `seller`, `export`) |
| The same without JIT | `BENCH_PGOPTIONS="-c jit=off" BENCH_DB=bench_l $B run api_probe.py --group admin --label jitoff` |
| Fast requests in alternating pairs, with and without JIT | `BENCH_DB=bench_l $B run api_probe.py --jit-pairs 10` |
| Plans of the slowest statements | `BENCH_DB=bench_l $B run api_probe.py --group admin --plans` |
| Time in serializers and JSON | `BENCH_DB=bench_l $B run api_probe.py --serialization` |
| Session refresh and password sign-in | `BENCH_DB=bench_m $B run signin_probe.py` |
| Prototypes of the corrections | `BENCH_DB=bench_l $B run prototype.py` |
| Indexes, write cost, extraction, log cleanup | `BENCH_DB=bench_l $B run db_report.py schema` (also `writes`, `extract`, `cleanup`) |
| Locks and occupied workers | `$B up l`, then `python3 scripts/benchmark/concurrency_probe.py --size l --case locks` (also `checkout`, `seller`, `reports`, `lists`, `session`, `timeout`, `mutual`) |
| Queue behaviour | `$B workers m`, then `BENCH_DB=bench_m $B run celery_probe.py burst` (also `contention`, `expiry`, `schedule`) |
| Redis use | `$B run redis_report.py --label now` |
| Image work | `$B run media_probe.py` |
| Load profiles | `$B up m`, then `python3 scripts/benchmark/load.py --label try --size m --vus 5 --seconds 30` |
| Browser pages | `$B frontend`, then [pages.cjs](../../scripts/benchmark/pages.cjs) in the Playwright container |
| The tables in `results/` | `python3 scripts/benchmark/summarize.py` |

The browser needs a higher sign-in limit, because every page load asks for a new session:

```sh
BENCH_AUTH_IP_RATE=100000/hour $B up m
$B frontend
npm install --prefix .local/benchmark/playwright --no-save playwright@1.58.2
docker run --rm --network host --ipc=host --cpuset-cpus 2-3 --memory 3g --memory-swap 3g --user "$(id -u)" -e HOME=/tmp -e NODE_PATH=/pw/node_modules \
  -v "$PWD/.local/benchmark/playwright:/pw:ro" -v "$PWD/scripts/benchmark:/bench:ro" -v "$PWD/.local/benchmark/out:/out" \
  mcr.microsoft.com/playwright:v1.58.2-noble \
  node /bench/pages.cjs /out/tokens-bench_m.json /out/pages-desktop.json --profile desktop
```

With `--journeys`, the page script follows one link inside the application instead of loading full pages. With `--lists`, it opens the [screens that read whole lists](FRONTEND_AUDIT.md#long-lists-and-tables), once each. They take minutes on M, so give it more time with `--limit 420` and leave out L. The stock screen on M needs more than the 3 GiB of memory that this command allows the browser. The script then records when the page ended. With `--prototype keep-visitor`, it tests the correction of [PERF-18](FINDINGS_REGISTER.md#perf-18) in the browser only. Compare that with `--prototype control`. `--prototype single-mount` shows why the simpler change is not enough.

`$B stop` stops the containers and keeps the volumes. Nothing here deletes data. [marketplace.js](../../backend/ops/loadtest/marketplace.js) places orders, so it refuses every host except the local one.
