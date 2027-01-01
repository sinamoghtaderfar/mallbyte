# Mallbyte documentation

Start here. Checked on 1 January 2027 against `main` ([`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13)) and all open pull requests.

**Where the project stands:** `main` works locally and has never been deployed. 66 reviewed or finished drafts wait behind one security blocker. [Project status](PROJECT_STATUS.md) explains it on one page.

## Central pages

| Page | Answers |
| --- | --- |
| [Project status](PROJECT_STATUS.md) | What is on `main`, what waits, what blocks a release? |
| [Pull request register](PR_INTEGRATION_REGISTER.md) | What does each open draft contain, who reviewed it, in which order may it be merged? |
| [Roadmap](ROADMAP.md) | What is left, in which order, and what is optional? |
| [Power BI readiness](../business-intelligence/docs/READINESS_CHECKLIST.md) | May Power BI work start? |
| [Document inventory](DOCUMENTATION_INVENTORY.md) | Which documents exist, where do they come from, were they checked? |
| [Synchronization report](DOCUMENTATION_SYNC_REPORT.md) | What was wrong or out of date? Which possible defects and operational risks were noticed? |

## Reading paths

| You are | Read in this order |
| --- | --- |
| **New developer** | [README](../README.md), [project status](PROJECT_STATUS.md), [backend guide](architecture/BACKEND_GUIDE.md) or [frontend guide](architecture/FRONTEND_GUIDE.md), [testing](testing/README.md) |
| **Technical reviewer** | [Project status](PROJECT_STATUS.md), [register](PR_INTEGRATION_REGISTER.md), [performance status](performance/STATUS.md), [security](security/README.md), [financial system](finance/README.md) |
| **Administrator** | [Operations](operations/README.md), [environment variables](operations/ENVIRONMENT.md), [deployment](deployment.md), [production runbook](../backend/docs/PRODUCTION_RUNBOOK.md), [backup and recovery](../backend/docs/STAGING_AND_RECOVERY.md) |
| **AI coding agent** | [AGENTS.md](../AGENTS.md) or [CLAUDE.md](../CLAUDE.md), the skill for the task, [project status](PROJECT_STATUS.md), then the guide of the area |
| **BI author** | [Readiness](../business-intelligence/docs/READINESS_CHECKLIST.md), [specifications](../business-intelligence/README.md), [financial system](finance/README.md) |

## Which source is right

1. The code, its settings and its tests.
2. The central pages and guides above, with their date.
3. Topic records and runbooks.
4. Dated evidence. It was true at the named revision and is never rewritten. A later note says what has changed.

If a document and the code disagree, trust the code and correct the document.

## Architecture

| Document | Content |
| --- | --- |
| [Architecture index](architecture/README.md) | All architecture documents with their purpose |
| [Current architecture](architecture/CURRENT.md) | Decisions that are merged, and remaining work |
| [Backend guide](architecture/BACKEND_GUIDE.md), [frontend guide](architecture/FRONTEND_GUIDE.md) | Where code and rules live, `main` beside the candidate |
| [API](architecture/API_ARCHITECTURE.md), [components](architecture/COMPONENT_ARCHITECTURE.md), [database](architecture/DATABASE_ARCHITECTURE.md), [data flow](architecture/DATA_FLOW.md), [domain model](architecture/DOMAIN_MODEL.md), [deployment](architecture/DEPLOYMENT_ARCHITECTURE.md), [system context](architecture/SYSTEM_CONTEXT.md) | The existing system by view |
| [Decisions](architecture/adr/README.md) | Twelve decision records |
| [Diagrams](architecture/diagrams/README.md) | Mermaid sources of all architecture diagrams |
| [Target architecture](architecture/ARCHITECTURE_TO_BE.md), [architecture roadmap](architecture/ARCHITECTURE_ROADMAP.md) | **Proposals**, not the present system |
| [Findings register](architecture/FINDINGS_REGISTER.md), [audit](architecture/ARCHITECTURE_AUDIT.md), [state before the corrections](architecture/ARCHITECTURE_AS_IS.md), [dependency map](architecture/DEPENDENCY_MAP.md), [patterns](architecture/DESIGN_PATTERNS.md) | Dated evidence of December 2026 |

## Backend topics

[Backend README](../backend/README.md) describes the service. The records below own one rule each.

| Topic | Records |
| --- | --- |
| Checkout and stock | [Checkout](../backend/docs/CHECKOUT_INTEGRITY.md), [saleable stock](../backend/docs/SALEABLE_STOCK_AVAILABILITY.md), [restocking of returns](../backend/docs/RETURN_INVENTORY_RESTORATION.md), [parcels of closed orders](../backend/docs/SHIPMENT_TERMINAL_ORDER_INTEGRITY.md) |
| Returns and refunds | [Customer returns](../backend/docs/CUSTOMER_RETURN_WORKFLOWS.md), [refund integrity](../backend/docs/REFUND_CONSISTENCY.md), [refund evidence in reports](../backend/docs/REFUND_EVIDENCE_REPORTING.md) |
| Reports | [Report correctness and delivery](../backend/docs/ANALYTICS_REPORT_CORRECTNESS.md), [financial audit jobs](../backend/docs/FINANCIAL_AUDIT_RECOVERY.md) |
| Transactions and lists | [Atomic actions](../backend/docs/COMMERCE_ACTION_TRANSACTIONS.md), [pages and queries](../backend/docs/COMMERCE_PAGINATION_AND_QUERIES.md) |
| Catalog and content | [Catalog integrity](../backend/docs/CATALOG_INTEGRITY_AND_UPGRADE.md), [moderation](../backend/docs/CATALOG_MODERATION_SECURITY.md), [content queries](../backend/docs/CMS_QUERY_AND_WRITE_INTEGRITY.md), [banners and category pictures](cms-storefront.md) |
| Accounts and support | [Email ownership](../backend/docs/ACCOUNT_OWNERSHIP_ROLLOUT.md), [default address](../backend/docs/DEFAULT_ADDRESS_INTEGRITY.md), [support](../backend/docs/SUPPORT_TRANSITION_INTEGRITY.md), [account deletion](account-lifecycle/README.md) |
| API contract | [OpenAPI](../backend/docs/OPENAPI_CONTRACTS.md), [identifiers and role queries](../backend/docs/RBAC_API_VALIDATION.md) |

## Frontend and design

| Document | Content |
| --- | --- |
| [Frontend README](../frontend/README.md) | Set-up, structure, rules |
| [Design system](../frontend/docs/design-system.md) | Components, colours, type. [Short overview](design-system.md) |
| [Browser tests](../frontend/docs/PLAYWRIGHT_E2E.md), [production image](../frontend/docs/FRONTEND_PRODUCTION.md), [fonts](../frontend/src/app/fonts/README.md) | Tools and building |
| [Languages](i18n/README.md), [rules](i18n/conventions.md), [glossary](i18n/glossary.md), [translation status](i18n/implementation-status.md), [language test](i18n/verification/README.md) | English, Persian, German and Turkish |
| [Design archive](../design/README.md) | Figma sources, prototypes and screens as of December 2026 |

## Security

| Document | Content |
| --- | --- |
| [Security](security/README.md) | All controls, advisories and gaps |
| [File uploads](security/FILE_UPLOADS.md) | Limits, picture checks, private files, switches |
| [Dependency record](../backend/docs/DEPENDENCY_SECURITY.md) | Dated history of corrected packages |
| [Roles and accounts](../backend/docs/RBAC_ACCOUNT_SECURITY.md), [commerce permissions](../backend/docs/COMMERCE_AUTHORIZATION.md), [Django admin](../backend/docs/DJANGO_ADMIN_PRIVILEGE_BOUNDARIES.md) | Who may do what |
| [MFA rollout and recovery](../backend/docs/PRIVILEGED_MFA_RUNBOOK.md), [MFA challenges](../backend/docs/MFA_CHALLENGE_REVOCATION.md), [new privileged roles](privileged-role-onboarding.md) | Second factor |
| [Private reports and return pictures](../backend/docs/PRIVATE_FINANCIAL_AND_RETURN_MEDIA.md), [support attachments](../backend/docs/support/PRIVATE_ATTACHMENTS.md) | Private files |
| [Client address behind a proxy](../backend/docs/TRUSTED_PROXY_IP.md) | Basis of the sign-in limits |

The repository has no `SECURITY.md` and no `CONTRIBUTING.md`. How to report a vulnerability and how outside contributions are handled is not decided.

## Finance

| Document | Content |
| --- | --- |
| [Financial system](finance/README.md) | Orders, payments, refunds, ledger, payouts, reports, reconciliation |
| [Seller closure](seller-offboarding.md) | Financial checks before a store is closed |
| [Business intelligence](../business-intelligence/README.md) | Specifications of a future reporting model. Nothing is built |

## Performance

| Document | Content |
| --- | --- |
| [Performance status](performance/STATUS.md) | Every finding with its correction, evidence and limit |
| [Load test and launch](../backend/docs/LOAD_AND_LAUNCH.md) | Scenarios and gates before a launch |
| [Picture optimization](media-optimization.md), [measurements](media-optimization/README.md) | Background processing of public pictures |

The audit, its measurements and the reports of the corrections arrive with drafts, see [below](#documents-that-wait-in-drafts).

## Testing and CI

| Document | Content |
| --- | --- |
| [Testing](testing/README.md) | Commands, totals by revision, limits of the evidence |
| [Checks on Linux](linux-verification.md) | Exact steps in a disposable copy |
| [CI gate](ci-gate.md) | What runs on a pull request |

## Operations

| Document | Content |
| --- | --- |
| [Operations](operations/README.md) | Services, migrations, workers, gateway, monitoring, backup, rollback |
| [Environment variables](operations/ENVIRONMENT.md) | Every name, default, effect and the templates that contain it |
| [Ports and environments](ports-and-environments.md) | Addresses in each environment |
| [Deployment](deployment.md), [server set-up](server-bootstrap.md), [production runbook](../backend/docs/PRODUCTION_RUNBOOK.md) | Preparing and releasing |
| [Staging, backup and restore](../backend/docs/STAGING_AND_RECOVERY.md) | Recovery |
| Runbooks: [Redis](../backend/docs/observability/RUNBOOK_REDIS.md), [Celery restart](../backend/docs/observability/RUNBOOK_CELERY_RESTART.md), [restart recovery](../backend/docs/observability/RUNBOOK_OPERATION_RECOVERY.md), [incidents](../backend/docs/observability/RUNBOOK_INCIDENTS.md), [AI diagnosis](../backend/docs/observability/RUNBOOK_AI_DIAGNOSIS.md), [diagnosis quality](../backend/docs/observability/RUNBOOK_DIAGNOSIS_QUALITY.md) | Disturbances |
| [Demo data](marketplace-demo.md) | Local test data only |

## AI agents

| Tool | Entry | Skills |
| --- | --- | --- |
| Claude | [CLAUDE.md](../CLAUDE.md) | [`.claude/skills/`](../.claude/skills/) |
| Codex | [AGENTS.md](../AGENTS.md) | [`.agents/skills/`](../.agents/skills/), [guide](engineering/CODEX_SKILLS_GUIDE.md), [introduction record](engineering/CODEX_SKILLS_REPORT.md) |
| Copilot | [Instructions](../.github/copilot-instructions.md) | [`.github/skills/`](../.github/skills/), [guide](engineering/COPILOT_SKILLS_GUIDE.md) |

Agents may not commit, push, merge, deploy or change Power BI material without the owner's explicit request. No document in this index extends that permission.

## Records and evidence

Kept as they were written: [monorepo migration](migration-report.md), [documentation audit of 15 December 2026](../DOCUMENTATION_AUDIT_REPORT.md) with its [changelog](../DOCUMENTATION_CHANGELOG.md) and [checklist](../DOCUMENTATION_REVIEW_CHECKLIST.md), [backend corrections (Persian)](../backend/docs/BACKEND_REMEDIATION_REPORT_FA.md), and the browser checks of [appearance](appearance/README.md), [catalog and cart](catalog-cart-verification/README.md), [content placement](cms-placement-verification/README.md), [recovery rehearsal](verification/media-initialization/README.md), [first design](../frontend/docs/ui-evidence/foundation/README.md), [redesign](../frontend/docs/ui-evidence/redesign/README.md) and [deep screens](../frontend/docs/ui-evidence/phase4/README.md).

## Documents that wait in drafts

These files are not on `main` yet. The links show them at their reviewed commit. They move to their normal place when the draft is merged.

| Draft | Documents |
| --- | --- |
| [#42](https://github.com/sinamoghtaderfar/mallbyte/pull/42) | [Technical requirements](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/architecture/TRD.md), [data dictionary](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/architecture/DATA_DICTIONARY.md) with one page per application, [product requirements](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/product/PRD.md), [application flows](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/product/APP_FLOW.md), [design brief](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/product/DESIGN_BRIEF.md), [traceability](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/engineering/TRACEABILITY.md) |
| [#41](https://github.com/sinamoghtaderfar/mallbyte/pull/41) | Eight more Claude skills and their [guide](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/engineering/CLAUDE_SKILLS_GUIDE.md) |
| [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) | [Historical seller ownership](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/HISTORICAL_SELLER_OWNERSHIP.md) |
| [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43) | Performance audit: [overview](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/performance/README.md), [findings](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/performance/FINDINGS_REGISTER.md), [roadmap](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/performance/OPTIMIZATION_ROADMAP.md) |
| [#50](https://github.com/sinamoghtaderfar/mallbyte/pull/50), [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52) | [Catalog queries](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/CATALOG_QUERIES.md), [staff lists](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/STAFF_LIST_PAGINATION.md) |
| [#63](https://github.com/sinamoghtaderfar/mallbyte/pull/63) | [Report of the P2 corrections](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/performance/p2/README.md) |
| [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64) | [Task log retention](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/observability/RUNBOOK_TASK_LOG_RETENTION.md) |
| [#72](https://github.com/sinamoghtaderfar/mallbyte/pull/72), [#73](https://github.com/sinamoghtaderfar/mallbyte/pull/73) | [Deferred charts](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/performance/deferred-plots.md), [start of the staff area](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/performance/staff-startup.md) |
| [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75), [#85](https://github.com/sinamoghtaderfar/mallbyte/pull/85), [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) | [Pre-Pillow validation](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/README.md), [corrections R-01 to R-09](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/README.md), [integration record](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/integration.md), [final backend review](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/final-review.md), [plan for old order lines](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/ownership-plan.md) |
| [#97](https://github.com/sinamoghtaderfar/mallbyte/pull/97), [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) | [Frontend validation](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-validation-2026-12.md), [review handoff](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-review-handoff.md), [independent frontend review](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-independent-review-2026-12.md) |

## Writing documentation

- Change a document together with the behavior it describes. One topic has one home, other pages link to it.
- Say for every feature whether it is on `main`, awaiting merge, off by default or only planned. Use the [status terms](PROJECT_STATUS.md#status-terms).
- Do not rewrite evidence. Add a dated note.
- Never write secrets, credentials or personal data. Names of settings are fine.
- Run `git diff --check` and open every changed link. Rules in full: documentation skill for [Claude](../.claude/skills/mallbyte-documentation/SKILL.md), [Codex](../.agents/skills/mallbyte-documentation/SKILL.md) and [Copilot](../.github/skills/documentation/SKILL.md).
