# Documentation review checklist

15 December 2026 · [Report](DOCUMENTATION_AUDIT_REPORT.md) · [File changes](DOCUMENTATION_CHANGELOG.md)

The 855 baseline entries comprise 260 standalone artifacts and 595 embedded or supporting entries. Five new documents bring the review to 860 entries. Each path appears once in the main inventory. The final appendix lists additional implementation inputs separately. The [report](DOCUMENTATION_AUDIT_REPORT.md#checkpoint-findings) resolves the D and I references. Entries marked retained were reviewed and left unchanged. A dash means no correction or specific concern in the stated scope.

Source rows cover documentation in the file. The method names a nearby declaration or the file context used to examine the comments. Tests, migrations and settings are evidence, not proof of deployed behavior. Catalog rows cover generated metadata and catalog consistency. Translation quality requires language review. Screenshot review used decoding, dimensions and contact sheets. The original images remain historical and were not recaptured.

## Guides and records (114)

| Path | Category | Review | Finding | Correction | Verification | Remaining concern |
| --- | --- | --- | --- | --- | --- | --- |
| [.claude/skills/mallbyte-architecture/SKILL.md](.claude/skills/mallbyte-architecture/SKILL.md) | Engineering guidance | Updated | Scope or reference drift | Constrain external-effect guidance to expected practice and identify the layer test. | Text, links and paths | — |
| [.claude/skills/mallbyte-backend/SKILL.md](.claude/skills/mallbyte-backend/SKILL.md) | Engineering guidance | Updated | D12, D25 | Clarify scheduler ownership, error mapping and fulfilment boundaries. | Text, links and paths, command names | — |
| [.claude/skills/mallbyte-code-review/SKILL.md](.claude/skills/mallbyte-code-review/SKILL.md) | Engineering guidance | Retained | No discrepancy found | — | Text, links and paths | — |
| [.claude/skills/mallbyte-database/SKILL.md](.claude/skills/mallbyte-database/SKILL.md) | Engineering guidance | Updated | D18 | Qualify request locks and point to OTP migration compatibility. | Text, links and paths, command names | — |
| [.claude/skills/mallbyte-devops/SKILL.md](.claude/skills/mallbyte-devops/SKILL.md) | Engineering guidance | Updated | D07 | Correct network participants, mounts and deployment probes. | Text, links and paths, command names, Bash syntax | — |
| [.claude/skills/mallbyte-documentation/SKILL.md](.claude/skills/mallbyte-documentation/SKILL.md) | Engineering guidance | Updated | D21 | Replace an invalid shell placeholder and link audit references. | Text, links and paths, Bash syntax | — |
| [.claude/skills/mallbyte-frontend/SKILL.md](.claude/skills/mallbyte-frontend/SKILL.md) | Engineering guidance | Updated | D13 | Identify localized navigation, header labels and guard authority. | Text, links and paths | — |
| [.claude/skills/mallbyte-security/SKILL.md](.claude/skills/mallbyte-security/SKILL.md) | Engineering guidance | Updated | D18, D19 | Describe delegated challenges, keyed storage and authentication scope. | Text, links and paths | — |
| [.claude/skills/mallbyte-testing/SKILL.md](.claude/skills/mallbyte-testing/SKILL.md) | Engineering guidance | Updated | D04, D21 | Use a real test target and separate default mocks from opt-in live tests. | Text, links and paths, command names, Bash syntax | — |
| [CLAUDE.md](CLAUDE.md) | Engineering guidance | Updated | Scope or reference drift | Provide stable references to merged architecture and environment guidance. | Text, links and paths | — |
| [DOCUMENTATION_AUDIT_REPORT.md](DOCUMENTATION_AUDIT_REPORT.md) | Audit record | Created | New audit record | Record the baseline, corrections, remaining implementation concerns and validation limits. | Inventory and diff reconciliation | Snapshot only |
| [DOCUMENTATION_CHANGELOG.md](DOCUMENTATION_CHANGELOG.md) | Audit record | Created | New audit record | List exact paths and meaningful changes for the documentation-only diff. | Inventory and diff reconciliation | Snapshot only |
| [DOCUMENTATION_REVIEW_CHECKLIST.md](DOCUMENTATION_REVIEW_CHECKLIST.md) | Audit record | Created | New audit record | Record individual artifact status, findings, verification and remaining concerns. | Inventory and diff reconciliation | Snapshot only |
| [README.md](README.md) | guide | Updated | D02, D07, D24 | Connect the laboratory overview with current engineering and operational references. | Text, links and paths, command names, Bash syntax, SVG render | — |
| [backend/README.md](backend/README.md) | guide | Updated | D01, D02, D03, D04, D24 | Document OTP, MFA, cookies, health and address endpoints, safe testing and release boundaries. | Text, links and paths, command names, Bash syntax | — |
| [backend/docs/ACCOUNT_OWNERSHIP_ROLLOUT.md](backend/docs/ACCOUNT_OWNERSHIP_ROLLOUT.md) | Backend topic | Updated | Historical context | Preserve the historical topic record and identify the current contract. | Text, links and paths | Revision-specific |
| [backend/docs/ANALYTICS_REPORT_CORRECTNESS.md](backend/docs/ANALYTICS_REPORT_CORRECTNESS.md) | Backend topic | Updated | Historical context | Preserve the historical topic record and identify the current contract. | Text, links and paths | Revision-specific |
| [backend/docs/BACKEND_REMEDIATION_REPORT_FA.md](backend/docs/BACKEND_REMEDIATION_REPORT_FA.md) | Backend topic | Updated | Historical context | Preserve Persian findings and map the historical analytics module to its replacement. | Text, links and paths | Revision-specific |
| [backend/docs/CATALOG_INTEGRITY_AND_UPGRADE.md](backend/docs/CATALOG_INTEGRITY_AND_UPGRADE.md) | Backend topic | Updated | Historical context | Preserve the historical topic record and identify the current contract. | Text, links and paths | Revision-specific |
| [backend/docs/CATALOG_MODERATION_SECURITY.md](backend/docs/CATALOG_MODERATION_SECURITY.md) | Backend topic | Updated | Historical context | Distinguish prior topic evidence from the current release. | Text, links and paths | Revision-specific |
| [backend/docs/CHECKOUT_INTEGRITY.md](backend/docs/CHECKOUT_INTEGRITY.md) | Backend topic | Updated | Historical context | Preserve the historical topic record and identify the current contract. | Text, links and paths | Revision-specific |
| [backend/docs/CMS_QUERY_AND_WRITE_INTEGRITY.md](backend/docs/CMS_QUERY_AND_WRITE_INTEGRITY.md) | Backend topic | Updated | Historical context | Distinguish prior topic evidence from the current release. | Text, links and paths | Revision-specific |
| [backend/docs/COMMERCE_ACTION_TRANSACTIONS.md](backend/docs/COMMERCE_ACTION_TRANSACTIONS.md) | Backend topic | Updated | Historical context | Preserve the historical topic record and identify the current contract. | Text, links and paths | Revision-specific |
| [backend/docs/COMMERCE_AUTHORIZATION.md](backend/docs/COMMERCE_AUTHORIZATION.md) | Backend topic | Updated | Historical context | Preserve the historical topic record and identify the current contract. | Text, links and paths | Revision-specific |
| [backend/docs/COMMERCE_PAGINATION_AND_QUERIES.md](backend/docs/COMMERCE_PAGINATION_AND_QUERIES.md) | Backend topic | Updated | Historical context | Distinguish prior topic evidence from the current release. | Text, links and paths | Revision-specific |
| [backend/docs/CUSTOMER_RETURN_WORKFLOWS.md](backend/docs/CUSTOMER_RETURN_WORKFLOWS.md) | Backend topic | Updated | Historical context | Preserve the historical topic record and identify the current contract. | Text, links and paths | Revision-specific |
| [backend/docs/DEFAULT_ADDRESS_INTEGRITY.md](backend/docs/DEFAULT_ADDRESS_INTEGRITY.md) | Backend topic | Updated | Historical context | Distinguish prior topic evidence from the current release. | Text, links and paths | Revision-specific |
| [backend/docs/DEPENDENCY_SECURITY.md](backend/docs/DEPENDENCY_SECURITY.md) | Backend topic | Updated | D24 | Date the prior package record and identify the current lockfile evidence. | Text, links and paths | Revision-specific |
| [backend/docs/DJANGO_ADMIN_PRIVILEGE_BOUNDARIES.md](backend/docs/DJANGO_ADMIN_PRIVILEGE_BOUNDARIES.md) | Backend topic | Updated | Historical context | Distinguish prior topic evidence from the current release. | Text, links and paths | Revision-specific |
| [backend/docs/FINANCIAL_AUDIT_RECOVERY.md](backend/docs/FINANCIAL_AUDIT_RECOVERY.md) | Backend topic | Retained | Historical context | — | Text, links and paths | Revision-specific |
| [backend/docs/LOAD_AND_LAUNCH.md](backend/docs/LOAD_AND_LAUNCH.md) | Backend topic | Updated | D24 | Separate static smoke checks and local benchmarks from live testing. | Text, links and paths, Bash syntax | Revision-specific |
| [backend/docs/MFA_CHALLENGE_REVOCATION.md](backend/docs/MFA_CHALLENGE_REVOCATION.md) | Backend topic | Updated | Historical context | Distinguish prior topic evidence from the current release. | Text, links and paths | Revision-specific |
| [backend/docs/OPENAPI_CONTRACTS.md](backend/docs/OPENAPI_CONTRACTS.md) | Backend topic | Updated | Historical context | Locate the current generated contract and merged exception policy. | Text, links and paths, command names, Bash syntax | Revision-specific |
| [backend/docs/PRIVATE_FINANCIAL_AND_RETURN_MEDIA.md](backend/docs/PRIVATE_FINANCIAL_AND_RETURN_MEDIA.md) | Backend topic | Updated | Historical context | Preserve the historical topic record and identify the current contract. | Text, links and paths, command names | Revision-specific |
| [backend/docs/PRIVILEGED_MFA_RUNBOOK.md](backend/docs/PRIVILEGED_MFA_RUNBOOK.md) | Runbook | Updated | Scope or reference drift | Qualify the first-enrolment approval exception and challenge fields. | Text, links and paths, command names, Bash syntax | Live procedure untested |
| [backend/docs/PRODUCTION_RUNBOOK.md](backend/docs/PRODUCTION_RUNBOOK.md) | Runbook | Updated | D08, D23 | Build before initialization and start the full backend stack with explicit interpolation. | Text, links and paths, command names, Bash syntax | Live procedure untested |
| [backend/docs/RBAC_ACCOUNT_SECURITY.md](backend/docs/RBAC_ACCOUNT_SECURITY.md) | Backend topic | Updated | Historical context | Preserve the historical topic record and identify the current contract. | Text, links and paths | Revision-specific |
| [backend/docs/RBAC_API_VALIDATION.md](backend/docs/RBAC_API_VALIDATION.md) | Backend topic | Updated | Historical context | Distinguish prior topic evidence from the current release. | Text, links and paths | Revision-specific |
| [backend/docs/REFUND_CONSISTENCY.md](backend/docs/REFUND_CONSISTENCY.md) | Backend topic | Updated | Historical context | Preserve the historical topic record and identify the current contract. | Text, links and paths | Revision-specific |
| [backend/docs/RETURN_INVENTORY_RESTORATION.md](backend/docs/RETURN_INVENTORY_RESTORATION.md) | Backend topic | Updated | Historical context | Distinguish prior topic evidence from the current release. | Text, links and paths | Revision-specific |
| [backend/docs/SALEABLE_STOCK_AVAILABILITY.md](backend/docs/SALEABLE_STOCK_AVAILABILITY.md) | Backend topic | Updated | Historical context | Distinguish prior topic evidence from the current release. | Text, links and paths | Revision-specific |
| [backend/docs/SHIPMENT_TERMINAL_ORDER_INTEGRITY.md](backend/docs/SHIPMENT_TERMINAL_ORDER_INTEGRITY.md) | Backend topic | Updated | Historical context | Preserve the historical topic record and identify the current contract. | Text, links and paths | Revision-specific |
| [backend/docs/STAGING_AND_RECOVERY.md](backend/docs/STAGING_AND_RECOVERY.md) | Runbook | Updated | D08, D09 | Build before initialization and start the full backend stack with explicit interpolation. | Text, links and paths, command names, Bash syntax | Live procedure untested |
| [backend/docs/SUPPORT_TRANSITION_INTEGRITY.md](backend/docs/SUPPORT_TRANSITION_INTEGRITY.md) | Backend topic | Updated | Historical context | Distinguish prior topic evidence from the current release. | Text, links and paths | Revision-specific |
| [backend/docs/TRUSTED_PROXY_IP.md](backend/docs/TRUSTED_PROXY_IP.md) | Backend topic | Updated | D23 | Separate authentication throttles from telemetry settings. | Text, links and paths | — |
| [backend/docs/observability/RUNBOOK_AI_DIAGNOSIS.md](backend/docs/observability/RUNBOOK_AI_DIAGNOSIS.md) | Runbook | Updated | D04, D11 | Distinguish offline tests from billable consented calls and the actual server environment. | Text, links and paths, command names, Bash syntax | Live procedure untested |
| [backend/docs/observability/RUNBOOK_CELERY_RESTART.md](backend/docs/observability/RUNBOOK_CELERY_RESTART.md) | Runbook | Updated | D10 | Use matching environment or project units and describe approval rechecks. | Text, links and paths, Bash syntax | Live procedure untested |
| [backend/docs/observability/RUNBOOK_DIAGNOSIS_QUALITY.md](backend/docs/observability/RUNBOOK_DIAGNOSIS_QUALITY.md) | Runbook | Updated | D04, D11 | State the scrubbed description threshold, supported endpoints and limits of sanitization. | Text, links and paths | Live procedure untested |
| [backend/docs/observability/RUNBOOK_INCIDENTS.md](backend/docs/observability/RUNBOOK_INCIDENTS.md) | Runbook | Retained | No discrepancy found | — | Text, links and paths | Live procedure untested |
| [backend/docs/observability/RUNBOOK_OPERATION_RECOVERY.md](backend/docs/observability/RUNBOOK_OPERATION_RECOVERY.md) | Runbook | Updated | D10 | Use matching environment or project units and describe approval rechecks. | Text, links and paths, command names, Bash syntax | Live procedure untested |
| [backend/docs/observability/RUNBOOK_REDIS.md](backend/docs/observability/RUNBOOK_REDIS.md) | Runbook | Updated | D10, D22 | Identify backend-only commands and distinguish managed Redis recovery. | Text, links and paths, Bash syntax | Live procedure untested |
| [backend/docs/support/PRIVATE_ATTACHMENTS.md](backend/docs/support/PRIVATE_ATTACHMENTS.md) | Backend topic | Retained | No discrepancy found | — | Text, links and paths, command names | — |
| [business-intelligence/README.md](business-intelligence/README.md) | BI planning | Updated | Scope or reference drift | Separate planned Power BI work from the implemented Django reports. | Text, links and paths | Scaffold only |
| [docs/account-lifecycle/README.md](docs/account-lifecycle/README.md) | guide | Updated | Scope or reference drift | Label retained screenshot evidence and link the current design. | Text, links and paths | — |
| [docs/appearance/README.md](docs/appearance/README.md) | Evidence record | Updated | Historical context | Label retained screenshot evidence and link the current design. | Text, links and paths, Bash syntax | Revision-specific |
| [docs/architecture/API_ARCHITECTURE.md](docs/architecture/API_ARCHITECTURE.md) | Architecture | Updated | D18, D25 | Sync diagram and review api architecture. | Text, links and paths, command names, SVG render and decision scope | Dated references |
| [docs/architecture/ARCHITECTURE_AS_IS.md](docs/architecture/ARCHITECTURE_AS_IS.md) | Architecture | Updated | D17 | Correct current service locations, internal calls and precision. | Text, links and paths and decision scope | Dated references |
| [docs/architecture/ARCHITECTURE_AUDIT.md](docs/architecture/ARCHITECTURE_AUDIT.md) | Architecture | Updated | Scope or reference drift | Label the evidence revision and link the merged implementation. | Text, links and paths, command names, Bash syntax and decision scope | Dated references |
| [docs/architecture/ARCHITECTURE_ROADMAP.md](docs/architecture/ARCHITECTURE_ROADMAP.md) | Architecture | Updated | D16, D19 | Disambiguate the original A5 and B5 proposals from the delivered scope. | Text, links and paths, command names, SVG render and decision scope | Proposals remain |
| [docs/architecture/ARCHITECTURE_TO_BE.md](docs/architecture/ARCHITECTURE_TO_BE.md) | Architecture | Updated | Scope or reference drift | Label the evidence revision and link the merged implementation. | Text, links and paths, SVG render and decision scope | Proposals remain |
| [docs/architecture/COMPONENT_ARCHITECTURE.md](docs/architecture/COMPONENT_ARCHITECTURE.md) | Architecture | Updated | Scope or reference drift | Sync diagram and review component architecture. | Text, links and paths, SVG render and decision scope | Dated references |
| [docs/architecture/CURRENT.md](docs/architecture/CURRENT.md) | Architecture | Created | New reference | Consolidate merged security, commerce, service boundaries, delivery contracts and verification sources. | Text, links and paths, command names and decision scope | See model findings |
| [docs/architecture/DATABASE_ARCHITECTURE.md](docs/architecture/DATABASE_ARCHITECTURE.md) | Architecture | Updated | D16 | Sync diagram and review database architecture. | Text, links and paths, SVG render and decision scope | Dated references |
| [docs/architecture/DATA_FLOW.md](docs/architecture/DATA_FLOW.md) | Architecture | Updated | D12, D17 | Sync diagram and review data flow. | Text, links and paths, SVG render and decision scope | Dated references |
| [docs/architecture/DEPENDENCY_MAP.md](docs/architecture/DEPENDENCY_MAP.md) | Architecture | Updated | Scope or reference drift | Label the evidence revision and link the merged implementation. | Text, links and paths, SVG render and decision scope | Dated references |
| [docs/architecture/DEPLOYMENT_ARCHITECTURE.md](docs/architecture/DEPLOYMENT_ARCHITECTURE.md) | Architecture | Updated | Scope or reference drift | Sync diagram and review deployment architecture. | Text, links and paths, command names, SVG render and decision scope | Dated references |
| [docs/architecture/DESIGN_PATTERNS.md](docs/architecture/DESIGN_PATTERNS.md) | Architecture | Updated | Scope or reference drift | Label the evidence revision and link the merged implementation. | Text, links and paths and decision scope | Dated references |
| [docs/architecture/DOMAIN_MODEL.md](docs/architecture/DOMAIN_MODEL.md) | Architecture | Updated | D26 | Sync diagram and review domain model. | Text, links and paths, SVG render and decision scope | Dated references |
| [docs/architecture/FINDINGS_REGISTER.md](docs/architecture/FINDINGS_REGISTER.md) | Architecture | Updated | D19, D25 | Retain historical findings and identify the merged remediation, model guard limits and provider-specific handling. | Text, links and paths and decision scope | See open scope |
| [docs/architecture/README.md](docs/architecture/README.md) | Architecture | Updated | Scope or reference drift | Direct readers to merged status and separate original from refreshed evidence. | Text, links and paths and decision scope | See open scope |
| [docs/architecture/SYSTEM_CONTEXT.md](docs/architecture/SYSTEM_CONTEXT.md) | Architecture | Updated | Scope or reference drift | Sync diagram and review system context. | Text, links and paths, SVG render and decision scope | Dated references |
| [docs/architecture/adr/0001-modular-monolith.md](docs/architecture/adr/0001-modular-monolith.md) | ADR | Retained | No discrepancy found | — | Text, links and paths and decision scope | Dated references |
| [docs/architecture/adr/0002-database-enforced-integrity.md](docs/architecture/adr/0002-database-enforced-integrity.md) | ADR | Retained | No discrepancy found | — | Text, links and paths and decision scope | Dated references |
| [docs/architecture/adr/0003-request-scoped-transaction.md](docs/architecture/adr/0003-request-scoped-transaction.md) | ADR | Updated | D18 | Separate the accepted implementation from original decision context. | Text, links and paths and decision scope | Dated references |
| [docs/architecture/adr/0004-singleton-beat-advisory-lock.md](docs/architecture/adr/0004-singleton-beat-advisory-lock.md) | ADR | Retained | No discrepancy found | — | Text, links and paths and decision scope | Dated references |
| [docs/architecture/adr/0005-ledger-flag-and-signed-bridge.md](docs/architecture/adr/0005-ledger-flag-and-signed-bridge.md) | ADR | Retained | No discrepancy found | — | Text, links and paths and decision scope | Dated references |
| [docs/architecture/adr/0006-client-rendered-frontend.md](docs/architecture/adr/0006-client-rendered-frontend.md) | ADR | Updated | D20 | Record public CMS body rendering. | Text, links and paths and decision scope | Dated references |
| [docs/architecture/adr/0101-application-service-layer.md](docs/architecture/adr/0101-application-service-layer.md) | ADR | Updated | D25 | Separate the accepted implementation from original decision context. | Text, links and paths and decision scope | Dated references |
| [docs/architecture/adr/0102-explicit-state-transitions.md](docs/architecture/adr/0102-explicit-state-transitions.md) | ADR | Updated | D26 | Separate the accepted implementation from original decision context. | Text, links and paths and decision scope | Dated references |
| [docs/architecture/adr/0103-payment-gateway-port.md](docs/architecture/adr/0103-payment-gateway-port.md) | ADR | Updated | Scope or reference drift | Mark the provider proposal as intentionally deferred. | Text, links and paths and decision scope | Proposals remain |
| [docs/architecture/adr/0104-retain-history-on-catalog-delete.md](docs/architecture/adr/0104-retain-history-on-catalog-delete.md) | ADR | Updated | Scope or reference drift | Separate the accepted implementation from original decision context. | Text, links and paths and decision scope | Proposals remain |
| [docs/architecture/adr/0105-module-dependency-rules.md](docs/architecture/adr/0105-module-dependency-rules.md) | ADR | Updated | Scope or reference drift | Separate the accepted implementation from original decision context. | Text, links and paths and decision scope | Dated references |
| [docs/architecture/adr/0106-schedule-registry.md](docs/architecture/adr/0106-schedule-registry.md) | ADR | Updated | D12 | Record the actual registry contract and retained manual schedule. | Text, links and paths and decision scope | Dated references |
| [docs/architecture/adr/README.md](docs/architecture/adr/README.md) | ADR | Updated | D18, D20 | Reconcile accepted, partially implemented and proposed decisions. | Text, links and paths and decision scope | See open scope |
| [docs/architecture/diagrams/README.md](docs/architecture/diagrams/README.md) | Architecture | Updated | Scope or reference drift | Identify measured baseline graphs and fail validation commands on mismatch. | Text, links and paths, Bash syntax, SVG render and decision scope | See open scope |
| [docs/catalog-cart-verification/README.md](docs/catalog-cart-verification/README.md) | Evidence record | Updated | Historical context | Label retained screenshot evidence and link the current design. | Text, links and paths, Bash syntax | Revision-specific |
| [docs/ci-gate.md](docs/ci-gate.md) | guide | Updated | D15 | Scope the no-deployment statement to disposable CI fixtures. | Text, links and paths | — |
| [docs/cms-placement-verification/README.md](docs/cms-placement-verification/README.md) | Evidence record | Updated | Historical context | Label retained screenshot evidence and link the current design. | Text, links and paths | Revision-specific |
| [docs/cms-storefront.md](docs/cms-storefront.md) | operator procedure | Retained | No discrepancy found | — | Text, links and paths, command names, Bash syntax | Live procedure untested |
| [docs/deployment.md](docs/deployment.md) | operator procedure | Updated | D05, D06, D08, D23 | Specify the signed-off release checks, initialization, cookie origins and gateway boundary. | Text, links and paths, command names | Live procedure untested |
| [docs/design-system.md](docs/design-system.md) | guide | Retained | No discrepancy found | — | Text, links and paths | — |
| [docs/i18n/README.md](docs/i18n/README.md) | guide | Updated | D04, D06, D13, D14, D15 | Clarify locale persistence, message display, typed choices and safe migration review. | Text, links and paths, command names, Bash syntax | — |
| [docs/i18n/conventions.md](docs/i18n/conventions.md) | guide | Updated | D13 | Document the language-name exception for English option text. | Text, links and paths | — |
| [docs/i18n/glossary.md](docs/i18n/glossary.md) | guide | Retained | No discrepancy found | — | Text, links and paths | — |
| [docs/i18n/implementation-status.md](docs/i18n/implementation-status.md) | Evidence record | Retained | Historical context | — | Text, links and paths, command names, Bash syntax | Revision-specific |
| [docs/i18n/verification/README.md](docs/i18n/verification/README.md) | Evidence record | Updated | D15 | Identify the original local rehearsal and the separate runner. | Text, links and paths, command names, Bash syntax | Local fixtures required |
| [docs/linux-verification.md](docs/linux-verification.md) | Evidence record | Updated | D04, D05, D07 | Require localized content and separate redirect checks. Identify archived inputs. | Text, links and paths, command names, Bash syntax | Revision-specific |
| [docs/marketplace-demo.md](docs/marketplace-demo.md) | operator procedure | Updated | D22 | Remove the machine-specific checkout path. | Text, links and paths, command names, Bash syntax | Live procedure untested |
| [docs/media-optimization.md](docs/media-optimization.md) | operator procedure | Retained | No discrepancy found | — | Text, links and paths, command names, Bash syntax | Live procedure untested |
| [docs/media-optimization/README.md](docs/media-optimization/README.md) | Evidence record | Updated | Historical context | Label retained screenshot evidence and link the current design. | Text, links and paths | Revision-specific |
| [docs/migration-report.md](docs/migration-report.md) | Evidence record | Retained | Historical context | — | Text, links and paths, Bash syntax | Revision-specific |
| [docs/ports-and-environments.md](docs/ports-and-environments.md) | guide | Created | New reference | Map development, CI, browser and remote ports to the settings that actually control them. | Text, links and paths | Earlier 3001 cause unknown |
| [docs/privileged-role-onboarding.md](docs/privileged-role-onboarding.md) | operator procedure | Retained | No discrepancy found | — | Text, links and paths, command names, Bash syntax, SVG render | Live procedure untested |
| [docs/seller-offboarding.md](docs/seller-offboarding.md) | operator procedure | Updated | D04 | Extend test isolation to background services. | Text, links and paths, command names, Bash syntax, SVG render | Live procedure untested |
| [docs/server-bootstrap.md](docs/server-bootstrap.md) | operator procedure | Updated | D03, D09, D12 | Separate scheduler ownership, liveness and recovery evidence. | Text, links and paths, command names, Bash syntax, SVG render | Live procedure untested |
| [docs/verification/media-initialization/README.md](docs/verification/media-initialization/README.md) | Evidence record | Updated | Historical context | Label retained screenshot evidence and link the current design. | Text, links and paths | Revision-specific |
| [frontend/README.md](frontend/README.md) | guide | Updated | D01, D06, D07, D15, D20 | Correct localized routing, auth branches, environment guidance, browser scope and historical status. | Text, links and paths, Bash syntax, SVG render | — |
| [frontend/docs/FRONTEND_PRODUCTION.md](frontend/docs/FRONTEND_PRODUCTION.md) | operator procedure | Updated | D06 | Set the public SEO origin explicitly and use a quiet preflight. | Text, links and paths, Bash syntax | Live procedure untested |
| [frontend/docs/PLAYWRIGHT_E2E.md](frontend/docs/PLAYWRIGHT_E2E.md) | guide | Updated | D15 | Describe all default spec areas, browser overrides and opt-in boundary. | Text, links and paths, Bash syntax | — |
| [frontend/docs/design-system.md](frontend/docs/design-system.md) | guide | Updated | D13 | Describe responsive native controls and Persian type. | Text, links and paths | — |
| [frontend/docs/ui-evidence/foundation/README.md](frontend/docs/ui-evidence/foundation/README.md) | Evidence record | Updated | Historical context | Label retained screenshot evidence and link the current design. | Text, links and paths | Revision-specific |
| [frontend/docs/ui-evidence/phase4/README.md](frontend/docs/ui-evidence/phase4/README.md) | Evidence record | Updated | Historical context | Label retained screenshot evidence and link the current design. | Text, links and paths | Revision-specific |
| [frontend/docs/ui-evidence/redesign/README.md](frontend/docs/ui-evidence/redesign/README.md) | Evidence record | Updated | Historical context | Label retained screenshot evidence and link the current design. | Text, links and paths | Revision-specific |
| [frontend/src/app/fonts/README.md](frontend/src/app/fonts/README.md) | guide | Updated | D13 | Use actual Persian body content as the script example. | Text, links and paths | — |

## Diagram sources (31)

| Path | Category | Review | Finding | Correction | Verification | Remaining concern |
| --- | --- | --- | --- | --- | --- | --- |
| `docs/architecture/diagrams/c4-1-system-context.mmd` | Mermaid | Updated | Flow drift | Require consent in the optional provider flow. | SVG and embed match | — |
| `docs/architecture/diagrams/c4-2-containers.mmd` | Mermaid | Updated | Flow drift | Include server-rendered CMS bodies and avoid assuming an external database version. | SVG and embed match | — |
| `docs/architecture/diagrams/c4-3-backend-components.mmd` | Mermaid | Updated | Flow drift | Identify registry ownership and analytics service package. | SVG and embed match | — |
| `docs/architecture/diagrams/c4-3-commerce-components.mmd` | Mermaid | Updated | Flow drift | Route seller and staff actions through the current workflow functions and capture through shared side effects. | SVG and embed match | — |
| `docs/architecture/diagrams/c4-3-frontend-components.mmd` | Mermaid | Updated | Flow drift | Locate the verification page, SSR CMS content and central guard map. | SVG and embed match | — |
| `docs/architecture/diagrams/dataflow-commerce.mmd` | Mermaid | Updated | D17 | Show payment success notification in the shared path. | SVG and embed match | — |
| `docs/architecture/diagrams/dataflow-observability.mmd` | Mermaid | Updated | Flow drift | Distinguish optional redacted external requests from stored diagnosis. | SVG and embed match | — |
| `docs/architecture/diagrams/deployment-local.mmd` | Mermaid | Updated | Flow drift | Identify host port defaults separately from container ports. | SVG and embed match | — |
| `docs/architecture/diagrams/deployment-production.mmd` | Mermaid | Updated | Flow drift | Separate intended production topology from the audit's past run count and private volumes. | SVG and embed match | — |
| `docs/architecture/diagrams/domain-context-map.mmd` | Mermaid | Updated | Flow drift | Use actual model names and separate analytics reads from report writes. | SVG and embed match | — |
| `docs/architecture/diagrams/erd-catalog-inventory.mmd` | Mermaid | Updated | D16 | Correct protected product history, optional category, brand and banner targets, and transfer directions. | SVG and embed match, models and migrations | — |
| `docs/architecture/diagrams/erd-fulfilment-returns-settlements.mmd` | Mermaid | Updated | D16 | Correct optional shipment and ledger references and the return-line minimum at schema level. | SVG and embed match, models and migrations | — |
| `docs/architecture/diagrams/erd-identity-access.mmd` | Mermaid | Updated | D16 | Show the keyed OTP field and nullable admin and target references. | SVG and embed match, models and migrations | — |
| `docs/architecture/diagrams/erd-ordering-payments.mmd` | Mermaid | Updated | D16 | Correct warehouse and usage optionality and distinguish database child cardinality from checkout rules. | SVG and embed match, models and migrations | — |
| `docs/architecture/diagrams/flow-celery-processing.mmd` | Mermaid | Updated | D12 | Show automated analytics installation and separate registry validation from dispatch. | SVG and embed match | — |
| `docs/architecture/diagrams/flow-inventory-reservation.mmd` | Mermaid | Retained | No discrepancy found | — | SVG and embed match | — |
| `docs/architecture/diagrams/module-dependency-contexts.mmd` | Mermaid | Retained | No discrepancy found | — | SVG and embed match | Baseline imports |
| `docs/architecture/diagrams/module-dependency-identity-core.mmd` | Mermaid | Retained | No discrepancy found | — | SVG and embed match | Baseline imports |
| `docs/architecture/diagrams/roadmap-dependencies.mmd` | Mermaid | Retained | No discrepancy found | — | SVG and embed match | Proposal |
| `docs/architecture/diagrams/seq-authentication.mmd` | Mermaid | Updated | D19 | Show keyed OTP verification, privileged enrolment and cookie issuance. | SVG and embed match | — |
| `docs/architecture/diagrams/seq-authorization-request.mmd` | Mermaid | Updated | D18, D25 | Distinguish short mail transactions, lock modes and rollback paths. | SVG and embed match | — |
| `docs/architecture/diagrams/seq-checkout.mmd` | Mermaid | Retained | No discrepancy found | — | SVG and embed match | — |
| `docs/architecture/diagrams/seq-payment-capture.mmd` | Mermaid | Updated | D17 | Attribute success side effects to the shared transition and identify entry points. | SVG and embed match | — |
| `docs/architecture/diagrams/seq-refund.mmd` | Mermaid | Updated | Flow drift | Remove fragile baseline line references. | SVG and embed match | — |
| `docs/architecture/diagrams/state-order.mmd` | Mermaid | Updated | D26 | Locate fulfilment services and describe aggregation criteria. | SVG and embed match | — |
| `docs/architecture/diagrams/state-payment.mmd` | Mermaid | Updated | D26 | Identify the model table and distinguish failure from terminal cancellation. | SVG and embed match | — |
| `docs/architecture/diagrams/state-return.mmd` | Mermaid | Updated | D26 | Separate reserved source states from ordinary API flow and terminal choices. | SVG and embed match | — |
| `docs/architecture/diagrams/state-shipment.mmd` | Mermaid | Updated | D26 | Show extra model exits for reserved shipment states. | SVG and embed match | — |
| `docs/architecture/diagrams/target-architecture.mmd` | Mermaid | Retained | No discrepancy found | — | SVG and embed match | Proposal |
| `docs/architecture/diagrams/target-dependency-rules.mmd` | Mermaid | Retained | No discrepancy found | — | SVG and embed match | Proposal |
| `docs/architecture/diagrams/uml-component-platform.mmd` | Mermaid | Updated | Flow drift | Remove the erroneous Redis restart arrow and describe scheduler initialization. | SVG and embed match | — |

## Historical screenshots (106)

| Path | Category | Review | Finding | Correction | Verification | Remaining concern |
| --- | --- | --- | --- | --- | --- | --- |
| `docs/account-lifecycle/confirm-desktop.png` | UI evidence | Retained | 1360 × 920 px | — | Decode and visual review | Historical capture |
| `docs/account-lifecycle/confirm-mobile.png` | UI evidence | Retained | 390 × 844 px | — | Decode and visual review | Historical capture |
| `docs/account-lifecycle/confirm-tablet.png` | UI evidence | Retained | 768 × 1024 px | — | Decode and visual review | Historical capture |
| `docs/account-lifecycle/deleted-account.png` | UI evidence | Retained | 1360 × 920 px | — | Decode and visual review | Historical capture |
| `docs/appearance/before-admin.jpg` | UI evidence | Retained | 1280 × 960 px | — | Decode and visual review | Historical capture |
| `docs/appearance/before-home.jpg` | UI evidence | Retained | 1440 × 900 px | — | Decode and visual review | Historical capture |
| `docs/appearance/before-product.jpg` | UI evidence | Retained | 390 × 900 px | — | Decode and visual review | Historical capture |
| `docs/appearance/dark-admin.jpg` | UI evidence | Retained | 1440 × 900 px | — | Decode and visual review | Historical capture |
| `docs/appearance/dark-auth-desktop.jpg` | UI evidence | Retained | 1440 × 900 px | — | Decode and visual review | Historical capture |
| `docs/appearance/dark-auth.jpg` | UI evidence | Retained | 390 × 900 px | — | Decode and visual review | Historical capture |
| `docs/appearance/dark-home.jpg` | UI evidence | Retained | 1440 × 900 px | — | Decode and visual review | Historical capture |
| `docs/appearance/dark-product.jpg` | UI evidence | Retained | 390 × 900 px | — | Decode and visual review | Historical capture |
| `docs/appearance/dark-seller.jpg` | UI evidence | Retained | 1440 × 900 px | — | Decode and visual review | Historical capture |
| `docs/appearance/light-admin.jpg` | UI evidence | Retained | 1440 × 900 px | — | Decode and visual review | Historical capture |
| `docs/appearance/light-home.jpg` | UI evidence | Retained | 1440 × 900 px | — | Decode and visual review | Historical capture |
| `docs/appearance/light-product.jpg` | UI evidence | Retained | 390 × 900 px | — | Decode and visual review | Historical capture |
| `docs/catalog-cart-verification/cart-after.jpg` | UI evidence | Retained | 1440 × 698 px | — | Decode and visual review | Historical capture |
| `docs/catalog-cart-verification/cart-before.jpg` | UI evidence | Retained | 1440 × 698 px | — | Decode and visual review | Historical capture |
| `docs/catalog-cart-verification/category-after.jpg` | UI evidence | Retained | 1408 × 4528 px | — | Decode and visual review | Historical capture |
| `docs/catalog-cart-verification/category-before.jpg` | UI evidence | Retained | 1408 × 1347 px | — | Decode and visual review | Historical capture |
| `docs/cms-placement-verification/category-grid.jpg` | UI evidence | Retained | 820 × 573 px | — | Decode and visual review | Historical capture |
| `docs/cms-placement-verification/category_top.jpg` | UI evidence | Retained | 772 × 337 px | — | Decode and visual review | Historical capture |
| `docs/cms-placement-verification/checkout.jpg` | UI evidence | Retained | 358 × 90 px | — | Decode and visual review | Historical capture |
| `docs/cms-placement-verification/global.jpg` | UI evidence | Retained | 1408 × 114 px | — | Decode and visual review | Historical capture |
| `docs/cms-placement-verification/home_hero.jpg` | UI evidence | Retained | 1408 × 641 px | — | Decode and visual review | Historical capture |
| `docs/cms-placement-verification/home_middle.jpg` | UI evidence | Retained | 390 × 456 px | — | Decode and visual review | Historical capture |
| `docs/cms-placement-verification/home_top.jpg` | UI evidence | Retained | 820 × 336 px | — | Decode and visual review | Historical capture |
| `docs/cms-placement-verification/product_detail.jpg` | UI evidence | Retained | 1344 × 390 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/admin--admin--tr-light-1440.webp` | UI evidence | Retained | 1440 × 1590 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/admin--admin-users--fa-dark-1440.webp` | UI evidence | Retained | 1440 × 1016 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/admin--cms-translations--fa-dark-1024.webp` | UI evidence | Retained | 1024 × 1049 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/admin--cms-translations--tr-light-1440.webp` | UI evidence | Retained | 1440 × 1016 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/customer--orders--de-light-1440.webp` | UI evidence | Retained | 1440 × 1046 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/customer--profile--fa-dark-390.webp` | UI evidence | Retained | 390 × 2400 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/public--content-page--fa-light-1440.webp` | UI evidence | Retained | 1440 × 1202 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/public--faq--tr-dark-1024.webp` | UI evidence | Retained | 1024 × 1100 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/public--home--de-light-390.webp` | UI evidence | Retained | 390 × 2400 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/public--home--en-light-1440.webp` | UI evidence | Retained | 1440 × 1800 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/public--home--fa-dark-1440.webp` | UI evidence | Retained | 1440 × 1800 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/public--home--tr-dark-768.webp` | UI evidence | Retained | 768 × 2200 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/public--product-detail--fa-light-390.webp` | UI evidence | Retained | 390 × 2400 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/public--product-detail--tr-light-390.webp` | UI evidence | Retained | 390 × 2400 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/public--product-fallback--de-dark-1440.webp` | UI evidence | Retained | 1440 × 1800 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/public--products--fa-light-1024.webp` | UI evidence | Retained | 1024 × 1800 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/public--sign-in--fa-dark-768.webp` | UI evidence | Retained | 768 × 1024 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/seller--product-translations--de-dark-768.webp` | UI evidence | Retained | 768 × 2200 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/seller--product-translations--fa-light-1440.webp` | UI evidence | Retained | 1440 × 1800 px | — | Decode and visual review | Historical capture |
| `docs/i18n/verification/seller--seller-dashboard--de-light-1440.webp` | UI evidence | Retained | 1440 × 1066 px | — | Decode and visual review | Historical capture |
| `docs/media-optimization/desktop-category.png` | UI evidence | Retained | 1440 × 900 px | — | Decode and visual review | Historical capture |
| `docs/media-optimization/mobile-home.png` | UI evidence | Retained | 390 × 900 px | — | Decode and visual review | Historical capture |
| `docs/media-optimization/tablet-gallery.png` | UI evidence | Retained | 820 × 900 px | — | Decode and visual review | Historical capture |
| `docs/privileged-onboarding/01-assignment.png` | UI evidence | Retained | 1360 × 920 px | — | Decode and visual review | Historical capture |
| `docs/privileged-onboarding/02-onboarding.png` | UI evidence | Retained | 1200 × 860 px | — | Decode and visual review | Historical capture |
| `docs/privileged-onboarding/03-approval.png` | UI evidence | Retained | 1360 × 920 px | — | Decode and visual review | Historical capture |
| `docs/privileged-onboarding/04-authenticator.png` | UI evidence | Retained | 1200 × 860 px | — | Decode and visual review | Historical capture |
| `docs/privileged-onboarding/05-recovery.png` | UI evidence | Retained | 1200 × 860 px | — | Decode and visual review | Historical capture |
| `docs/privileged-onboarding/06-cms.png` | UI evidence | Retained | 1200 × 860 px | — | Decode and visual review | Historical capture |
| `docs/privileged-onboarding/07-session-active.png` | UI evidence | Retained | 1360 × 920 px | — | Decode and visual review | Historical capture |
| `docs/privileged-onboarding/08-session-revoked.png` | UI evidence | Retained | 1360 × 920 px | — | Decode and visual review | Historical capture |
| `docs/seller-offboarding/completion.png` | UI evidence | Retained | 936 × 866 px | — | Decode and visual review | Historical capture |
| `docs/seller-offboarding/finance-tablet.png` | UI evidence | Retained | 720 × 886 px | — | Decode and visual review | Historical capture |
| `docs/seller-offboarding/restriction.png` | UI evidence | Retained | 936 × 654 px | — | Decode and visual review | Historical capture |
| `docs/seller-offboarding/seller-mobile.png` | UI evidence | Retained | 358 × 838 px | — | Decode and visual review | Historical capture |
| `docs/verification/media-initialization/storefront.png` | UI evidence | Retained | 1050 × 800 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/foundation/after-home-1440.png` | UI evidence | Retained | 1440 × 1806 px | — | Decode and visual review, SHA-256 | Historical capture |
| `frontend/docs/ui-evidence/foundation/after-menu-long-cms-390.png` | UI evidence | Retained | 390 × 3399 px | — | Decode and visual review, SHA-256 | Historical capture |
| `frontend/docs/ui-evidence/foundation/after-notification-long-390.png` | UI evidence | Retained | 390 × 2826 px | — | Decode and visual review, SHA-256 | Historical capture |
| `frontend/docs/ui-evidence/foundation/before-home-1440.png` | UI evidence | Retained | 1440 × 1675 px | — | Decode and visual review, SHA-256 | Historical capture |
| `frontend/docs/ui-evidence/phase4/audit-monitoring-1440.jpg` | UI evidence | Retained | 1440 × 960 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/audit-monitoring-390.jpg` | UI evidence | Retained | 390 × 844 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/audit-monitoring-834.jpg` | UI evidence | Retained | 834 × 1112 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/cms-1440.jpg` | UI evidence | Retained | 1440 × 960 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/cms-390.jpg` | UI evidence | Retained | 390 × 844 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/cms-834.jpg` | UI evidence | Retained | 834 × 1112 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/notifications-1440.jpg` | UI evidence | Retained | 1440 × 960 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/notifications-390.jpg` | UI evidence | Retained | 390 × 844 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/notifications-834.jpg` | UI evidence | Retained | 834 × 1112 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/shipment-detail-1440.jpg` | UI evidence | Retained | 1440 × 960 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/shipment-detail-390.jpg` | UI evidence | Retained | 390 × 844 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/shipment-detail-834.jpg` | UI evidence | Retained | 834 × 1112 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/super-admin-1440.jpg` | UI evidence | Retained | 1440 × 960 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/super-admin-390.jpg` | UI evidence | Retained | 390 × 844 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/super-admin-834.jpg` | UI evidence | Retained | 834 × 1112 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/support-1440.jpg` | UI evidence | Retained | 1440 × 960 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/support-390.jpg` | UI evidence | Retained | 390 × 844 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/phase4/support-834.jpg` | UI evidence | Retained | 834 × 1112 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/after-admin-admin-1440.jpg` | UI evidence | Retained | 960 × 974 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/after-admin-admin_super-1440.jpg` | UI evidence | Retained | 960 × 913 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/after-customer-cart-1440.jpg` | UI evidence | Retained | 960 × 690 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/after-customer-orders-1440.jpg` | UI evidence | Retained | 960 × 958 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/after-guest-home-1440.jpg` | UI evidence | Retained | 960 × 1733 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/after-guest-home-390.jpg` | UI evidence | Retained | 390 × 1800 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/after-guest-products-1440.jpg` | UI evidence | Retained | 960 × 1733 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/after-guest-products_5-1440.jpg` | UI evidence | Retained | 960 × 1733 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/after-guest-products_5-390.jpg` | UI evidence | Retained | 390 × 1800 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/after-seller-seller_dashboard-1440.jpg` | UI evidence | Retained | 960 × 657 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/before-admin-admin-1440.jpg` | UI evidence | Retained | 960 × 1084 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/before-admin-admin_super-1440.jpg` | UI evidence | Retained | 960 × 980 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/before-customer-cart-1440.jpg` | UI evidence | Retained | 960 × 600 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/before-customer-orders-1440.jpg` | UI evidence | Retained | 960 × 758 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/before-guest-home-1440.jpg` | UI evidence | Retained | 960 × 1733 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/before-guest-home-390.jpg` | UI evidence | Retained | 390 × 1800 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/before-guest-products-1440.jpg` | UI evidence | Retained | 960 × 1733 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/before-guest-products_5-1440.jpg` | UI evidence | Retained | 960 × 1733 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/before-guest-products_5-390.jpg` | UI evidence | Retained | 390 × 1800 px | — | Decode and visual review | Historical capture |
| `frontend/docs/ui-evidence/redesign/before-seller-seller_dashboard-1440.jpg` | UI evidence | Retained | 960 × 720 px | — | Decode and visual review | Historical capture |

## Environment, legal and evidence inputs (14)

| Path | Category | Review | Finding | Correction | Verification | Remaining concern |
| --- | --- | --- | --- | --- | --- | --- |
| `.env.example` | Environment example | Retained | No discrepancy found | — | Settings and Compose mapping | Example values only |
| `backend/.env.docker.example` | Environment example | Retained | D02 | — | Settings and Compose mapping | Example values only |
| `backend/.env.example` | Environment example | Retained | No discrepancy found | — | Settings and Compose mapping | Example values only |
| `backend/.env.production.example` | Environment example | Retained | D06, example unchanged | — | Settings and Compose mapping | Set FRONTEND_URL separately |
| `backend/.env.staging.example` | Environment example | Retained | D06, example unchanged | — | Settings and Compose mapping | Set FRONTEND_URL separately |
| `backend/LICENSE` | license | Retained | No discrepancy found | — | Notice and file scope | — |
| `backend/requirements/base.txt` | dependency declarations | Retained | D24 | — | Pin and environment review | No fresh advisory scan |
| `backend/requirements/development.txt` | dependency declarations | Retained | No discrepancy found | — | Pin and environment review | No fresh advisory scan |
| `backend/requirements/production.txt` | dependency declarations | Retained | No discrepancy found | — | Pin and environment review | No fresh advisory scan |
| `backend/requirements/security.txt` | dependency declarations | Retained | No discrepancy found | — | Pin and environment review | No fresh advisory scan |
| `docs/media-optimization/browser-samples.csv` | performance data | Retained | No discrepancy found | — | 234 sample rows | Historical data |
| `frontend/.env.example` | Environment example | Retained | D06, D07 | — | Settings and Compose mapping | Example values only |
| `frontend/docs/ui-evidence/foundation/manifest.json` | evidence manifest | Retained | No discrepancy found | — | Four image hashes | Historical data |
| `frontend/src/app/fonts/LICENSE-fonts.txt` | license | Retained | No discrepancy found | — | Notice and file scope | — |

## Configuration and delivery (44)

| Path | Category | Review | Finding | Correction | Verification | Remaining concern |
| --- | --- | --- | --- | --- | --- | --- |
| `.gitattributes` | configuration and scripts | Retained | No discrepancy found | — | Directive and comment review | — |
| `.github/workflows/backend-ci.yml` | CI | Retained | No discrepancy found | — | YAML parse and declaration review | Static only |
| `.github/workflows/browser-e2e.yml` | CI | Retained | D15 | — | YAML parse and declaration review | Static only |
| `.github/workflows/dependency-security.yml` | CI | Retained | No discrepancy found | — | YAML parse and declaration review | Static only |
| `.github/workflows/deploy.yml` | CI | Retained | D05, I01, D24 | — | YAML parse and declaration review | Static only |
| `.github/workflows/frontend-ci.yml` | CI | Retained | No discrepancy found | — | YAML parse and declaration review | Static only |
| `.github/workflows/frontend-image-ci.yml` | CI | Retained | No discrepancy found | — | YAML parse and declaration review | Static only |
| `.github/workflows/loadtest-static-ci.yml` | CI | Retained | D24 | — | YAML parse and declaration review | Static only |
| `.github/workflows/monorepo-ci.yml` | CI | Retained | D05, D15, D20 | — | YAML parse and declaration review | Static only |
| `.github/workflows/pr-ci-gate.yml` | CI | Retained | D15 | — | YAML parse and declaration review | Static only |
| `.github/workflows/production-gateway-ci.yml` | CI | Retained | No discrepancy found | — | YAML parse and declaration review | Static only |
| `.github/workflows/production-image-ci.yml` | CI | Retained | No discrepancy found | — | YAML parse and declaration review | Static only |
| `.github/workflows/staging-recovery-ci.yml` | CI | Retained | No discrepancy found | — | YAML parse and declaration review | Static only |
| `.github/workflows/static-quality.yml` | CI | Retained | No discrepancy found | — | YAML parse and declaration review | Static only |
| `.gitignore` | configuration and scripts | Retained | No discrepancy found | — | Directive and comment review | — |
| `backend/.dockerignore` | configuration and scripts | Retained | No discrepancy found | — | Directive and comment review | — |
| `backend/.gitignore` | configuration and scripts | Retained | No discrepancy found | — | Directive and comment review | — |
| `backend/Dockerfile` | configuration and scripts | Retained | No discrepancy found | — | Directive and comment review | Static only |
| `backend/Dockerfile.production` | configuration and scripts | Retained | No discrepancy found | — | Directive and comment review | Static only |
| `backend/Makefile` | configuration and scripts | Retained | D04 | — | Directive and comment review | — |
| `backend/compose.dev.yaml` | configuration and scripts | Retained | D22 | — | YAML parse and declaration review | Static only |
| `backend/compose.marketplace-demo-test.yaml` | operator procedure | Retained | No discrepancy found | — | YAML parse and declaration review | Static only |
| `backend/compose.production.yaml` | configuration and scripts | Retained | D08 | — | YAML parse and declaration review | Static only |
| `backend/compose.staging.yaml` | configuration and scripts | Retained | D08 | — | YAML parse and declaration review | Static only |
| `backend/compose.yaml` | configuration and scripts | Retained | D07 | — | YAML parse and declaration review | Static only |
| `backend/deploy/nginx/mallbyte-api.conf` | configuration and scripts | Retained | D23 | — | Directive and comment review | — |
| `backend/docker/entrypoint.sh` | configuration and scripts | Retained | No discrepancy found | — | Bash syntax and source | Static only |
| `backend/ops/postgres-backup.sh` | configuration and scripts | Retained | D09, I04 | — | Bash syntax and source | Static only |
| `backend/ops/postgres-client-check.sh` | configuration and scripts | Retained | D09 | — | Bash syntax and source | Static only |
| `backend/ops/postgres-restore-staging.sh` | configuration and scripts | Retained | D09, I04 | — | Bash syntax and source | Static only |
| `backend/pyproject.toml` | configuration and scripts | Retained | No discrepancy found | — | Directive and comment review | — |
| `backend/pytest.ini` | configuration and scripts | Retained | No discrepancy found | — | Directive and comment review | — |
| `business-intelligence/.gitignore` | BI planning | Retained | No discrepancy found | — | Directive and comment review | — |
| `compose.yaml` | configuration and scripts | Retained | D02, D07 | — | YAML parse and declaration review | Static only |
| `deploy/compose.remote.yaml` | configuration and scripts | Retained | D06, D08 | — | YAML parse and declaration review | Static only |
| `deploy/systemd/mallbyte.service.in` | configuration and scripts | Retained | No discrepancy found | — | Directive and comment review | Static only |
| `frontend/.dockerignore` | configuration and scripts | Retained | No discrepancy found | — | Directive and comment review | — |
| `frontend/.gitignore` | configuration and scripts | Retained | No discrepancy found | — | Directive and comment review | — |
| `frontend/Dockerfile.production` | configuration and scripts | Retained | No discrepancy found | — | Directive and comment review | Static only |
| `frontend/compose.staging.yaml` | configuration and scripts | Retained | D06 | — | YAML parse and declaration review | Static only |
| `frontend/src/app/globals.css` | configuration and scripts | Retained | D13 | — | Directive and comment review | — |
| `scripts/media-optimization/compose.yaml` | historical or mixed | Retained | No discrepancy found | — | YAML parse and declaration review | Static only |
| `scripts/seller-offboarding/compose.yaml` | operator procedure | Retained | No discrepancy found | — | YAML parse and declaration review | Static only |
| `scripts/test-marketplace-demo.sh` | operator procedure | Retained | D22 | — | Bash syntax and source | Static only |

## Backend documentation in source (272)

| Path | Category | Review | Finding | Correction | Verification | Remaining concern |
| --- | --- | --- | --- | --- | --- | --- |
| `backend/apps/accounts/admin.py` | Source notes | Retained | Merged notes reviewed | — | Python · UserAdmin | — |
| `backend/apps/accounts/apps.py` | Source notes | Retained | No conflict found | — | Python · ready | — |
| `backend/apps/accounts/auth_tokens.py` | Source notes | Retained | No conflict found | — | Python · issue_user_tokens | — |
| `backend/apps/accounts/client_ip.py` | Source notes | Retained | D23 | — | Python · client_ip | — |
| `backend/apps/accounts/commercial_access.py` | Source notes | Retained | No conflict found | — | Python · require_commercial_access | — |
| `backend/apps/accounts/lifecycle.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/accounts/mfa.py` | Source notes | Retained | D01 | — | Python · file context | — |
| `backend/apps/accounts/mfa_authentication.py` | Source notes | Retained | D18 | — | Python · relock_bearer_user | — |
| `backend/apps/accounts/mfa_models.py` | Source notes | Retained | No conflict found | — | Python · AdminMFADevice | — |
| `backend/apps/accounts/mfa_views.py` | Source notes | Retained | D01 | — | Python · file context | — |
| `backend/apps/accounts/migrations/0017_identity_constraints.py` | Migration note | Retained | No conflict found | — | Python · Migration | Historical schema |
| `backend/apps/accounts/migrations/0026_otp_code_hash.py` | Migration note | Retained | D09, D14, D19 | — | Python · file context | Historical schema |
| `backend/apps/accounts/models.py` | Source notes | Retained | D14, D19 | — | Python · User | — |
| `backend/apps/accounts/offboarding.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/accounts/offboarding_readiness.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/accounts/otp_delivery.py` | Source notes | Retained | No conflict found | — | Python · render_otp_email | — |
| `backend/apps/accounts/otp_security.py` | Source notes | Updated | D19 | Narrow OTP secrecy and rotation claims to the effective key. | Source context and executable AST | — |
| `backend/apps/accounts/permissions.py` | Source notes | Retained | No conflict found | — | Python · has_permission | — |
| `backend/apps/accounts/security_mail.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/accounts/serializers.py` | Source notes | Retained | D01 | — | Python · Meta | — |
| `backend/apps/accounts/tasks.py` | Source notes | Retained | Merged notes reviewed | — | Python · retry_security_notices | — |
| `backend/apps/accounts/tests/test_accounts.py` | Test notes | Retained | Merged notes reviewed | — | Python · test_otp_request_normalizes_email | — |
| `backend/apps/accounts/tests/test_admin_deletion.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/accounts/tests/test_bearer_lock_scope.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/accounts/tests/test_localized_messages.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/accounts/tests/test_mail_outside_transaction.py` | Test notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/accounts/tests/test_otp_hashing.py` | Test notes | Retained | Merged notes reviewed | — | Python · test_rollback_retires_codes_it_cannot_restore | — |
| `backend/apps/accounts/tests/test_privileged_onboarding.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/accounts/tests/test_seller_offboarding.py` | Test notes | Retained | No conflict found | — | Python · test_finalization_rechecks_clearances_balances_and_sessions | — |
| `backend/apps/accounts/translation_models.py` | Source notes | Retained | No conflict found | — | Python · SellerTranslation | — |
| `backend/apps/accounts/translation_views.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/accounts/urls.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/accounts/utils.py` | Source notes | Retained | No conflict found | — | Python · generate_email_verification_token | — |
| `backend/apps/accounts/views.py` | Source notes | Retained | D01, I02, D06, D18 | — | Python · post | R4 |
| `backend/apps/analytics/admin.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/analytics/financial.py` | Source notes | Retained | No conflict found | — | Python · snapshot_end_exclusive | — |
| `backend/apps/analytics/financial_reporting.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/analytics/management/commands/backfill_marketplace_demo_category_images.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/analytics/management/commands/seed_marketplace_demo.py` | Source notes | Retained | D22 | — | Python · file context | — |
| `backend/apps/analytics/marketplace_demo/catalog.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/analytics/marketplace_demo/fixture.py` | Source notes | Retained | No conflict found | — | Python · preflight | — |
| `backend/apps/analytics/marketplace_demo/ownership.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/analytics/marketplace_demo/plan.py` | Source notes | Retained | No conflict found | — | Python · __init__ | — |
| `backend/apps/analytics/models.py` | Source notes | Retained | No conflict found | — | Python · MarketplaceDemoRun | — |
| `backend/apps/analytics/permissions.py` | Source notes | Retained | No conflict found | — | Python · IsAnalyticsAdmin | — |
| `backend/apps/analytics/seller_services.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/analytics/services/__init__.py` | Source notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/analytics/services/alerts.py` | Source notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/analytics/services/breakdowns.py` | Source notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/analytics/services/common.py` | Source notes | Retained | Merged notes reviewed | — | Python · money | — |
| `backend/apps/analytics/services/exports.py` | Source notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/analytics/services/summaries.py` | Source notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/analytics/services/timeseries.py` | Source notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/analytics/tasks.py` | Source notes | Retained | Merged notes reviewed | — | Python · queue_report | — |
| `backend/apps/analytics/tests/test_financial_analytics_api.py` | Test notes | Retained | No conflict found | — | Python · test_refunded_payment_preserves_capture_history | — |
| `backend/apps/analytics/tests/test_financial_hardening.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/analytics/tests/test_financial_reporting_api.py` | Test notes | Retained | No conflict found | — | Python · test_paid_at_not_payment_creation_date | — |
| `backend/apps/analytics/tests/test_time_range_boundaries.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/analytics/views.py` | Source notes | Retained | No conflict found | — | Python · get_queryset | — |
| `backend/apps/common/__init__.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/common/api_errors.py` | Source notes | Retained | D25 | — | Python · file context | — |
| `backend/apps/common/exports.py` | Source notes | Retained | No conflict found | — | Python · safe_spreadsheet_value | — |
| `backend/apps/common/state_machine.py` | Source notes | Updated | D26 | Document validation boundaries and the loaded-value shortcut. | Source context and executable AST | R1 and R2 |
| `backend/apps/content/models.py` | Source notes | Retained | D16 | — | Python · resolved_url | — |
| `backend/apps/content/permissions.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/content/serializers.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/content/tests/test_cms_hardening.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/content/tests/test_query_integrity.py` | Test notes | Retained | No conflict found | — | Python · test_public_navigation_serialization_has_constant_queries_and_preserves_visibility | — |
| `backend/apps/content/tests/test_translations.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/content/translation_models.py` | Source notes | Retained | No conflict found | — | Python · ContentPageTranslation | — |
| `backend/apps/content/translation_views.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/content/urls.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/content/validators.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/content/views.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/content/visibility.py` | Source notes | Retained | No conflict found | — | Python · can_view_unpublished | — |
| `backend/apps/discounts/models.py` | Source notes | Retained | D16 | — | Python · Discount | — |
| `backend/apps/discounts/services.py` | Source notes | Retained | No conflict found | — | Python · apply_discount_to_order | — |
| `backend/apps/discounts/tests.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/discounts/views.py` | Source notes | Retained | No conflict found | — | Python · post | — |
| `backend/apps/inventory/models.py` | Source notes | Retained | D16 | — | Python · TypeChoices | — |
| `backend/apps/inventory/permissions.py` | Source notes | Retained | No conflict found | — | Python · has_permission | — |
| `backend/apps/inventory/serializers.py` | Source notes | Retained | No conflict found | — | Python · Meta | — |
| `backend/apps/inventory/tests/test_inventory_permissions.py` | Test notes | Retained | No conflict found | — | Python · setUp | — |
| `backend/apps/inventory/tests/test_stock_api_hardening.py` | Test notes | Retained | No conflict found | — | Python · test_cannot_remove_reserved_stock | — |
| `backend/apps/inventory/tests/test_stock_transfers_api.py` | Test notes | Retained | No conflict found | — | Python · setUp | — |
| `backend/apps/inventory/views.py` | Source notes | Retained | No conflict found | — | Python · WarehouseViewSet | — |
| `backend/apps/localization/catalogs.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/localization/content.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/localization/formatting.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/localization/languages.py` | Source notes | Retained | D14 | — | Python · file context | — |
| `backend/apps/localization/management/commands/localization_catalogs.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/localization/middleware.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/localization/models.py` | Source notes | Retained | D14 | — | Python · file context | — |
| `backend/apps/localization/recipients.py` | Source notes | Retained | No conflict found | — | Python · recipient_language | — |
| `backend/apps/localization/search.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/localization/serializers.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/localization/tests/test_catalogs.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/localization/tests/test_localized_messages.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/localization/tests/test_request_language.py` | Test notes | Retained | No conflict found | — | Python · setUpTestData | — |
| `backend/apps/localization/translation_api.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/mediaopt/discovery.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/mediaopt/fields.py` | Source notes | Retained | No conflict found | — | Python · pre_save | — |
| `backend/apps/mediaopt/models.py` | Source notes | Retained | No conflict found | — | Python · ImageJob | — |
| `backend/apps/mediaopt/policy.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/mediaopt/runtime.py` | Source notes | Retained | D12 | — | Python · file context | — |
| `backend/apps/mediaopt/services.py` | Source notes | Retained | No conflict found | — | Python · clean | — |
| `backend/apps/mediaopt/tasks.py` | Source notes | Retained | Merged notes reviewed | — | Python · optimize_image | — |
| `backend/apps/notifications/models.py` | Source notes | Retained | No conflict found | — | Python · Priority | — |
| `backend/apps/notifications/serializers.py` | Source notes | Retained | No conflict found | — | Python · to_representation | — |
| `backend/apps/notifications/services.py` | Source notes | Retained | No conflict found | — | Python · create_notification | — |
| `backend/apps/notifications/templates.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/notifications/tests/test_notifications_api.py` | Test notes | Retained | No conflict found | — | Python · test_admin_can_list_all_notifications | — |
| `backend/apps/notifications/views.py` | Source notes | Retained | No conflict found | — | Python · NotificationViewSet | — |
| `backend/apps/observability/ai_diagnosis.py` | Source notes | Updated | D11 | Clarify server readiness versus consent and process restart. | Source context and executable AST | — |
| `backend/apps/observability/apps.py` | Source notes | Retained | No conflict found | — | Python · ready | — |
| `backend/apps/observability/beat_scheduler.py` | Source notes | Retained | No conflict found | — | Python · SingletonDatabaseScheduler | — |
| `backend/apps/observability/management/commands/cleanup_observability_logs.py` | Source notes | Retained | No conflict found | — | Python · Command | — |
| `backend/apps/observability/management/commands/initialize_platform.py` | Source notes | Updated | D08, D12 | Update the command module description without changing CLI help. | Source context and executable AST | — |
| `backend/apps/observability/management/commands/observability_ops_bridge.py` | Source notes | Retained | D10 | — | Python · file context | — |
| `backend/apps/observability/management/commands/observability_ops_reconcile.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/observability/management/commands/setup_observability_scheduler.py` | Source notes | Retained | D12 | — | Python · file context | — |
| `backend/apps/observability/management/commands/verify_platform_runtime.py` | Source notes | Retained | D12 | — | Python · file context | — |
| `backend/apps/observability/metrics.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/observability/middleware.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/observability/migrations/0002_unique_active_alert_fingerprint.py` | Migration note | Retained | No conflict found | — | Python · deduplicate_existing_active_alerts | Historical schema |
| `backend/apps/observability/migrations/0003_incident_control_plane.py` | Migration note | Retained | No conflict found | — | Python · Migration | Historical schema |
| `backend/apps/observability/models.py` | Source notes | Retained | No conflict found | — | Python · __str__ | — |
| `backend/apps/observability/permissions.py` | Source notes | Retained | D03 | — | Python · allowed | — |
| `backend/apps/observability/sanitization.py` | Source notes | Retained | D11 | — | Python · file context | — |
| `backend/apps/observability/schedules.py` | Source notes | Updated | D12 | Describe the actual schedule row checks. | Source context and executable AST | R5 |
| `backend/apps/observability/services.py` | Source notes | Retained | D23 | — | Python · get_client_ip | — |
| `backend/apps/observability/signals.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/observability/tasks.py` | Source notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/observability/tests_hardening/test_ai_egress_redaction.py` | Test notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/observability/tests_hardening/test_observability_hardening.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/observability/tests_hardening/test_schedule_registry.py` | Test notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/observability/tests_workflows/test_quality_hardening.py` | Test notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/observability/tests_workflows/test_workflows.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/observability/views.py` | Source notes | Retained | D03 | — | Python · get | — |
| `backend/apps/observability/workflow_models.py` | Source notes | Retained | No conflict found | — | Python · operation_expiry | — |
| `backend/apps/observability/workflow_permissions.py` | Source notes | Retained | No conflict found | — | Python · ObservabilityPermission | — |
| `backend/apps/observability/workflow_serializers.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/observability/workflow_tasks.py` | Source notes | Retained | D11 | — | Python · file context | — |
| `backend/apps/observability/workflow_views.py` | Source notes | Retained | D11 | — | Python · file context | — |
| `backend/apps/orders/admin.py` | Source notes | Retained | No conflict found | — | Python · CartItemInline | — |
| `backend/apps/orders/checkout_policy.py` | Source notes | Retained | No conflict found | — | Python · shipping_charge | — |
| `backend/apps/orders/fulfillment_workflows.py` | Source notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/orders/migrations/0003_backfill_seller_fulfillments.py` | Migration note | Retained | No conflict found | — | Python · backfill_missing_seller_fulfillments | Historical schema |
| `backend/apps/orders/models.py` | Source notes | Updated | D16, D21, D26 | Describe the actual order and warehouse fields in comments and class documentation. | Source context and executable AST | — |
| `backend/apps/orders/serializers.py` | Source notes | Retained | D21 | — | Python · CartItemSerializer | — |
| `backend/apps/orders/tasks.py` | Source notes | Retained | No conflict found | — | Python · expire_pending_orders | — |
| `backend/apps/orders/tests/test_marketplace_checkout_journey.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/orders/tests/test_order_notification_preferences.py` | Test notes | Retained | No conflict found | — | Python · test_muted_order_type_blocks_order_status_updated_notification | — |
| `backend/apps/orders/tests/test_order_notifications.py` | Test notes | Retained | No conflict found | — | Python · test_admin_status_update_creates_order_status_notification | — |
| `backend/apps/orders/views.py` | Source notes | Retained | Merged notes reviewed | — | Python · CartViewSet | — |
| `backend/apps/payments/admin.py` | Source notes | Retained | No conflict found | — | Python · PaymentEventInline | — |
| `backend/apps/payments/models.py` | Source notes | Updated | D17, D26 | Scope the transition comment to model validation. | Source context and executable AST | — |
| `backend/apps/payments/serializers.py` | Source notes | Retained | No conflict found | — | Python · get_fields | — |
| `backend/apps/payments/tests/test_payment_action_transactions.py` | Test notes | Retained | No conflict found | — | Python · test_failed_notification_rolls_back_payment_and_order | — |
| `backend/apps/payments/views.py` | Source notes | Retained | No conflict found | — | Python · PaymentViewSet | — |
| `backend/apps/products/admin.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/products/filters.py` | Source notes | Retained | No conflict found | — | Python · ProductFilter | — |
| `backend/apps/products/migrations/0011_catalog_integrity.py` | Migration note | Retained | No conflict found | — | Python · validate_existing_catalog | Historical schema |
| `backend/apps/products/migrations/0014_catalog_search_indexes.py` | Migration note | Retained | No conflict found | — | Python · file context | Historical schema |
| `backend/apps/products/models.py` | Source notes | Retained | D16 | — | Python · Category | — |
| `backend/apps/products/querysets.py` | Source notes | Retained | No conflict found | — | Python · catalog_queryset | — |
| `backend/apps/products/serializers.py` | Source notes | Retained | No conflict found | — | Python · wrapped | — |
| `backend/apps/products/services.py` | Source notes | Retained | No conflict found | — | Python · create_product_notification | — |
| `backend/apps/products/signals.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/products/tests/test_catalog_delete_history.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/products/tests/test_catalog_integrity.py` | Test notes | Retained | No conflict found | — | Python · test_category_parent_filter_rejects_invalid_ids | — |
| `backend/apps/products/tests/test_category_filtering.py` | Test notes | Retained | No conflict found | — | Python · test_cycles_terminate_and_queries_do_not_grow_with_depth | — |
| `backend/apps/products/tests/test_localized_messages.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/products/tests/test_saleable_stock.py` | Test notes | Retained | No conflict found | — | Python · test_catalog_query_count_does_not_grow_per_product | — |
| `backend/apps/products/tests/test_translations.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/products/tests/test_visibility_and_ownership.py` | Test notes | Retained | No conflict found | — | Python · test_default_search_ranks_name_above_description | — |
| `backend/apps/products/translation_models.py` | Source notes | Retained | No conflict found | — | Python · ProductTranslation | — |
| `backend/apps/products/translation_views.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/products/urls.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/products/views.py` | Source notes | Retained | No conflict found | — | Python · get_ordering | — |
| `backend/apps/rbac/admin_security.py` | Source notes | Retained | No conflict found | — | Python · SuperuserMutationAdminMixin | — |
| `backend/apps/rbac/commerce.py` | Source notes | Retained | No conflict found | — | Python · can_manage | — |
| `backend/apps/rbac/migrations/0006_stock_transfer_operations.py` | Migration note | Retained | No conflict found | — | Python · create_transfer_operation_permissions | Historical schema |
| `backend/apps/rbac/migrations/0011_content_cms_rbac.py` | Migration note | Retained | No conflict found | — | Python · file context | Historical schema |
| `backend/apps/rbac/migrations/0013_observability_granular_permissions.py` | Migration note | Retained | No conflict found | — | Python · file context | Historical schema |
| `backend/apps/rbac/migrations/0014_account_management_permissions.py` | Migration note | Retained | No conflict found | — | Python · Migration | Historical schema |
| `backend/apps/rbac/models.py` | Source notes | Retained | D16 | — | Python · Meta | — |
| `backend/apps/rbac/permissions.py` | Source notes | Retained | No conflict found | — | Python · __init__ | — |
| `backend/apps/rbac/privileges.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/rbac/serializers.py` | Source notes | Retained | No conflict found | — | Python · __init__ | — |
| `backend/apps/rbac/signals.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/rbac/super_admin.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/rbac/test_account_security.py` | Test notes | Retained | No conflict found | — | Python · test_authorization_uses_one_query_regardless_of_role_count | — |
| `backend/apps/rbac/test_admin_boundaries.py` | Test notes | Retained | No conflict found | — | Python · request | — |
| `backend/apps/rbac/test_api_validation.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/rbac/utils.py` | Source notes | Updated | D21, D23 | Describe legacy cache deletion without implying grant caching. | Source context and executable AST | — |
| `backend/apps/rbac/views.py` | Source notes | Retained | No conflict found | — | Python · get_queryset | — |
| `backend/apps/returns/customer_workflows.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/returns/inventory_restoration.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/returns/models.py` | Source notes | Updated | D26 | Distinguish model transition edges from a helper's in-memory assignment. | Source context and executable AST | R3 |
| `backend/apps/returns/private_media_views.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/returns/refund_amounts.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/returns/serializers.py` | Source notes | Retained | No conflict found | — | Python · visible_items | — |
| `backend/apps/returns/services.py` | Source notes | Retained | No conflict found | — | Python · create_return_request | — |
| `backend/apps/returns/tests/helpers.py` | Test notes | Retained | No conflict found | — | Python · record_verified_return_evidence | — |
| `backend/apps/returns/tests/test_customer_return_workflows.py` | Test notes | Retained | Merged notes reviewed | — | Python · test_tracking_requires_approval_and_is_idempotent | — |
| `backend/apps/returns/tests/test_localized_messages.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/returns/tests/test_private_return_media.py` | Test notes | Retained | No conflict found | — | Python · test_explicit_return_manager_can_read_evidence_without_unrelated_read_grant | — |
| `backend/apps/returns/tests/test_refund_integrity.py` | Test notes | Retained | Merged notes reviewed | — | Python · test_ledger_flag_cannot_bypass_verified_refund_evidence | — |
| `backend/apps/returns/tests/test_status_transitions.py` | Test notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/reviews/tests/test_review_edit_moderation.py` | Test notes | Retained | No conflict found | — | Python · test_plain_staff_cannot_read_pending_or_moderate_but_explicit_permission_can | — |
| `backend/apps/settlements/demo_gateway.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/settlements/gateway_bridge.py` | Source notes | Retained | D17 | — | Python · file context | — |
| `backend/apps/settlements/management/commands/install_financial_audit_schedule.py` | Source notes | Retained | D12 | — | Python · Command | — |
| `backend/apps/settlements/models.py` | Source notes | Retained | D16, D17 | — | Python · file context | — |
| `backend/apps/settlements/monitoring.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/settlements/monitoring_models.py` | Source notes | Retained | No conflict found | — | Python · FinancialAuditRun | — |
| `backend/apps/settlements/monitoring_views.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/settlements/payout_views.py` | Source notes | Retained | No conflict found | — | Python · SettlementReadinessView | — |
| `backend/apps/settlements/readiness.py` | Source notes | Retained | No conflict found | — | Python · financial_readiness | — |
| `backend/apps/settlements/reconciliation.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/settlements/services.py` | Source notes | Retained | D17 | — | Python · file context | — |
| `backend/apps/settlements/settlement_policy.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/settlements/tasks.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/settlements/tests/test_audit_recovery.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/settlements/tests/test_settlement_integrations.py` | Test notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/apps/settlements/tests/test_settlement_services.py` | Test notes | Retained | No conflict found | — | Python · test_approved_partial_refund_reverses_only_seller_a_and_is_idempotent | — |
| `backend/apps/settlements/tests/test_stage7_monitoring_demo.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/settlements/urls.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/settlements/views.py` | Source notes | Retained | No conflict found | — | Python · statement | — |
| `backend/apps/shipping/admin.py` | Source notes | Retained | No conflict found | — | Python · status_badge_html | — |
| `backend/apps/shipping/models.py` | Source notes | Retained | D16, D21, D26 | — | Python · CarrierChoices | — |
| `backend/apps/shipping/querysets.py` | Source notes | Retained | No conflict found | — | Python · eligible_order_queryset | — |
| `backend/apps/shipping/serializers.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/shipping/tests/test_eligible_orders.py` | Test notes | Retained | No conflict found | — | Python · setUp | — |
| `backend/apps/shipping/tests/test_multiseller_shipping.py` | Test notes | Retained | No conflict found | — | Python · test_first_shipment_does_not_hide_second_seller_from_eligible_orders | — |
| `backend/apps/shipping/tests/test_terminal_order_cancellation.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/shipping/views.py` | Source notes | Retained | No conflict found | — | Python · ShipmentViewSet | — |
| `backend/apps/support/attachment_validation.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/support/management/commands/migrate_private_media.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/support/management/commands/migrate_support_attachments.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/support/models.py` | Source notes | Retained | No conflict found | — | Python · TicketAttachment | — |
| `backend/apps/support/permissions.py` | Source notes | Retained | No conflict found | — | Python · is_support_staff | — |
| `backend/apps/support/storage.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/support/tests/test_legacy_media_migration.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/apps/support/views.py` | Source notes | Retained | No conflict found | — | Python · get_queryset | — |
| `backend/config/asgi.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/config/media_settings.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/config/module_layers.py` | Source notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/config/openapi.py` | Source notes | Retained | D01 | — | Python · file context | — |
| `backend/config/openapi_commerce.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/config/openapi_fields.py` | Source notes | Retained | No conflict found | — | Python · _document_fields | — |
| `backend/config/openapi_finance.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/config/openapi_returns.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/config/openapi_settings.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/config/settings/base.py` | Source notes | Retained | D02, D06, D19, D25 | — | Python · file context | — |
| `backend/config/settings/cache.py` | Source notes | Retained | No conflict found | — | Python · build_cache_settings | — |
| `backend/config/settings/production.py` | Source notes | Updated | D02, D17 | Clarify why native admin is unavailable without changing the setting. | Source context and executable AST | — |
| `backend/config/tests/__init__.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/config/tests/test_exception_handler.py` | Test notes | Retained | D25 | — | Python · file context | — |
| `backend/config/tests/test_module_dependencies.py` | Test notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/config/tests/test_openapi_auth.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/config/tests/test_openapi_commerce.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/config/tests/test_openapi_finance.py` | Test notes | Retained | No conflict found | — | Python · file context | — |
| `backend/config/urls.py` | Source notes | Retained | D03 | — | Python · file context | — |
| `backend/config/views.py` | Source notes | Retained | D03 | — | Python · liveness | — |
| `backend/config/wsgi.py` | Source notes | Retained | No conflict found | — | Python · file context | — |
| `backend/deploy/observability_ops/host_runner.py` | Source notes | Retained | D10 | — | Python · file context | — |
| `backend/deploy/observability_ops/install_timer.py` | Source notes | Retained | D10 | — | Python · file context | — |
| `backend/deploy/observability_ops/managed_compose.py` | Source notes | Retained | No conflict found | — | Python · managed_compose | — |
| `backend/deploy/observability_ops/test_host_runner.py` | Test notes | Retained | Merged notes reviewed | — | Python · file context | — |
| `backend/manage.py` | Source notes | Retained | No conflict found | — | Python · main | — |

## Frontend and script documentation in source (222)

| Path | Category | Review | Finding | Correction | Verification | Remaining concern |
| --- | --- | --- | --- | --- | --- | --- |
| `frontend/e2e/appearance.spec.ts` | Test notes | Retained | No conflict found | — | JS/TS · panel | — |
| `frontend/e2e/catalog.spec.ts` | Test notes | Retained | No conflict found | — | JS/TS · baselineCalls | — |
| `frontend/e2e/cms-banners.spec.ts` | Test notes | Retained | No conflict found | — | JS/TS · writes | — |
| `frontend/e2e/deep-screens.spec.ts` | Test notes | Retained | No conflict found | — | JS/TS · API | — |
| `frontend/e2e/dialog-keyboard.spec.ts` | Test notes | Retained | No conflict found | — | JS/TS · active | — |
| `frontend/e2e/form-contrast.spec.ts` | Test notes | Retained | No conflict found | — | JS/TS · filterToggle | — |
| `frontend/e2e/helpers/mock-api.ts` | Source notes | Retained | No conflict found | — | JS/TS · handler | — |
| `frontend/e2e/i18n.spec.ts` | Test notes | Retained | No conflict found | — | JS/TS · box | — |
| `frontend/e2e/shared-navigation.spec.ts` | Test notes | Retained | No conflict found | — | JS/TS · firstAppTab | — |
| `frontend/e2e/verification/i18n-fullstack.verify.ts` | Source notes | Retained | No conflict found | — | JS/TS · LOCALES | — |
| `frontend/e2e/verification/playwright.config.ts` | Source notes | Retained | D15 | — | JS/TS · file context | — |
| `frontend/eslint.config.mjs` | Source notes | Retained | No conflict found | — | JS/TS · eslintConfig | — |
| `frontend/messages/en/index.ts` | Source notes | Retained | No conflict found | — | JS/TS · file context | — |
| `frontend/playwright.config.ts` | Source notes | Retained | D07, D15 | — | JS/TS · port | — |
| `frontend/public/appearance-v1.js` | Source notes | Retained | D13 | — | JS/TS · key | — |
| `frontend/src/app/[locale]/(admin)/admin/analytics/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · AdminAnalyticsPage | — |
| `frontend/src/app/[locale]/(admin)/admin/finance/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · AdminFinancePage | — |
| `frontend/src/app/[locale]/(admin)/admin/financial/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · FinancialWorkspacePage | — |
| `frontend/src/app/[locale]/(admin)/admin/monitoring/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · FinancialMonitoringPage | — |
| `frontend/src/app/[locale]/(admin)/admin/shipments/[id]/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(admin)/admin/shipments/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(admin)/layout.tsx` | Source notes | Retained | No conflict found | — | JS/TS · metadata | — |
| `frontend/src/app/[locale]/(customer)/addresses/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(customer)/cart/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(customer)/checkout/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(customer)/layout.tsx` | Source notes | Retained | No conflict found | — | JS/TS · metadata | — |
| `frontend/src/app/[locale]/(customer)/notifications/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(customer)/orders/[id]/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(customer)/orders/[id]/payment/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(customer)/orders/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(customer)/profile/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(customer)/recently-viewed/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(customer)/support/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(customer)/support/tickets/[id]/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(customer)/wishlist/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/(operations)/layout.tsx` | Source notes | Retained | No conflict found | — | JS/TS · metadata | — |
| `frontend/src/app/[locale]/(operations)/warehouse/transfers/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · currentResult | — |
| `frontend/src/app/[locale]/(seller)/layout.tsx` | Source notes | Retained | No conflict found | — | JS/TS · metadata | — |
| `frontend/src/app/[locale]/[...rest]/page.tsx` | Source notes | Retained | I02 | — | JS/TS · CatchAllPage | — |
| `frontend/src/app/[locale]/error.tsx` | Source notes | Retained | No conflict found | — | JS/TS · LocaleError | — |
| `frontend/src/app/[locale]/faq/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/[locale]/layout.tsx` | Source notes | Retained | No conflict found | — | JS/TS · messages | — |
| `frontend/src/app/[locale]/not-found.tsx` | Source notes | Retained | No conflict found | — | JS/TS · LocaleNotFound | — |
| `frontend/src/app/[locale]/pages/[slug]/page.test.ts` | Test notes | Retained | No conflict found | — | JS/TS · file context | — |
| `frontend/src/app/[locale]/pages/[slug]/page.tsx` | Source notes | Retained | D20 | — | JS/TS · getPage | — |
| `frontend/src/app/[locale]/products/[id]/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · getPublicProduct | — |
| `frontend/src/app/[locale]/products/page.tsx` | Source notes | Retained | No conflict found | — | JS/TS · generateMetadata | — |
| `frontend/src/app/fonts.ts` | Source notes | Retained | No conflict found | — | JS/TS · geist | — |
| `frontend/src/app/layout.tsx` | Source notes | Retained | No conflict found | — | JS/TS · RootLayout | — |
| `frontend/src/app/not-found.tsx` | Source notes | Retained | No conflict found | — | JS/TS · GlobalNotFound | — |
| `frontend/src/app/robots.ts` | Source notes | Retained | No conflict found | — | JS/TS · PRIVATE_SECTIONS | — |
| `frontend/src/app/sitemap.ts` | Source notes | Retained | No conflict found | — | JS/TS · revalidate | — |
| `frontend/src/components/layout/__tests__/site-header.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · customer | — |
| `frontend/src/components/layout/brand.tsx` | Source notes | Retained | No conflict found | — | JS/TS · BrandMark | — |
| `frontend/src/components/layout/shell-frame.tsx` | Source notes | Retained | No conflict found | — | JS/TS · ShellFrame | — |
| `frontend/src/components/layout/workspace-nav.ts` | Source notes | Retained | No conflict found | — | JS/TS · WorkspaceLinkKey | — |
| `frontend/src/components/layout/workspace-shell.tsx` | Source notes | Retained | No conflict found | — | JS/TS · WorkspaceShell | — |
| `frontend/src/components/ui/accessible-dialog.tsx` | Source notes | Retained | No conflict found | — | JS/TS · AccessibleDialog | — |
| `frontend/src/components/ui/badge.tsx` | Source notes | Retained | No conflict found | — | JS/TS · statusTones | — |
| `frontend/src/components/ui/confirm-dialog.tsx` | Source notes | Retained | No conflict found | — | JS/TS · ConfirmDialog | — |
| `frontend/src/components/ui/data-display.tsx` | Source notes | Retained | No conflict found | — | JS/TS · DetailList | — |
| `frontend/src/components/ui/input.tsx` | Source notes | Retained | No conflict found | — | JS/TS · Field | — |
| `frontend/src/components/ui/ltr.tsx` | Source notes | Retained | No conflict found | — | JS/TS · Ltr | — |
| `frontend/src/components/ui/page-header.tsx` | Source notes | Retained | No conflict found | — | JS/TS · PageHeader | — |
| `frontend/src/components/ui/pagination.tsx` | Source notes | Retained | No conflict found | — | JS/TS · Pagination | — |
| `frontend/src/components/ui/preference-select.tsx` | Source notes | Retained | No conflict found | — | JS/TS · PreferenceSelect | — |
| `frontend/src/components/ui/price.tsx` | Source notes | Retained | No conflict found | — | JS/TS · discountPercent | — |
| `frontend/src/components/ui/segmented-nav.tsx` | Source notes | Retained | No conflict found | — | JS/TS · SegmentedNav | — |
| `frontend/src/components/ui/states.tsx` | Source notes | Retained | No conflict found | — | JS/TS · Notice | — |
| `frontend/src/features/addresses/components/__tests__/address-manager.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · byFullText | — |
| `frontend/src/features/addresses/components/address-manager.tsx` | Source notes | Retained | No conflict found | — | JS/TS · handleSetDefault | — |
| `frontend/src/features/addresses/use-address-formatter.ts` | Source notes | Retained | No conflict found | — | JS/TS · useAddressFormatter | — |
| `frontend/src/features/admin-sellers/__tests__/fixtures.ts` | Test notes | Retained | No conflict found | — | JS/TS · makeSeller | — |
| `frontend/src/features/admin-sellers/api.ts` | Source notes | Retained | No conflict found | — | JS/TS · response | — |
| `frontend/src/features/admin-sellers/components/seller-exit-workspace.tsx` | Source notes | Retained | No conflict found | — | JS/TS · STAGES | — |
| `frontend/src/features/admin-sellers/status.ts` | Source notes | Retained | No conflict found | — | JS/TS · SELLER_STATUSES | — |
| `frontend/src/features/admin/components/control-center.tsx` | Source notes | Retained | No conflict found | — | JS/TS · descriptions | — |
| `frontend/src/features/auth/__tests__/admin-area-guards.test.ts` | Test notes | Retained | Merged notes reviewed | — | JS/TS · ADMIN_APP | — |
| `frontend/src/features/auth/admin-area-guards.ts` | Source notes | Retained | Merged notes reviewed | — | JS/TS · AdminGuard | — |
| `frontend/src/features/auth/api.ts` | Source notes | Retained | Merged notes reviewed | — | JS/TS · requestOtp | — |
| `frontend/src/features/auth/components/guest-only-route.tsx` | Source notes | Retained | No conflict found | — | JS/TS · next | — |
| `frontend/src/features/auth/components/otp-login-form.tsx` | Source notes | Retained | No conflict found | — | JS/TS · isolate | — |
| `frontend/src/features/auth/components/platform-analytics-route.tsx` | Source notes | Retained | No conflict found | — | JS/TS · PlatformAnalyticsRoute | — |
| `frontend/src/features/auth/components/profile-card.tsx` | Source notes | Retained | No conflict found | — | JS/TS · LanguagePreferenceCard | — |
| `frontend/src/features/auth/session-recovery.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · view | — |
| `frontend/src/features/auth/types.ts` | Source notes | Retained | No conflict found | — | JS/TS · OtpRequestPayload | — |
| `frontend/src/features/cart/__tests__/mutation-ordering.test.ts` | Test notes | Retained | No conflict found | — | JS/TS · adding | — |
| `frontend/src/features/cart/cart-store.ts` | Source notes | Retained | No conflict found | — | JS/TS · cart | — |
| `frontend/src/features/cart/components/__tests__/cart-panel.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · byFullText | — |
| `frontend/src/features/cart/components/cart-link.tsx` | Source notes | Retained | No conflict found | — | JS/TS · load | — |
| `frontend/src/features/content/api.ts` | Source notes | Retained | No conflict found | — | JS/TS · publicCmsClient | — |
| `frontend/src/features/content/banner-colors.ts` | Source notes | Retained | No conflict found | — | JS/TS · hex | — |
| `frontend/src/features/content/components/__tests__/cms-localization.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · row | — |
| `frontend/src/features/content/components/cms-editor.tsx` | Source notes | Retained | No conflict found | — | JS/TS · GROUP_ORDER | — |
| `frontend/src/features/content/components/cms-footer.tsx` | Source notes | Retained | No conflict found | — | JS/TS · href | — |
| `frontend/src/features/content/components/cms-preview.tsx` | Source notes | Retained | No conflict found | — | JS/TS · file context | — |
| `frontend/src/features/content/components/cms-translations-dialog.tsx` | Source notes | Retained | No conflict found | — | JS/TS · CmsTranslationsDialog | — |
| `frontend/src/features/content/components/public-content-page.tsx` | Source notes | Retained | D20 | — | JS/TS · textLanguage | — |
| `frontend/src/features/content/components/storefront-banners.tsx` | Source notes | Retained | No conflict found | — | JS/TS · pending | — |
| `frontend/src/features/content/components/storefront-home.tsx` | Source notes | Retained | No conflict found | — | JS/TS · file context | — |
| `frontend/src/features/content/definitions.ts` | Source notes | Retained | No conflict found | — | JS/TS · CmsMessages | — |
| `frontend/src/features/content/navigation.ts` | Source notes | Retained | No conflict found | — | JS/TS · publicNavigationItems | — |
| `frontend/src/features/content/safety.ts` | Source notes | Retained | No conflict found | — | JS/TS · safeContentUrl | — |
| `frontend/src/features/insights/api.ts` | Source notes | Retained | No conflict found | — | JS/TS · startManualAudit | — |
| `frontend/src/features/insights/components/admin-analytics.tsx` | Source notes | Retained | No conflict found | — | JS/TS · CSV_PRIMARY | — |
| `frontend/src/features/insights/components/financial-monitoring.tsx` | Source notes | Retained | No conflict found | — | JS/TS · useAuditStatusLabel | — |
| `frontend/src/features/insights/components/financial-nav.tsx` | Source notes | Retained | No conflict found | — | JS/TS · FinancialNav | — |
| `frontend/src/features/insights/components/insight-kit.tsx` | Source notes | Retained | No conflict found | — | JS/TS · CHART_COLORS | — |
| `frontend/src/features/insights/components/seller-analytics.tsx` | Source notes | Retained | No conflict found | — | JS/TS · CSV_PRIMARY | — |
| `frontend/src/features/insights/finance-utils.ts` | Source notes | Retained | No conflict found | — | JS/TS · ExportPoint | — |
| `frontend/src/features/insights/types.ts` | Source notes | Retained | No conflict found | — | JS/TS · Period | — |
| `frontend/src/features/inventory/api.ts` | Source notes | Retained | No conflict found | — | JS/TS · STOCK_MOVEMENT_TYPES | — |
| `frontend/src/features/inventory/components/__tests__/admin-inventory-list.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · authState | — |
| `frontend/src/features/inventory/components/admin-inventory-list.tsx` | Source notes | Retained | No conflict found | — | JS/TS · ErrorPart | — |
| `frontend/src/features/inventory/components/stock-movement-history.tsx` | Source notes | Retained | No conflict found | — | JS/TS · movementLabel | — |
| `frontend/src/features/inventory/components/stock-transfers-panel.tsx` | Source notes | Retained | No conflict found | — | JS/TS · PanelError | — |
| `frontend/src/features/language/language-selector.tsx` | Source notes | Retained | D13 | — | JS/TS · LanguageSelector | — |
| `frontend/src/features/language/locale-preference.ts` | Source notes | Retained | D13 | — | JS/TS · file context | — |
| `frontend/src/features/notifications/__tests__/notification-center.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · results | — |
| `frontend/src/features/notifications/__tests__/notification-store.test.ts` | Test notes | Retained | No conflict found | — | JS/TS · secondRefresh | — |
| `frontend/src/features/notifications/components/notification-bell.tsx` | Source notes | Retained | No conflict found | — | JS/TS · page | — |
| `frontend/src/features/notifications/components/notification-center.tsx` | Source notes | Retained | No conflict found | — | JS/TS · CenterError | — |
| `frontend/src/features/notifications/components/notification-preferences.tsx` | Source notes | Retained | No conflict found | — | JS/TS · channelOptions | — |
| `frontend/src/features/notifications/notification-store.ts` | Source notes | Retained | No conflict found | — | JS/TS · unreadCount | — |
| `frontend/src/features/observability-workflows/api.ts` | Source notes | Retained | No conflict found | — | JS/TS · errorText | — |
| `frontend/src/features/observability-workflows/components/workbench.tsx` | Source notes | Retained | No conflict found | — | JS/TS · chip | — |
| `frontend/src/features/observability/api.ts` | Source notes | Retained | No conflict found | — | JS/TS · apiError | — |
| `frontend/src/features/observability/components/access.tsx` | Source notes | Retained | No conflict found | — | JS/TS · has | — |
| `frontend/src/features/observability/components/dashboard.tsx` | Source notes | Retained | No conflict found | — | JS/TS · useValueLabel | — |
| `frontend/src/features/orders/components/__tests__/checkout-form.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · byFullText | — |
| `frontend/src/features/orders/components/__tests__/order-detail.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · byFullText | — |
| `frontend/src/features/orders/components/orders-list.tsx` | Source notes | Retained | No conflict found | — | JS/TS · statusOptions | — |
| `frontend/src/features/orders/labels.ts` | Source notes | Retained | No conflict found | — | JS/TS · useOrderStatusLabels | — |
| `frontend/src/features/payments/labels.ts` | Source notes | Retained | No conflict found | — | JS/TS · usePaymentLabels | — |
| `frontend/src/features/products/api.ts` | Source notes | Retained | No conflict found | — | JS/TS · getStorefrontCategories | — |
| `frontend/src/features/products/catalog-header.test.ts` | Test notes | Retained | No conflict found | — | JS/TS · image | — |
| `frontend/src/features/products/catalog-header.ts` | Source notes | Retained | No conflict found | — | JS/TS · getCatalogHeader | — |
| `frontend/src/features/products/components/__tests__/product-card.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · makeProduct | — |
| `frontend/src/features/products/components/__tests__/product-list.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · user | — |
| `frontend/src/features/products/components/__tests__/product-reference-fields.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · newLoader | — |
| `frontend/src/features/products/components/category-artwork.tsx` | Source notes | Retained | No conflict found | — | JS/TS · CategoryArtwork | — |
| `frontend/src/features/products/components/category-manager.tsx` | Source notes | Retained | No conflict found | — | JS/TS · file context | — |
| `frontend/src/features/products/components/product-card.tsx` | Source notes | Retained | No conflict found | — | JS/TS · file context | — |
| `frontend/src/features/products/components/product-detail.tsx` | Source notes | Retained | No conflict found | — | JS/TS · file context | — |
| `frontend/src/features/products/components/product-list.tsx` | Source notes | Retained | No conflict found | — | JS/TS · draftFilters | — |
| `frontend/src/features/products/components/product-reference-fields.tsx` | Source notes | Retained | No conflict found | — | JS/TS · ProductReferenceFields | — |
| `frontend/src/features/products/components/product-thumbnail.tsx` | Source notes | Retained | No conflict found | — | JS/TS · ProductThumbnail | — |
| `frontend/src/features/products/product-labels.ts` | Source notes | Retained | No conflict found | — | JS/TS · PRODUCT_LABELS | — |
| `frontend/src/features/products/types.ts` | Source notes | Retained | No conflict found | — | JS/TS · RecentlyViewedProduct | — |
| `frontend/src/features/products/url-state.ts` | Source notes | Retained | No conflict found | — | JS/TS · parseCatalogUrlState | — |
| `frontend/src/features/rbac/labels.ts` | Source notes | Retained | No conflict found | — | JS/TS · SYSTEM_ROLE_CODES | — |
| `frontend/src/features/returns/api.ts` | Source notes | Retained | No conflict found | — | JS/TS · getReturnsPage | — |
| `frontend/src/features/returns/components/order-return-badge.tsx` | Source notes | Retained | No conflict found | — | JS/TS · statusClassNames | — |
| `frontend/src/features/returns/components/order-return-history.tsx` | Source notes | Retained | No conflict found | — | JS/TS · OrderReturnHistory | — |
| `frontend/src/features/returns/components/return-detail.tsx` | Source notes | Retained | No conflict found | — | JS/TS · updatedReturnRequest | — |
| `frontend/src/features/returns/eligibility.ts` | Source notes | Retained | No conflict found | — | JS/TS · calculateReturnableQuantities | — |
| `frontend/src/features/returns/labels.ts` | Source notes | Retained | No conflict found | — | JS/TS · useReturnLabels | — |
| `frontend/src/features/reviews/components/product-reviews-section.tsx` | Source notes | Retained | No conflict found | — | JS/TS · handleSubmitReview | — |
| `frontend/src/features/seller-orders/components/__tests__/seller-orders.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · order | — |
| `frontend/src/features/seller-orders/components/seller-order-detail.tsx` | Source notes | Retained | No conflict found | — | JS/TS · updatedOrder | — |
| `frontend/src/features/seller-orders/status.ts` | Source notes | Retained | No conflict found | — | JS/TS · useOrderStatusLabel | — |
| `frontend/src/features/seller-products/api.ts` | Source notes | Retained | No conflict found | — | JS/TS · getSellerProduct | — |
| `frontend/src/features/seller-products/components/__tests__/seller-product-detail.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · makeProduct | — |
| `frontend/src/features/seller-products/components/__tests__/seller-product-edit-form.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · user | — |
| `frontend/src/features/seller-products/components/__tests__/seller-product-variants-manager.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · makeVariant | — |
| `frontend/src/features/seller-products/components/product-form-layout.tsx` | Source notes | Retained | No conflict found | — | JS/TS · ProductFormSections | — |
| `frontend/src/features/seller-products/components/seller-product-edit-form.tsx` | Source notes | Retained | No conflict found | — | JS/TS · TranslationSource | — |
| `frontend/src/features/seller-products/components/seller-product-variants-manager.tsx` | Source notes | Retained | No conflict found | — | JS/TS · fieldId | — |
| `frontend/src/features/seller-products/components/seller-products-list.tsx` | Source notes | Retained | No conflict found | — | JS/TS · tone | — |
| `frontend/src/features/seller/components/profile-seller-action.tsx` | Source notes | Retained | No conflict found | — | JS/TS · actions | — |
| `frontend/src/features/seller/components/seller-store-settings.tsx` | Source notes | Retained | No conflict found | — | JS/TS · loadStore | — |
| `frontend/src/features/seller/status-label.ts` | Source notes | Retained | No conflict found | — | JS/TS · useSellerStatusLabel | — |
| `frontend/src/features/settlements/api.ts` | Source notes | Retained | No conflict found | — | JS/TS · SETTLEMENT_ENDPOINTS | — |
| `frontend/src/features/settlements/components/seller-finance-dashboard.tsx` | Source notes | Retained | No conflict found | — | JS/TS · key | — |
| `frontend/src/features/settlements/format.ts` | Source notes | Retained | No conflict found | — | JS/TS · useFindingLabel | — |
| `frontend/src/features/shipments/api.ts` | Source notes | Retained | No conflict found | — | JS/TS · SHIPMENT_CARRIERS | — |
| `frontend/src/features/shipments/components/__tests__/admin-shipments-list.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · byFullText | — |
| `frontend/src/features/shipments/labels.ts` | Source notes | Retained | No conflict found | — | JS/TS · useShipmentLabels | — |
| `frontend/src/features/super-admin/account-dialog.tsx` | Source notes | Retained | No conflict found | — | JS/TS · accountType | — |
| `frontend/src/features/super-admin/audit-log-collection.tsx` | Source notes | Retained | No conflict found | — | JS/TS · AUDIT_ACTIONS | — |
| `frontend/src/features/super-admin/product-moderation-collection.tsx` | Source notes | Retained | No conflict found | — | JS/TS · statusOptions | — |
| `frontend/src/features/super-admin/super-admin-console.tsx` | Source notes | Retained | No conflict found | — | JS/TS · MFA_STATUS | — |
| `frontend/src/features/support/__tests__/support-center.test.tsx` | Test notes | Retained | No conflict found | — | JS/TS · first | — |
| `frontend/src/features/support/api.ts` | Source notes | Retained | No conflict found | — | JS/TS · getSupportTags | — |
| `frontend/src/features/support/components/support-center.tsx` | Source notes | Retained | No conflict found | — | JS/TS · useSupportLabels | — |
| `frontend/src/features/support/constants.ts` | Source notes | Retained | No conflict found | — | JS/TS · SUPPORT_STATUSES | — |
| `frontend/src/features/translations/api.ts` | Source notes | Retained | No conflict found | — | JS/TS · file context | — |
| `frontend/src/features/translations/components/translation-manager.tsx` | Source notes | Retained | No conflict found | — | JS/TS · TranslationManagerProps | — |
| `frontend/src/features/translations/components/translations-panel.tsx` | Source notes | Retained | No conflict found | — | JS/TS · TranslationsPanel | — |
| `frontend/src/features/translations/resources.ts` | Source notes | Retained | No conflict found | — | JS/TS · TranslationFieldLabel | — |
| `frontend/src/features/wishlist/components/wishlist-list.tsx` | Source notes | Retained | No conflict found | — | JS/TS · imageUrl | — |
| `frontend/src/i18n/__tests__/email-verification-route.test.ts` | Test notes | Retained | I02 | — | JS/TS · ORIGIN | — |
| `frontend/src/i18n/__tests__/messages.test.ts` | Test notes | Retained | No conflict found | — | JS/TS · file context | — |
| `frontend/src/i18n/__tests__/proxy.test.ts` | Test notes | Retained | No conflict found | — | JS/TS · ORIGIN | — |
| `frontend/src/i18n/__tests__/route-namespaces.test.ts` | Test notes | Retained | No conflict found | — | JS/TS · file context | — |
| `frontend/src/i18n/__tests__/seo.test.ts` | Test notes | Retained | No conflict found | — | JS/TS · result | — |
| `frontend/src/i18n/api-locale-bridge.tsx` | Source notes | Retained | No conflict found | — | JS/TS · ApiLocaleBridge | — |
| `frontend/src/i18n/content-language.ts` | Source notes | Retained | No conflict found | — | JS/TS · LocalizedContent | — |
| `frontend/src/i18n/format.ts` | Source notes | Retained | No conflict found | — | JS/TS · DateInput | — |
| `frontend/src/i18n/locales.ts` | Source notes | Retained | D13 | — | JS/TS · LOCALES | — |
| `frontend/src/i18n/messages.ts` | Source notes | Retained | No conflict found | — | JS/TS · withFallback | — |
| `frontend/src/i18n/namespaces.ts` | Source notes | Retained | No conflict found | — | JS/TS · PUBLIC_NAMESPACES | — |
| `frontend/src/i18n/navigation.ts` | Source notes | Retained | No conflict found | — | JS/TS · file context | — |
| `frontend/src/i18n/request.ts` | Source notes | Retained | No conflict found | — | JS/TS · locale | — |
| `frontend/src/i18n/routing.ts` | Source notes | Retained | D05 | — | JS/TS · LOCALE_COOKIE_MAX_AGE | — |
| `frontend/src/i18n/seo.ts` | Source notes | Retained | D06 | — | JS/TS · siteOrigin | — |
| `frontend/src/i18n/use-format.ts` | Source notes | Retained | No conflict found | — | JS/TS · useFormat | — |
| `frontend/src/i18n/workspace-messages.tsx` | Source notes | Retained | No conflict found | — | JS/TS · WorkspaceMessagesLayout | — |
| `frontend/src/lib/api/client.test.ts` | Test notes | Retained | No conflict found | — | JS/TS · response | — |
| `frontend/src/lib/api/client.ts` | Source notes | Retained | No conflict found | — | JS/TS · sessionClient | — |
| `frontend/src/lib/api/errors.ts` | Source notes | Retained | No conflict found | — | JS/TS · ApiFieldErrors | — |
| `frontend/src/lib/api/localization.ts` | Source notes | Retained | No conflict found | — | JS/TS · ENGLISH_TRANSPORT | — |
| `frontend/src/lib/auth/session-storage.test.ts` | Test notes | Retained | No conflict found | — | JS/TS · file context | — |
| `frontend/src/lib/auth/session-storage.ts` | Source notes | Retained | No conflict found | — | JS/TS · LOGOUT_STORAGE_KEY | — |
| `frontend/src/lib/media/responsive-image.tsx` | Source notes | Retained | No conflict found | — | JS/TS · variantSources | — |
| `frontend/src/proxy.ts` | Source notes | Retained | D05 | — | JS/TS · handleI18nRouting | — |
| `frontend/src/test/setup.ts` | Test notes | Retained | No conflict found | — | JS/TS · actual | — |
| `frontend/vitest.config.ts` | Test notes | Retained | No conflict found | — | JS/TS · file context | — |
| `scripts/init-dev-env.py` | Source notes | Retained | No conflict found | — | Python · main | — |
| `scripts/mallbyte-server.py` | Source notes | Retained | D08, D10 | — | Python · file context | — |
| `scripts/media-optimization/verify.cjs` | Source notes | Retained | No conflict found | — | JS/TS · primary | — |
| `scripts/test_mallbyte_server.py` | Test notes | Retained | No conflict found | — | Python · file context | — |

## Translation catalog headers (57)

| Path | Category | Review | Finding | Correction | Verification | Remaining concern |
| --- | --- | --- | --- | --- | --- | --- |
| `backend/apps/accounts/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/accounts/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/accounts/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/analytics/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Merged catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/analytics/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Merged catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/analytics/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Merged catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/common/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Merged catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/common/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Merged catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/common/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Merged catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/content/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/content/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/content/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/discounts/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/discounts/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/discounts/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/inventory/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/inventory/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/inventory/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/localization/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/localization/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/localization/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/mediaopt/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/mediaopt/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/mediaopt/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/notifications/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/notifications/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/notifications/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/observability/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/observability/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/observability/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/orders/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/orders/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/orders/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/payments/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/payments/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/payments/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/products/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/products/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/products/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/rbac/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/rbac/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/rbac/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/returns/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/returns/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/returns/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/reviews/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/reviews/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/reviews/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/settlements/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/settlements/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/settlements/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/shipping/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/shipping/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/shipping/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/support/locale/de/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/support/locale/fa/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |
| `backend/apps/support/locale/tr/LC_MESSAGES/django.po` | catalog header | Retained | Catalog current | — | Header and catalog check | No linguistic sign-off |

## Additional implementation evidence

These 18 files in the refreshed comparison contain no separate documentation artifact. They are listed for traceability and excluded from the 860 entries above.

| Path | Verification | Scope |
| --- | --- | --- |
| `backend/apps/accounts/tests/test_email_verification_flow.py` | Implementation and test comparison | Reviewed without changes |
| `backend/apps/common/locale/de/LC_MESSAGES/django.mo` | Catalog check | Reviewed without changes |
| `backend/apps/common/locale/fa/LC_MESSAGES/django.mo` | Catalog check | Reviewed without changes |
| `backend/apps/common/locale/tr/LC_MESSAGES/django.mo` | Catalog check | Reviewed without changes |
| `backend/apps/products/tests/test_qr_routing.py` | Targeted Django tests | Reviewed without changes |
| `backend/apps/products/utils.py` | Implementation and test comparison | Reviewed without changes |
| `backend/config/celery.py` | Implementation and test comparison | Reviewed without changes |
| `frontend/messages/de/authentication.json` | Configuration or message comparison | Reviewed without changes |
| `frontend/messages/en/authentication.json` | Configuration or message comparison | Reviewed without changes |
| `frontend/messages/fa/authentication.json` | Configuration or message comparison | Reviewed without changes |
| `frontend/messages/tr/authentication.json` | Configuration or message comparison | Reviewed without changes |
| `frontend/package-lock.json` | Configuration or message comparison | Reviewed without changes |
| `frontend/package.json` | Configuration or message comparison | Reviewed without changes |
| `frontend/src/app/[locale]/(admin)/admin/layout.tsx` | Implementation and test comparison | Reviewed without changes |
| `frontend/src/app/[locale]/verify-email/page.tsx` | Implementation and test comparison | Reviewed without changes |
| `frontend/src/features/auth/components/email-verification.test.tsx` | Targeted Vitest checks | Reviewed without changes |
| `frontend/src/features/auth/components/email-verification.tsx` | Implementation and test comparison | Reviewed without changes |
| `scripts/test_deployment_and_backup_portability.py` | Static and synthetic tests | Reviewed without changes |
