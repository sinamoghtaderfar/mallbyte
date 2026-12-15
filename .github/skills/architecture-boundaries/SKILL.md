---
name: architecture-boundaries
description: Guides Mallbyte modular-monolith boundaries and system changes. Use when placing a feature or module, changing request/task flow, considering a new service or app, or assessing cross-app impact.
---

# Architecture boundaries

Mallbyte ships as one modular monolith: Django apps share PostgreSQL; Next.js serves the storefront and workspaces; Redis supports cache and task transport; Celery runs asynchronous and scheduled work. Start from the existing owning domain; do not split services or create an app without an explicit architectural need.

## Workflow

1. Read `docs/architecture/CURRENT.md`, the relevant accepted ADR and the current source, not a proposed target diagram alone.
2. Locate the owner: backend domains under `backend/apps/`, routing/settings in `backend/config/`, frontend routes under `frontend/src/app/[locale]/`, features under `frontend/src/features/`, shared UI/API/i18n code under `frontend/src/components/`, `frontend/src/lib/`, and `frontend/src/i18n/`.
3. Keep HTTP wiring in views/routes, validation in serializers/forms, and multi-step domain transitions in the owning service/workflow module. Keep route/page files thin.
4. Trace imports, persistence, async effects and API callers. Update both clients when changing a contract. Check known dependency exceptions rather than adding new cross-domain cycles.
5. Summarize changed boundaries and what remains intentionally deferred.

## Constraints and references

- Django owns authorization and state transitions; frontend guards are presentation only.
- Preserve one release commit across frontend and backend, one Celery Beat per project, and the intentional mock payment gateway.
- Use `docs/architecture/CURRENT.md`, `docs/architecture/adr/README.md`, `docs/architecture/FINDINGS_REGISTER.md`, `README.md`, and `backend/config/tests/test_module_dependencies.py`.

## Validation

From `backend/`, run `python manage.py test config.tests.test_module_dependencies --noinput`, `python manage.py check`, and `python manage.py spectacular --validate --fail-on-warn`. Run only checks relevant to the changed boundary and report omissions.
