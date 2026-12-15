# Documentation changelog

15 December 2026 · [Audit report](DOCUMENTATION_AUDIT_REPORT.md) · [Complete review checklist](DOCUMENTATION_REVIEW_CHECKLIST.md)

The working tree is based on `a9bf7711`. The table lists every changed path once. The tracked diff contains 128 files, 687 insertions(+), 440 deletions(-). The five new Markdown documents are untracked and excluded from Git’s line totals. All 133 paths are local. Only comments and docstrings changed in the Python files.

## New documents (5)

| Repository path | Git lines | Documentation change |
| --- | --- | --- |
| `DOCUMENTATION_AUDIT_REPORT.md` | New | Record the baseline, corrections, remaining implementation concerns and validation limits. |
| `DOCUMENTATION_CHANGELOG.md` | New | List exact paths and meaningful changes for the documentation-only diff. |
| `DOCUMENTATION_REVIEW_CHECKLIST.md` | New | Record individual artifact status, findings, verification and remaining concerns. |
| `docs/architecture/CURRENT.md` | New | Consolidate merged security, commerce, service boundaries, delivery contracts and verification sources. Match the documented identity flow and correct the closure terminology. Record security version changes on confirmed address updates. |
| `docs/ports-and-environments.md` | New | Map development, CI, browser and remote ports to the settings that actually control them. Add a Windows-specific check for the separate host listeners. |

## Project and contributor guidance (11)

| Repository path | Git lines | Documentation change |
| --- | --- | --- |
| `.claude/skills/mallbyte-architecture/SKILL.md` | +1 / −1 | Constrain external-effect guidance to expected practice and identify the layer test. |
| `.claude/skills/mallbyte-backend/SKILL.md` | +3 / −1 | Clarify scheduler ownership, error mapping and fulfilment boundaries. |
| `.claude/skills/mallbyte-database/SKILL.md` | +2 / −1 | Qualify request locks and point to OTP migration compatibility. |
| `.claude/skills/mallbyte-devops/SKILL.md` | +5 / −3 | Correct network participants, mounts and deployment probes. Provide the required runtime probe name. |
| `.claude/skills/mallbyte-documentation/SKILL.md` | +3 / −1 | Replace an invalid shell placeholder and link audit references. |
| `.claude/skills/mallbyte-frontend/SKILL.md` | +1 / −0 | Identify localized navigation, header labels and guard authority. |
| `.claude/skills/mallbyte-security/SKILL.md` | +3 / −2 | Describe delegated challenges, keyed storage and authentication scope. |
| `.claude/skills/mallbyte-testing/SKILL.md` | +3 / −3 | Use a real test target and separate default mocks from opt-in live tests. |
| `CLAUDE.md` | +4 / −0 | Provide stable references to merged architecture and environment guidance. |
| `README.md` | +7 / −5 | Connect the laboratory overview with current engineering and operational references. Clarify isolation, hot reload and authentication. |
| `business-intelligence/README.md` | +3 / −3 | Separate planned Power BI work from the implemented Django reports. |

## Backend and operations (35)

