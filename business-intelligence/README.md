# Mallbyte Business Intelligence

**Status · Product and architecture specifications.** This component defines how an internal reviewer could reconcile marketplace cash movements, seller obligations and stock positions. It contains documentation and the original workspace scaffold. No reporting schema, SQL view, ETL pipeline, PBIP project, semantic model, dashboard, ERP connector or n8n workflow is delivered here.

Mallbyte already has [Django analytics](../backend/apps/analytics/services/), [financial cash flow](../backend/apps/analytics/financial.py), [seller reporting](../backend/apps/analytics/seller_services.py) and [operational controls](../backend/apps/settlements/reconciliation.py). See [current architecture](../docs/architecture/CURRENT.md) for the application boundaries. The technical baseline for these specifications is `4fe90a54`. The live Linux database and licensing environment have not been verified.

**Readiness on 1 January 2027.** Neither the Power BI implementation nor an extraction from production is approved. The [readiness checklist](docs/READINESS_CHECKLIST.md) lists every open condition. The [project status](../docs/PROJECT_STATUS.md#power-bi) places them in the overall plan.

## Documentation

| Area | Document | Start here to answer |
| --- | --- | --- |
| Product | [Product requirements](docs/product/PRD.md) | Which decisions must the pilot support and what blocks release? |
| Product | [Application flows](docs/product/APP_FLOW.md) | Who can inspect a result, recover a failed refresh or authorize export? |
| Product | [Design brief](docs/product/DESIGN_BRIEF.md) | How should the six pages look, behave and communicate gaps? |
| Architecture | [Technical architecture](docs/architecture/TRD.md) | How can a Windows author work safely with a Linux-hosted application? |
| Architecture | [Dimensional model](docs/architecture/DATA_MODEL.md) | Which events can be summed together and at what grain? |
| Architecture | [Data lineage](docs/architecture/DATA_LINEAGE.md) | Which source changes can invalidate a visual? |
| Data engineering | [Source dictionary](docs/data-engineering/DATA_DICTIONARY.md) | What fields, constraints and sensitive data exist in Django? |
| Power BI | [KPI catalog](docs/power-bi/KPI_DEFINITIONS.md) | How do captures, GMV, commissions, refunds and balances differ? |
| Release | [Readiness checklist](docs/READINESS_CHECKLIST.md) | What must be true before building, and before production data is read? |

## Proposed architecture and phases

A future approved reader would extract one consistent, minimized cut from PostgreSQL reporting views. Power Query (M) would prepare dimensions and facts for an Import model in Microsoft Power BI Desktop. Explicit DAX measures would be reconciled to Django at compatible grain, period and currency before review. Existing Redis and Celery jobs continue serving the application. No BI write-back or additional service is assumed.

| Phase | Scope | Gate |
| --- | --- | --- |
| P0 · Current | Review the eight documents and resolve policy questions. | Named reviewers and explicit authorization for implementation. |
| P1-lite · First P1 exercise | One private Finance report with synthetic ledger-enabled history, restricted views, a verified batch and Desktop Import. | Automated checks, control totals, access tests, timings, version review and local rollback. |
| P1 · Internal MVP | Extend the same contracts to orders, payments, refunds and current inventory. | All mandatory scenarios, representative performance, recovery and release checks. No external distribution. |
| P2 · Expansion | Snapshot-backed merchandise, commissions, seller balances, products, purchase cohorts, shipment and audit views. Begin retaining approved observations. | Complete source coverage, privacy approval and operator handoff. |
| P3 · Conditional | Evaluate mature retention, growth, geography, forecasting, dedicated analytical storage and controlled sharing independently. | Evidence for each decision, including access, cost, history and licensing. |

## P1-lite Quick Start

This is a proposed learning sequence within P1. Each step adds one Power BI concept to the same governed architecture. The repository currently contains specifications only. No database or report setup is implied.

1. **Predict the figures.** Read the [worked example](docs/power-bi/KPI_DEFINITIONS.md#worked-reconciliation) and draw one order with a failure and a captured retry. On paper predict 950 captured, 95 refunded, 855 net IRR and a 50% captured attempt share across the entire scenario. Keep seller payouts outside cash flow.
2. **Prepare the source after implementation approval.** Use disposable, isolated PostgreSQL, ledger enabled and a known synthetic scenario with independent expected totals. The [demo seeder](../backend/apps/analytics/management/commands/seed_marketplace_demo.py) is optional. Verify ownership and historical coverage. Version the projections and automated tests. Prove the reader can access only approved views.
3. **Prove one cut.** Extract attempts, captures, confirmations and control totals through the [batch contract](docs/architecture/TRD.md#batch-contract). Inspect counts, hashes, currency totals and both refund gates. Test duplicate joins, a missing confirmation and a retry across midnight. Stop on failure.
4. **Learn Power Query.** In Desktop choose Get data → Text/CSV → Transform Data. Pin each input to one verified batch folder. Inspect Applied Steps, remove automatic guesses and set opaque keys to text, timestamps to UTC before deriving dates, flags to Boolean and bounded amounts to fixed decimal after precision checks. Compare row counts before and after each transformation. Keep control totals separate from facts.
5. **Build the star.** In Model view connect unique Date, Currency and Provider dimensions one-to-many to [F10, F02 and F03](docs/architecture/DATA_MODEL.md#fact-contracts). Use active, single-direction relationships from dimensions. Date means created, paid and confirmed respectively. A shared date slicer now selects a different event on each fact without joining payment rows together.
6. **Create and verify measures individually.** Use New measure with the [illustrative DAX](docs/power-bi/KPI_DEFINITIONS.md#illustrative-expressions), entering each definition with the Desktop equals separator. Sum each cash fact, subtract outflows and divide successful attempts by attempts created. Check a refund-only day for −95 net and a day without attempts for a blank share.
7. **Build the first [Finance page](docs/product/DESIGN_BRIEF.md#financial-dashboard).** Show the synthetic label, batch cut and currency. Place the three amounts above the daily matrix so each total can be explained. Label K24 by creation date. Compare the matrix against the manifest, change the period and repeat after refresh.
8. **Prove recovery.** Record query, model and page timings against agreed budgets. Verify that a corrupted copy fails closed and restore the last validated version. Review sanitized versioned definitions, lineage and results before expanding. Keep generated data and local report files private.

Full P1 adds the remaining mandatory reports and release checks. Managed deployment automation, larger history and separate infrastructure follow measurable needs and the [production readiness criteria](docs/product/PRD.md#delivery-and-success).

## Traceability matrix

Each row names the principal dependencies for one product requirement. TR01 expands to BI-TR-01, FL01 to BI-FL-01 and UX01 to BI-UX-01. DD identifies source dictionary entries, F proposed facts, L lineage routes and K KPI contracts. A reference to a blocked KPI records a limitation. The KPI's own gate takes precedence over the domain's earliest phase.

DD30 is restricted provenance evidence for TR01, TR06 and FL09 across every synthetic route using the demo seeder. The [batch contract](docs/architecture/TRD.md#batch-contract) also covers independent synthetic scenarios, replay, artifact storage and deletion.

DD27 (schedule), DD28 (generated report) and DD29 (administrative log) are context only. They feed no dashboard measure. Settlement checks run during extraction from P1-lite. Only P2 introduces F11 visuals. The early Finance exercise uses the K01–K03 and K24 subset of BI-FR-003 and BI-FR-008.

| Product requirement | Technical | Flow | Design | Source | Model | Lineage | Measures | Phase |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| BI-FR-001 · Executive overview | TR01 TR02 TR04 TR08 | FL01 FL02 | UX01 | DD06 DD08 DD09 | F01 F02 F03 | L01 L02 | K01 K02 K03 K04 | P1 |
| BI-FR-002 · Sales analytics | TR01 TR02 TR04 TR05 | FL02 FL03 | UX02 | DD06 DD07 DD08 DD09 DD10 DD11 DD24 DD25 | F01 F02 F04 | L01 L02 L03 | K04 K05 K06 K07 K08 K09 K19 | P1 / P2 |
| BI-FR-003 · Financial analytics | TR02 TR03 TR04 TR05 TR06 TR10 | FL03 FL04 FL08 | UX03 | DD06 DD07 DD08 DD09 DD10 DD11 DD12 DD13 DD18 DD21 | F02 F03 F04 F05 F08 F10 F11 | L02 L04 L07 | K01 K02 K03 K10 K11 K12 K23 K24 K27 K32 K33 K34 K35 K36 | P1-lite / P1 / P2 |
| BI-FR-004 · Customer analytics | TR03 TR04 TR09 | FL05 | UX05 | DD01 DD06 DD08 | F02 | L05 | K13 K14 K15 | P2 / P3 |
| BI-FR-005 · Seller performance | TR04 TR05 TR06 | FL06 | UX04 | DD02 DD07 DD08 DD09 DD10 DD11 DD12 | F04 F05 | L03 L04 | K07 K08 K09 K10 K11 K16 K17 K18 | P2 |
| BI-FR-006 · Product analytics | TR04 TR05 TR08 | FL02 FL06 | UX02 UX04 | DD03 DD04 DD05 DD07 DD08 DD09 DD10 DD11 | F04 | L03 | K07 K09 K19 | P2 |
| BI-FR-007 · Inventory analytics | TR01 TR04 TR07 TR08 | FL07 | UX06 | DD03 DD15 DD16 DD17 DD23 | F06 F09 | L06 | K20 K21 K22 | P1 / P2 / P3 |
| BI-FR-008 · Payments and refunds | TR01 TR02 TR04 TR05 TR06 TR10 | FL03 FL04 | UX03 | DD06 DD07 DD08 DD09 DD10 DD11 DD12 DD13 DD14 DD26 | F02 F03 F10 | L02 | K01 K02 K23 K24 | P1-lite / P1 |
| BI-FR-009 · Commissions and settlements | TR04 TR05 TR06 | FL04 FL06 | UX03 UX04 | DD08 DD09 DD10 DD11 DD12 DD18 | F04 F05 | L04 | K10 K11 K17 K18 K25 | P2 |
| BI-FR-010 · Operational analytics | TR02 TR06 TR08 TR10 | FL03 FL08 | UX03 UX06 | DD06 DD07 DD08 DD09 DD10 DD12 DD13 DD19 DD20 DD21 DD22 | F07 F08 F11 | L07 | K26 K27 K32 K33 K34 K35 K36 | P2 |
| BI-FR-011 · Geographic analytics | TR03 TR09 | FL02 FL05 | UX02 | DD06 | F01 | L08 | K28 | P3 |
| BI-FR-012 · Forecasting and advanced analytics | TR02 TR07 TR09 | FL02 FL07 | UX01 UX02 | DD08 DD10 DD16 | F02 F04 F06 | L02 L09 | K29 K30 K31 | P3 |

### Cross-cutting acceptance

The following gates apply across the linked domain rows. Follow their DD, F, L and K references above for the affected evidence. FL09, FL10 and FL11 govern refresh, access and recovery on every page.

| Requirement | Applies to | Technical and workflow evidence | Design and exit decision |
| --- | --- | --- | --- |
| BI-BR-001 · Financial trust | BI-FR-001, BI-FR-003, BI-FR-008, BI-FR-009 | TR02 TR05 FL03 FL04 | UX03 UX08 · P1 cash, P2 journal |
| BI-BR-002 · Attribution | BI-FR-002, BI-FR-005, BI-FR-006, BI-FR-009 | TR04 TR05 FL06 | UX02 UX04 · P2 |
| BI-BR-003 · Investigation | BI-FR-001, BI-FR-007, BI-FR-010 | TR07 TR10 FL07 FL08 | UX01 UX06 · P1 and P2 |
| BI-BR-004 · Controlled use | All domains | TR01 TR03 FL10 | UX12 · P1 onward |
| BI-NFR-001 · Freshness | All pages | TR06 TR10 FL09 | UX08 · P1 onward |
| BI-NFR-002 · Reconciliation | All monetary and count outputs | TR02 TR04 TR05 FL03 | UX11 · P1 onward |
| BI-NFR-003 · Privacy | All domains, especially BI-FR-004, BI-FR-005, BI-FR-011 | TR03 TR09 FL10 | UX12 · before access |
| BI-NFR-004 · Reproducibility | All domain rows | TR01 TR06 FL09 | UX07 UX08 · each release |
| BI-NFR-005 · Accessibility | All six page specifications | TR08 FL01 FL02 FL03 FL05 FL06 FL07 | UX09 UX10 · each client |
| BI-NFR-006 · Performance | All refreshes and visuals | TR07 TR08 FL09 | UX07 · before shared use |
| BI-NFR-007 · Recovery | Every approved cut | TR06 TR10 FL11 | UX08 UX12 · P1 onward |
| BI-NFR-008 · Distribution | All audiences | TR03 TR09 FL10 | UX12 · before any sharing |

**First implementation review.** Verify the effective flag and independently confirm [historical refund coverage](docs/architecture/TRD.md#refund-evidence-gate), timezone, private connectivity, buyer population, accounting definitions, retention and data access. Start with the [synthetic reconciliation case](docs/power-bi/KPI_DEFINITIONS.md#worked-reconciliation) and prove the same order cannot be counted twice. No paid Microsoft service or external distribution is a prerequisite for that work.
