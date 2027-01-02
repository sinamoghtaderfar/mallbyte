---
name: mallbyte-business-intelligence
description: Mallbyte analytics, financial reporting and BI rules on the read side. Use when defining or changing a metric, KPI, dashboard, seller report, CSV export or scheduled report, reconciling captured, refunded or settled amounts, or answering or reviewing questions about Power BI, Power Query, M, DAX, star schemas, ETL, data lineage, semantic models or row-level security. Use mallbyte-business-logic for the writes behind the numbers.
---

# Mallbyte analytics and business intelligence

Scope: reading and reporting. Writes that create the numbers are in `mallbyte-business-logic`, query cost in `mallbyte-performance`.

## What exists

| Area | Status | Source |
| --- | --- | --- |
| Platform dashboard, time series, breakdown, alerts, exports | Implemented | `backend/apps/analytics/services/` |
| Platform cash flow | Implemented, metric contract version 2 | `backend/apps/analytics/financial.py`, `backend/docs/REFUND_EVIDENCE_REPORTING.md` |
| Seller reports | Implemented | `backend/apps/analytics/seller_services.py` |
| Settlement reconciliation and audits | Implemented; the audit schedule is opt-in | `backend/apps/settlements/reconciliation.py`, `backend/docs/FINANCIAL_AUDIT_RECOVERY.md` |
| Reporting schema, SQL views, ETL, semantic model, Power BI report | Specified only, phase P0 | `business-intelligence/README.md` |
| ERP and n8n integration | Idea only | None |

A directory, a specification or a KPI name is not a delivered report.

## Define the metric first

| Field | Example: captured amount |
| --- | --- |
| Question and owner | How much did customers pay? Finance |
| Grain | One successful payment |
| Event time | `Payment.paid_at` |
| Window and timezone | Start included, end excluded, UTC |
| Currency | One row per currency |
| Filters and exclusions | Status `success` or `refunded`. A refund never removes the capture |
| Source | `Payment` |
| Reconciles with | Payments export for the same window |
| Evidence | Verified, legacy, mixed or invalid |

Keep cash (captures and refunds), merchandise (gross, discount, net), seller obligation (ledger) and profit apart. The code calculates no profit.

## Rules for implemented reports

- **Money.** Exact decimals and one row per currency. Never add currencies together or convert them.
- **Refund evidence.** A valid `ConfirmedRefund` counts once, on `confirmed_at`. A refunded payment without one is a legacy full reversal, labelled unverified. Invalid confirmations appear only in the diagnostic fields. `valid_confirmed_refunds` in `backend/apps/settlements/refund_evidence.py` is the only validity rule.
- **Additivity.** Sum `refund_events_count` and amounts. Never sum `refunded_payments_count` across days or providers.
- **Ledger flag.** It decides whether new evidence is produced. It never changes how recorded history is reported.
- **Seller scope.** Filter by seller before aggregating. Use the recorded seller of the line (`backend/docs/HISTORICAL_SELLER_OWNERSHIP.md`). A line without a proven seller is left out, and `accounting_notes` states the coverage. Keep that note visible to the reader. Statements, their export and payout eligibility answer 409 while an entry has no proven seller.
- **Time.** Resolve the period once, use half-open windows, and pin a scheduled report to its creation instant (`backend/docs/ANALYTICS_REPORT_CORRECTNESS.md`).
- **Access.** Check the permission in `backend/apps/analytics/permissions.py` on the endpoint, the export and the file download. Pass text cells through `safe_spreadsheet_value`.
- **Load.** A synchronous report uses `bounded_report` from `backend/apps/common/report_deadlines.py`. It limits the time of a report and how many run at once, and answers 503 `report_busy` or `report_timeout`.
- **Contract.** A changed meaning needs a new `metric_contract_version` and a migration note, even when the field name stays.

Worked example for one seller and one window: gross 1,000 IRR, discount 100, merchandise refunded 200, net 700. If the refund is confirmed a day later, day one shows 900 and day two shows −200.

## BI specification rules

Use these to answer questions, review a proposal or implement an authorized phase:

- **Authorization.** `business-intelligence/README.md` gates each phase. P1-lite needs named reviewers and explicit authorization, and starts with synthetic, ledger-enabled data. `business-intelligence/docs/READINESS_CHECKLIST.md` lists the open conditions.
- **Extraction.** One `REPEATABLE READ READ ONLY` transaction, versioned views such as `reporting.v_capture_v1`, typed CSV and an immutable manifest. Several refreshes of changing tables cannot make one consistent cut.
- **Data quality.** Before a batch is published, check types, required keys, enum values, references, uniqueness and bounds, and quarantine the rows that fail. A missing event date is a failed control, never a reason to use the creation date.
- **Model.** Star schema. Each fact has one declared grain, and shared dimensions filter it one-to-many in a single direction. Never join two facts. Compare them through shared dimensions.
- **Power Query and DAX.** M selects, types and validates one pinned batch. DAX holds explicit measures. Calculate a ratio from summed parts and return blank for an unknown value or a mixed currency.
- **Certification.** Django parity and independent refund evidence are separate gates and both must pass. A failure blocks promotion. No report filter clears it. "Valid" evidence means database consistency, not certification.
- **Blocked measures.** Recognized platform revenue (K12), inventory turnover (K22) and demand forecast (K31) have no approved source or policy. Do not approximate them.
- **Access.** The reader sees approved views only, never base tables. Sharing with sellers needs row-level security that denies by default and is tested with real viewers.

`business-intelligence/docs/power-bi/KPI_DEFINITIONS.md` holds the reconciliation example: 950 captured and 95 refunded give 855 net.

## Common failure patterns

- A payments join that repeats an order amount for every attempt.
- An order total reported as captured cash, or a payout shown as a customer outflow.
- Zero shown where the evidence is missing.
- Two totals that agree while both miss the same event, reported as certified.
- A new metric that bypasses the services and queries tables in the view.

## Prohibited

- Creating or editing anything under `business-intelligence/`, a reporting view, an ETL job or a Power BI file without explicit authorization for it.
- Using real customer, payment or seller data in an example, a fixture or an external service.
- Removing, relaxing or presetting a certification gate.

## Validation

For Django reports, in an isolated environment:

```sh
python manage.py test apps.analytics.tests.test_refund_evidence_reporting_v2 apps.analytics.tests.test_seller_analytics_api apps.analytics.tests.test_time_range_boundaries --noinput
python manage.py test apps.analytics.tests.test_analytics_rbac_api apps.analytics.tests.test_analytics_export_api apps.analytics.tests.test_private_reports --noinput
```

Reconcile by hand a synthetic case with two sellers, a discount, a partial refund in the next period and an empty window. Return the definition, the arithmetic, the access results and every unresolved difference.

## Deeper references

`business-intelligence/docs/architecture/TRD.md` (gates, batch contract, access), `business-intelligence/docs/architecture/DATA_MODEL.md` (facts and dimensions), `business-intelligence/docs/architecture/DATA_LINEAGE.md`, `business-intelligence/docs/data-engineering/DATA_DICTIONARY.md`.