| Repository path | Git lines | Documentation change |
| --- | --- | --- |
| `backend/README.md` | +17 / −37 | Document OTP, MFA, cookies, health and address endpoints, safe testing and release boundaries. Add environment-specific OTP throttle defaults and health freshness. Clarify verification of a new email and session revocation. |
| `backend/docs/ACCOUNT_OWNERSHIP_ROLLOUT.md` | +2 / −0 | Preserve the historical topic record and identify the current contract. Separate early OTP invalidation and historical cache guidance from the current contract. |
| `backend/docs/ANALYTICS_REPORT_CORRECTNESS.md` | +2 / −0 | Preserve the historical topic record and identify the current contract. |
| `backend/docs/BACKEND_REMEDIATION_REPORT_FA.md` | +2 / −0 | Preserve Persian findings and map the historical analytics module to its replacement. |
| `backend/docs/CATALOG_INTEGRITY_AND_UPGRADE.md` | +2 / −0 | Preserve the historical topic record and identify the current contract. |
| `backend/docs/CATALOG_MODERATION_SECURITY.md` | +2 / −0 | Distinguish prior topic evidence from the current release. |
| `backend/docs/CHECKOUT_INTEGRITY.md` | +2 / −0 | Preserve the historical topic record and identify the current contract. |
| `backend/docs/CMS_QUERY_AND_WRITE_INTEGRITY.md` | +2 / −0 | Distinguish prior topic evidence from the current release. |
| `backend/docs/COMMERCE_ACTION_TRANSACTIONS.md` | +2 / −0 | Preserve the historical topic record and identify the current contract. |
| `backend/docs/COMMERCE_AUTHORIZATION.md` | +2 / −0 | Preserve the historical topic record and identify the current contract. |
| `backend/docs/COMMERCE_PAGINATION_AND_QUERIES.md` | +2 / −0 | Distinguish prior topic evidence from the current release. |
| `backend/docs/CUSTOMER_RETURN_WORKFLOWS.md` | +2 / −0 | Preserve the historical topic record and identify the current contract. |
| `backend/docs/DEFAULT_ADDRESS_INTEGRITY.md` | +2 / −0 | Distinguish prior topic evidence from the current release. |
| `backend/docs/DEPENDENCY_SECURITY.md` | +5 / −1 | Date the prior package record and identify the current lockfile evidence. |
| `backend/docs/DJANGO_ADMIN_PRIVILEGE_BOUNDARIES.md` | +2 / −0 | Distinguish prior topic evidence from the current release. |
| `backend/docs/LOAD_AND_LAUNCH.md` | +3 / −3 | Separate static smoke checks and local benchmarks from live testing. |
| `backend/docs/MFA_CHALLENGE_REVOCATION.md` | +2 / −0 | Distinguish prior topic evidence from the current release. |
| `backend/docs/OPENAPI_CONTRACTS.md` | +2 / −0 | Locate the current generated contract and merged exception policy. |
| `backend/docs/PRIVATE_FINANCIAL_AND_RETURN_MEDIA.md` | +2 / −0 | Preserve the historical topic record and identify the current contract. |
| `backend/docs/PRIVILEGED_MFA_RUNBOOK.md` | +2 / −2 | Qualify the first-enrolment approval exception and challenge fields. |
| `backend/docs/PRODUCTION_RUNBOOK.md` | +10 / −7 | Build before initialization and start the full backend stack with explicit interpolation. Clarify manual and managed deployments, private stores and probes. Match the documented TLS policy and gateway boundary. |
| `backend/docs/RBAC_ACCOUNT_SECURITY.md` | +2 / −0 | Preserve the historical topic record and identify the current contract. |
| `backend/docs/RBAC_API_VALIDATION.md` | +2 / −0 | Distinguish prior topic evidence from the current release. |
| `backend/docs/REFUND_CONSISTENCY.md` | +2 / −0 | Preserve the historical topic record and identify the current contract. |
| `backend/docs/RETURN_INVENTORY_RESTORATION.md` | +2 / −0 | Distinguish prior topic evidence from the current release. |
| `backend/docs/SALEABLE_STOCK_AVAILABILITY.md` | +2 / −0 | Distinguish prior topic evidence from the current release. |
| `backend/docs/SHIPMENT_TERMINAL_ORDER_INTEGRITY.md` | +2 / −0 | Preserve the historical topic record and identify the current contract. |
| `backend/docs/STAGING_AND_RECOVERY.md` | +37 / −13 | Build before initialization and start the full backend stack with explicit interpolation. Clarify manual and managed deployments, private stores and probes. Document conditional portable checksums and limits of destructive restore safeguards. Make the commercial integration gate conditional. |
| `backend/docs/SUPPORT_TRANSITION_INTEGRITY.md` | +2 / −0 | Distinguish prior topic evidence from the current release. |
| `backend/docs/TRUSTED_PROXY_IP.md` | +2 / −0 | Separate authentication throttles from telemetry settings. |
| `backend/docs/observability/RUNBOOK_AI_DIAGNOSIS.md` | +7 / −7 | Distinguish offline tests from billable consented calls and the actual server environment. |
| `backend/docs/observability/RUNBOOK_CELERY_RESTART.md` | +8 / −4 | Use matching environment or project units and describe approval rechecks. Document host validation and managed project selection. |
| `backend/docs/observability/RUNBOOK_DIAGNOSIS_QUALITY.md` | +6 / −5 | State the scrubbed description threshold, supported endpoints and limits of sanitization. |
| `backend/docs/observability/RUNBOOK_OPERATION_RECOVERY.md` | +12 / −8 | Use matching environment or project units and describe approval rechecks. Document host validation and managed project selection. |
| `backend/docs/observability/RUNBOOK_REDIS.md` | +2 / −2 | Identify backend-only commands and distinguish managed Redis recovery. |

