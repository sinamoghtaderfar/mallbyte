---
name: mallbyte-business-intelligence
description: "Define or reconcile Mallbyte analytics, dashboard metrics, reporting permissions, CSV or scheduled exports, and assess future BI feasibility. Use business-logic for transactional writes."
---

# Mallbyte Analytics and BI

Separate the implemented [Django reporting app](../../../backend/apps/analytics) from the [BI planning area](../../../business-intelligence/README.md). Power BI, ERP connectors and n8n automation are future options. A directory, objective or placeholder provides no integration. Do not edit the BI area or connect services without an explicit request.

1. Write a metric definition with owner, grain, currency, event time, timezone, window boundaries, filters, exclusions and reconciliation source. Distinguish merchandise, cash events, settlement and profit. Keep exact decimals and separate currencies.
2. Trace the endpoint and [permissions](../../../backend/apps/analytics/permissions.py) to [report services](../../../backend/apps/analytics/services), [seller accounting](../../../backend/apps/analytics/seller_services.py) or [financial reporting](../../../backend/apps/analytics/financial_reporting.py). For seller net merchandise, subtract allocated discounts and merchandise refunds from gross. For example, 1,000 IRR gross less 100 IRR discount and 200 IRR refunded in the same window leaves 700 IRR. Use snapshot ownership, capture time for sales and confirmation time for refunds. Flag legacy fallback. A partial amount alone cannot determine refunded units.
3. For [scheduled delivery](../../../backend/apps/analytics/tasks.py), verify the report creation instant, timezone, commit-time publication, recovery and stale claims. Check [period semantics](../../../backend/docs/ANALYTICS_REPORT_CORRECTNESS.md) for the actual report type. Enforce seller scope before aggregation and private report access at download. Preserve [CSV safeguards](../../../backend/apps/common/exports.py).
4. Reconcile synthetic orders spanning two sellers, discounts, a later partial refund, a period boundary and empty results. Compare dashboard, export and source only where definitions match. For future BI give a proposal with data minimization, read-only access, lineage and acceptance criteria. Never export customer data or provision infrastructure as part of analysis.

## Evidence

From isolated `backend/` choose the relevant cases.

```sh
python manage.py test apps.analytics.tests.test_seller_analytics_api apps.analytics.tests.test_time_range_boundaries apps.analytics.tests.test_analytics_rbac_api --noinput
python manage.py test apps.analytics.tests.test_report_correctness_hardening apps.analytics.tests.test_private_reports apps.analytics.tests.test_analytics_export_api --noinput
```

Return definitions, example arithmetic, access results and unresolved discrepancies. Label capabilities as implemented, limited or proposed.
