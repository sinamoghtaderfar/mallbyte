---
name: business-intelligence
description: Handles Mallbyte business intelligence, reporting and analytics requests. Use when creating or changing analytics, SQL/reporting models, Power BI planning artifacts or ERP/data automation integrations.
---

# Business intelligence

Separate existing product behavior from the planning scaffold. Django analytics and operational reports are implemented under `backend/apps/analytics/`; `business-intelligence/` contains planning material and synthetic examples. No Power BI report, ERP connector or n8n automation is delivered.

## Workflow

1. Confirm the request’s target: existing Django analytics/reporting, BI planning, or a proposed external integration.
2. For current reporting behavior, trace services, models, API permissions, exports and tests in `backend/apps/analytics/`; preserve privacy, financial precision and access controls.
3. Treat Power BI, ERP, Power Query/DAX and n8n work as new capability, not existing integration. Make scope and source data explicit; do not claim connectivity or delivery without evidence.
4. Use synthetic or approved data only. Keep credentials, personal data and financial records out of examples, logs and external services.
5. Do not modify `business-intelligence/`, Power BI or ERP material unless the owner explicitly requests that scope.

## References

`business-intelligence/README.md`, `backend/apps/analytics/`, `docs/architecture/CURRENT.md`, `docs/architecture/DOMAIN_MODEL.md`, and `backend/docs/DEPENDENCY_SECURITY.md`.

## Validation

For Django reporting changes, use isolated backend tests and `ruff check apps/analytics config` from `backend/`. Validate export authorization, query bounds and decimal precision. For planning-only changes, validate links and clearly label proposals.
