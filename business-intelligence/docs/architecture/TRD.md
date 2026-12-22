# Technical requirements · From operational evidence to a Desktop model

**Scope** — Proposed architecture for [Product requirements](../product/PRD.md). No technical requirement below is a claim about a deployed BI environment. [Dimensional model](DATA_MODEL.md) owns the fact contracts, [Source dictionary](../data-engineering/DATA_DICTIONARY.md) the physical source fields, [Data lineage](DATA_LINEAGE.md) the transformations and [KPI catalog](../power-bi/KPI_DEFINITIONS.md) the published meaning. See [Index and traceability](../../README.md) for implementation gates.

[Baseline](#existing-system) · [Architecture](#target-architecture) · [Requirements](#technical-requirements) · [Evidence](#refund-evidence-gate) · [Processing](#processing-contract) · [Batch](#batch-contract) · [Security](#access-and-connectivity) · [Release](#verification-and-recovery) · [Decisions](#decision-records)

## Existing system

- Django and DRF own transactional writes and authorization. The [root stack](../../../compose.yaml) uses PostgreSQL 16, Redis 7, a migration service, web, Celery worker, Beat and Next.js. The data network has no published database port in this stack. [Production Compose](../../../backend/compose.production.yaml) and [environment guidance](../../../docs/ports-and-environments.md) describe different host and service boundaries. The user's Linux installation must be identified separately.
- [Checkout](../../../backend/apps/orders/serializers.py) reserves a single active location per line and conditionally builds allocations. [Capture](../../../backend/apps/payments/models.py) updates order and stock transactionally. [Settlement services](../../../backend/apps/settlements/services.py) record evidence and signed ledger amounts. The [base configuration](../../../backend/config/settings/base.py) defaults `SETTLEMENTS_LEDGER_ENABLED` to false. Check its effective value and historical coverage independently. The [production settings](../../../backend/config/settings/production.py) disable direct mock success. Provider choices alone do not prove external payment support.
- [Financial reporting](../../../backend/apps/analytics/financial_reporting.py) builds series and provider breakdowns on the same window as the cash-flow service. [Scheduled report jobs](../../../backend/apps/analytics/tasks.py) operate on generated report rows. [Financial audits](../../../backend/apps/settlements/monitoring.py) evaluate reconciliation findings independently. Neither scheduler is an existing Power BI refresh service.
- [Django access checks](../../../backend/apps/analytics/permissions.py) and [seller scope](../../../backend/apps/analytics/seller_views.py) apply to application requests. A SQL connection bypasses those checks. The reporting boundary must provide its own enforcement.

## Target architecture

```mermaid
flowchart LR
  subgraph Existing
    UI[Next.js] --> API[Django and DRF]
    API --> DB[(Operational PostgreSQL)]
    API --> Q[Redis]
    Q --> W[Celery worker]
    W --> DB
    DB --> A[Django analytics and audit controls]
  end
  subgraph Proposed
    V[Restricted reporting views] --> B[Versioned read-only batch]
    B --> M[Power Query]
    M --> S[Import semantic model]
    S --> D[Desktop report]
    B --> G[Quality and reconciliation gate]
    G --> R[Release decision]
    D --> R
  end
  DB -->|Committed reads| V
  A -->|Comparable totals| G
```

Use one extraction contract from isolated development through controlled publishing. Start with a synthetic source. Project and validate near PostgreSQL, then deliver an immutable version to Desktop. There is no write path from the model to orders, payments, stock or Django.

## Refund evidence gate

**Existing behavior.** [get_financial_cashflow](../../../backend/apps/analytics/financial.py) no longer branches on the flag. It counts each valid DD09 confirmation once on confirmed_at, including partials, and separately reports DD08 payments in `refunded` that have no DD09 as legacy full reversals on refunded_at. A DD09 row that fails the read-side checks in [refund_evidence.py](../../../backend/apps/settlements/refund_evidence.py) is never counted as a refund; its recorded amount appears only in the `invalid_*` fields. Each currency, daily and provider row (`metric_contract_version` 2) exposes `verified_refunded_amount`, `legacy_refunded_amount`, `invalid_refund_evidence_amount` and a `refund_evidence` class (`none`, `verified`, `legacy`, `mixed`, or `invalid`, which takes precedence). `refunded_payments_count` counts distinct payments within the row and is not additive across rows; `refund_events_count` is. All-time `data_quality` counts unconfirmed full reversals, refunded headers with partial valid confirmations, confirmations above the capture and invalid confirmations with a count per reason code. See [refund evidence reporting](../../../backend/docs/REFUND_EVIDENCE_REPORTING.md). This is a comparator, not evidence of completeness. The [demo fixture](../../../backend/apps/analytics/marketplace_demo/fixture.py) directly builds allocations, posts captures and calls [post_verified_refund](../../../backend/apps/settlements/services.py) without a ledger prerequisite. The partial can leave payment status `success`. Equal Django and model totals therefore prove parity only: they cannot show that every reversal was confirmed, or that confirmations kept being produced while the flag was off.

**Proposed mandatory checks before filtering a report.**

1. Freeze the source, effective flag, historical setting changes, provenance, scope, currency and cut. Inspect the complete payment lifecycle through that cut, including linked events outside the displayed interval. Require a known start or an independently validated opening history. A date slice with no confirmations proves nothing about coverage.
2. For every DD08 capture, independently inventory DD09 confirmations and DD11 components, DD10 line snapshots, expected DD12 postings and DD13/DD14 return evidence. Compare all [settlement alert controls](../../../backend/apps/settlements/views.py) and the confirmed event count at the same scope. Check even payments still marked successful. Trace orphans in both directions. Use independent fixture expectations or approved processor and finance controls to prove completeness. No evidence source means unknown coverage.
3. Require unique events, matched payment and return order, currency, dates, valid allocation ownership, positive amounts, component sums, approval limits, cumulative refund at most the capture and exact full-reversal state. Reconcile nonzero seller effects to the journal. Distinguish an open case from an actual refund. Separate verified open backlog and negative balances from missing evidence. K33–K35 block the batch. Classify each payment, then the whole proposed batch before choosing F03.

| Configuration and observed history | Django comparator | Certification decision |
| --- | --- | --- |
| On, complete confirmed evidence | DD09 amount on confirmed_at | Use each confirmation once. A matching fully refunded header corroborates the final event. Never add it. |
| On, no reversals expected | Empty DD09 | Zero only with positive coverage proof, complete snapshots and journal and no unexplained signals. |
| Off, no DD09, proven legacy-only or no known reversals | Full DD08 amount on refunded_at, reported as `legacy_refunded_amount` | Diagnostic parity only. Legacy headers cannot reconstruct partial amounts, component splits or timing. Hold full financial certification. |
| Off with any DD09, including partial or fully mirrored events | DD09 on confirmed_at; flag-off history may lack confirmations for later reversals | Report count, amount and timing differences by currency. Block even on equal totals. |
| On with a legacy-only full reversal, or either flag with confirmed and separate legacy-only histories | Verified and legacy amounts reported separately; `refund_evidence` is `legacy` or `mixed` | Incompatible or mixed. Block the whole financial batch. Never union modes or fall back payment by payment. |
| Unknown flag, missing history, contradictory state, missing allocations or posting gaps | Invalid DD09 rows are excluded from refunded amounts and reported as `invalid` with per-reason counts; other gaps may still match | Incomplete. Block, preserve reason counts and escalate to Finance. |

Keep parity and evidence results separately in the manifest. A failure prevents promotion of the financial candidate, including downstream seller, growth and cash measures. Retain the last accepted cut labeled with its age. Finance must resolve discrepancies upstream or approve a new independently complete scope, document exclusions, rebuild and rerun both gates. No report filter can clear a failed gate. [Boundary cases](../power-bi/KPI_DEFINITIONS.md#refund-evidence-tests) specify expected outcomes.

## Technical requirements

| ID | Proposed obligation | Evidence required before use |
| --- | --- | --- |
| BI-TR-01 | Restrict extraction to approved columns, a single source and a consistent cut. | A deliberately concurrent update appears wholly before or after a cut. |
| BI-TR-02 | Pin metric version, event time, timezone and currency. Record the flag and independently classify refund evidence. | Match Django on identical scope, then verify coverage, daily and provider totals at source precision. Both gates must pass. |
| BI-TR-03 | Enforce private connectivity and least privilege across SQL, files and any future sharing. | Tested denials, group review, revocation record and no exported personal data. |
| BI-TR-04 | Use dimensions with unique keys, explicit date roles and single-direction filters. | No ambiguous relationship path. Repeated lines cannot multiply a payment. |
| BI-TR-05 | Require evidence for each seller, refund, commission and payout posting. | Reconcile line splits, journal signs and owner changes using the controls in [Dimensional model](DATA_MODEL.md). |
| BI-TR-06 | Stage repeatable batches and publish only complete manifests. | Replay, schema failure and interruption leave the last approved model recoverable. |
| BI-TR-07 | Observe source load and preserve stock history from the first approved cut. | Record query plans and timings. No invented earlier observations or unsupported transfer totals. |
| BI-TR-08 | Validate the Desktop model and report before release. | Named measures, exact display tests, accessibility checks and signed release checklist. |
| BI-TR-09 | Require separate authority for history, new geographic groupings, automated refresh or external access. | Evidence of coverage, privacy approval, cost review and a tested denial path. |
| BI-TR-10 | Compute [settlement controls](../power-bi/KPI_DEFINITIONS.md#settlement-controls) on each snapshot, then record run health and alert ownership separately from the application's audits. | A failed BI run remains visible even when the last Django audit was clean. |

## Processing contract

### OLTP and reporting boundary

**Proposal.** Keep transactional tables unmodified. Reserve a logical `reporting` schema for reviewed, column-limited projections after separate database approval. Proposed contracts such as `reporting.v_capture_v1` and `reporting.v_stock_v1` expose one declared grain each. Use unambiguous aliases, explicit casts, scope-aware windows that preserve required lifecycle history and aggregate each child before joining to a parent. Never expose a broad view and rely on a Power Query column removal for privacy. Keep row-level financial controls in the restricted extraction layer.

| Option | Suitable use | Decision and cost |
| --- | --- | --- |
| Ordinary view | Thin current projections, low-frequency prototype | Start here after approval. Repeated joins still consume OLTP resources. |
| Materialized view | Repeated expensive, stable summaries with tolerated lag | Consider only after measuring. Separate refresh owner, grain-unique index where required, refresh timestamp and consistency checks. Independent refresh times can mix cuts. |
| Read replica | Sustained read contention with acceptable replication delay | Monitor replay lag and consistent cut. It still mirrors sensitive data and does not create historical snapshots. |
| Analytical database | Historical snapshots, long scans, overlapping refreshes or independent security/retention needs | Move when source latency or lock budgets fail under representative load, read windows cannot fit the cadence, or isolation/history requires it. Record the measured trigger and operating owner first. |

### Batch contract

**Proposed implementation.** A version-controlled Python command using Psycopg 3 would run next to the approved PostgreSQL endpoint. Use one connection and one [REPEATABLE READ](https://www.postgresql.org/docs/16/transaction-iso.html) READ ONLY transaction. Establish the snapshot at the first control query, record database UTC time and snapshot identity together and use that visibility for every view and control. The time is a label, never a substitute for snapshot isolation. Stream ordered projections via [COPY TO STDOUT](https://www.postgresql.org/docs/16/sql-copy.html) to the client. No server file privilege, parallel sessions or separate Desktop reads of mutable tables. Bound elapsed time and abort on contention. Close the transaction before file validation and Desktop work.

**Transport.** Use UTF-8 CSV with a header, comma delimiter, double-quoted text with doubled internal quotes, LF records, decimal point, ISO 8601 UTC timestamps and a reserved null marker `\N`. Reject marker collisions. Declare types and scale in a versioned schema. Parse with explicit locale and null handling. Use stable sort keys and preserve opaque keys as text. CSV is inspectable on synthetic data and requires no columnar writer. Never open untrusted CSV as a spreadsheet. Evaluate Parquet only when measured volume or type conversion costs justify it.

**Storage.** The developer's encrypted local root is outside Git and cloud sync, for example `%LOCALAPPDATA%/MallbyteBI/batches/`. Controlled runs use an approved encrypted volume with separate writer and reader permissions. Keep partial output in `staging/<batch_id>/`. After validation atomically rename on the same volume into `ready/<batch_id>/`. An access-controlled catalog binds the manifest digest and release decision to that ID. Transfer a complete pinned version to Windows over an authenticated private channel and verify it again. Checksums alone cannot authenticate a publisher.

| Required manifest group | Contract |
| --- | --- |
| Identity | New UUID batch_id, optional supersedes_id, schema_version, metric and policy versions, source revision, extractor revision, approved environment alias |
| Time | Snapshot identity, cut_at_utc, extraction start and finish in UTC, reporting zone and half-open event interval. Record full-history coverage separately. |
| Provenance | Synthetic or operational class, approved scenario revision or source approval ID, ownership check result, effective ledger flag, detected RefundMode and coverage reasons. Reject mixed or unknown. |
| Files | Allowlisted relative filename, grain, ordered schema reference, byte count, parsed row count, distinct keys, source count, rejects and SHA-256 per file. Reject duplicates, extra files and paths escaping the version. |
| Reconciliation | Per currency, provider where applicable and day, store expected and observed counts, decimal amounts as strings, deltas, alert counts, fan-out and journal results, Django parity, independent evidence decision and validation status. No raw keys or examples. |

**Replay and disposal.** Keep the committed manifest immutable. A failed read rolls back and invalidates the entire candidate. Reject partial files, schema changes, checksum failures and failed controls before import. Retry delivery using the same verified bytes and ID. A new database read gets a new ID, even for an identical period. Replace by grain, never append a replay. Compare canonical payload digests and control totals independently of run timestamps. Retain the last accepted version for rollback. Proposed local policy deletes rejected payloads within 24 hours and keeps at most two successful synthetic versions for up to seven days. Expire Desktop caches and copies too. If no eligible prior version remains, stop and rebuild. Before controlled use require named ownership, approved expiry for payloads, logs, manifests and backups, legal holds, deletion verification and an exception record.

**Repository responsibilities.** Under [BI](../../README.md), `sql/schemas/` defines reporting contracts, `sql/views/` projections, `sql/validation/` independent controls and `sql/permissions/` reviewed grants. The root ignore policy excludes SQL by default. Review tracking policy before adding future definitions. Reserve `tests/` for automated checks, `data/synthetic/` for reviewed, version-controlled synthetic scenario specifications in YAML or JSON and `power-bi/` for sanitized project definitions. A future extractor belongs in a dedicated component subdirectory. Keep generated CSV files, batch manifests, extraction results, private data, diagnostics and caches outside the checkout and out of Git. The [component ignore rules](../../.gitignore) provide a second safeguard.

### Cut, load and replay

1. **Extract.** Use a bounded read-only transaction with a consistent PostgreSQL snapshot for dependent projections on an approved source. Bind an extraction ID to environment, source revision, policy version, ledger setting, timezone, window and cut instant. Use one controlled reader for a multi-table cut. Independent Power Query requests against changing views cannot guarantee that property.
2. **Transform.** Prefer projection, allocation checks and typed aggregations in reviewed source queries. Preserve rejection counts and reason codes. Match facts to conformed dimensions before aggregation. Compute independent controls in the same snapshot. For Django parity use a frozen isolated source or a comparator proven to share the cut. Unrelated live HTTP responses cannot prove equivalence.
3. **Stage.** Write only to an authorized reporting destination. Use an immutable manifest containing batch ID, schema version, source cut, source counts, row counts, currency controls, checksums and status. Separate capture/refund event times from ingestion time. Never append two versions of the same business grain.
4. **Publish.** Validate all dependent outputs, then promote one version as a unit. Bind every Power Query query to that pinned version. A separate refresh log records start, outcome and completion. A failed candidate leaves the prior approved version in place. A later source correction creates a superseding version with an explanation.
5. **Increment later.** Start with full replacement for bounded datasets and append only genuine new stock observations. For mutable facts use a reliable modification mark plus a stable ID tie-break, a measured overlap for late arrivals and periodic full key comparison for deletes. Recompute child-affected parents and old periods. A source without a reliable change mark requires a rescan or approved change feed. Advance watermarks only after successful publication. An event timestamp alone loses backdated refunds and edits.

**Synthetic provenance.** The existing [seed_marketplace_demo](../../../backend/apps/analytics/management/commands/seed_marketplace_demo.py) is an optional future input only in a disposable, isolated development environment. Its checks include DEBUG base settings, demo or development designation and an explicit PostgreSQL database match. Require the ledger enabled separately. Prefer a deterministic small scenario with independent expected totals. Never seed a shared database.

Classify at source using environment approval and scenario membership. For the seeder, verify [DD30](../data-engineering/DATA_DICTIONARY.md#dd30--demo-provenance), fingerprint, owned model keys, related rows and reused profiles. A mock provider alone proves neither synthetic nor operational origin. The [fixture](../../../backend/apps/analytics/marketplace_demo/fixture.py) can update reused sellers. Require independently proven synthetic ownership of all dependencies or reject the batch. Missing expected provenance, unclassified overlap or cleanup in progress blocks release. Operational use requires a separate approved source with evidence excluding fixture contamination. Only the approved class, scenario reference and validation outcome leave the boundary.

[Ownership helpers](../../../backend/apps/analytics/marketplace_demo/ownership.py) can backdate created_at, updated_at and applied_at. The builder also backdates movement history. A later installation can fall entirely below an old watermark. Invalidate prior extracts on any seed, reuse, cleanup or fixture revision and run a full replacement, including previously affected periods. Never use as_of or a maximum timestamp as installation evidence.

This is a small extract, transform and load process. If a separate reporting database becomes justified, land minimized rows there first, then transform with versioned SQL and persist dimension history. Keep the same event rules, source keys and reconciliation suite through any migration.

### Power Query and semantic layer

- Use separate parameter, staging, dimension, fact and validation query groups. Parameters identify an approved source alias, batch and reporting zone. No credentials in M. Disable load for helpers. Select explicit columns, type keys consistently and preserve UTC instants before deriving reporting dates. Test query folding and actual source scans for database-backed filters.
- Build a marked, contiguous Gregorian date dimension with an active event date per fact. Use separate F10 attempts and F02 captures with required dates from one calendar. Hide technical keys, implicit sums and raw totals from report authors. Organize explicit DAX measures by cash, merchandise, orders, stock and controls. Derive ratios from aggregated numerators and denominators. [KPI catalog](../power-bi/KPI_DEFINITIONS.md) specifies null and multiple-currency behavior.
- Keep PostgreSQL numeric and Django Decimal as controls. Whole IRR source amounts and two-decimal ledger amounts are different contracts. Uppercase currency codes, reject missing or inconsistent codes and never derive currency from locale. Check extrema and intermediate sums before choosing Power BI Fixed decimal or scaled integers. A PostgreSQL `numeric(18,2)` value can exceed the [Power BI fixed decimal range](https://learn.microsoft.com/en-us/power-bi/connect-data/desktop-data-types/). Fail overflowing imports. Never silently fall back to floating point for ledger controls.
- Use the [PostgreSQL connector](https://learn.microsoft.com/en-us/power-query/connectors/postgresql) only after connectivity approval. Prefer **Import** against a validated batch for predictable interactions, with protected local storage and known staleness. [DirectQuery](https://learn.microsoft.com/en-us/power-bi/connect-data/desktop-directquery-about) trades local import volume for repeated source queries, latency and availability dependence. Evaluate it only for a documented freshness gap on a suitable analytical source.
- In P3, check published-model entitlements before adopting [incremental refresh](https://learn.microsoft.com/en-us/power-bi/connect-data/incremental-refresh-overview). Use case-sensitive `RangeStart` inclusive and `RangeEnd` exclusive on a foldable source filter. Inspect actual partitions and refresh corrected history. Desktop parameters alone provide no scheduled service refresh.
- Future [PBIP project](https://learn.microsoft.com/en-us/power-bi/developer/projects/projects-overview) assets should be produced by a supported Desktop version in the existing [Power BI area](../../power-bi/). Proposed names are `Mallbyte.pbip`, `Mallbyte.Report/` and `Mallbyte.SemanticModel/`. Review generated definitions, connections, literals, query parameters and metadata before versioning. Exclude local settings, caches, data extracts, credentials and binary working files. Reopen a sanitized project against synthetic fixtures on a clean workstation.

## Access and connectivity

```mermaid
sequenceDiagram
    participant A as Authorized Windows analyst
    participant T as Approved private route
    participant R as Reporting reader
    participant V as Restricted source
    participant B as Validated batch
    A->>T: Authenticate device to approved delivery channel
    T->>R: Request approved extraction scope
    R->>V: Read allowed projection at one cut
    V-->>R: Minimized records and controls
    R->>B: Validate candidate in protected storage
    B-->>A: Read approved version only
```

**Development proposal.** For the Windows Desktop and Linux host, first confirm whether PostgreSQL is container-only, managed externally or behind a dedicated reporting endpoint. A host SSH forward to localhost cannot reach an unpublished container by default. Have the administrator approve a reachable private endpoint and a restricted SSH identity. Verify the host key independently, bind a temporary forward to Windows loopback only, restrict its destination, require database TLS with verified server identity and close it after use. Resolve certificate-name mismatches with an approved matching hostname or another private route. Never disable verification, publish a database port or grant Docker control to an analyst. Prefer delivery of a validated batch when direct access cannot satisfy these conditions.

### Reporting identities and limits

Proposed PostgreSQL 16 configuration for the synthetic environment and later controlled sources. No grants have been applied.

| Principal | Necessary access | Boundary |
| --- | --- | --- |
| Dedicated reporting owner | NOLOGIN, non-superuser, NOBYPASSRLS, owns only reporting schema and approved views. Grant USAGE on required source schemas and SELECT on the specific base columns needed by reviewed projections. | Separate from transactional table owners. Restrict changes to reviewed migrations by an authorized deployment identity. Never grant this role to the reader. |
| Dedicated extraction login | CONNECT on the named database, USAGE on reporting, SELECT on each approved versioned view individually. Use a fixed trusted search path and qualified names. | Non-superuser, NOBYPASSRLS, no raw table access, writes, CREATE, database or role administration, replication, unsafe function execution or ability to assume stronger roles. |
| Desktop author | Read the approved minimized batch on a managed device. | No database login, owner rights, embedded credentials or publisher privileges. |

Audit PUBLIC, default grants, schema creation, temporary object rights, function access and transitive memberships. Exclude `pg_read_all_data` and equivalent blanket roles. Avoid future-object grants. Confirm access with the actual reader, including denied base reads, unauthorized views, writes, role changes and wrong-scope rows.

For [ordinary views](https://www.postgresql.org/docs/16/sql-createview.html), base access and underlying RLS policies normally follow the view owner. Table owners normally bypass RLS. Check policies and any bypass paths explicitly. An invoker view would require underlying caller permissions and conflicts with a view-only reader. Use explicit projection and scope predicates with verified owner policies. `security_barrier` can constrain predicate reordering but provides no row policy or tenant identity. Shared extraction credentials cannot establish individual viewer scope.

Require private network allowlists and narrow host authentication rules, rotated SCRAM credentials or approved client certificates, and [verified TLS](https://www.postgresql.org/docs/16/libpq-ssl.html) with `verify-full` for network connections. Proposed isolated starting limits are one concurrent reader connection, 30 seconds per statement, 2 seconds per lock wait, 15 seconds idle in transaction and a 120-second whole-transaction deadline enforced by the extractor. Use [session settings](https://www.postgresql.org/docs/16/runtime-config-client.html) and read-only defaults plus explicit transaction isolation. Timeouts complement grants. Test cancellation, cleanup and safe replay. Reassess limits under measured workload before each promotion.

Run both positive and negative access tests before extraction. Include an unapproved field and a wrong-tenant canary in isolated fixtures. A reader must never see either in its assigned scope.

**Privacy and access.** Minimize before extraction. No email, phone, street, free text, credentials, raw gateway response, bank information, audit payload or private file location. Prefer grouped counts. Where an approved cohort needs linkage, use a stable scoped surrogate maintained upstream with a restricted mapping, deletion policy and retention limit. Treat pseudonymous keys as sensitive. No embedded secret or personal identifier in source control, tooltips, query traces or exported fixtures. Use approved credential storage, device encryption and named access with rotation and revocation tests.

**Future sharing.** Separate platform and seller datasets by default. For multi-seller distribution, require an independently maintained principal-to-seller allowlist with validity and deny-by-default semantics. Constrain every fact by scope or exclude it. Test two sellers, unknown, expired and removed principals and total rows. [PostgreSQL row security](https://www.postgresql.org/docs/16/ddl-rowsecurity.html) depends on the effective reader and owner privileges. An imported file keeps its data after SQL access changes. [Power BI RLS](https://learn.microsoft.com/en-us/power-bi/enterprise/service-admin-rls) must be tested with actual viewers. Workspace editors can bypass those restrictions. Do not distribute editable models or rely on slicers, hidden pages or role simulation for enforcement.

**Licensing boundary.** Only installed Desktop is assumed. A future service may use an approved private gateway or supported managed connection with a dedicated identity. Verify tenant policy, environment isolation, supported connector, operator, networking, licenses and capacity against [sharing requirements](https://learn.microsoft.com/en-us/power-bi/fundamentals/service-features-license-type) and [refresh guidance](https://learn.microsoft.com/en-us/power-bi/connect-data/refresh-data). A developer's laptop tunnel is unsuitable for unattended refresh. Service publishing, scheduled refresh, Fabric workloads, embedded access and distribution require independent decisions.

## Verification and recovery

**P1-lite is the first P1 delivery exercise.** Propose four view contracts for attempt, capture, refund and aggregate controls. Keep allocation, posting and provenance checks inside the controlled source. Use the [batch contract](#batch-contract) unchanged. A manual start and local approval record are sufficient for synthetic operation. Automate schema, authorization, duplicate, coverage, date, conservation and replay checks from the first increment. Record resource usage and fail closed on budget breaches. Version the contract, test suite and release record with the definitions. Rehearse a broken import and a rollback locally. The [first-report guide](../../README.md#p1-lite-quick-start) provides the learning sequence.

Full P1 requires representative performance, recovery, accessibility and access evidence for all required pages. Before any managed release, verify segregated environments, change approval, operational ownership, incident handling, restore drills and distribution controls. Introduce scheduling and managed publication when those environments exist. The checks below apply at the scale of each release.

| Gate | Proposed test and evidence |
| --- | --- |
| Source contract | Compare model and migration metadata, view shape, nullability and enum values with [Source dictionary](../data-engineering/DATA_DICTIONARY.md). Reject unexpected types, new statuses and privilege expansion before import. |
| Financial parity | Use isolated [cash-flow tests](../../../backend/apps/analytics/tests/test_financial_analytics_api.py), [seller and partial-refund tests](../../../backend/apps/analytics/tests/test_financial_hardening.py) and [reconciliation tests](../../../backend/apps/settlements/tests/test_reconciliation_api.py) as controls. Replay the synthetic cases in [KPI catalog](../power-bi/KPI_DEFINITIONS.md) under each flag setting and evidence class. Match the same input snapshot and policy. |
| Automated checks | Proposed future CI checks versioned contracts, fixture transforms, uniqueness, sign, conservation, date boundaries, scope and forbidden fields. Keep these separate from existing [PR checks](../../../docs/ci-gate.md). Use only disposable test infrastructure. |
| Desktop acceptance | Refresh twice, inspect types, measure outputs, filters, negative cases, RTL and keyboard order. Capture redacted evidence. Use Performance Analyzer and source plans before increasing visual count or materializing a view. |
| Operations | Record batch age, run duration, row drift, rejects, refresh status and reconciliation deltas per currency. Notify the designated owner via an approved channel for missing or stale cuts, security failures and nonzero unexplained differences. Never log individual rows. |
| Release and recovery | Review artifacts and permissions, deploy to a restricted test destination first, compare control totals and approve promotion. Retain protected prior definitions and permitted manifests separately. Back up authorized history and mappings under retention policy. Restore to isolation and prove totals before use. For access incidents revoke distribution and contain copies before any restore. |

The [application recovery runbook](../../../backend/docs/STAGING_AND_RECOVERY.md) concerns application data. A Desktop cache is insufficient for recovery. A lost stock snapshot cannot be regenerated from a current stock row. Approve retention, recovery point and recovery time targets before persisting history. [Application flows](../product/APP_FLOW.md) assigns failure handling and [Design brief](../product/DESIGN_BRIEF.md) defines user-visible states.

## Decision records

| Proposed ADR | Choice | Trade-off and reopening condition |
| --- | --- | --- |
| BI-ADR-01 | Bounded read-only cuts and Import | Accept review-time lag. Reopen when measured freshness needs exceed the agreed window. |
| BI-ADR-02 | Views first, controlled batch, no separate warehouse in P1 | Lower operating cost, limited history. Reopen on measured OLTP pressure or independent retention needs. |
| BI-ADR-03 | Separate Django parity from independent refund coverage | Require both gates. Reopen legacy treatment only with approved historical evidence and explicit versioning. |
| BI-ADR-04 | One approved author and no service dependency | No automated distribution. Reopen after access tests, budget and support ownership are approved. |
| BI-ADR-05 | F10 attempts and F02 captures share one active calendar across distinct facts | Store narrow extra rows to keep failed attempts and avoid accidental second date filters. Revisit only with measured storage pressure and equivalent tests. |
| BI-ADR-06 | One snapshot, typed CSV and immutable manifest for each cut | Keep the contract across phases. Revisit transport with measured volume, precision or throughput evidence. |

Outstanding decisions include the real network path, ledger mode across history, business timezone, population exclusions, accounting recognition, suppression thresholds, source workload budget and recovery targets. None can be inferred from a local Desktop installation.
