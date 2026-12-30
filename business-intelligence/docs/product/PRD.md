# Product requirements · Mallbyte Business Intelligence

**Product vision** — Give the marketplace owner one place to explain what customers paid, what sellers earned under the operational rules and what inventory is available, with each figure traceable to an approved source.

**Decision requested** — Approve an incremental, production-oriented BI architecture for [Mallbyte](../../../README.md). Begin with one privately reviewed synthetic report. Keep enterprise data integrity, access and operational standards throughout. Neither commercial performance nor access to production data is assumed.

[Business case](#business-case) · [Users](#users-and-decisions) · [Requirements](#dashboard-requirements) · [Quality](#quality-and-privacy) · [Delivery](#delivery-and-success) · [Index and traceability](../../README.md)

## Business case

A customer can retry a payment, buy from several sellers and receive a refund weeks later. An order count, seller statement and bank-facing cash report answer different questions. A single chart called “revenue” could turn the same event into several apparent sales. The pilot should let an analyst explain the difference before anyone acts on a number.

The [Django summary](../../../backend/apps/analytics/services/summaries.py) filters successful payment records by creation time for its sales block. The [financial service](../../../backend/apps/analytics/financial.py) recognizes captures on payment time and treats refunds separately. [Seller analytics](../../../backend/apps/analytics/seller_services.py) uses historical checkout or consistent allocation ownership. It withholds unresolved lines and reports allocation coverage and refund evidence separately. The product will expose method, period, currency and coverage, with an explicit reason for every withheld measure.

**Financial acceptance.** Start with isolated, ledger-enabled synthetic history. Finance requires both Django parity and the independent [refund evidence gate](../architecture/TRD.md#refund-evidence-gate). Legacy-only history can explain full reversals but cannot prove partial coverage. Block financial sign-off on mixed, incomplete or incompatible evidence. A failed gate leaves only clearly labeled diagnostics and independently valid nonfinancial pages.

| Business objective | Decision and evidence of value | Accountable reviewer |
| --- | --- | --- |
| BI-BR-001 · Trust cash totals | Explain every difference from Django by currency, date and source mode before release. | Finance |
| BI-BR-002 · Attribute sales fairly | Distinguish merchandise, seller entitlement and platform fees even after a catalog transfer. | Marketplace operations |
| BI-BR-003 · Direct attention | Move from an exception to its source grain, denominator and owner without opening a customer record. | Operations |
| BI-BR-004 · Limit exposure | Demonstrate a repeatable, reversible read-only workflow on approved data with no raw personal information in deliverables. | Data owner and security |

## Users and decisions

These are proposed responsibilities. The developer may simulate each persona with synthetic fixtures. A role described here grants no application, database or file access.

| Persona | User story | Observable acceptance |
| --- | --- | --- |
| Owner | As the marketplace owner, I need to know why sales rose while net inflow fell. | From the overview I can isolate the currency and separate this week's refunds from this week's captures. |
| Finance controller | As the reviewer, I need to prove a payout was recorded once. | I can match a sanitized journal grouping to one confirmed payout and see discrepancies held for review. |
| Commercial and seller operations | As the marketplace analyst, I need to explain product mix without charging a new owner for an old return. | Sale and reversal share a checkout owner. Missing snapshots appear in the coverage report. |
| Inventory controller | As the stock planner, I need to distinguish unavailable stock from reservations. | I see the latest complete observation and can inspect individual eligible locations. |
| Retention analyst | As a product analyst, I need to compare repeat activity without identifying buyers. | Only approved aggregate cohorts appear. Missing prior history changes the result to unavailable. |
| Data steward and release reviewer | As the operator, I need to reject incomplete refreshes and answer who received the last approved output. | A failed run leaves the previous approved cut visible with a stale warning and a distribution record. |

External sellers remain on the existing authenticated [seller workspace](../../../frontend/src/features/insights/components/seller-analytics.tsx). An internal seller comparison page does not authorize distribution to a seller.

## Dashboard requirements

Priority describes the first usable outcome in each domain. **Must Have** blocks full P1 acceptance. **Should Have** follows once its data gates pass. **Could Have** is optional. **Won't Have** excludes delivery this cycle. Future metrics in a required domain remain unavailable until their own gates pass. See [KPI catalog](../power-bi/KPI_DEFINITIONS.md) and the [cross-document matrix](../../README.md#traceability-matrix).

| ID | Domain and priority | Required decision | Acceptance example |
| --- | --- | --- | --- |
| BI-FR-001 | Executive overview · Must Have | Compare processed captures, refunds, net cash flow and created orders before deciding where to investigate. | One failed retry followed by one success contributes one capture. A second currency produces a second row and no combined amount. |
| BI-FR-002 | Sales analytics · Must Have | Distinguish created orders, cancellations and captured order value. Compare merchandise with customer charges only where allocations reconcile. | Two line items and two payment attempts leave one order. The captured order average uses the captured cohort. Block line value without coverage. |
| BI-FR-003 | Financial analytics · Must Have | Reconcile each currency and provider to the financial service for a frozen period. Identify conditional commission and unavailable platform revenue. | An earlier capture reversed today produces a negative daily net. No platform profit or revenue appears without approved policy. |
| BI-FR-004 | Customer analytics · Should Have | Measure distinct purchasing accounts and repeat activity without identifying individuals. | A purchase before the window and another inside qualifies as returning. Incomplete history suppresses the classification. |
| BI-FR-005 | Seller performance · Should Have | Compare checkout owners, attributable merchandise and seller credits. Keep unallocated history visible as a coverage gap. | Transferring a product after sale leaves its attributed amount with the original seller. No external seller gets the internal file. |
| BI-FR-006 | Product analytics · Should Have | Rank products by captured units with explicit current classification. Inspect discount and merchandise return values. | One item with three units counts three once. A partial monetary refund never supplies a returned unit count. |
| BI-FR-007 | Inventory analytics · Must Have | See physical, reserved and available units by active warehouse. Distinguish a missing stock row from a measured zero. | Ten units with three reserved give seven available. Two locations with four each cannot satisfy one six-unit line under current checkout. |
| BI-FR-008 | Payments and refunds · Must Have | Compare attempts, captures and reversals. Display configured ledger flag, detected evidence, parity and certification separately. | Count each partial confirmation once, even when a final refund updates payment status. A flag-off partial must fail certification even if the Django comparison agrees. |
| BI-FR-009 | Commissions and settlements · Should Have | Explain fees, reversals, payout debits and balance by seller and currency. | An opening credit and later payout reconcile to closing ledger balance. Raw postings survive a reconciliation failure and certified figures are withheld. Negative balances remain visible and separate from positive obligations. |
| BI-FR-010 | Operational analytics · Should Have | Inspect delivered shipments, approved return backlog, missing evidence, negative balances and independent audit freshness. Upstream financial checks are mandatory from P1-lite. | Two shipments may close for one order. Count each approved case with no confirmation once. Separate refund_pending. Never treat a capped list as a total or a failed audit as clean. |
| BI-FR-011 | Geographic analytics · Could Have | Compare orders by approved coarse destination region only after mapping and disclosure review. | Unmapped labels stay unknown. A small or derivable cell is suppressed across totals, detail and export. No exact address enters the model. |
| BI-FR-012 | Forecasting and advanced analytics · Won't Have | Defer forecasts until comparable history, treatment of outages and a decision horizon are approved. | No predictions in the MVP. A future holdout must beat an agreed seasonal baseline without using events known only later. |

All released pages must show the effective window, date role, currency scope where applicable, last successful source cut and quality status. Drill-through retains only valid filters. Each page must allow reset and safe return. A comparison displays its actual baseline dates. An empty selection, a genuine zero, missing coverage and failed processing must be visually distinct. See [Application flows](APP_FLOW.md) and [Design brief](DESIGN_BRIEF.md).

## Quality and privacy

The following are proposed gates and service objectives. They have not been benchmarked or agreed as production service levels.

| ID | Priority | Requirement and acceptance test |
| --- | --- | --- |
| BI-NFR-001 | Must Have | Use a single approved source cut. For a daily review, refresh manually before use and mark any cut older than 24 hours stale. Show the observation time for stock and the last audit time separately. An overdue or failed cut cannot be signed off as current. |
| BI-NFR-002 | Must Have | Require exact currency-level reconciliation at source precision, unique fact keys and no unexplained orphans. Reject a duplicated payment, unknown or mixed evidence or one minor unit of unexplained difference. |
| BI-NFR-003 | Must Have | Restrict the pilot to the authorized author on a managed device. Verify denial of writes, raw tables and unapproved fields. No file distribution, external export, identity lookup or public link. |
| BI-NFR-004 | Must Have | Document source, formula, excluded rows and drill scope for every released KPI. Re-running the same inputs and policy must reproduce row counts and totals. |
| BI-NFR-005 | Must Have | Verify keyboard traversal, labeled controls, non-color status, legible contrast and the four locale test cases in the design brief. Reject clipped Persian labels or reversed codes. |
| BI-NFR-006 | Must Have | Run a representative load rehearsal on isolated infrastructure. Record database work, refresh time, model size and page timings. The platform owner must set limits before any shared-source pilot. Stop on contention or a breached limit. |
| BI-NFR-007 | Must Have | Demonstrate rollback to the last validated version after a broken schema, a failed extraction and an access revocation. Keep evidence free of secrets and row contents. |
| BI-NFR-008 | Should Have | Before sharing, prove viewer isolation, group removal, export restrictions and incident ownership with two distinct test principals. Failure blocks sharing regardless of pilot completion. |

For a supervised pilot, finance, sales, customers and inventory use the same daily review cadence. Monthly comparisons use complete calendar months. Cash flow is an operational observation and does not settle accounts. Inventory is a planning aid. Operators must use Mallbyte for current availability and transactional decisions.

## Delivery and success

| Phase | Deliverable and dependencies | Exit evidence |
| --- | --- | --- |
| P0 · Definition | These eight specifications. Confirm the ledger setting and history, reporting zone, data classification and named reviewers. | Owners accept the metric choices and authorize only the next phase. |
| P1-lite · First P1 exercise | Isolated synthetic PostgreSQL, ledger enabled. Build a small set of restricted views, a consistent batch and an Import star model. Validate one Finance page for K01–K03 and K24. | Pass the engineering gates below, including refund, date, replay and fan-out tests. No operational claim or distribution. |
| P1 · Internal MVP | Extend the same contracts to orders, sales, cash and current stock. Build limited Executive, Sales, Finance and Inventory pages in Desktop only after approval. | All Must Have scenarios pass. Missing allocation features display a reason. No licensed service dependency. |
| P2 · Controlled expansion | Add validated snapshot-based merchandise, seller, product, customer and operational analysis. Add stock history only from the first reliable observation. | Reconcile every covered seller and test privacy, negative balances and late corrections. Personal access remains restricted. |
| P3 · Conditional evolution | Evaluate repeat cohorts, geography, comparisons, predictive work, separate storage and controlled sharing independently. | A decision record for each new exposure, historical assumption, recurring cost or service. Forecasting needs a separately approved product scope. |

**Engineering gates from the first exercise.** P1-lite names the sequence of Power BI lessons within P1. Every increment needs reviewed versioned definitions, owner and lineage, least privilege, privacy checks, dimensional relationships, repeatable extraction, automated positive and negative tests, financial reconciliation, measured performance, release evidence and rollback. Use the actual synthetic workload and an isolated promotion target. Every applicable requirement remains in force. A learning milestone cannot waive full P1 acceptance.

Before shared workloads, repeat the gates under representative load and rehearse deployment, revocation and disaster recovery with named operators. P2 introduces managed publish automation and incident routing when authorized. P3 retains the warehouse and sharing options subject to evidence. Never defer security or reconciliation until distribution.

**Proposed release scorecard.** Finance signs off every published currency and zero unexplained variance. Security requires zero unauthorized rows or identifying fields in adversarial fixture tests. Each pilot persona must complete its applicable story and correctly name the date basis and coverage limits. The operator must evidence three successive reproducible cuts and one recovery drill. Record results per release, including failures and blocked tasks. Review after the first five supervised sessions. These proposed targets have no measured baseline yet.

| Dependency or risk | Response and owner |
| --- | --- |
| Snapshot gaps or ledger mode changes | Finance verifies historical coverage. Withhold affected measures until a supported boundary is reconciled. |
| Mutable order and seller attributes | Data engineering labels as-of values and freezes historical keys only with evidence. |
| Incomplete or identifying location and cohort data | Privacy reviewer approves mapping, suppression and retention first. Otherwise keep the feature off. |
| Linux connectivity, source load or workstation loss | Platform owner approves a private read path and restore drill. Use synthetic data until those conditions hold. |
| Unknown licenses and deployment budget | Product owner keeps Desktop local. Assess sharing separately against [Technical architecture](../architecture/TRD.md). |

**Outside this specification's implementation scope** — no database changes, BI artifacts, production connectivity, application writes, actual transfers, accounting recognition, FX conversion, warehouse deployment, ERP or n8n integration. The future model is specified in [Dimensional model](../architecture/DATA_MODEL.md). [Source dictionary](../data-engineering/DATA_DICTIONARY.md) and [Data lineage](../architecture/DATA_LINEAGE.md) describe the evidence required to advance.
