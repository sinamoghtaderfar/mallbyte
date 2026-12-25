# Load test results

**Measured, main**, 25 December 2026, with [k6](../../backend/ops/loadtest/marketplace.js) against the [benchmark stack](BASELINE.md#limits-of-the-benchmark-stack). Runs marked "JIT off" use the same code with the connection option `-c jit=off`, which is the first proposed correction.

> A virtual user (VU) is one looping script that pauses 0.5 to 1.5 seconds between page views. VUs are neither simultaneous requests nor customers. The host is a two-core laptop, and the load generator runs on it too. The numbers show where the stack stops scaling and why. They do not show how many visitors a production server can serve.

## Result

- **No counted request failed.** 84 runs of the audit's script counted 41,494 requests, and the smoke run sent 104 more. No run had a deadlock. An overload shows as waiting instead: in the stopped runs, answers took longer than the 15 seconds that a browser waits.
- **With server defaults, platform reports set the limit.** Mixed traffic always completes with 5 VUs, in two of three runs with 10, and never with 25. Three percent of the journeys are enough for that, because one of them holds two of the three web workers for 22 to 38 seconds.
- **With JIT off, the CPU sets the limit.** The same traffic then completes with 25 VUs at about 25 requests per second. After a spike the stack recovers within 15 seconds, while no recovery was seen with server defaults.
- **Browsing 50,000 products fills this host with 5 VUs**, with and without JIT. Searches cause 61 % of the database time.
- **Checkouts are limited by the CPU of the web workers.** 25 VUs reached 5.6 checkouts per second.
- **Twenty minutes of mixed traffic with purchases were stable** with JIT off. Response times were the same at the end as at the start.

## What was simulated

| Mix | Journeys | Data |
| --- | --- | --- |
| Browse | 80 % home page, listing and product page. 20 % search and filter. | L |
| Mixed | 55 % browsing, 20 % search, 15 % customer account, 7 % seller workspace, 3 % platform reports | M |
| Commerce | Add to cart, checkout, order detail, cancel. One account per VU, because the API runs one user's writes one after another. | M |
| Full | Mixed, with 6 % purchases, for the soak run | M |

The shares are assumptions, because no production traffic has been observed. A page sends its data requests at the same time, like the web client. Four things differ from real use:

- The session request of each page load is left out, because its [limit](FINDINGS_REGISTER.md#perf-08) counts addresses and all VUs share one.
- The two menu requests and the banner request of each page are left out. They are cheap.
- Each data request is sent once. A visitor's full page load currently sends them [twice](FINDINGS_REGISTER.md#perf-18), so real storefront traffic costs up to twice as much.
- No mix opens the staff screens that [read whole lists](FRONTEND_AUDIT.md#long-lists-and-tables). One open stock screen alone halves the number of product lists the API answers per second.

Orders are cancelled at once, so stock returns.

Each steady run has 8 seconds of warm-up that are not counted and 30 seconds of measurement. Every stage ran three times. Tables show the median, with the lowest and highest run in parentheses.

**Stop conditions.** They protect the host and are no targets.

| Condition | Limit | Enforced by |
| --- | --- | --- |
| Response time | p95 over 15 seconds, when the browser gives up | k6 |
| Failed requests | 10 % | k6 |
| Available memory | under 1.5 GB for five seconds | [load.py](../../scripts/benchmark/load.py) |
| Swap traffic | over 20 MB per second for five seconds | load.py |
| Database sessions | over 80 of 100 for five seconds | load.py |
| CPU | The stack can use three of the four logical CPUs, so other work on the host is never starved. | [Compose file](../../scripts/benchmark/compose.yaml) |
| Duration | 38 seconds per stage, at most 2 minutes of stress, 20 minutes of soak | the commands |

Disk space had no limit. About 350 GB were free, and the largest database has 1.3 GB. Only the response time ever ended a run. Over all runs at least 5.2 GB of memory stayed available, swap traffic averaged at most 2.2 MB per second in a run, and at most six database sessions were open.

**Clean starts.** An overloaded stack goes on working for clients that are gone, so a run can suffer from the one before it. [load.py](../../scripts/benchmark/load.py) therefore waits until no statement is active and the health check answers at once. The mixed and purchase stages on M were measured before that wait existed. Two of them started beside abandoned reports, the second round of mixed traffic and the first round of purchases, each at 1 VU. They are the upper ends of those two ranges.

## Smoke

The repository's own [smoke script](../../backend/ops/loadtest/catalog-smoke.js) passes on M with its default profile of 3 VUs for 20 seconds. It sent 104 requests and none failed. The product list answered within 399 ms at p95, and the script allows 1,200 ms.

Before this audit the script could not start with any k6 version. The correction is part of this change, see [PERF-20](FINDINGS_REGISTER.md#perf-20).

## Load

### Mixed traffic on M

Three runs per stage, with server defaults and with `jit=off`. Values are medians of the completed runs, with their range where it matters. "Requests/s" counts what the API finished, and the response times are those of the client.

| VUs | Completed, defaults | Requests/s | p50 ms | p95 ms | Completed, JIT off | Requests/s | p50 ms | p95 ms |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 3 of 3 | 3.2 | 101 | 254 (187 to 496) | 3 of 3 | 3.0 | 71 | 204 (184 to 212) |
| 5 | 3 of 3 | 10.5 | 244 | 1,548 (1,076 to 10,573) | 3 of 3 | 11.9 | 122 | 1,029 (815 to 1,101) |
| 10 | 2 of 3 | 17.1 | 807 | 2,793 (2,388 to 3,197) | 3 of 3 | 20.8 | 308 | 2,200 (2,117 to 2,227) |
| 25 | none | | | | 3 of 3 | 24.9 | 1,905 | 6,006 (4,373 to 8,058) |
| 50 | none | | | | 2 of 3 | 17.6 | 6,008 | 13,339 (12,231 to 14,448) |

**With server defaults, reports decide the outcome.** Only 3 % of the journeys open platform reports, but one such journey holds two of the three workers for 22 to 38 seconds. Everything else queues behind the last one. In the stopped runs, half of the requests waited 9 to 35 seconds. How much a report hurts depends on when it starts: two runs at 5 VUs contained one, and their p95 was 1.1 and 10.6 seconds.

**Without JIT, the CPU decides.** Up to 25 VUs the same reports take 2 to 7 seconds and no longer block the others for long. Throughput peaks at about 25 requests per second, where API and database together use 2.4 cores and the host is 91 % busy. More VUs then only wait longer, and at 50 the throughput falls.

No completed run had a failed request, a deadlock or a lock wait.

### Browsing on L

Storefront pages and searches only, three runs per stage. The stages with 1, 5 and 10 VUs had [clean starts](#what-was-simulated). The two larger stages with server defaults come from an earlier series, in which older requests were still running at the start.

| VUs | Completed, defaults | Requests/s | p50 ms | p95 ms | Completed, JIT off | Requests/s | p50 ms | p95 ms |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 3 of 3 | 2.6 | 79 | 902 (831 to 922) | 3 of 3 | 2.3 | 85 | 915 (780 to 916) |
| 5 | 3 of 3 | 5.2 | 669 | 5,633 (3,896 to 13,895) | 3 of 3 | 7.1 | 382 | 3,307 (3,291 to 4,212) |
| 10 | 1 of 3 | 6.0 | 4,102 | 12,463 | 3 of 3 | 7.7 | 2,341 | 7,642 (5,970 to 10,947) |
| 25 | none | | | | none | | | |
| 50 | none | | | | not run | | | |

With 50 VUs the stack was still busy with the requests of the warm-up when the measurement ended, so no counted request finished.

**Five VUs already fill the host.** The database uses 1.8 to 1.9 CPU cores, the API about 0.3, and the host is 87 to 89 % busy. At 1 VU half of the requests take 80 ms, while the first page of the catalog and the newest products need 0.7 to 0.8 seconds each.

**Searches and product lists cause 97 % of the database time.** Over the first series searches took 61 %, although only one journey in five searches. The newest products of the home page took 24 %, and the other product lists 12 %.

**Turning JIT off is not enough here.** Ten VUs then complete, but the statements stay expensive without compilation. [PERF-04](FINDINGS_REGISTER.md#perf-04) and [PERF-05](FINDINGS_REGISTER.md#perf-05) remove that work.

### Checkouts on M

Each VU repeats one purchase: add to cart, checkout, order detail, cancel. Server defaults, three runs per stage:

| VUs | Requests per second | Checkouts per second | p50 ms | p95 ms | p99 ms | API CPU, cores | Database CPU, cores |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1.7 (1.7 to 1.8) | 0.4 | 88 (83 to 101) | 173 (145 to 277) | 228 (174 to 304) | 0.17 | 0.08 |
| 5 | 8.3 (8.3 to 8.6) | 2.0 | 95 (91 to 99) | 224 (184 to 259) | 268 (226 to 437) | 0.59 | 0.27 |
| 10 | 15.0 (14.7 to 15.1) | 3.8 | 132 (118 to 133) | 465 (340 to 492) | 679 (403 to 705) | 1.09 | 0.47 |
| 25 | 21.6 (20.0 to 24.0) | 5.6 | 563 (529 to 681) | 1,350 (1,168 to 1,351) | 1,766 (1,735 to 1,817) | 1.63 | 0.68 |

No request failed, no deadlock occurred, and in 12 runs only two one-second samples showed a request waiting for a lock. Checkout itself is not slower than its neighbours: 102 ms at 1 VU and 560 ms at 25, like the order detail. The buyers of this mix are never sellers, so it cannot show the deadlock of [PERF-11](FINDINGS_REGISTER.md#perf-11).

The limit is the CPU of the three web workers. From 10 to 25 VUs the throughput grows by 44 %, and the median wait by a factor of four. The database is not the limit here.

## Stress

Mixed traffic on M with a steadily growing number of VUs. "Finished" counts the answers of the API per second, including those nobody waits for any more.

**Server defaults, 5 to 60 VUs within 90 seconds.** The response time condition stopped the run after 57 seconds, at about 41 VUs and a p95 of 28.6 seconds.

| VUs | Finished/s | Longest transaction s | API CPU, cores | Database CPU, cores |
| ---: | ---: | ---: | ---: | ---: |
| 5 to 11 | 17.1 | 0.5 | 0.99 | 0.78 |
| 11 to 17 | 27.8 | 2.2 | 1.15 | 1.05 |
| 17 to 23 | 8.1 | 12.2 | 0.56 | 1.71 |
| 23 to 29 | 1.9 | 22.2 | 0.24 | 1.96 |
| 29 to 36 | 0.0 | 32.1 | 0.11 | 2.33 |
| 36 to 42 | 3.7 | 35.1 | 0.42 | 1.96 |

The first limit is the number of web workers. After 19 seconds one visitor opened the platform dashboard, and its two reports held two workers for 32 and 36 seconds. A second visitor took the third worker 14 seconds later. After that no request finished for 17 seconds, while the API used a tenth of a core.

**JIT off, 5 to 100 VUs within 120 seconds.** The run reached the end of the ramp.

| VUs | Finished/s | Longest transaction s | API CPU, cores | Database CPU, cores |
| ---: | ---: | ---: | ---: | ---: |
| 5 to 21 | 21.8 | 1.1 | 1.11 | 1.03 |
| 21 to 37 | 22.4 | 1.1 | 1.15 | 1.39 |
| 37 to 52 | 23.6 | 1.9 | 1.18 | 1.01 |
| 52 to 68 | 25.0 | 2.0 | 1.24 | 1.26 |
| 68 to 84 | 23.5 | 2.2 | 1.34 | 1.04 |
| 84 to 100 | 18.1 | 2.3 | 1.16 | 1.13 |

Here the CPU is the first limit, and the stack reaches it before 21 VUs. Five times as many VUs then get no more answers per second. They only wait longer: over the whole run the median was 5.6 seconds and p95 14.6. No request failed, and at least 5.5 GB of memory stayed available.

## Spike and recovery

Mixed traffic on M: 25 seconds with 5 VUs, 20 seconds with 40 VUs, then 45 seconds with 5 VUs again. Two runs per setting. Each cell shows p50 and p95 in milliseconds.

| Phase | Defaults, run 1 | Defaults, run 2 | JIT off, run 1 | JIT off, run 2 |
| --- | ---: | ---: | ---: | ---: |
| Before, 5 VUs | 723 / 9,219 | 93 / 885 | 110 / 3,401 | 149 / 2,288 |
| Spike, 40 VUs | 9,828 / 15,495 | 8,829 / 22,205 | 5,590 / 9,704 | 4,250 / 6,274 |
| First 15 s after the spike | 12,032 / 16,051 | none finished | 253 / 4,832 | 217 / 4,933 |
| Next 30 s | none finished | not reached | 101 / 448 | 120 / 924 |
| Outcome | stopped after 75 s | stopped after 47 s | completed | completed |

**Without JIT the stack recovers within 15 seconds.** After that it answers at least as fast as before the spike.

**With server defaults no recovery was seen.** Visitors had opened platform reports before or during the spike, and the response time condition ended both runs, 30 and 2 seconds after the spike. In the first run a report was already open at the start, so its first phase is slow too. After the stress run and after the first spike, the stack needed another 18 and 23 seconds to finish work nobody waited for any more.

## Soak

The full mix ran on M for 20 minutes with 5 VUs, JIT off, two Celery processes and Beat. The client counted 16,030 requests, 13.2 per second, with a p50 of 115 ms, a p95 of 600 ms, a p99 of 1,427 ms and a maximum of 4.1 seconds. The traffic included 99 complete purchases. No stop condition was reached.

The table compares the four quarters. Its times come from the API's request log, so they do not include the wait for a free worker.

| Minutes | Requests | p50 ms | p95 ms | p99 ms | API CPU, cores | Database CPU, cores | API memory, highest | Host busy |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 to 5 | 4,022 | 60 | 269 | 1,137 | 0.69 | 0.62 | 418 MB | 65 % |
| 5 to 10 | 3,874 | 63 | 281 | 1,251 | 0.69 | 0.62 | 422 MB | 65 % |
| 10 to 15 | 3,966 | 61 | 263 | 1,528 | 0.72 | 0.64 | 423 MB | 64 % |
| 15 to 20 | 4,138 | 62 | 255 | 1,021 | 0.69 | 0.62 | 427 MB | 63 % |

**Nothing got worse.** No request failed, no transaction was rolled back, no sample showed a lock wait, and the queue was empty in every sample. All 48 scheduled tasks ran [on time](REDIS_CELERY_AUDIT.md#schedule-accuracy). Afterwards the [consistency checks](BASELINE.md#data) of the dataset still passed.

**Two things grew:**

- The database grew by 12.2 MB, and 11.7 MB of that is the request log: about 0.7 kB per request, including its indexes. The [cleanup](REDIS_CELERY_AUDIT.md#the-task-log-never-shrinks) removes these rows after the retention period.
- The three web workers started with 370 MB together. They reached 418 MB in the first five minutes and 427 MB in the last. The growth slows down, but 20 minutes cannot show whether it ends.

**Limits of this run.** It is too short to find a slow leak. For several hours, repeat the [command below](#repeat-the-runs) with a larger `--seconds`. It was not run with server defaults. **Estimate**: the 43 platform report journeys of this run would then have kept two of the three workers busy for 16 to 27 minutes, so the response time condition would have stopped it early, as in the [load stages](#mixed-traffic-on-m).

## What limits the stack

| Traffic | First limit | Evidence |
| --- | --- | --- |
| Reports with server defaults, also inside mixed traffic | The three web workers. They wait while the database compiles statements. | In the stress run no request finished for 17 seconds, while the API used 0.1 CPU cores |
| Mixed traffic without JIT | CPU, shared by the API and the database | Together they use 2.4 of the 3 cores they may use, and the host is 91 % busy. Throughput hardly grows beyond 20 VUs. |
| Purchases | CPU of the web workers | 1.63 cores at 25 VUs, against 0.68 in the database |
| Browsing 50,000 products | CPU of the database | 1.8 to 2.5 cores from 5 VUs on, against 0.2 to 0.4 in the API |

Some resources never were the limit: memory (the API used up to 439 MB, the database up to 1.5 GB with its file cache), database connections (6 of 100), row locks, Redis (0.04 cores and 11 MB) and the load generator (0.03 cores).

Except for the soak, the load runs had no Celery worker. Their scheduled jobs would have used the same CPU, but [little of it](REDIS_CELERY_AUDIT.md#schedule-accuracy).

## Repeat the runs

After the [setup](README.md#reproduce), one command per run. Results go to `.local/benchmark/out/load-<label>.json`.

```sh
B=scripts/benchmark/stack.sh; L="python3 scripts/benchmark/load.py"
$B up m                                    # with BENCH_PGOPTIONS="-c jit=off" for the runs without JIT
$L --label smoke --size m --script catalog-smoke.js --vus 3 --seconds 20
$L --label mixed-m-10-1 --size m --vus 10 --seconds 30
$L --label commerce-m-10-1 --size m --mix commerce --vus 10 --seconds 30
$L --label stress-m --size m --profile stress --vus 60 --seconds 90
$L --label spike-m-1 --size m --profile spike --vus 40
$B up l
$L --label browse-l-5-1 --size l --mix browse --vus 5 --seconds 30
export BENCH_PGOPTIONS="-c jit=off"        # the soak ran without JIT, and needs Celery and Beat
$B up m && $B workers m
$L --label soak-m-jitoff --size m --mix full --vus 5 --seconds 1200 --slices 4
unset BENCH_PGOPTIONS
```

## Not covered

- Production capacity. It needs the production host, its database and a load generator on another machine.
- More than one API container, a CDN, TLS at the outer proxy and slow client networks.
- Real payment provider latency. The provider is a mock.
- Sign-in under load. OTP needs mail delivery, and the limits per address would answer first.