## Architecture and decisions (25)

| Repository path | Git lines | Documentation change |
| --- | --- | --- |
| `docs/architecture/API_ARCHITECTURE.md` | +34 / −25 | Synchronize embedded Mermaid with the reviewed diagram sources. Correct transaction, password login and error mapping contracts. Limit the revocation statement to authenticated JWT requests. |
| `docs/architecture/ARCHITECTURE_AS_IS.md` | +7 / −5 | Correct current service locations, internal calls and precision. Label the evidence revision and link the merged implementation. |
| `docs/architecture/ARCHITECTURE_AUDIT.md` | +2 / −0 | Label the evidence revision and link the merged implementation. |
| `docs/architecture/ARCHITECTURE_ROADMAP.md` | +5 / −5 | Disambiguate the original A5 and B5 proposals from the delivered scope. Limit the SMTP and model claims to the implemented boundaries. |
| `docs/architecture/ARCHITECTURE_TO_BE.md` | +2 / −0 | Label the evidence revision and link the merged implementation. |
| `docs/architecture/COMPONENT_ARCHITECTURE.md` | +25 / −19 | Synchronize embedded Mermaid with the reviewed diagram sources. Name the centralized guard selector and distinguish presentation from authorization. Identify the workflow behind the seller action. Avoid presenting a typical layout as universal. |
| `docs/architecture/DATABASE_ARCHITECTURE.md` | +27 / −19 | Synchronize embedded Mermaid with the reviewed diagram sources. Distinguish schema multiplicity, retained history and updated deletion results from baseline probes. |
| `docs/architecture/DATA_FLOW.md` | +25 / −13 | Synchronize embedded Mermaid with the reviewed diagram sources. Separate historical capture probe from current effects and qualify transaction scope. |
| `docs/architecture/DEPENDENCY_MAP.md` | +2 / −0 | Label the evidence revision and link the merged implementation. |
| `docs/architecture/DEPLOYMENT_ARCHITECTURE.md` | +18 / −15 | Synchronize embedded Mermaid with the reviewed diagram sources. Limit the run count claim to the baseline and make publication conditional. Include required probe arguments and actual telemetry exclusions. Correct the SMTP failure row and avoid equating worker outages with safe capture. |
| `docs/architecture/DESIGN_PATTERNS.md` | +7 / −5 | Label the evidence revision and link the merged implementation. Point to the replacement analytics package. State the current scope of the historical pattern findings. |
| `docs/architecture/DOMAIN_MODEL.md` | +36 / −15 | Synchronize embedded Mermaid with the reviewed diagram sources. Separate application state validation from database guarantees and qualify monetary precision. |
| `docs/architecture/FINDINGS_REGISTER.md` | +14 / −12 | Retain historical findings and identify the merged remediation, model guard limits and provider-specific handling. Retain historical references as revision-qualified evidence. Distinguish unused return helper from reachable transitions. Clarify which notes update the historical register. |
| `docs/architecture/README.md` | +2 / −2 | Direct readers to merged status and separate original from refreshed evidence. |
| `docs/architecture/SYSTEM_CONTEXT.md` | +8 / −6 | Synchronize embedded Mermaid with the reviewed diagram sources. Identify server-rendered CMS bodies and the release authorization switch. |
| `docs/architecture/adr/0003-request-scoped-transaction.md` | +4 / −0 | Separate the accepted implementation from original decision context. |
| `docs/architecture/adr/0006-client-rendered-frontend.md` | +2 / −2 | Record public CMS body rendering. |
| `docs/architecture/adr/0101-application-service-layer.md` | +4 / −0 | Separate the accepted implementation from original decision context. |
| `docs/architecture/adr/0102-explicit-state-transitions.md` | +4 / −0 | Separate the accepted implementation from original decision context. |
| `docs/architecture/adr/0103-payment-gateway-port.md` | +1 / −1 | Mark the provider proposal as intentionally deferred. |
| `docs/architecture/adr/0104-retain-history-on-catalog-delete.md` | +4 / −0 | Separate the accepted implementation from original decision context. |
| `docs/architecture/adr/0105-module-dependency-rules.md` | +4 / −0 | Separate the accepted implementation from original decision context. |
| `docs/architecture/adr/0106-schedule-registry.md` | +2 / −2 | Record the actual registry contract and retained manual schedule. |
| `docs/architecture/adr/README.md` | +8 / −8 | Reconcile accepted, partially implemented and proposed decisions. |
| `docs/architecture/diagrams/README.md` | +3 / −2 | Identify measured baseline graphs and fail validation commands on mismatch. |

