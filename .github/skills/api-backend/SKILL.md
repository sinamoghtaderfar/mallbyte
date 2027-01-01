---
name: api-backend
description: Implements Mallbyte Django and Django REST Framework APIs. Use when changing backend endpoints, views, serializers, services, signals, Celery tasks, routes, pagination, idempotency, errors, translations or OpenAPI contracts.
---

# Backend and API

Scope: `backend/apps/` and `backend/config/`. Python 3.13, Django 5.2, DRF, Simple JWT, Celery and drf-spectacular are pinned in `backend/requirements/`. For commerce and money rules load `feature-workflows` as well.

## Workflow

1. Trace the URL mount, view, serializer, permission, service/model behavior and existing tests before editing. Routers repeat the segment: checkout is `/api/orders/orders/checkout/`.
2. Put HTTP wiring in `views.py`/`urls.py`, input validation in serializers, and multi-step business transitions in the owning service/workflow module, so API, admin action and task share one rule. Do not opportunistically move existing view logic.
3. Declare endpoint permissions explicitly. Keep ownership in querysets and reject unauthorized paths; the API, not the UI, enforces access. The default throttle counts uploads only, and only while its switch is on, so sensitive endpoints declare a scope.
4. Keep response fields, status codes, machine error codes and enum values stable. Use the shared error mapping in `apps/common/api_errors.py`: 400 for validation, 409 for conflicts and protected deletes. Paginate lists (20 rows, 100 at most) with a stable order.
5. Make state changes and their audit/notification writes atomic. A 5xx or mapped exception rolls the request back, but a 4xx the view returns itself keeps earlier writes, so validate first or raise. Put external effects after commit.
6. Give retryable writes an idempotency key or a uniqueness constraint. A replay returns the first result. Reused keys with other content are rejected.
7. Update the frontend caller, its types and `frontend/e2e/helpers/mock-api.ts`, and the OpenAPI annotations in the same change. Use gettext for user-facing text and update all backend catalogs.

## Guardrails and references

- Never use floats for money. Amounts are IRR. Do not suppress OpenAPI warnings.
- Never send network requests or transfer money inside a DB transaction.
- Celery tasks take IDs, have an explicit `name=`, can run twice safely and finish within the 30-minute limit of the single queue.
- Read `backend/docs/COMMERCE_ACTION_TRANSACTIONS.md`, `backend/docs/OPENAPI_CONTRACTS.md`, `docs/architecture/adr/0003-request-scoped-transaction.md`, the owning app tests, and `docs/architecture/CURRENT.md`.

## Validation

From `backend/` in an isolated test environment:

```sh
python manage.py test apps.accounts --noinput -v 2
python manage.py check
python manage.py spectacular --validate --fail-on-warn --file /tmp/schema.yaml
python manage.py localization_catalogs --check
ruff check apps/content apps/observability config
```

Use the owning app label instead of `apps.accounts` when focusing tests on another domain. The Ruff paths are the CI scope; add every file you changed.
