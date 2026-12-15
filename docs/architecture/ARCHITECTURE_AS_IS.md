# Architecture as-is

> Counts, probes and numbered source references belong to the original architecture audit. The [diagram index](diagrams/README.md) identifies current and historical figures. Use [current architecture](CURRENT.md) for the merged behavior at `a9bf7711`.

Implemented architecture at baseline `9f5f2cf`. Findings referenced as `ARCH-nnn` are detailed in [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md).

## 1. Architectural style

Mallbyte is a **modular monolith with a separate web client**:

- One Django project (`backend/config/`) with 18 installed local apps under `backend/apps/` (`INSTALLED_APPS`, `backend/config/settings/base.py:36-68`) plus the helper package `apps/common`. All apps share one PostgreSQL database and one deployable image.
- One Next.js 16 App Router application (`frontend/`) that talks to the API over HTTPS with JSON. Most screens are client components; server-side fetches are limited to public metadata (product and CMS pages, sitemap).
- Celery worker and a single Celery Beat run from the backend image and share the database.
- Frontend and backend release from the same commit through one manual workflow (`.github/workflows/deploy.yml`), so the API is not versioned (`/api/<app>/`, `backend/config/urls.py`). See [ADR-0001](adr/0001-modular-monolith.md).

Django domains share a process and database. Next.js also calls Django over HTTP and background work uses the broker. Integration with the outside world is SMTP, an optional LLM API, and inbound HMAC-signed gateway confirmations.

## 2. Monorepo organisation

| Path | Role | Notes |
| --- | --- | --- |
| `backend/apps/<app>/` | Django app per capability | `models.py`, `serializers.py`, `views.py`, `urls.py`, optional `services.py`, `tasks.py`, `management/commands/`, `tests/` |
| `backend/config/` | Settings, URLconf, Celery app, OpenAPI extensions, pagination | `settings/base.py` (dev and tests), `production.py`, `cache.py`; `development.py` is empty |
| `backend/deploy/`, `backend/ops/` | Nginx gateway config, observability host runner, backup and restore scripts, load test | |
| `backend/docs/` | Topic records and runbooks | Classified in `.claude/skills/mallbyte-documentation` |
| `frontend/src/app/[locale]/` | Routes, grouped by audience | 58 `page.tsx` files; route groups `(auth)`, `(customer)`, `(seller)`, `(admin)`, `(operations)` |
| `frontend/src/features/<domain>/` | Feature modules | 31 modules with `api.ts`, `types.ts`, `components/` |
| `frontend/src/components/`, `lib/`, `i18n/` | Shared UI kit, layout shells, API client, session, locales | |
| `compose.yaml` | Supported local stack | [DEPLOYMENT_ARCHITECTURE.md](DEPLOYMENT_ARCHITECTURE.md) |
| `deploy/`, `scripts/` | Remote compose overlay, systemd unit, server bootstrap helper | |
| `.github/workflows/` | 13 workflows; `pr-ci-gate.yml` aggregates 11 reusable checks | [docs/ci-gate.md](../ci-gate.md) |
| `business-intelligence/` | Scaffold only; out of scope | Not inspected beyond its existence |

## 3. Layers as implemented

The intended layering (HTTP → validation → business operation → persistence) is documented in `.claude/skills/mallbyte-backend/SKILL.md`, but the code places business operations in four different layers depending on the app (ARCH-005):

| Layer | Examples of business operations found there |
| --- | --- |
| Model methods | `Order.cancel` (`backend/apps/orders/models.py:309-419`), `Payment.mark_success` (`backend/apps/payments/models.py:165-333`), `Shipment.mark_*` (`backend/apps/shipping/models.py:297-460`), `StockMovement.save` (`backend/apps/inventory/models.py:410-454`) |
| Serializers | `CheckoutSerializer.create` (`backend/apps/orders/serializers.py:712-806`), `PaymentCreateSerializer.create` (`backend/apps/payments/serializers.py:207-260`) |
| Status and capture | [Fulfilment workflows](../../backend/apps/orders/fulfillment_workflows.py) handle seller and staff updates. The payment model owns success events and notifications. |
| Service modules | `backend/apps/returns/services.py`, `backend/apps/settlements/services.py`, `backend/apps/discounts/services.py` |

`services.py` in `orders`, `payments`, `shipping` and `inventory` contains only notification helpers. Across non-test code, `transaction.atomic` appears 60 times in view modules and 20 times in service or workflow modules.

## 4. Boundaries, coupling and cohesion

- **Cohesion within apps is mostly high**: each app owns its tables and URL prefix, and cross-app foreign keys point to clear upstream entities (users, products, orders). See [DOMAIN_MODEL.md](DOMAIN_MODEL.md).
- **Coupling between apps is high and cyclic**: counting only module-level imports, all 17 business apps that import each other form one strongly connected component. The identity core imports commerce modules (`accounts` → `orders`, `products`, `settlements`; `rbac` → `orders`, `products`, `support`). Many back-references are function-local imports to avoid import errors. Details and measurements: [DEPENDENCY_MAP.md](DEPENDENCY_MAP.md), ARCH-006.
- **Frontend features also import each other** (56 feature-to-feature edges, 8 two-way pairs), mostly for types and shared widgets (ARCH-014).

## 5. Cross-cutting concerns