## Mermaid sources (24)

| Repository path | Git lines | Documentation change |
| --- | --- | --- |
| `docs/architecture/diagrams/c4-1-system-context.mmd` | +1 / −1 | Require consent in the optional provider flow. |
| `docs/architecture/diagrams/c4-2-containers.mmd` | +3 / −3 | Include server-rendered CMS bodies and avoid assuming an external database version. |
| `docs/architecture/diagrams/c4-3-backend-components.mmd` | +2 / −2 | Identify registry ownership and analytics service package. |
| `docs/architecture/diagrams/c4-3-commerce-components.mmd` | +10 / −7 | Route seller and staff actions through the current workflow functions and capture through shared side effects. |
| `docs/architecture/diagrams/c4-3-frontend-components.mmd` | +3 / −3 | Locate the verification page, SSR CMS content and central guard map. |
| `docs/architecture/diagrams/dataflow-commerce.mmd` | +1 / −0 | Show payment success notification in the shared path. |
| `docs/architecture/diagrams/dataflow-observability.mmd` | +1 / −0 | Distinguish optional redacted external requests from stored diagnosis. |
| `docs/architecture/diagrams/deployment-local.mmd` | +2 / −2 | Identify host port defaults separately from container ports. |
| `docs/architecture/diagrams/deployment-production.mmd` | +5 / −4 | Separate intended production topology from the audit's past run count and private volumes. |
| `docs/architecture/diagrams/domain-context-map.mmd` | +3 / −3 | Use actual model names and separate analytics reads from report writes. |
| `docs/architecture/diagrams/erd-catalog-inventory.mmd` | +7 / −7 | Correct protected product history, optional category, brand and banner targets, and transfer directions. |
| `docs/architecture/diagrams/erd-fulfilment-returns-settlements.mmd` | +4 / −4 | Correct optional shipment and ledger references and the return-line minimum at schema level. |
| `docs/architecture/diagrams/erd-identity-access.mmd` | +2 / −1 | Show the keyed OTP field and nullable admin and target references. |
| `docs/architecture/diagrams/erd-ordering-payments.mmd` | +4 / −4 | Correct warehouse and usage optionality and distinguish database child cardinality from checkout rules. |
| `docs/architecture/diagrams/flow-celery-processing.mmd` | +6 / −5 | Show automated analytics installation and separate registry validation from dispatch. Distinguish local Redis defaults from remote assignments and copy full registered names. |
| `docs/architecture/diagrams/seq-authentication.mmd` | +8 / −7 | Show keyed OTP verification, privileged enrolment and cookie issuance. Show existing-user serialization before OTP verification. Separate missing refresh cookies from rejected credentials. |
| `docs/architecture/diagrams/seq-authorization-request.mmd` | +19 / −13 | Distinguish short mail transactions, lock modes and rollback paths. |
| `docs/architecture/diagrams/seq-payment-capture.mmd` | +10 / −5 | Attribute success side effects to the shared transition and identify entry points. Identify the separate demo endpoint, required superuser and idempotent creation path. |
| `docs/architecture/diagrams/seq-refund.mmd` | +1 / −1 | Remove fragile baseline line references. |
| `docs/architecture/diagrams/state-order.mmd` | +2 / −2 | Locate fulfilment services and describe aggregation criteria. |
| `docs/architecture/diagrams/state-payment.mmd` | +1 / −2 | Identify the model table and distinguish failure from terminal cancellation. |
| `docs/architecture/diagrams/state-return.mmd` | +11 / −3 | Separate reserved source states from ordinary API flow and terminal choices. |
| `docs/architecture/diagrams/state-shipment.mmd` | +13 / −1 | Show extra model exits for reserved shipment states. |
| `docs/architecture/diagrams/uml-component-platform.mmd` | +4 / −3 | Remove the erroneous Redis restart arrow and describe scheduler initialization. |

## Frontend, language and UI evidence (17)

