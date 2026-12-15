---
name: feature-workflows
description: Implements Mallbyte end-to-end business capabilities and stateful workflows. Use when a feature spans UI, API, persistence, permissions, side effects or multiple domain states.
---

# Business logic and feature workflows

Build the smallest complete user-to-persistence path inside existing domain boundaries. The frontend expresses intent; the owning Django app validates and authorizes it.

## Workflow

1. Read the relevant user journey, API contract, domain models, state transitions and current tests. Identify whether the capability exists or is only proposed.
2. Map each step to its existing owner. Keep client UI in the feature module, HTTP wiring in the API app, business transitions in the owning service/workflow, and persistence invariants in models/database constraints.
3. Define allowed and rejected transitions, ownership/role checks, concurrency and rollback behavior before implementation. Keep money, inventory and audit records consistent.
4. Schedule external email/task/provider effects after commit where required. Preserve mock payments and do not claim a real provider integration.
5. Update frontend callers, all locale messages, OpenAPI and directly relevant operational documentation with API changes.
6. Add tests for the full happy path, conflict/denied paths, retries or duplicate submissions, and any relevant locale/state boundary.

## References

`docs/architecture/CURRENT.md`, `docs/architecture/DOMAIN_MODEL.md`, `docs/architecture/DATA_FLOW.md`, `docs/architecture/adr/README.md`, and domain workflow tests. For explicit transitions use `backend/apps/common/state_machine.py`; for layer constraints use `backend/config/module_layers.py`.

## Validation

Run the owning backend test module and frontend feature tests. For contract changes also run `python manage.py spectacular --validate --fail-on-warn`; for model changes run `python manage.py makemigrations --check --dry-run`. Use only isolated backend services.