| Concern | Implementation | Reference |
| --- | --- | --- |
| Authentication | Email OTP, TOTP MFA for privileged roles, Simple JWT access token in memory, refresh token in HttpOnly cookie, per-request `auth_version` and MFA claim check | [API_ARCHITECTURE.md](API_ARCHITECTURE.md#authentication-and-authorization-pipeline) |
| Authorization | DRF permission classes, RBAC permissions read from the database on each check (no cache), queryset scoping | `backend/apps/rbac/utils.py:22-45`, `backend/apps/rbac/commerce.py` |
| Transactions | Most guarded Bearer API requests hold the user lock through commit (see [exceptions](CURRENT.md#identity-and-request-ordering)); services add nested `atomic` blocks and `select_for_update` | `backend/apps/accounts/mfa_authentication.py:13-34,62-66` |
| Money | Whole IRR on orders and two-place decimals for settlement postings | `backend/apps/orders/models.py:193-197` |
| Internationalization | Request language middleware; backend gettext catalogs; frontend next-intl with `en`, `fa` (RTL), `de`, `tr` | [docs/i18n/README.md](../i18n/README.md) |
| Observability | Request and error logs written to PostgreSQL per request, health snapshots, Celery task log via signals, incidents with optional LLM diagnosis | [COMPONENT_ARCHITECTURE.md](COMPONENT_ARCHITECTURE.md#platform-services) |
| Errors | DRF default exception handler, domain conflicts as `APIException` subclasses with 409, Django `ValidationError` mapped to 400 or 409 per view; no global exception handler | [API_ARCHITECTURE.md](API_ARCHITECTURE.md#errors-and-contracts) |
| Background work | Celery 5 on Redis, one default queue, schedules in `django_celery_beat` tables | [DATA_FLOW.md](DATA_FLOW.md#celery-task-processing) |
| Feature flags | Environment settings, for example `SETTLEMENTS_LEDGER_ENABLED`, `MEDIA_OPTIMIZATION_ENABLED`, `OBSERVABILITY_AI_ENABLED` | `backend/config/settings/base.py:86-95`, `backend/config/media_settings.py` |

## 6. Quality attributes (evidence-based)

| Attribute | Assessment | Evidence |
| --- | --- | --- |
| Data integrity | Strong. 76 named database constraints and 145 indexes across 98 models; row locks with a documented lock order; idempotency keys on checkout and ledger postings | [DATABASE_ARCHITECTURE.md](DATABASE_ARCHITECTURE.md) |
| Testability | Strong coverage, weak isolation. 1,211 backend test functions, 125 frontend test files, Playwright specs; module cycles prevent testing an app without loading most others | `grep -rh "def test_" backend/apps backend/config` |
| Maintainability | Mixed. Consistent per-app layout, but four styles of business-logic placement and several modules over 800 lines (formerly 1,631 lines in analytics, now a service package) | ARCH-005, ARCH-013 |
| Extensibility | Limited for payments and state machines. Adding a payment provider or a return resolution needs changes in models, views, serializers and the settlement bridge | ARCH-001, ARCH-007 |
| Reliability | Good inside one host: idempotent replays, advisory-lock singletons for Beat and initialization, fail-open request logging. Production payment capture is not yet reachable because the real provider integration is missing (production-readiness limitation; the development mock flow works) | ARCH-001, [DEPLOYMENT_ARCHITECTURE.md](DEPLOYMENT_ARCHITECTURE.md#failure-propagation) |
| Scalability | Not measured in this audit. Structural limits: local named volumes for media, one Beat, request-scoped transactions with per-user row lock, synchronous request logging | ARCH-004, ARCH-009, [risks](FINDINGS_REGISTER.md#potential-risks-not-confirmed-defects) |
| Security | Out of scope (Phase 4); architecture-relevant controls are listed in [API_ARCHITECTURE.md](API_ARCHITECTURE.md) | |

### SOLID, briefly

- **Single responsibility**: violated where model methods orchestrate several contexts (`Order.cancel` touches inventory, discounts, payments and notifications) and where `accounts` hosts seller offboarding readiness across orders, products and settlements.
- **Open/closed**: payment providers are enum values (`backend/apps/payments/models.py:30-34`) with branching in views; there is no provider abstraction.
- **Liskov and interface segregation**: not a concern in this codebase; DRF class hierarchies are used conventionally.
- **Dependency inversion**: absent for external effects. Gateway confirmations, SMTP and the LLM call are concrete. The signed bridge is a de facto inbound port but is coupled to the ledger feature flag (ARCH-001).

## 7. Single points of failure

| Component | Behaviour on failure | Evidence |
| --- | --- | --- |
| PostgreSQL | Total outage: business data, Beat schedules, observability logs and Beat's singleton lock all live there | `backend/apps/observability/beat_scheduler.py` |
| Redis | Celery dispatch, throttled endpoints, cached metrics and email verification depend on it; no process-local fallback is allowed outside DEBUG. Behaviour during an outage was not tested in this audit | `backend/config/settings/cache.py` |
| Celery Beat | One instance by design; reservation expiry and security-notice retries stop until it restarts | ARCH-008, [ADR-0004](adr/0004-singleton-beat-advisory-lock.md) |
| Host | Production compose targets one host with local named volumes | [DEPLOYMENT_ARCHITECTURE.md](DEPLOYMENT_ARCHITECTURE.md) |
