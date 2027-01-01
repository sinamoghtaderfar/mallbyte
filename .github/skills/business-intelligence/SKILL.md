---
name: business-intelligence
description: Handles Mallbyte business intelligence, reporting and analytics requests. Use when creating, changing or reconciling metrics, dashboards, seller reports, exports or financial reporting, or when discussing Power BI, Power Query, DAX, star schemas, ETL, lineage, row-level security or ERP/data automation plans.
---

# Business intelligence

Separate existing product behavior from the planning area. Django analytics and operational reports are implemented under `backend/apps/analytics/`. `business-intelligence/` contains reviewed specifications and an empty scaffold. No reporting schema, ETL job, Power BI report, ERP connector or n8n automation is delivered.

## Workflow

1. Confirm the request's target: existing Django analytics/reporting, BI planning, or a proposed external integration.
2. Define the metric before coding: owner, grain, event time, half-open window, timezone, currency, filters, exclusions and reconciliation source. Keep cash, merchandise, seller obligation and profit apart.
3. For current reporting behavior, trace services, models, API permissions, exports and tests in `backend/apps/analytics/`. Filter by seller before aggregating, use exact decimals and never add currencies together. Exports pass text through `safe_spreadsheet_value`.
4. Follow the refund evidence contract, version 2: a valid confirmation counts once at `confirmed_at`, a refunded header without one is legacy and unverified, and invalid evidence stays in diagnostics. The ledger flag never changes how history is reported.
5. Treat Power BI, ERP, Power Query/DAX and n8n work as new capability. Judge a proposal by the specification: one read-only consistent extraction, data-quality checks before an immutable batch is published, a star-shaped semantic model with one grain per fact and shared dimensions, typing in M, explicit DAX measures, and deny-by-default row-level security before sharing.
6. Keep both certification gates: Django parity and independent refund evidence. A failure blocks promotion. K12, K22 and K31 have no approved source.
7. Do not modify `business-intelligence/`, Power BI or ERP material unless the owner explicitly requests that scope. Each phase needs named reviewers and authorization, starting with synthetic data. `business-intelligence/docs/READINESS_CHECKLIST.md` lists the open conditions.

## References

`backend/docs/REFUND_EVIDENCE_REPORTING.md`, `backend/docs/ANALYTICS_REPORT_CORRECTNESS.md`, `business-intelligence/README.md`, `business-intelligence/docs/architecture/TRD.md`, `business-intelligence/docs/architecture/DATA_MODEL.md`, `business-intelligence/docs/power-bi/KPI_DEFINITIONS.md`, and `docs/architecture/CURRENT.md`.

## Validation

For Django reporting changes, run `python manage.py test apps.analytics --noinput` in an isolated backend and `ruff check` on the changed files. Validate export authorization, query bounds and decimal precision, and reconcile one synthetic case by hand. For planning-only changes, validate links and clearly label proposals. Use synthetic or approved data only.
