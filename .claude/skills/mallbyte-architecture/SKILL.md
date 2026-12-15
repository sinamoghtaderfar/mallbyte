---
name: mallbyte-architecture
description: Mallbyte system architecture and module boundaries. Use when deciding where a new module or feature belongs, adding or splitting a Django app or frontend feature module, changing service topology or request and task flow, or assessing the cross-app blast radius of a change.
---

# Mallbyte architecture

Use this to place code and judge blast radius. Implementation rules live in the domain skills; this skill does not repeat them.

## System shape (from `README.md` and `compose.yaml`)

```text
Browser ──> Next.js (frontend/) ──SSR CMS reads──> Django API
Browser ──> Django REST API (backend/): JSON, Bearer JWT, refresh cookie under /api/auth/
Django ──> PostgreSQL (business data), Redis (broker, cache, task results)
Celery worker + one Celery Beat (schedules stored in PostgreSQL by django-celery-beat)
Public and private media volumes; private files only through permission-checked views
```

Service, network and port details belong to `mallbyte-devops`.

## Backend boundaries

- One Django app per business capability under `backend/apps/`; the authoritative list is `INSTALLED_APPS` in `backend/config/settings/base.py`. `apps/common/` is a helper package, not an installed app.
- URL mounting is in `backend/config/urls.py` (mostly `/api/<app>/`, plus `/healthz/` and the JWT token routes).
- Identity and access: `accounts` and `rbac`; every other app depends on them. Commerce: `products`, `inventory`, `orders`, `payments`, `shipping`, `discounts`, `returns`, `settlements`. Engagement: `reviews`, `support`, `notifications`. Platform: `content`, `localization`, `mediaopt`, `analytics`, `observability`.
- Business operations belong in `apps/<app>/services.py` or a named workflow module. List current ones with `find backend/apps -name 'services.py' -o -name '*_services.py' -o -name '*_workflows.py'`.
- App imports are already bidirectional (for example `orders` ↔ `payments`, `orders` ↔ `returns`). Do not add new module-level import cycles; follow the existing function-local import pattern when a dependency points back toward a core app.

## Frontend boundaries

Routes in `frontend/src/app/[locale]/` are grouped by audience and stay thin; each domain lives in `frontend/src/features/<domain>/`; shared code is in `frontend/src/components/`, `frontend/src/lib/` and `frontend/src/i18n/`. Details are in `mallbyte-frontend`. The frontend hides what a role cannot use; the API is the only authority.

## Decisions to preserve

- Frontend and backend ship from one release commit, so an API contract change updates both sides in the same change.
- Exactly one Beat scheduler per deployment (`backend/apps/observability/beat_scheduler.py`).
- A configured Redis cache is never silently replaced by process-local memory (`backend/config/settings/cache.py`).
- Prefer external effects after commit. Verify actual ordering per caller, including direct financial audit dispatch. The dependency test in `backend/config/tests/test_module_dependencies.py` limits new layer violations while recorded exceptions remain.
- Production releases go only through the manual `.github/workflows/deploy.yml` on `main`.

## Impact check for structural changes

1. Who imports the changed module: `grep -rn "from apps.<app>" backend/apps`.
2. Does an API path, payload or status code used by `frontend/src/lib/api/endpoints.ts` or a feature `api.ts` change?
3. Does it add a model, task or schedule (migration, worker restart, Beat registration)?
4. Does it touch roles, money, stock or private media? Load `mallbyte-security` or `mallbyte-database`.

## Deeper references

`README.md`, `frontend/README.md`, `docs/deployment.md`, topic records in `backend/docs/`.
