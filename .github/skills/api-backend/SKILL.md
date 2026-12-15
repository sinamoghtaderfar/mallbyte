---
name: api-backend
description: Implements Mallbyte Django and Django REST Framework APIs. Use when changing backend endpoints, views, serializers, services, tasks, routes, errors, translations or OpenAPI contracts.
---

# Backend and API

Scope: `backend/apps/` and `backend/config/`. Python 3.13, Django 5.2, DRF, Simple JWT, Celery and drf-spectacular are pinned in `backend/requirements/`.

## Workflow

1. Trace the URL mount, view, serializer, permission, service/model behavior and existing tests before editing.
2. Put HTTP wiring in `views.py`/`urls.py`, input validation in serializers, and multi-step business transitions in the owning service/workflow module. Do not opportunistically move existing view logic.
3. Declare endpoint permissions explicitly. Keep ownership in querysets and reject unauthorized paths; the API, not the UI, enforces access.
4. Keep response fields, status codes, machine error codes and enum values stable. Use the shared error mapping in `apps/common/api_errors.py`; update the frontend caller and OpenAPI annotations for contract changes.
5. Put external effects after commit; make state changes and their audit/notification writes atomic. Use gettext for user-facing text and update all backend catalogs when adding translated strings.

## Guardrails and references

- Never use floats for money. Amounts are IRR. Do not suppress OpenAPI warnings.
- Never send network requests or transfer money inside a DB transaction.
- Read `backend/docs/COMMERCE_ACTION_TRANSACTIONS.md`, `backend/docs/OPENAPI_CONTRACTS.md`, the owning app tests, and `docs/architecture/CURRENT.md`.

## Validation

From `backend/` in an isolated test environment:

```sh
python manage.py test apps.accounts --noinput -v 2
python manage.py check
python manage.py spectacular --validate --fail-on-warn --file /tmp/schema.yaml
python manage.py localization_catalogs --check
ruff check apps config
```

Use the owning app label instead of `apps.accounts` when focusing tests on another domain.
