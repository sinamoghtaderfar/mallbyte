# Architecture assessment

Checked in the source at `4cd0cfdc` on 25 December 2026 and compared with the measurements of this audit. It adds a measured view to the [current architecture](../architecture/CURRENT.md) and the [architecture findings](../architecture/FINDINGS_REGISTER.md), and changes neither.

## Result

- The modular monolith is a good fit. No measured bottleneck asks for microservices, another broker, a read replica or sharding. Every slow request and page found here has a correction inside one Django app or the web client.
- The performance problems with an architectural side are about **shared capacity**: one administrator's reports can fill all three web workers, two long exports can block the only task queue, and no layer ends a database statement that nobody waits for any more.
- The import cycles and the unfinished service layer slow development down, not requests. They stay on the architecture roadmap and do not belong in the performance phase.

## Where the pressure is

```mermaid
flowchart LR
  B[Browser<br/>gives up after 15 s] --> G[nginx gateway<br/>65 s, no compression]
  G --> W[Gunicorn<br/>3 synchronous workers, 60 s]
  W --> P[(PostgreSQL<br/>no statement limit, JIT on)]
  W -- throttles only --> R[(Redis)]
  W -- tasks --> R
  S[Celery Beat<br/>one instance] --> R
  R -- one queue --> C[Celery worker<br/>2 processes measured]
  C --> P
  BI[BI extraction<br/>planned, not built] -.-> P
  classDef hot fill:#fde2d5,stroke:#c2410c,color:#1f2937
  class W,P hot
```

The two marked components limit the platform today: three web workers that a slow report can occupy, and a database that spends most report time compiling statements.

## Classification

The classes are those of the audit brief. "Measured" links lead to the evidence.

### Findings of the architecture register

