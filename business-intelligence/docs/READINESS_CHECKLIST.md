# Power BI readiness checklist

**2 January 2027 amendment.** The proposed [seller profile corrections](../../docs/finance/README.md#candidate-amendment-2-january-2027) change no BI gate. Currency-free identity amounts are unavailable and must never feed extraction or be filled with zero. Use reconciled per-currency sources only after approval. No BI implementation is authorized.

Verified on 1 January 2027. This page is the one place that answers whether Power BI work may start.

**Answer: no.** Neither the implementation nor an extraction from a production database is approved.

- What exists is a set of specifications. There is no reporting schema, view, database role, extraction command, semantic model, report or test.
- 15 conditions must be true first. None is closed.
- The next step toward Power BI is not in this folder. It is the authorized Pillow correction, the controlled integration of the reviewed drafts and then PERF-02 and PERF-03.

## Specified, built, approved

| Subject | Specified | Built | Approved for use |
| --- | --- | --- | --- |
| [Product requirements](product/PRD.md), [flows](product/APP_FLOW.md), [design](product/DESIGN_BRIEF.md) | Yes, merged with [#34](https://github.com/sinamoghtaderfar/mallbyte/pull/34) | - | Acceptance by named reviewers (phase P0) is not recorded |
| [Architecture](architecture/TRD.md), [model](architecture/DATA_MODEL.md), [lineage](architecture/DATA_LINEAGE.md) | Yes | No | Decisions BI-ADR-01 to 06 are marked as proposed |
| [Source dictionary](data-engineering/DATA_DICTIONARY.md) | Yes, 260 fields of 30 tables | - | Matches the code of `main`. In the candidate 261, see [below](#effects-of-the-candidate) |
| [KPI catalog](power-bi/KPI_DEFINITIONS.md) | Yes, K01 to K36 | No | Three measures are blocked without a date, see [measures](#measures-and-what-they-wait-for) |
| Views, roles and grants | Proposed | No | No |
| Extraction and manifest | Proposed | No | No |
| Power BI project and reports | Proposed | No | No |
| Connection to any database | Conditions only | No | No |

[#35](https://github.com/sinamoghtaderfar/mallbyte/pull/35) updated the specifications to the present refund evidence in the application. Cash figures, seller analytics and reconciliation that exist today are pages and exports of the Django application, not Power BI.

## Conditions

All must be closed before implementation starts. This includes the first exercise with synthetic data (P1-lite), because the specifications and the owner's order make no exception for it.

### Release

| ID | Condition | State | Closed by |
| --- | --- | --- | --- |
| BI-RC-01 | A fixed Pillow release is pinned and the whole CI gate is green | **Open.** [Pillow 13.1.0](https://pypi.org/project/pillow/13.1.0/) is available. The project still requires approval, a pin and verification | Steps 1 and 2 of the [register](../../docs/PR_INTEGRATION_REGISTER.md#dependency-order-and-merge-plan) |
| BI-RC-02 | [#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86) is merged before [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), and [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) together with [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84), [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83), [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78) and [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79) in the controlled release | **Open.** All are reviewed drafts | Steps 3 to 6 of the register |
| BI-RC-03 | PERF-01, 07, 08, 09 and 10 are on `main` and meet their targets there | **Open.** Built and reviewed. PERF-10 has limits | [Performance status](../../docs/performance/STATUS.md) |
| BI-RC-04 | PERF-02 and PERF-03 are built, reviewed and merged | **Open.** Not started. They need [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) on `main` | New drafts after the integration |

### Correct figures

| ID | Condition | State | Closed by |
| --- | --- | --- | --- |
| BI-RC-05 | Financial reports of the largest store answer within their limit on 100,000 orders | **Open.** They are refused after 12 seconds | PERF-02 and PERF-03, and PERF-06 only as far as it is still needed |
| BI-RC-06 | Every number of one report describes the same moment (Financial Snapshot Consistency) | **Open.** Not started. Queries of one report can see different states | Its own change with tests |
| BI-RC-07 | Order lines without a proven seller are counted on the real system, then decided or put in quarantine | **Open.** A [plan](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/ownership-plan.md) exists, nothing was carried out | Record of each decision |
| BI-RC-08 | The real setting of the seller ledger and its history are known for the whole reporting period | **Open.** The setting is off by default | Written statement with dates |
| BI-RC-09 | Reconciliation is signed and has no unexplained difference | **Open** | Signed protocol, per currency |

### Extraction

| ID | Condition | State | Closed by |
| --- | --- | --- | --- |
| BI-RC-10 | All measured requests are compared again on the merged revision | **Open** | New performance record |
| BI-RC-11 | A consistent extraction of 100,000 orders beside normal traffic stays within the [limits](#limits-for-the-source) and no request fails | **Open.** Measured on `main` only, see [below](#what-was-measured) | The same test on the merged revision |
| BI-RC-12 | Settings of the production database, recovery point and recovery time are recorded | **Open.** No production system exists | [Operations](../../docs/operations/README.md#backup-and-restore) |

### Approval

| ID | Condition | State | Closed by |
| --- | --- | --- | --- |
| BI-RC-13 | The [open decisions](#open-decisions) are made and named reviewers accept the definitions (P0) | **Open** | Dated record in this folder |
| BI-RC-14 | Final security, architecture and owner review of the merged revision | **Open** | Review record |
| BI-RC-15 | The owner explicitly authorizes P1-lite | **Open** | Written approval |

**Not required:** the switches for upload limits and log retention, PERF-04, 05, 11, 13 and 25 beyond their present state, and the corrections R-05, R-07, R-08 and R-09. Sources: [approved preconditions](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/integration.md#power-bi-readiness) and [exit criteria](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/OPTIMIZATION_ROADMAP.md#when-the-phase-is-complete).

## Open decisions

No document answers these. They cannot be derived from the code.

| Decision | Why it matters |
| --- | --- |
| Network path between the database host and the Windows computer | No database port is published, and none should be |
| Reporting time zone | The application uses UTC. Daily totals change with the zone |
| Which accounts, stores and payment providers count | Demo and test data must not mix with real figures |
| Accounting recognition of platform revenue | K12 stays blocked without it |
| Smallest group that may be shown | Protects single customers in cohorts and regions |
| Load the source may carry, and the quiet hour for extraction | The limits below are proposals |
| Retention, deletion and recovery of extracted data | An extract stays readable after access to the database ends |
| Who may open a report, and licences for sharing | Only a local Desktop file is foreseen |

## Measures and what they wait for

| Measures | Phase | Waits for |
| --- | --- | --- |
| K01 captured, K02 refunded, K03 net cash flow, K24 captured attempts | P1-lite | All conditions above |
| K04 to K06 orders, K20 and K21 stock, K23 refund ratio | P1 | The same, and accepted P1-lite |
| K07 to K11 merchandise and commission, K16 to K19 sellers and products, K25 payouts | P2 | Complete allocations, the seller of each line ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) and the ownership decisions |
| K13 and K14 buyers | P2 | Privacy approval and a stable protected key |
| K26 deliveries, K27 audit findings | P2 | Accepted P1 |
| K32 to K36 settlement controls | Calculated on every cut from P1-lite, shown in P2 | K33, K34 and K35 stop a batch when they find something |
| K15 retention, K29 and K30 growth | P3 | Enough closed history |
| K28 regions | P3, blocked | An approved mapping of places |
| K12 platform revenue, K22 stock turnover, K31 forecast | Blocked | Accounting policy, cost history, a validated method |

Facts and dimensions are defined in the [dimensional model](architecture/DATA_MODEL.md#fact-contracts): F01 orders, F02 captures, F03 refunds, F04 merchandise, F05 seller ledger, F06 stock, F07 shipments, F08 audits, F09 stock movements, F10 payment attempts and F11 settlement controls.

## Rules for any later implementation

| Subject | Rule | Specified in |
| --- | --- | --- |
| Seller isolation | Separate data sets for the platform and for sellers. Nothing is shared with a seller before row rules deny by default and are tested with two sellers, an unknown one and a removed one | [Access](architecture/TRD.md#reporting-identities-and-limits) |
| Historical ownership | Use the seller stored at checkout. Never derive it from the present owner of a product. A line without proof stays out and is counted | [Dimensions](architecture/DATA_MODEL.md#dimensions-and-history) |
| Currency | One currency per row. No conversion and no total across currencies | [Common rules](power-bi/KPI_DEFINITIONS.md#common-rules) |
| Refunds | Count a confirmed refund once, on the day of its confirmation. Agreement with Django is not enough, independent evidence is a second gate | [Evidence gate](architecture/TRD.md#refund-evidence-gate) |
| One moment | One read-only transaction with `REPEATABLE READ` for the whole extract, and a manifest with row counts and checksums | [Batch contract](architecture/TRD.md#batch-contract) |
| Freshness | Refreshed by hand before use. A cut older than 24 hours is marked as stale | [Quality](product/PRD.md#quality-and-privacy) |
| Reconciliation | Compare counts and amounts per currency, provider and day. A difference stops the batch | [Verification](architecture/TRD.md#verification-and-recovery) |
| Privacy | No names, addresses, contact data, free text, bank data or file locations leave the database | [Access](architecture/TRD.md#access-and-connectivity) |
| Direction | Nothing writes back to orders, payments, stock or the ledger | [Architecture](architecture/TRD.md#target-architecture) |

### Limits for the source

These are proposed start values for an isolated test, not approved values: one reading connection, 30 seconds per statement, 2 seconds waiting for a lock, 15 seconds idle inside a transaction and 120 seconds for the whole extract.

## What was measured

On [`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13) with synthetic data of 100,000 orders, on a laptop with two processor cores:

- 13 tables were extracted in 9.9 seconds (230.7 MB as CSV). Beside three virtual users it took 9.2 to 14.3 seconds.
- Ordinary requests typically took 1.7 times as long while the extract ran. None failed or waited for a lock.

This is less than the proposed 120 seconds. It says nothing about a real server and it was not repeated on the candidate. Record: [database audit](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/DATABASE_AUDIT.md#consistent-extraction-and-recovery).

## Effects of the candidate

These changes await merging. They do not require a new design, but the specifications must be read with them.

- [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) adds `checkout_seller_id` to each order line and protects it against later changes. It adjusts five specifications. All 261 listed fields match the models of the candidate.
- Three settlement addresses for sellers answer 409 when a past sale has no proven seller. Reports contain counts of such lines.
- Reports can be refused with 503: after 12 seconds, or when another report is running ([#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49), [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79)). A comparison with Django over HTTP must therefore run one request after another and treat a refusal as "no comparison", never as zero.

## Keeping this page current

- Change a state only with evidence: a merged commit, a record or a signed decision. Add the date.
- New results belong in a record of their own. This page links to it.
- Do not add implementation files to this folder before BI-RC-15 is closed.

See also the [index of the specifications](../README.md), [project status](../../docs/PROJECT_STATUS.md#power-bi) and [financial system](../../docs/finance/README.md).