| Repository path | Git lines | Documentation change |
| --- | --- | --- |
| `docs/account-lifecycle/README.md` | +2 / −0 | Label retained screenshot evidence and link the current design. |
| `docs/appearance/README.md` | +2 / −0 | Label retained screenshot evidence and link the current design. |
| `docs/catalog-cart-verification/README.md` | +2 / −0 | Label retained screenshot evidence and link the current design. |
| `docs/cms-placement-verification/README.md` | +2 / −0 | Label retained screenshot evidence and link the current design. |
| `docs/i18n/README.md` | +20 / −30 | Clarify locale persistence, message display, typed choices and safe migration review. Mark the routing overview as plain text. Separate the TypeScript locale definition from Django native-name pairs. |
| `docs/i18n/conventions.md` | +2 / −1 | Document the language-name exception for English option text. |
| `docs/i18n/verification/README.md` | +3 / −1 | Identify the original local rehearsal and the separate runner. |
| `docs/media-optimization/README.md` | +2 / −0 | Label retained screenshot evidence and link the current design. |
| `docs/verification/media-initialization/README.md` | +2 / −0 | Label retained screenshot evidence and link the current design. |
| `frontend/README.md` | +27 / −16 | Correct localized routing, auth branches, environment guidance, browser scope and historical status. |
| `frontend/docs/FRONTEND_PRODUCTION.md` | +4 / −1 | Set the public SEO origin explicitly and use a quiet preflight. |
| `frontend/docs/PLAYWRIGHT_E2E.md` | +4 / −2 | Describe all default spec areas, browser overrides and opt-in boundary. |
| `frontend/docs/design-system.md` | +2 / −0 | Describe responsive native controls and Persian type. |
| `frontend/docs/ui-evidence/foundation/README.md` | +2 / −0 | Label retained screenshot evidence and link the current design. |
| `frontend/docs/ui-evidence/phase4/README.md` | +2 / −0 | Label retained screenshot evidence and link the current design. |
| `frontend/docs/ui-evidence/redesign/README.md` | +2 / −0 | Label retained screenshot evidence and link the current design. |
| `frontend/src/app/fonts/README.md` | +1 / −1 | Use actual Persian body content as the script example. |

## Delivery, platform and workflows (6)

| Repository path | Git lines | Documentation change |
| --- | --- | --- |
| `docs/ci-gate.md` | +1 / −1 | Scope the no-deployment statement to disposable CI fixtures. |
| `docs/deployment.md` | +3 / −2 | Specify the signed-off release checks, initialization, cookie origins and gateway boundary. |
| `docs/linux-verification.md` | +7 / −4 | Require localized content and separate redirect checks. Identify archived inputs. Check legacy CMS redirect and actual localized page independently. |
| `docs/marketplace-demo.md` | +1 / −1 | Remove the machine-specific checkout path. |
| `docs/seller-offboarding.md` | +1 / −1 | Extend test isolation to background services. |
| `docs/server-bootstrap.md` | +2 / −2 | Separate scheduler ownership, liveness and recovery evidence. |

## Comments and docstrings (10)

| Repository path | Git lines | Documentation change |
| --- | --- | --- |
| `backend/apps/accounts/otp_security.py` | +5 / −6 | Narrow OTP secrecy and rotation claims to the effective key. |
| `backend/apps/common/state_machine.py` | +4 / −6 | Document validation boundaries and the loaded-value shortcut. |
| `backend/apps/observability/ai_diagnosis.py` | +2 / −2 | Clarify server readiness versus consent and process restart. |
| `backend/apps/observability/management/commands/initialize_platform.py` | +1 / −1 | Update the command module description without changing CLI help. |
| `backend/apps/observability/schedules.py` | +1 / −1 | Describe the actual schedule row checks. |
| `backend/apps/orders/models.py` | +4 / −4 | Describe the actual order and warehouse fields in comments and class documentation. Name the actual caller of mark_paid. |
| `backend/apps/payments/models.py` | +1 / −1 | Scope the transition comment to model validation. |
| `backend/apps/rbac/utils.py` | +4 / −4 | Describe legacy cache deletion without implying grant caching. |
| `backend/apps/returns/models.py` | +2 / −2 | Distinguish model transition edges from a helper's in-memory assignment. |
| `backend/config/settings/production.py` | +2 / −2 | Clarify why native admin is unavailable without changing the setting. |
