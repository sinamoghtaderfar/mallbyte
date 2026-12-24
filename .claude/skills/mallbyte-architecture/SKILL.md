---
name: mallbyte-architecture
description: Mallbyte system architecture and module boundaries. Use when deciding where a module or feature belongs, judging an import between Django apps, adding or splitting an app or frontend feature module, changing service topology or request and task flow, writing or checking an ADR, comparing current with target architecture, or assessing the cross-app blast radius of a change.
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

## Current versus target

| Source in `docs/architecture/` | What it tells you |
| --- | --- |
| `CURRENT.md` | The merged system at the revision in its header. Re-check a claim when the code has moved since. |
| `FINDINGS_REGISTER.md`, "Final remediation status" | What was fixed, partly fixed, accepted or deferred |
| `adr/README.md` | The status of each decision. 0001 to 0006 are in effect. 0101 to 0106 have individual states, and 0103 (payment gateway port) and 0104 (retire instead of delete) are still proposals. |
| `ARCHITECTURE_AS_IS.md`, `ARCHITECTURE_AUDIT.md` | Baseline evidence at an older commit |
| `ARCHITECTURE_TO_BE.md`, `ARCHITECTURE_ROADMAP.md` | The target. Never cite it as existing behavior. |

## Backend boundaries

- One Django app per business capability under `backend/apps/`; the authoritative list is `INSTALLED_APPS` in `backend/config/settings/base.py`. `apps/common/` is a helper package, not an installed app.
- URL mounting is in `backend/config/urls.py` (mostly `/api/<app>/`, plus `/healthz/` and the JWT token routes).
- Apps by domain, which is not the import order below. Identity and access: `accounts` and `rbac`; every other app depends on them. Commerce: `products`, `inventory`, `orders`, `payments`, `shipping`, `discounts`, `returns`, `settlements`. Engagement: `reviews`, `support`, `notifications`. Platform: `content`, `localization`, `mediaopt`, `analytics`, `observability`.
- Business operations belong in `apps/<app>/services.py` or a named workflow module. A service owns its transaction, locks and validation, writes state together with its history, and is called by views, admin actions and tasks alike (ADR-0101, partly adopted). List current ones with `find backend/apps -name 'services.py' -o -name '*_services.py' -o -name '*_workflows.py'`.

### Dependency direction

`backend/config/module_layers.py` orders the contexts from low to high: shared (`notifications`, `localization`, `mediaopt`, `common`), identity (`accounts`, `rbac`), catalog (`products`, `content`), commerce (`inventory`, `orders`, `discounts`, `payments`, `shipping`, `settlements`), after-sales (`returns`, `support`, `reviews`), platform (`analytics`, `observability`).

- An import may stay inside its context or point to a lower layer. Shared apps may also import identity.
- `KNOWN_VIOLATIONS` in `backend/config/tests/test_module_dependencies.py` lists the upward imports that already exist, and it may only shrink. The test records imports inside functions too, so moving an import into a function does not hide it.
- When a lower layer needs something from a higher one, move the operation to the higher app or pass the value in as an argument.
- Mutual imports remain, for example `orders` ↔ `payments`, `orders` ↔ `settlements`, `returns` ↔ `settlements` and several `accounts` pairs. Treat them as debt. Do not extend them, and do not untangle them inside an unrelated change.

## Frontend boundaries

Routes in `frontend/src/app/[locale]/` are grouped by audience and stay thin; each domain lives in `frontend/src/features/<domain>/`; shared code is in `frontend/src/components/`, `frontend/src/lib/` and `frontend/src/i18n/`. Details are in `mallbyte-frontend`. The frontend hides what a role cannot use; the API is the only authority.

## Decisions to preserve

- A modular monolith: one backend and one frontend, released from one commit (ADR-0001), so an API contract change updates both sides in the same change.
- Exactly one Beat scheduler per deployment (`backend/apps/observability/beat_scheduler.py`).
- A configured Redis cache is never silently replaced by process-local memory (`backend/config/settings/cache.py`), and Redis is never the only copy of durable data.
- External effects run after commit. Verify the actual ordering per caller, including direct financial audit dispatch.
- Production releases go only through the manual `.github/workflows/deploy.yml` on `main`.

Propose another service, queue, broker or datastore only when the owner asks for one, and support it with a measured limit the monolith cannot meet. A slow query or a large module is a reason to fix the query or split the module.

## Impact check for structural changes

1. Who imports the changed module: `grep -rn "from apps.<app>" backend/apps`.
2. Does an API path, payload or status code used by `frontend/src/lib/api/endpoints.ts` or a feature `api.ts` change?
3. Does it add a model, task or schedule (migration, worker restart, Beat registration)?
4. Does it touch roles, money, stock or private media? Load `mallbyte-security`, `mallbyte-business-logic` or `mallbyte-database`.
5. Which ADR or diagram describes this boundary, and does it still hold?

## Record and check a decision

- Copy the structure of an existing ADR (Status, Date, Context, Decision, Consequences, Evidence). Its status stays Proposed until the owner accepts it. Update the ADR index and the matching file in `docs/architecture/diagrams/` in the same change.
- In an isolated environment (`mallbyte-testing`), from `backend/`: `python manage.py test config.tests.test_module_dependencies --noinput`. The test covers static imports only. Trace signals, task dispatch and string references yourself.

Report the chosen owner, the dependency direction, the rejected alternative and what remains deferred.

## Deeper references

`README.md`, `docs/architecture/README.md`, `docs/architecture/DOMAIN_MODEL.md`, `docs/architecture/DEPENDENCY_MAP.md` (baseline), `docs/deployment.md`, topic records in `backend/docs/`.
