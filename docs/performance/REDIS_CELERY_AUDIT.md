# Redis and Celery audit

**Measured, main**, 25 December 2026, unless a line says otherwise. Redis 7.4.12 and Celery 5.7.0 with the repository's settings, two worker processes and one Beat. M and L are the [datasets](BASELINE.md#data) with 10,000 and 100,000 orders.

## Result

- **Redis is not a bottleneck.** Its data never took more than 2.8 MB, it used 0.04 CPU cores at most, and it evicted no key and refused no connection.
- **Without Redis the shop keeps selling**, but sign-in and session renewal answer 500.
- **The queue is fast for short tasks.** 500 empty tasks sent within two seconds were finished after 32 seconds, and the next task started at once.
- **Long reports block it.** On L, two all-time payments reports held both worker processes for more than nine minutes, and no other task ran in that time.
- The task log grows without limit, because no job deletes old rows.

## Redis

### What it is used for

| Database | Use | Keys expire after |
| --- | --- | --- |
| 0, broker | One Celery queue named `celery` | consumed by the worker |
| 1, cache | Throttle counters for sign-in, OTP, password reset, MFA, return evidence and the AI diagnosis | the throttle window, one hour for sign-in |
| 1, cache | Pending email verification, one key per user ([ARCH-012](../architecture/FINDINGS_REGISTER.md)) | 1 hour |
| 1, cache | Media metrics of the observability page | 30 seconds |
| 2, results | One key per finished task | 1 day, Celery's default |

No product list, permission, session, cart or financial figure is cached, so there is no stale data and no key that could mix users or languages. The permission helpers only delete a key of an older version.

**An ordinary API request does not touch Redis.** After the request measurements of all three datasets, Redis had run 1,816 commands: the container's health check, the audit's queue samples and connection setup.

**Without Redis the shop keeps selling, but nobody can sign in.** On M the benchmark's Redis was stopped for a few seconds:

| Request | Redis running | Redis stopped | Redis running again |
| --- | ---: | ---: | ---: |
| Product list, search, cart | 200 | 200 | 200 |
| Add to cart, checkout, cancel the order | 200 or 201 | 200 or 201 | 200 or 201 |
| Session renewal | 200 | **500** | 200 |
| Password sign-in with a wrong password | 401 | **500** | 401 |

