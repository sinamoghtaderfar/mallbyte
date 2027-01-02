# Mallbyte architecture documentation

Architecture audit package for the Mallbyte monorepo. It describes the system as implemented, records confirmed findings with evidence, and proposes an incremental target architecture.

| Item | Value |
| --- | --- |
| Audit baseline | `main` at `9f5f2cf91873a8a3434715ada3626c2968d1e7ec` (merge of PR #20, 2026-12-14) |
| Scope | `backend/`, `frontend/`, `compose.yaml`, `deploy/`, `backend/deploy/`, `.github/workflows/`, existing documentation |
| Out of scope | `business-intelligence/`, Power BI and ERP material; the full security audit (Phase 4) |
| Method and validation | [ARCHITECTURE_AUDIT.md](ARCHITECTURE_AUDIT.md) |

**Implementation references.** Start with the [technical requirements](TRD.md) for `4cd0cfdc` and [revision notes](CURRENT.md). See the [domain model](DOMAIN_MODEL.md#ownership-and-evidence), [operational dictionary](DATA_DICTIONARY.md) and [traceability matrix](../engineering/TRACEABILITY.md) for connections to [product scope](../product/PRD.md) and [journeys](../product/APP_FLOW.md). The [register](FINDINGS_REGISTER.md#final-remediation-status) tracks remediation and the [roadmap](ARCHITECTURE_ROADMAP.md) distinguishes delivered work from proposals. ARCH-001 is intentionally deferred and ARCH-012 is accepted.

Counts and line references are measured at the baseline commit. They drift as the code changes; [ARCHITECTURE_AUDIT.md](ARCHITECTURE_AUDIT.md#method) lists the commands that regenerate them.

For daily work read the [backend guide](BACKEND_GUIDE.md) and the [frontend guide](FRONTEND_GUIDE.md). They describe the applications on `main` and with the reviewed pull requests, as of 1 January 2027. The [project status](../PROJECT_STATUS.md) covers the project as a whole.

## Reading order

1. [ARCHITECTURE_AUDIT.md](ARCHITECTURE_AUDIT.md): executive summary, method, strengths, top findings, risks, validation report.
2. [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md): every confirmed finding with evidence, impact, fix and acceptance criteria.
3. [ARCHITECTURE_AS_IS.md](ARCHITECTURE_AS_IS.md): the implemented architecture in one place.
4. [ARCHITECTURE_TO_BE.md](ARCHITECTURE_TO_BE.md) and [ARCHITECTURE_ROADMAP.md](ARCHITECTURE_ROADMAP.md): proposed evolution and its sequencing.

## Documents

| Document | Content | Status |
| --- | --- | --- |
| [BACKEND_GUIDE.md](BACKEND_GUIDE.md) | Applications, requests, transactions, background tasks and data rules | Implemented, pending changes marked |
| [FRONTEND_GUIDE.md](FRONTEND_GUIDE.md) | Routes, components, loading rules, languages, accessibility and measured speed | Implemented, pending changes marked |
| [ARCHITECTURE_AS_IS.md](ARCHITECTURE_AS_IS.md) | Style, layers, boundaries, cross-cutting concerns, quality attributes | Implemented |
| [SYSTEM_CONTEXT.md](SYSTEM_CONTEXT.md) | C4 level 1 and 2, actors, external systems | Implemented |
| [COMPONENT_ARCHITECTURE.md](COMPONENT_ARCHITECTURE.md) | C4 level 3 for backend, commerce, frontend and platform | Implemented |
| [DOMAIN_MODEL.md](DOMAIN_MODEL.md) | Bounded contexts, aggregates, invariants, state machines | Implemented |
| [DEPENDENCY_MAP.md](DEPENDENCY_MAP.md) | Measured module dependency graph and cycles | Implemented |
| [DATA_FLOW.md](DATA_FLOW.md) | Commerce and observability data flows, sequences, Celery processing | Implemented |
| [API_ARCHITECTURE.md](API_ARCHITECTURE.md) | REST surface, authentication pipeline, errors, OpenAPI contract | Implemented |
| [DATABASE_ARCHITECTURE.md](DATABASE_ARCHITECTURE.md) | Schema, ERDs, constraints, locking, Redis use, retention | Implemented |
| [DESIGN_PATTERNS.md](DESIGN_PATTERNS.md) | Patterns actually used and anti-patterns observed | Implemented |
| [DEPLOYMENT_ARCHITECTURE.md](DEPLOYMENT_ARCHITECTURE.md) | Local and production topology, delivery, failure behaviour | Implemented (production files never executed) |
| [ARCHITECTURE_AUDIT.md](ARCHITECTURE_AUDIT.md) | Executive summary and validation report | Audit result |
| [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md) | Findings ARCH-001 to ARCH-015 as audited (1 Critical, 2 High, 6 Medium, 6 Low at baseline; ARCH-001 later reclassified as not a defect, ARCH-012 accepted), risks, Phase 4 to 6 status | Audit result with current status |
| [ARCHITECTURE_TO_BE.md](ARCHITECTURE_TO_BE.md) | Target modular monolith | Proposed |
| [ARCHITECTURE_ROADMAP.md](ARCHITECTURE_ROADMAP.md) | Prioritized work packages with acceptance criteria | Proposed |
| [adr/](adr/README.md) | Inferred historical decisions and proposed decisions | Inferred / Proposed |
| [diagrams/](diagrams/README.md) | Editable Mermaid sources for every diagram | Mixed, marked per file |

## Conventions

- **Implemented** means derived from source, configuration, migrations or tests at the baseline. **Proposed** denotes the original target. Some elements have since shipped. See the [diagram index](diagrams/README.md) for snapshot boundaries. Proposed diagrams start with `%% PROPOSED`.
- References use `path:line` relative to the repository root, for example `backend/apps/orders/models.py:309`.
- Every Mermaid block in these documents is a copy of a file in `diagrams/`; edit the source file and copy it back (see [diagrams/README.md](diagrams/README.md)).
- Authoritative documents that this package links instead of repeating: [README.md](../../README.md), [docs/deployment.md](../deployment.md), [docs/ci-gate.md](../ci-gate.md), [docs/i18n/README.md](../i18n/README.md), [frontend/README.md](../../frontend/README.md), [frontend/docs/design-system.md](../../frontend/docs/design-system.md) and the topic records in [backend/docs/](../../backend/docs/).