| Item | Class | Assessment |
| --- | --- | --- |
| ARCH-001 No real payment provider | Future commercial requirement | The mock gateway and its production safeguards are intentional. Provider latency inside checkout or capture cannot be measured before a provider exists. |
| ARCH-004 Request-wide transaction and user lock | Accepted architectural decision | [Measured](BACKEND_AUDIT.md#one-user-several-requests): it serializes one user's writes as [ADR-0003](../architecture/adr/0003-request-scoped-transaction.md) intends and does not slow down other users, except in checkout (topic 3 below). Keep it. |
| ARCH-005 Service layer incomplete | Structural debt without measured performance impact | Checkout, cancellation and returns still start in serializers, models and views. Moving them would not make a request faster. |
| ARCH-006 Import cycles | Structural debt without measured performance impact | 19 pairs of apps import each other. A [test](../../backend/config/tests/test_module_dependencies.py) keeps the 20 known violations from growing. |
| ARCH-007 Implicit state machines | Structural debt without measured performance impact | Payments, shipments and returns check their transitions. Orders and seller fulfilments do not yet. |
| ARCH-009 Request log in the primary database | Accepted architectural decision | [Measured](DATABASE_AUDIT.md#indexes-and-writes): 1.5 to 2 ms and 0.6 to 0.7 kB per request. This confirms the Phase 5 result at a larger size. Retention covers it. |
| ARCH-010 One Celery queue | Confirmed performance bottleneck | [Measured](REDIS_CELERY_AUDIT.md#long-tasks-beside-short-ones): short tasks alone never fill the queue. Two long reports block it completely, for 13 seconds at the median on M and for more than nine minutes on L. Make the reports fast first. Split the queue only if short tasks still wait afterwards. |
| ARCH-012 Pending email verification in Redis | Accepted architectural decision | One key per pending verification, expiring after an hour. |
| ARCH-013 Demo tooling in production apps | Structural debt without measured performance impact | It is never imported by a request. |

ARCH-002, 003, 008, 011, 014 and 015 are fixed on `main`. The audit found no regression in them.

### The 14 assessment topics

The topics come from the documentation in [PR #42](https://github.com/sinamoghtaderfar/mallbyte/pull/42), which is not merged.

| # | Topic | Class | Result |
| --- | --- | --- | --- |
| 1 | Financial report snapshots | Confirmed correctness risk | A report reads several times at READ COMMITTED, so a concurrent posting can fall between two reads. Long reports widen that window: 45 to 95 seconds on L today, 2 to 14 seconds without JIT. The correction stays blocked until PR #36 is merged. |
| 2 | PostgreSQL access paths | Confirmed performance bottleneck | [Database audit](DATABASE_AUDIT.md). The causes are compilation, repeated work and row-by-row text folding, not missing indexes. |
| 3 | Request-wide locks | Accepted architectural decision, with one confirmed correctness risk | See ARCH-004. The risk is in checkout, which takes the seller's account row exclusively as well. Nobody can buy from a shop while its owner waits for a long page, and two sellers who buy from each other at the same moment run into a deadlock ([PERF-11](FINDINGS_REGISTER.md#perf-11)). |
| 4 | Dependency exceptions | Structural debt without measured performance impact | See ARCH-006 |
| 5 | Worker topology | Confirmed performance bottleneck | See ARCH-010 |
| 6 | Request instrumentation | Accepted architectural decision | See ARCH-009. One gap: the [task log](REDIS_CELERY_AUDIT.md#the-task-log-never-shrinks) has no retention. |
| 7 | Public raster processing | Accepted architectural decision | [Measured](MEDIA_AUDIT.md): variants are encoded in the worker, 0.3 to 5.1 seconds per picture, so uploads do not wait for them. PR #38 adds a full decode to the upload itself, 20 ms to 2.4 s, which is the price of a security correction. |
| 8 | Throttles across upload routes | Confirmed correctness risk | Only [return evidence](../../backend/apps/returns/customer_workflows.py) has an upload limit. Product, brand, seller and support uploads have none. See the [media audit](MEDIA_AUDIT.md#limits). |
| 9 | Product image count | Confirmed correctness risk | [ProductSerializer](../../backend/apps/products/serializers.py) checks each image but not how many there are. |
| 10 | Checkout without a replay key | Confirmed correctness risk | The API accepts an idempotency key, and the storefront never sends one. After a lost answer a customer cannot tell whether the order exists. A slow checkout makes that more likely. |
| 11 | Payment provider port | Future commercial requirement | [ADR-0103](../architecture/adr/0103-payment-gateway-port.md) is still a proposal. |
| 12 | Capture bridge rejects a real capture | Confirmed correctness risk | [gateway_bridge.py](../../backend/apps/settlements/gateway_bridge.py) answers 409 and keeps no record of the rejected event. It needs an owner's decision before a provider is connected. |
| 13 | Load, stress, spike and soak behaviour | Measured | [Load tests](LOAD_TEST_RESULTS.md) |
| 14 | Recovery rehearsal | Measured for the database, not verified for files | [Restore times](DATABASE_AUDIT.md#consistent-extraction-and-recovery). Restoring media files together with the database was not rehearsed. |

## Ownership and dependencies

- **Money has clear owners.** Payments own captures, returns own refund requests, and settlements own allocations, confirmed refunds and the ledger. Analytics only reads them.
- **One rule has one home.** The refund evidence rules live in [refund_evidence.py](../../backend/apps/settlements/refund_evidence.py), and five modules call them. That is the right boundary for correctness. The cost problem is that every caller repeats the work, so the correction belongs in the callers' request scope, not in a copy of the rules.
- **Transactions.** Bearer requests commit as a whole, side effects run after commit, and mail is sent outside the transaction. The weak spot is duration: a report keeps its transaction and its reader's row lock open for as long as it runs.

## Caching

The application caches no response, permission or financial figure. Redis holds throttle counters, pending verifications, one 30-second media metric and Celery data. None of the slow requests should be fixed with a cache first, because each has a cheaper correction that keeps figures current. A cache for the public catalog can be considered when the corrected listing is still too slow, with a key per language and an invalidation on every product, stock and price change.

## Readiness for BI

| Question | Answer | Evidence |
| --- | --- | --- |
| Can one consistent cut be extracted within the planned limits? | Yes at 100,000 orders. 13 tables took 9.9 s of the planned 120 s, and the slowest took 2.7 s of 30 s. | **Measured, main** |
| Does the extraction disturb the shop? | Yes, for the 9 to 14 seconds it runs. Requests took about 1.7 times as long on this host, because both need the CPU. None failed and none waited for a lock. Extract at a quiet hour. | **Measured, main**, beside three VUs that browsed L, JIT off |
| Can reporting views reuse the refund evidence rules? | Yes, if the reporting role runs without JIT. One classification takes 1.2 to 1.5 s without it, and up to 22 s with it, close to the planned 30 s statement limit. | **Measured, main** |
| Is a replica or an analytical database needed? | No measured need. The [BI plan](../../business-intelligence/docs/architecture/TRD.md) names the triggers, and none has occurred. | **Measured, main** |
| Does the extraction need more connections? | One, and the plan allows no second. Traffic, two Celery processes and Beat used at most 6 of 100. | **Measured, main** |
| What would a reporting schema cost the shop? | Ordinary views store nothing and slow down no write. They cost database time whenever someone reads them, so read them once per extraction and not from an open report page. A migration that drops a column [fails while a view uses it](https://www.postgresql.org/docs/16/sql-altertable.html), so the views become part of the release procedure. Materialized views add storage and a refresh, and no measurement asks for them yet. | **Estimate**. No view exists. |
| How fresh can the data be? | A manual or daily extraction fits easily. More frequent cuts are possible and have not been needed. | **Estimate** |
| Do large exports compete with the shop? | Yes, inside the web workers. BI should read through its own connection, not through the CSV exports. | [Measured](BACKEND_AUDIT.md#exports-are-built-in-memory) |

**Before BI work depends on these figures**

1. PR #36 is merged, because it corrects which seller a refund belongs to.
2. Financial snapshot consistency is implemented and tested after that. It stays a separate correctness task.
3. The JIT correction is in place for the application and planned for the reporting role.
4. The refund evidence gate and the financial reconciliation keep their own certification. Fast reports prove nothing about correct ones.

The complete gate, with the performance steps it needs, is part of the [roadmap](OPTIMIZATION_ROADMAP.md#when-the-phase-is-complete). P2 and P3 items do not block Power BI.
