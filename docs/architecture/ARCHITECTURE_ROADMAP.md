# Architecture roadmap (proposed)

> **Status: proposed.** Sequenced work packages for [ARCHITECTURE_TO_BE.md](ARCHITECTURE_TO_BE.md). Complexity uses the scale in [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md): S up to 2 days, M 3 to 10 days, L more than 10 days (estimates for one engineer familiar with the code). Each package ships as its own reviewed change with tests and documentation.

## Next assessment

**Carried out.** The audit of 25 December 2026 ([#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43)) measured most of these questions, and the drafts [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) to [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) implement corrections. The table below keeps its text of 24 December 2026. This is where each item stands on 1 January 2027:

| Item | Result |
| --- | --- |
| Financial report snapshots | **Open.** Waits for [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36): [mandatory before Power BI](../ROADMAP.md#mandatory-before-power-bi) |
| PostgreSQL access paths | Measured and corrected: [PERF-04](../performance/STATUS.md#perf-04), [PERF-05](../performance/STATUS.md#perf-05), [PERF-16](../performance/STATUS.md#perf-16) |
| Request-wide locks | Kept. Checkout and money operations hold seller accounts shared: [PERF-11](../performance/STATUS.md#perf-11) |
| Dependency exceptions | Unchanged: 20 known exceptions |
| Local worker topology | Measured. One queue is kept until PERF-02 and PERF-03 are done: [PERF-13](../performance/STATUS.md#perf-13) |
| Request instrumentation | Measured. Cleanup of the task log is built and off: [PERF-17](../performance/STATUS.md#perf-17). Request logging is unchanged |
| Public raster processing | [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38), awaiting merge: [file uploads](../security/FILE_UPLOADS.md) |
| Throttle configuration | Session renewal has its own limits ([#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46)). Upload limits are built and off ([#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65), [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71)) |
| Product image writes | At most 12 pictures per product, off together with the upload limits ([#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65)) |
| Checkout caller | **Open and optional.** The browser still sends no replay key |
| Provider port | **Deferred** on purpose (ARCH-001) |
| Capture bridge | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) stores every receipt and marks what needs a review. The review itself is manual |
| Smoke profile | Local load and endurance measured once. Nothing was measured on a staging system |
| Recovery procedure | Backup and restore timed once on synthetic data. Recovery objectives are **undecided** |


**PLANNED** for a measured Performance and Architecture Audit, based on [main at 4cd0cfdc](TRD.md). These are questions and validation proposals. A risk does not establish an incident. The delivery history below retains the original package IDs, estimates and scope. Use [the current controls](TRD.md#trd-perf-001) when interpreting older observations.

Use synthetic data and isolated services. Record revision, configuration, workload distribution, correctness checks and uncertainty before comparing results. The approval column identifies the decision that requires the owner. An assessment authorizes no release, external traffic or change to shared systems.

| Item and source evidence | Current status and risk | Dependency and proposed validation | Owner approval |
| --- | --- | --- | --- |
| [Financial report snapshots](../../backend/apps/analytics/financial_reporting.py) use several reads | PLANNED · READ COMMITTED permits different cuts during concurrent posting | **Only after [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) merges.** Rebaseline attribution, then interleave controlled postings with reports and compare currency totals, counts and diagnostics against one consistent cut. | Yes for isolation or reporting contract changes |
| [PostgreSQL access paths](DATABASE_ARCHITECTURE.md) include conditional search indexes | PLANNED · selectivity and write costs vary with data | Populate representative catalogs and order histories. Inspect actual indexes, plans, buffers and write cost before proposing changes. | Yes for schema or extension changes |
| [Request-wide locks](adr/0003-request-scoped-transaction.md) still serialize same-user writes | PLANNED · long transactions may delay other actions | Compare same and different users, reads and writes. Measure connection occupancy, lock waits and revocation ordering. | Yes for changing the security boundary |
| [Dependency exceptions](../../backend/config/tests/test_module_dependencies.py) include cross-layer imports | PLANNED · cycles complicate isolated changes | Refresh the import graph including local imports. Trace an affected workflow and validate any proposed split against boundary tests. | Yes for ownership changes |
| [Local worker topology](../../compose.yaml) shares worker capacity | PLANNED · reports and media may delay expiry or security mail | Verify effective routing first. Mix task types on isolated queues and measure wait, retries and age of the oldest job. | Yes for queue topology and resource allocation |
| [Request instrumentation](../../backend/apps/observability/middleware.py) generates operational records | PLANNED · storage writes may dominate short requests | Measure rows, bytes and latency by path on a disposable workload. Separate essential evidence from optional telemetry. | Yes for sampling or retention changes |
| [Public raster processing](../../backend/apps/mediaopt/policy.py) bounds size and dimensions | PENDING PR [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) · PNG decoding and re-encoding may remain costly | Pin the candidate revision. Use bounded synthetic examples and measure time and peak memory per pass for public and private paths separately. | Yes for format restrictions and resource budgets |
| [Throttle configuration](../../backend/config/settings/base.py) contains targeted limits | UNDECIDED · effective protection across upload routes needs confirmation | Map application and ingress controls by actor. Test small controlled bursts, proxy attribution and client recovery. | Yes for quotas or rate changes |
| [Product image writes](../../backend/apps/products/serializers.py) include a list and a separate resource | UNDECIDED · per-file checks alone cannot bound the collection | Agree a gallery policy first. Compare nested and individual uploads, replacement and concurrent additions. | Yes for count limits and handling existing galleries |
| [Checkout caller](../../frontend/src/features/orders/api.ts) omits the optional replay key | PLANNED · an ambiguous response is harder to recover | Define the lifetime of one intent. Exercise a lost response, repeat click, changed address and fresh basket against the keyed API. | Yes for retry semantics |
| [Provider port](adr/0103-payment-gateway-port.md) remains proposed | UNDECIDED · mock and signed evidence alone cannot collect funds | Select provider and commercial controls first. Require sandbox proof of authentication, reconciliation, duplicate handling and reversal. | Yes before provider or contract work |
| [Capture bridge](../../backend/apps/settlements/gateway_bridge.py) can reject an external fact | UNDECIDED · late capture or a conflicting reference may need intervention | Define exception ownership. Rehearse expiry, lost acknowledgement and mismatched amounts without transferring funds. Trace investigation and authorized resolution. | Yes for remediation or compensation policy |
| [Existing smoke profile](../../backend/docs/LOAD_AND_LAUNCH.md) covers public reads | PLANNED · peak demand and endurance remain unknown | Agree traffic mix and stop criteria. Separate baseline load, stress, spike and soak runs. Track tail latency, errors, saturation and recovery. | Yes for environment, cost and targets |
| [Recovery procedure](../../backend/docs/STAGING_AND_RECOVERY.md) covers backups and restore | PLANNED · representative restoration time and loss tolerance remain unknown | Restore realistic synthetic volumes into isolated services. Check file references, ledger control totals, outstanding jobs and one Beat. Record elapsed time and data gap. | Yes for rehearsal resources and recovery objectives |

## Delivery status (after the final remediation)

| Items | Status |
| --- | --- |
| A1, A3 | Intentionally deferred (ARCH-001; mock gateway kept) |
| A2 | Done in Phase 4, inside `Payment.mark_success` rather than a separate `capture_payment` service |
| A4 | Partly done in Phase 4: protected catalog deletes return 409 and change nothing; retire-instead-of-delete is not implemented |
| A5 | Done in Phase 4 for `StockMovement.product` and `StockTransfer.product` (`inventory.0006`) |
| B1 | Done: global exception handler; existing bodies kept, so no frontend change was needed (`getApiErrorMessage` already reads `detail` and `non_field_errors`) |
| B2 | Partly done: seller preparation and staff processing are application services; checkout, cancel order and start payment not moved |
| B3 | Partly done: model transition checks for payment, shipment and return request (see [limits](CURRENT.md#commerce-and-model-boundaries)); order and seller fulfilment open |
| B4 | Investigated: unreachable states retained without inbound transitions; removal or implementation needs a product decision and a data check |
| B5 | Done: report dispatcher installed by `initialize_platform` (Phase 4); registry and `verify_platform_runtime schedules` (final remediation) |
| B6 | Done: ADR-0003 accepted; SMTP outside request transactions for the three named mail paths; same-user concurrency measured in Phase 5 (staging load tests are D1) |
| C1 | Done: dependency-rule test with a shrinking allow-list |
| C2 | Not started |
| C3 | Done: explicit task names; no queue split (no measured need) |
| C4 | Partly done: [analytics service package](../../backend/apps/analytics/services/) split by report family; demo tooling not moved |
| C5 | Done for guards; one-way feature type imports not done |
| C6 | Done (Phase 4 skills, Phase 6 `backend/README.md`; ARCH-012 accepted) |
| D1, D2 | Partly done: Phase 5 in-process micro-benchmarks and the local load tests of [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43); staging load tests not run |

Security items outside the roadmap (final remediation): OTP codes stored as keyed hashes, host runner and LLM egress reviewed and fixed, SEC-003 resolved. See [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md#final-remediation-status).

## Phase A: launch blockers and data safety (P0 to P1)

A1 and A3 (ARCH-001, real payment-provider integration) are **intentionally deferred**: Mallbyte is a laboratory project and the mock payment gateway is the intended architecture; keep it and its production safeguards. The other Phase A packages fix defects that exist in every environment. Phase 4 status per finding is in [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md#phase-4-remediation-status).

| WP | Work package | Findings | Depends on | Complexity | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| A1 | Decide payment provider and integration model; accept ADR-0103 | ARCH-001 | Business decision | S | ADR accepted with provider, callback model and settings |
| A2 | `capture_payment` service used by mock view, demo gateway and signed bridge; event and after-commit notification inside it | ARCH-002 | none | S | One `payment_success` event and one notification per capture on all three paths; none on replay |
| A3 | Payment gateway port, production adapter, provider selection in `PaymentCreateSerializer`, capture setting decoupled from the ledger flag, `.env.production.example` and deployment docs updated, release gate added | ARCH-001 | A1, A2 | L | Staging with production settings completes checkout and payment end to end; mock is impossible with `DEBUG=False` (test) |
| A4 | Retire-instead-of-delete for categories and products with history; 409 for protected deletes | ARCH-003 | none | M | Protected delete returns 409 and changes nothing; movement count unchanged (test) |
| A5 | Original proposal covered movement and stock. Delivered `PROTECT` on movement and transfer. `Stock.product` still cascades. | ARCH-003 | A4 | S | `makemigrations --check` clean; migration reversible; tests from A4 pass |

## Phase B: consistency of the backend (P2)

| WP | Work package | Findings | Depends on | Complexity | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| B1 | Global DRF exception handler and error envelope; frontend error helper updated in the same change | ARCH-015 | none | M | No 500 for Django `ValidationError` or `ProtectedError` (tests); `spectacular --validate --fail-on-warn` passes |
| B2 | Application services for checkout, cancel order, start payment, seller preparation, staff processing | ARCH-005 | A2 | L | No `transaction.atomic` in those views or serializers; existing integrity tests unchanged and green |
| B3 | Transition tables for order, fulfilment, payment, shipment, return; status writes go through them | ARCH-007 | B2 | M | Transition test per aggregate; status write outside the table fails a test |
| B4 | Decide and implement or remove unreachable return and shipment states and unsupported resolutions | ARCH-007 | B3, product decision | M | Every declared state reachable by a tested path or removed by migration |
| B5 | Owner installers run at initialization including the analytics dispatcher. The `schedules` runtime probe reads the registry | ARCH-008 | none | S | Fresh database plus `initialize_platform` yields every enabled job exactly once (test) |
| B6 | Record ADR-0003; move SMTP out of request transactions; measure same-user concurrency under load | ARCH-004 | Phase 4 input | M | No network I/O inside a request transaction (test); load-test numbers recorded |

## Phase C: boundaries and maintainability (P2 to P3)

| WP | Work package | Findings | Depends on | Complexity | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| C1 | Dependency-rule test (standard-library AST) with a shrinking allow-list | ARCH-006 | none | S | Test fails on a new forbidden import; allow-list checked in |
| C2 | Move seller lifecycle and offboarding orchestration out of `accounts`; super-admin aggregation out of `rbac`; storage class to `apps/common` with a re-export for migrations | ARCH-006 | B2, C1 | L | `accounts` and `rbac` have no module-level commerce imports; allow-list shrinks accordingly |
| C3 | Explicit `name=` on every Celery task; queue split only if measured | ARCH-010 | none | S | Test asserts explicit names |
| C4 | Split `analytics/services.py` by report family; move demo tooling into an optional app | ARCH-013 | C1 | M | Production `INSTALLED_APPS` excludes demo tooling; module sizes within agreed threshold |
| C5 | Frontend: guards derived from one admin area declaration; one-way type imports between features | ARCH-014 | none | S | Test fails when an admin route lacks a guard |
| C6 | Documentation fixes: skills permission-cache text, `backend/README.md` structure, email verification rule (ARCH-012 accepted as an intentional decision: pending verifications stay in Redis, documented as an exception in the database skill) | ARCH-011, ARCH-012 | none | S | Documents match code |

## Phase D: measure before scaling (P3)

| WP | Work package | Findings | Depends on | Complexity | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| D1 | Run the existing load tests against staging; record p95 latency, database writes per request, same-user parallel request latency | ARCH-004, ARCH-009, R-03 | staging | M | Results recorded under `backend/docs/` with date and environment |
| D2 | Act on D1: sample request logging or ship logs to stdout; reconsider request transaction scope | ARCH-004, ARCH-009 | D1 | M | Measured improvement recorded |

## Dependency graph

<!-- diagram: roadmap-dependencies.mmd -->
```mermaid
%% PROPOSED roadmap work-package dependencies (TO-BE). Not implemented.
flowchart LR
    A1["A1 provider decision"] --> A3["A3 gateway port and adapter"]
    A2["A2 capture_payment service"] --> A3
    A4["A4 retire instead of delete"] --> A5["A5 PROTECT migration"]
    A2 --> B2["B2 application services"]
    B2 --> B3["B3 transition tables"] --> B4["B4 resolve dead states"]
    C1["C1 dependency-rule test"] --> C2["C2 move orchestration out of identity"]
    B2 --> C2
    C1 --> C4["C4 split analytics, demo app"]
    D1["D1 load measurements"] --> D2["D2 act on measurements"]
    B6["B6 request transaction review"] -.-> D2
```

_Source: [diagrams/roadmap-dependencies.mmd](diagrams/roadmap-dependencies.mmd)_

## Regression safety net

Each package runs the narrowest relevant checks from `.claude/skills/mallbyte-testing/SKILL.md`, plus `python manage.py makemigrations --check --dry-run` and `python manage.py spectacular --validate --fail-on-warn` for backend changes. The full CI gate ([docs/ci-gate.md](../ci-gate.md)) runs on every pull request.