The first six took as long as before. The last two count their attempts in Redis, and they fail before they look at the cookie or the password. For a password that is the safe choice when the count is missing. But the browser takes a failed session renewal for a sign-out ([PERF-08](FINDINGS_REGISTER.md#perf-08)), so signed-in users look signed out after their next full page load. The worker reconnected by itself and ran the next scheduled tasks on time.

### Memory and growth

Measured directly before and after the 20-minute [soak](LOAD_TEST_RESULTS.md#soak), with shop traffic, two worker processes and Beat:

| Measure | Before | After |
| --- | ---: | ---: |
| Data in memory | 2.32 MB | 2.46 MB |
| Most data since Redis started | 2.82 MB | 2.83 MB |
| Memory of the process | 9.7 MB | 9.7 MB |
| Keys for broker, cache and results | 3, 1 and 676 | 5, 1 and 727 |
| Size of the results | 218 kB | 235 kB |
| Commands since the start | 33,352 | 39,999 |
| Hits and misses since the start | 7,514 and 2,730 | 8,313 and 4,071 |
| Expired and evicted keys | 1 and 0 | 1 and 0 |
| Clients connected, and connections refused | 1 and 0 | 20 and 0 |

- **Load.** Redis answered 5.4 commands per second, a fifth of them for the audit's own queue samples. The slowest kind of command takes 0.06 ms on average.
- **Growth.** Only the results grow. Each finished task leaves one key of about 320 bytes for a day. **Estimate**: the fixed schedules add up to about 3,500 keys or 1.1 MB, and then expiry balances them.
- **Hits and misses** say nothing about a cache here, because almost nothing is cached. Redis counts a look at an empty queue as a miss, and 1,275 of the 1,341 new ones are the audit's own samples.

`maxmemory` is not set and the policy is `noeviction`. That is right for a broker, because evicting a queued task would lose it. A production Redis needs a memory alert instead of an eviction policy.

## Celery

### What runs

| Task | Interval | Work |
| --- | --- | --- |
| Expire unpaid orders | 60 s | up to 100 orders per run |
| Dispatch due reports | 60 s | one task per report |
| Dispatch image jobs | 60 s, when enabled | up to two jobs per run |
| Retry security notices | 300 s | mail |
| Health snapshot | 5 min | one row |
| Log cleanup | 24 h | deletes old request, error, health and audit rows |
| Financial audit | daily, when installed | full reconciliation |

All of them share one queue with the reports themselves, image variants, AI diagnoses and manual financial audits. Notifications and sign-in mail do not use the queue. The [staging](../../backend/compose.staging.yaml) and [production](../../backend/compose.production.yaml) files start the worker without `--concurrency`, so Celery uses one process per visible CPU. A server with two CPUs therefore has the same two processes as this benchmark.

### Bursts of short tasks

500 tasks that do nothing were sent to the worker on M within 1.8 seconds:

| Measure | Value |
| --- | ---: |
| Longest queue | 474 tasks |
| Finished after | 31.8 s |
| Throughput of two processes | 15.7 tasks per second |
| Wait, median and maximum | 14.2 s and 29.9 s |
| Wait of one task sent after the backlog | 5 ms |

The backlog drains at a steady pace and leaves nothing behind. An empty task occupies a process for about 130 ms on this host, because delivery, two task log writes and the stored result cost more than the task. The fixed schedules send about two tasks per minute, so there is far more capacity for short tasks than they need.

### Long tasks beside short ones

While reports ran, one short task was sent every second:

| Long tasks | Time per report | Wait of a short task, median and maximum |
| --- | ---: | ---: |
| One orders report on L, 100,143 rows | 14.8 s | 6 ms and 14 ms |
| Two payments reports on M, 10,780 rows each | 24.6 s | 13.1 s and 24.5 s |
| Two payments reports on L | not finished after 587 s | none of the waiting tasks started |

One free process is enough to keep short tasks on time. As soon as every process runs a report, everything behind it waits: expiry of unpaid orders, image variants, security notices, health snapshots and further reports. Two details make this more likely:

- One schedule [creates a report for each selected type](../../backend/apps/analytics/tasks.py), up to seven, and sends them all at once. A single monthly schedule can fill both processes.
- A report that reaches the [30-minute task limit](../../backend/config/settings/base.py) is killed and stays in the state `processing`. The dispatcher starts it again after 35 minutes and does not count the attempts. A report that needs more than 30 minutes would therefore block a process again and again. This follows from the code and is **not verified** by a run of that length.

When the audit stopped the worker, the statement of one report was still running in PostgreSQL and had to be cancelled there.

### Reservation expiry

250 unpaid orders on M expired in three runs: 100 orders in 3.8 s, 100 in 4.8 s and 50 in 1.9 s, or 40 to 50 ms per order. A run handles at most 100 orders and starts every minute, so the task keeps up with 100 abandoned checkouts per minute. It waits like every other task when reports occupy the worker, and the stock of those orders stays reserved until then.

### Worker memory

| Moment | In use | Peak |
| --- | ---: | ---: |
| Idle, with two processes | 237 MB | 251 MB |
| After 500 short tasks | 238 MB | 250 MB |
| After two payments reports on M | 360 MB | 461 MB |
| After one orders report on L | 374 MB | 748 MB |

Short tasks do not leak memory. A process keeps most of what its largest report needed, because [reports are built in memory](BACKEND_AUDIT.md#exports-are-built-in-memory). Celery can replace a process after a task that exceeded a limit ([`worker_max_memory_per_child`](https://docs.celeryq.dev/en/stable/userguide/configuration.html)), and the repository does not set one.

### Failures and retries

Read from the code. No failure was provoked, so this is **not verified** by a run.

| Task | After a failure |
| --- | --- |
| Reports | A database or file error is retried up to three times, after 1, 2 and 4 minutes. Any other error marks the report as failed at once. |
| Image variants | Up to three attempts after a storage error, 2 and 4 minutes apart. An unreadable picture fails at once. If the worker process dies, the queue delivers the task again. |
| Financial audits | Up to three retries after a database error, with growing pauses |
| AI diagnosis | No retry, 55-second limit |
| Expiry, dispatchers, snapshots, notices, cleanup | No retry of their own. The next scheduled run picks up what is left. |

All other tasks are confirmed when they start. If a worker process dies while it runs one, the task is not repeated, and the schedule or the lease of the report has to bring it back.

### Schedule accuracy

Beat and two worker processes ran beside the 20-minute [soak](LOAD_TEST_RESULTS.md#soak):

| Task | Runs | Between two starts, median and maximum | Execution, median and maximum |
| --- | ---: | ---: | ---: |
| Dispatch due reports, every 60 s | 20 | 60.06 s and 60.13 s | 148 ms and 311 ms |
| Expire unpaid orders, every 60 s | 20 | 60.08 s and 60.18 s | 165 ms and 338 ms |
| Retry security notices, every 300 s | 4 | 300.00 s and 300.01 s | 125 ms and 211 ms |
| Health snapshot, every 300 s | 4 | 300.09 s and 300.12 s | 1,325 ms and 1,354 ms |

No run was missed, late or unsuccessful, and the queue was empty in every sample. The 48 runs kept a worker process busy for 13 of the 2,400 seconds that two processes had, which is 0.5 percent.

## The task log never shrinks

Every task writes a start and an end to [`CeleryTaskLog`](../../backend/apps/observability/signals.py). The [cleanup](../../backend/apps/observability/services.py) deletes old request logs, resolved errors, health snapshots and audit rows, but not this table. The schedules above alone add about 3,500 rows per day, or 1.3 million per year, and 1,440 more per day with image optimization.

**Measured** with 100,800 rows copied from the 48 runs above: 645 bytes per row, 191 of them in the table and 454 in its indexes. The schedules alone therefore add 2.2 MB per day, or about 0.8 GB per year (**estimate**, 365 days at this rate).

The cleanup itself needs attention as well. Django loads the rows before it deletes them, so its memory grows with the backlog. **Measured** on a copy of L: deleting 251,552 request log rows took 27.5 seconds and 386 MiB of extra memory. Daily runs keep that small, but the first run after a pause or on a busy platform does not. Deleting in batches avoids it.

## Proposed corrections

| Finding | Correction | Priority |
| --- | --- | --- |
| [PERF-13](FINDINGS_REGISTER.md#perf-13) Reports block the queue | Make the reports fast first (PERF-01 to PERF-03). Limit the attempts of a report that was killed. Add a second queue only if short tasks still wait afterwards. | P2 |
| [PERF-17](FINDINGS_REGISTER.md#perf-17) The task log never shrinks | Retention with batched deletes | P2 |

Redis needs no change. A cache is not proposed, because every slow request has a cheaper correction that keeps its data current.
