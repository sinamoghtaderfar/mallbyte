---
name: mallbyte-business-intelligence
description: "Use when defining or reconciling Mallbyte metrics, dashboards, seller reports, CSV or scheduled exports, or when assessing Power BI, Power Query, DAX, star schema, ETL, lineage or row-level security plans. Use business-logic for transactional writes."
---

# Mallbyte Analytics and BI

Separate the implemented [Django reporting app](../../../backend/apps/analytics) from the [BI planning area](../../../business-intelligence/README.md). Power BI, ERP connectors and n8n automation are future options. A directory, objective or placeholder provides no integration. Do not edit the BI area, create reporting views or connect services without an explicit request.

1. Write a metric definition with owner, grain, currency, event time, timezone, window boundaries, filters, exclusions and reconciliation source. Distinguish merchandise, cash events, settlement and profit. Keep exact decimals and separate currencies.
2. Trace the endpoint and [permissions](../../../backend/apps/analytics/permissions.py) to [report services](../../../backend/apps/analytics/services), [seller accounting](../../../backend/apps/analytics/seller_services.py) or [cash flow](../../../backend/apps/analytics/financial.py). Enforce seller scope before aggregation and private report access at download. Preserve [CSV safeguards](../../../backend/apps/common/exports.py). A synchronous report uses [`bounded_report`](../../../backend/apps/common/report_deadlines.py), which limits its time and the number of reports at once.
3. Follow the [refund evidence contract](../../../backend/docs/REFUND_EVIDENCE_REPORTING.md), version 2. A valid confirmation counts once at `confirmed_at`. A refunded header without one is a legacy, unverified reversal. Invalid confirmations stay in diagnostics. The ledger flag controls whether evidence is produced, never how history is reported. `refunded_payments_count` cannot be summed across rows.
4. For seller net merchandise, subtract allocated discounts and merchandise refunds from gross. For example, 1,000 IRR gross less 100 IRR discount and 200 IRR refunded in the same window leaves 700 IRR. Use the [recorded seller](../../../backend/docs/HISTORICAL_SELLER_OWNERSHIP.md) of each line. A line without a proven seller stays out, so report the coverage that the response states. A partial amount alone cannot determine refunded units.
5. For [scheduled delivery](../../../backend/apps/analytics/tasks.py), verify the creation instant, timezone, commit-time publication, recovery and stale claims against the [period semantics](../../../backend/docs/ANALYTICS_REPORT_CORRECTNESS.md).
6. Judge a BI proposal by the [technical requirements](../../../business-intelligence/docs/architecture/TRD.md). Extraction uses one read-only `REPEATABLE READ` cut, versioned views and an immutable batch. The semantic [model](../../../business-intelligence/docs/architecture/DATA_MODEL.md) is a star with one grain per fact and shared dimensions. Data quality is checked field by field before publication, and invalid rows are quarantined. M types and validates the pinned batch, and DAX holds explicit measures. Django parity and independent refund evidence are separate gates, and both must pass. K12, K22 and K31 are blocked. Sharing needs tested, deny-by-default row-level security. Each phase needs named reviewers and authorization, starting with synthetic data. The [readiness checklist](../../../business-intelligence/docs/READINESS_CHECKLIST.md) lists the open conditions.

## Evidence

From isolated `backend/` choose the relevant cases.

```sh
python manage.py test apps.analytics.tests.test_refund_evidence_reporting_v2 apps.analytics.tests.test_seller_analytics_api apps.analytics.tests.test_time_range_boundaries --noinput
python manage.py test apps.analytics.tests.test_analytics_rbac_api apps.analytics.tests.test_private_reports apps.analytics.tests.test_analytics_export_api --noinput
```

Reconcile synthetic orders spanning two sellers, a discount, a later partial refund, a period boundary and empty results. Return definitions, arithmetic, access results and unresolved discrepancies. Label capabilities as implemented, limited or proposed. Never use customer data.
