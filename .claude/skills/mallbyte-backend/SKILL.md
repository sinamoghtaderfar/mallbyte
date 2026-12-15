---
name: mallbyte-backend
description: Django and DRF implementation rules for the Mallbyte API in backend/. Use when writing or changing an endpoint, view, serializer, service, URL route, Celery task, management command, API error response, OpenAPI contract or backend translation.
---

# Mallbyte backend

Scope: application code in `backend/apps/` and `backend/config/`. Model, migration and locking rules are in `mallbyte-database`; permissions and authentication in `mallbyte-security`; test commands in `mallbyte-testing`.

## Verified stack facts

- Python 3.13 (`backend/Dockerfile`), Django 5.2, DRF, Simple JWT, drf-spectacular, Celery 5 with Redis and django-celery-beat. Pinned in `backend/requirements/base.txt` and `development.txt`.
- Settings: `backend/config/settings/base.py` (development and tests), `production.py` (imports base, forces `DEBUG = False` and secure cookies), `cache.py`.
- DRF defaults: authentication `apps.accounts.mfa_authentication.MFAGuardedJWTAuthentication`; permission `IsAuthenticated`; pagination `config.pagination.StandardPageNumberPagination` with `PAGE_SIZE` 20; schema `drf_spectacular.openapi.AutoSchema`.
- `TIME_ZONE = "UTC"`, `USE_TZ = True`. Money fields are `DecimalField`; amounts are IRR and are never converted.
- Ruff config in `backend/pyproject.toml` (line length 320, rules E, F, I, UP, B, C4, migrations excluded).

## Where code goes

| Concern | Location |
| --- | --- |
| Multi-step business operation, state transition | `apps/<app>/services.py` (or a named workflow module such as `apps/returns/customer_workflows.py`) |
| Input validation and representation | `apps/<app>/serializers.py` |
| HTTP wiring, permissions, throttles | `apps/<app>/views.py`, `urls.py` (mounted in `config/urls.py`) |
| Async or scheduled work | `apps/<app>/tasks.py`; declare task names explicitly and include periodic jobs in `apps/observability/schedules.py` alongside the owning installer |
| OpenAPI contract details | `config/openapi.py`, `openapi_commerce.py`, `openapi_finance.py`, `openapi_returns.py`, `openapi_fields.py` |

See `apps/common/api_errors.py` for global exception mapping and `apps/orders/fulfillment_workflows.py` for seller and staff status services. Preserve rollback for mapped validation and protected deletion errors.

Some existing views still contain transaction logic. Do not move it as a side effect of an unrelated change.

## Mandatory rules

- Wrap every state change that writes more than one row, or writes audit and notification records, in one `transaction.atomic()` block, so a failure rolls back the whole action (`backend/docs/COMMERCE_ACTION_TRANSACTIONS.md`).
- Dispatch Celery tasks, emails and other external effects with `transaction.on_commit(...)`, never inside the transaction body.
- Celery tasks: `@shared_task` with an explicit `name=` (see `apps/settlements/tasks.py`), JSON-serializable arguments (pass primary keys, not model instances), idempotent bodies, and retries limited to transient errors.
- Domain conflicts raise an `APIException` subclass with `status_code = 409` and a translatable `default_detail` (for example `ReturnConflict` in `apps/returns/customer_workflows.py`). Validation failures raise DRF `ValidationError` with field keys.
- Error `code`s, enum values and field names are the client contract: keep them stable and untranslated.
- User-facing text goes through `gettext`/`gettext_lazy`. After adding strings run `python manage.py localization_catalogs` and include the updated `.po`/`.mo` files from `apps/<app>/locale/` in the change.
- List endpoints paginate; query-cost rules are in `mallbyte-database`.
- Spreadsheet or CSV exports pass user text through `safe_spreadsheet_value` in `apps/common/exports.py`.
- An API path, payload or status change must update the frontend caller (`frontend/src/lib/api/endpoints.ts` or the feature `api.ts`) and keep `spectacular --validate --fail-on-warn` clean.

## Common failure patterns

- Model helper saves before the view writes its audit event, so a later failure leaves committed state without history.
- Task enqueued inside `atomic()` runs before commit and reads stale or missing rows.
- `datetime.now()` instead of `django.utils.timezone.now()`; rolling windows that end exactly at `now()` drop same-tick events.
- New text-returning branch that skips gettext, or English `*_display` strings that the frontend then shows untranslated.
- New task code without restarting `celery_worker` and `celery_beat` locally.

## Prohibited

- Floating-point arithmetic on money.
- Suppressing or disabling OpenAPI warnings.
- Network calls or money transfers inside a database transaction.

## Deeper references

Topic records in `backend/docs/` (for example `CHECKOUT_INTEGRITY.md`, `REFUND_CONSISTENCY.md`, `OPENAPI_CONTRACTS.md`), backend i18n in `docs/i18n/README.md#backend`, Celery operations in `backend/docs/observability/RUNBOOK_CELERY_RESTART.md`.
