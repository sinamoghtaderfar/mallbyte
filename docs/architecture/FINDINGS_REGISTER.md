# Findings register

Confirmed architectural findings at baseline `9f5f2cf`, ordered by priority, with historical updates through Phases 4 to 6 and the [merged status](CURRENT.md) (see [Phase 4](#phase-4-remediation-status), [Phase 5](#phase-5-performance-status) and [Phase 6](#phase-6-status-and-open-items)). Original observations, severities and probe results describe the audit revision. The status columns, revision labels and clarifications distinguish those observations from merged behavior. Each finding was verified against the code; "probe" means it was also reproduced in an isolated test database (method in [ARCHITECTURE_AUDIT.md](ARCHITECTURE_AUDIT.md#validation-report)). Potential risks and items deferred to Phase 4 are listed separately at the end and are **not** established defects. The register holds 15 entries, ARCH-001 to ARCH-015: one intentionally deferred commercial requirement (ARCH-001), one accepted architectural decision (ARCH-012) and 13 findings (2 High, 6 Medium, 5 Low).

**Scales.** Severity: Critical (blocks a core business capability or loses data at scale), High (incorrect behaviour or data loss in a reachable path), Medium (structural problem with concrete cost), Low (maintainability or clarity). Priority: P0 before launch, P1 next iteration, P2 planned, P3 opportunistic. Complexity (estimate, one engineer familiar with the code): S up to 2 days, M 3 to 10 days, L more than 10 days.

**Finding type.** ARCH-002 to ARCH-015, except ARCH-012, describe baseline observations (defects, structural debt or documentation drift). ARCH-001 is not a defect: Mallbyte is a personal software-engineering laboratory, not a commercial marketplace, and the mock payment gateway is the intended architecture. Real payment-provider integration is an **intentionally deferred commercial requirement**. The mock flow and the safeguards that stop simulated payments from being accepted as real payments in production (`production.py` disables mock success, signed mock events and the demo gateway) must be preserved. ARCH-012 is an **accepted architectural decision**, not an open defect: pending email verifications are kept only in Redis by design and are not migrated to PostgreSQL (see [ARCH-012](#arch-012-pending-email-verification-is-kept-only-in-redis-accepted-architectural-decision)).

## Summary

| ID | Title | Severity | Priority | Component | Complexity | Basis | Current status (Phases 4–6) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARCH-001 | No real payment-provider integration | n/a (not a defect) | Deferred | payments, settlements, frontend payments | L | Code | Deferred (intentional commercial requirement) |
| ARCH-002 | Verified capture skips the payment-success event and customer notification | High | P1 | payments | S | Code + probe | **Fixed** (patch 01) |
| ARCH-003 | Catalog hard deletes erase the inventory ledger; protected deletes return 500 | High | P1 | products, inventory | M | Code + probe | **Fixed** (patch 02) |
| ARCH-004 | Every Bearer request runs in one transaction holding the caller's user-row lock | Medium | P2 | accounts middleware | M | Code + benchmark | Phase 5: **Partially fixed** (shared lock for reads). Final remediation: **Fixed** for the open items: no SMTP inside a request transaction, 503 kept; request-wide transaction kept by decision (ADR-0003 accepted) |
| ARCH-005 | Business operations are spread across models, serializers, views and services | Medium | P2 | orders, payments, shipping | L | Code | **Partially fixed** (capture side effects unified, patch 01; final remediation: seller and staff order status changes moved to `apps/orders/fulfillment_workflows.py`) |
| ARCH-006 | All business apps form one import cycle; the identity core depends on commerce | Medium | P2 | accounts, rbac, all apps | L | Code + measurement | **Partially fixed** (final remediation: dependency-rule test with a shrinking allow-list; identity apps still import commerce) |
| ARCH-007 | State machines are implicit, scattered and declare unreachable states | Medium | P2 | orders, returns, shipping | M | Code | **Partially fixed** (final remediation: model transition validation for payment, shipment and return request; order and fulfilment tables open; unreachable states retained and documented) |
| ARCH-008 | Periodic tasks are registered in five places; analytics schedules and report recovery are off by default | Medium | P2 | analytics, settlements, observability | S | Code | **Fixed** (dispatcher installed by `initialize_platform` in Phase 4; final remediation: schedule registry plus `verify_platform_runtime schedules`) |
| ARCH-015 | API error mapping is per call site with three body shapes and uncaught 500s | Medium | P2 | all views | M | Code + probe | **Fixed** (final remediation: global DRF exception handler; existing bodies unchanged; Django `ValidationError` 400, `ProtectedError` 409; call-site cleanup optional) |
| ARCH-009 | Request logging writes to the primary database on every request | Low | P3 | observability | S | Code + benchmark | Phase 5: measured, not significant; no change |
| ARCH-010 | One Celery queue for all workloads; inconsistent task naming | Low | P3 | Celery configuration | S | Code | **Fixed** for naming (explicit `name=` on every task, enforced by a test); queue split not justified by measurement |
| ARCH-011 | Documentation drift: permission cache and backend structure | Low | P3 | skills, backend/README.md | S | Code | **Fixed** (skills in Phase 4, patch 06; `backend/README.md` in Phase 6) |
| ARCH-012 | Pending email verification is kept only in Redis | n/a (accepted decision) | Accepted | accounts | n/a | Code | Accepted (intentional architectural decision; stays in Redis) |
| ARCH-013 | Oversized modules and demo code inside production apps | Low | P3 | analytics, accounts, support, settlements | M | Code | **Partially fixed** (final remediation: `analytics/services.py` split by report family; demo tooling still ships in production apps) |
| ARCH-014 | Frontend route guards chosen by path prefix; feature-level cycles | Low | P3 | frontend | S | Code | **Fixed** for guards (one admin area declaration with a test); feature-level two-way imports not reworked |

---

> The following detailed findings and acceptance criteria preserve the original audit, including historical probes. Use the table above, [final status](#final-remediation-status) and [current architecture](CURRENT.md) for decisions and residual scope.

## ARCH-001: No real payment-provider integration (intentionally deferred commercial requirement)

| Field | Value |
| --- | --- |
| Type | Intentionally deferred commercial requirement, not a defect. Mallbyte is a laboratory project and the mock payment gateway is the intended architecture |
| Severity / Priority | n/a / Deferred (would become a launch blocker only if Mallbyte ever took real payments) |
| Component | `payments`, `settlements` signed bridge, `frontend/src/features/payments` |
| References | `backend/apps/payments/serializers.py:171-176`; `backend/config/settings/base.py:86-95`; `backend/config/settings/production.py:9-11`; `backend/apps/payments/views.py:126-130`; `backend/apps/settlements/gateway_bridge.py:121-123,140-176`; `backend/apps/payments/models.py:30-34`; `frontend/src/features/payments/components/payment-simulator.tsx:132`; `backend/.env.production.example` |

**Evidence.** (1) Clients can create payments only with provider `mock`. (2) Production forces `SETTLEMENTS_ALLOW_MOCK_SUCCESS`, `SETTLEMENTS_ALLOW_SIGNED_MOCK_EVENTS` and `SETTLEMENTS_DEMO_ENABLED` to false, so the mock success endpoint returns 403 and the demo gateway is off. (3) The signed capture endpoint returns 503 unless `SETTLEMENTS_LEDGER_ENABLED` is true, and rejects `mock` payments when signed mock events are disallowed. (4) `zarinpal` and `stripe` exist only as enum values; no gateway client, redirect flow or adapter exists in the repository. (5) The frontend payment page is a simulator calling `mark-success`. (6) Neither `SETTLEMENTS_LEDGER_ENABLED` nor the bridge secrets appear in `backend/.env.production.example`, and no document describes the bridge contract. Result: with the shipped production settings there is no request sequence that moves a payment to `success`. In development (`DEBUG=True`, where mock capture is on by default and the demo gateway is opt-in, `backend/config/settings/base.py:88-90`) the mock provider and the simulator capture payments as intended, so the gap concerns production readiness only.

**Root cause.** Payment capture was designed around an external adapter that posts signed confirmations, and capture enablement was tied to the settlement-ledger rollout flag; the real customer-facing provider integration has not been built yet.

**Impact.** Technical: orders can be created and stock reserved, but every order expires after the reservation TTL. Business: the marketplace cannot take money in production. Not an active incident and not a development-environment defect, because production has not been deployed and the development mock flow works as intended.

**Recommendation.** Decide the PSP and integration model ([ADR-0103](adr/0103-payment-gateway-port.md)). Introduce a payment-gateway port with a mock adapter (DEBUG only) and a real adapter; let `PaymentCreateSerializer` accept configured real providers; decouple capture enablement from `SETTLEMENTS_LEDGER_ENABLED` with its own explicit setting; document the bridge contract and add every required variable to `backend/.env.production.example` and [docs/deployment.md](../deployment.md); add "real payment capture verified in staging" to the release gates in [docs/migration-report.md](../migration-report.md).

**Dependencies and regression risks.** Depends on a business decision on the PSP. Touches the capture lock order (Order → Payment → Stock) and the ledger posting; existing settlement and checkout tests must stay green. Risk of enabling real money flows without the ledger: keep `post_captured_payment` behaviour unchanged when the ledger flag is off.

**Acceptance criteria.** In a staging deployment with production settings: a customer completes checkout, pays through the chosen provider, the order becomes `paid`, stock moves from reserved to sold, and a `payment_success` event exists. A test with `DEBUG=False` proves that `mock` cannot be created or captured. `.env.production.example` lists every variable the flow needs.

---

## ARCH-002: Verified capture skips the payment-success event and customer notification

| Field | Value |
| --- | --- |
| Severity / Priority | High / P1 |
| Component | `payments` |
| References | `backend/apps/payments/views.py:116-176` (event at `:156`, notification at `:169-172`); `backend/apps/payments/models.py:165-333`; `backend/apps/settlements/gateway_bridge.py:171-175`; `backend/apps/settlements/demo_gateway.py:112` |

**Evidence.** `Payment.mark_success` changes payment, order, stock and fulfilments but writes no `PaymentEvent(event_type="payment_success")` and no `payment_successful` notification; only the mock view adds them after calling it. Probe: calling `Payment.mark_success` (the method the signed bridge and demo gateway call) on a pending payment produced status `success`, order `paid`, **0** `payment_success` events and **0** `payment_successful` notifications.

**Root cause.** Audit and notification side effects were placed in the HTTP view rather than in the domain operation, and later entry points reused only the domain method.

**Impact.** Technical: payment event history differs by entry point; `PaymentEvent` cannot be used as a complete audit trail. Business: customers paying through the real (bridge) path receive no payment confirmation notification.

**Recommendation.** Move event creation and the notification into a single `capture_payment` application service (or into `mark_success`), with the notification published after commit; make all three entry points call it.

**Dependencies and regression risks.** Small change; ensure the mock path does not then write two events. Coordinate with ARCH-001 and ARCH-005.

**Acceptance criteria.** A test per entry point (mock view, demo gateway, signed bridge) asserts exactly one `payment_success` event and one `payment_successful` notification per capture, and none on idempotent replay.

---

## ARCH-003: Catalog hard deletes erase the inventory ledger; protected deletes return 500

| Field | Value |
| --- | --- |
| Severity / Priority | High / P1 |
| Component | `products`, `inventory` |
| References | `backend/apps/products/views.py:77-83,123-124,245-247`; `backend/apps/products/models.py:84,91`; `backend/apps/inventory/models.py:135,297,480` |

**Evidence.** Category and product deletion call `instance.delete()`. `Product.category`, `Category.parent`, `Stock.product`, `StockMovement.product` and `StockTransfer.product` cascade. `remove_catalog_record` translates `ProtectedError` only for CMS banners and re-raises anything else. Probes through the API as a superuser: deleting a category whose product had a purchase movement returned **204** and removed the product and its `StockMovement` (1 → 0 rows); deleting a category whose product had an order item returned **500**.

**Root cause.** Delete rules were chosen per relation without a policy for records that carry history; the API exposes hard delete for catalog entities.

**Impact.** Technical: the immutable stock ledger can be erased indirectly, and a deletion that touches products of other sellers happens in one call. Business: lost inventory audit trail; staff see server errors instead of an actionable message.

**Recommendation.** Treat catalog entities with history as retire-only: deactivate instead of delete when stock, movements or orders exist; change `StockMovement.product` (and `Stock.product`) to `PROTECT` in a migration; return 409 with a clear message for protected deletes ([ADR-0104](adr/0104-retain-history-on-catalog-delete.md)).

**Dependencies and regression risks.** Requires a schema migration (out of scope for this phase). Seller UI flows that delete products need a "retire" path. Check `CartItem` and `Wishlist` cascades, which are acceptable to keep.

**Acceptance criteria.** Deleting a category or product that has stock movements or order items returns 409 and changes nothing; the movement count is unchanged; deleting an entity without history still works; tests cover both.

---

## ARCH-004: Every Bearer request runs in one transaction holding the caller's user-row lock

| Field | Value |
| --- | --- |
| Severity / Priority | Medium / P2 |
| Component | `apps.accounts.mfa_authentication` |
| References | `backend/apps/accounts/mfa_authentication.py:13-34,62-67`; `backend/config/settings/base.py:80`; `backend/apps/accounts/views.py:729-756` |

**Evidence.** `BearerTransactionMiddleware` wraps every `/api/` request carrying a Bearer header in `transaction.atomic()` and rolls back only for status ≥ 500. Inside it, `MFAGuardedJWTAuthentication.get_user` runs `select_for_update(no_key=True)` on the user row. The email-verification request sends mail over SMTP inside this transaction. No document describes the design.

**Root cause.** Intentional ordering between a request and concurrent privilege or security changes (the middleware docstring: "keep a verified request and any competing privilege change in commit order"), applied globally rather than to privileged operations.

**Impact.** Technical: concurrent Bearer requests from one user are serialised; any slow work (SMTP, large exports, report queries) holds a connection, a transaction and the row lock for its full duration; `on_commit` hooks run only at the end of the request; partial work before a handled 4xx commits. Business: degraded responsiveness for users whose pages issue parallel API calls, and for staff running long exports. Magnitude not measured.

**Recommendation.** Record the decision ([ADR-0003](adr/0003-request-scoped-transaction.md)); keep the guarantee for privilege-sensitive endpoints, and evaluate scoping the user lock to those endpoints or to a short check at the start of the request. Move SMTP out of request transactions (on-commit Celery task, as security notices already do). Measure with the existing load-test assets before and after.

**Dependencies and regression risks.** Security-relevant: coordinate with Phase 4. Changing transaction scope changes rollback behaviour of views that rely on it; audit views without their own `atomic` before changing.

**Acceptance criteria.** ADR accepted; a test documents the chosen behaviour for concurrent same-user requests; no network I/O runs inside a request transaction (checked by a test that patches SMTP and asserts it runs after commit).

---

## ARCH-005: Business operations are spread across models, serializers, views and services

| Field | Value |
| --- | --- |
| Severity / Priority | Medium / P2 |
| Component | `orders`, `payments`, `shipping`, `inventory` (contrast: `returns`, `settlements`) |
| References | `backend/apps/orders/serializers.py:712-806`; `backend/apps/orders/models.py:309-419`; `backend/apps/orders/views.py:376-500`; `backend/apps/payments/models.py:165-333`; `backend/apps/payments/views.py:116-176`; `backend/apps/orders/services.py`, `backend/apps/payments/services.py`, `backend/apps/shipping/services.py`, `backend/apps/inventory/services.py` |

**Evidence.** Checkout runs inside `CheckoutSerializer.create`; order cancellation, payment capture and shipment transitions are model methods that write to other apps; the seller and staff order transitions are written inline in view actions; `returns` and `settlements` use service functions. The `services.py` files of four commerce apps contain only notification helpers. Non-test code has 60 `transaction.atomic` uses in view modules versus 20 in service and workflow modules.

**Root cause.** Organic growth without a single convention; the service-layer rule in `.claude/skills/mallbyte-backend/SKILL.md` postdates most of this code.

**Impact.** Technical: no single place to find or test a use case; side effects diverge by entry point (ARCH-002); serializers and models import across apps, adding to ARCH-006. Business: slower, riskier change in checkout and payment code.

**Recommendation.** Introduce application services per commerce use case (`checkout`, `cancel_order`, `start_payment`, `capture_payment`, `seller_start_preparation`, `ship`, `deliver`) that own the transaction and on-commit side effects; views and serializers call them; model methods keep only invariants of their own aggregate. Migrate one use case at a time behind existing tests ([ADR-0101](adr/0101-application-service-layer.md)).

**Dependencies and regression risks.** Pure refactor; risk concentrated in lock order and transaction boundaries. Existing integrity tests (`test_checkout_integrity.py`, `test_payment_integrity.py`, settlement tests) are the safety net.

**Acceptance criteria.** For each migrated use case: one service function, called by every entry point; no `transaction.atomic` left in its view or serializer; all existing tests pass unchanged; `services.py` names match contents.

---

## ARCH-006: All business apps form one import cycle; the identity core depends on commerce

| Field | Value |
| --- | --- |
| Severity / Priority | Medium / P2 |
| Component | `accounts`, `rbac`, all apps |
| References | [DEPENDENCY_MAP.md](DEPENDENCY_MAP.md); `backend/apps/accounts/lifecycle.py:5-7`; `backend/apps/accounts/offboarding_readiness.py:12-16`; `backend/apps/accounts/offboarding.py:11-14`; `backend/apps/rbac/super_admin.py:16-24`; `backend/apps/returns/models.py:11`; `backend/apps/support/models.py:11` |

**Evidence.** Module-level imports alone connect 17 apps into one strongly connected component, with 14 direct two-way pairs. `accounts` imports `orders`, `products`, `settlements`, `returns`, `shipping`, `support` and `reviews`; `rbac.super_admin` imports `accounts`, `orders`, `products` and `support`.

**Root cause.** Cross-context orchestration (seller offboarding readiness, account lifecycle, super-admin overview) was added to the identity apps; there is no dependency rule or automated check.

**Impact.** Technical: no app can be loaded, tested or reasoned about alone; import-order failures are avoided only by function-local imports; blast radius of a change in `accounts` is the whole backend. Business: slower onboarding and higher regression risk.

**Recommendation.** Move seller lifecycle and offboarding orchestration into an orchestration module (for example `apps/seller_lifecycle/`) and super-admin aggregation into its own module; move `PrivateMediaStorage` from `support` into `apps/common`; adopt the dependency rules in [ARCHITECTURE_TO_BE.md](ARCHITECTURE_TO_BE.md#dependency-rules) and enforce them with a standard-library AST test in the backend suite, starting with an allow-list of current violations that may only shrink ([ADR-0105](adr/0105-module-dependency-rules.md)).

**Dependencies and regression risks.** Moving modules changes import paths and possibly migration references for storage classes (`PrivateMediaStorage` is referenced by migrations; keep a re-export). Do after ARCH-005 for the affected use cases.

**Acceptance criteria.** `accounts` and `rbac` have no module-level imports of commerce apps; the dependency test passes and fails when a new forbidden import is added; the SCC no longer includes the identity apps.

---

## ARCH-007: State machines are implicit, scattered and declare unreachable states

| Field | Value |
| --- | --- |
| Severity / Priority | Medium / P2 |
| Component | `orders`, `returns`, `shipping`, `payments` |
| References | `backend/apps/returns/models.py:32-45`; `backend/apps/returns/services.py:227-472`; `backend/apps/returns/serializers.py:42-45`; `backend/apps/returns/admin.py:70-76`; `backend/apps/shipping/models.py:28-37,297-460`; `backend/apps/orders/models.py:149-162,515-519`; order writers listed in [DOMAIN_MODEL.md](DOMAIN_MODEL.md#order) |

**Evidence.** Order status is written in five modules. Return statuses `draft`, `under_review`, `inspecting`, `refund_pending`, `replaced` and `closed` and shipment statuses `in_transit`, `out_for_delivery`, `failed` and `returned` lack normal inbound API transitions (a demo seeder sets `under_review` and the unused `mark_closed()` assigns `closed` in memory), yet guards accept them as sources. Return resolutions `replacement`, `store_credit` and `repair` are accepted but have no completing workflow. Django admin, when enabled outside production, can set return status freely.

**Root cause.** Status enums were designed for future workflows; transitions were implemented as local guards rather than a shared table.

**Impact.** Technical: adding or auditing a transition requires reading several modules; dead states mislead UI, analytics and reviewers. Business: customers can request resolutions the platform cannot complete.

**Recommendation.** Declare one transition table per aggregate next to the model and route every status write through it; either implement or remove the unreachable states and unsupported resolutions (data check first; removal needs a migration). ([ADR-0102](adr/0102-explicit-state-transitions.md))

**Dependencies and regression risks.** Frontend labels and analytics filters reference these values; check `frontend/messages/*/returns.json` and analytics services before removing. Removing choices requires a migration.

**Acceptance criteria.** A test enumerates allowed transitions per aggregate and fails on any status write outside the table; every declared state is either reachable by a tested path or removed; unsupported resolutions are rejected or implemented.

---

## ARCH-008: Periodic tasks are registered in five places; analytics schedules and report recovery are off by default

| Field | Value |
| --- | --- |
| Severity / Priority | Medium / P2 |
| Component | `analytics`, `settlements`, `observability`, `mediaopt`, settings |
| References | `backend/config/settings/base.py:269-275`; `backend/apps/observability/management/commands/initialize_platform.py:26-28`; `backend/apps/analytics/management/commands/setup_analytics_report_scheduler.py`; `backend/apps/analytics/tasks.py:107-153`; `backend/apps/analytics/urls.py:47`; `backend/apps/settlements/management/commands/install_financial_audit_schedule.py`; `backend/apps/mediaopt/runtime.py:40-110` |

**Evidence.** Schedules come from `CELERY_BEAT_SCHEDULE`, `setup_observability_scheduler`, `mediaopt.runtime.reconcile_schedules`, `setup_analytics_report_scheduler` and `install_financial_audit_schedule`. Only the first three run automatically. The API exposes `/api/analytics/report-schedules/`, but the dispatcher `run_due_analytics_report_schedules` (which also re-dispatches abandoned report jobs) is installed only by a manual command that no document mentions. The financial audit schedule is documented as opt-in in [backend/docs/FINANCIAL_AUDIT_RECOVERY.md](../../backend/docs/FINANCIAL_AUDIT_RECOVERY.md).

**Root cause.** Each feature added its own registration mechanism.

**Impact.** Technical: no single view of what runs periodically; `verify_platform_runtime` cannot assert completeness. Business: users can create report schedules that never produce reports on a default installation.

**Recommendation.** One schedule registry reconciled by `initialize_platform`, with explicit enable flags for opt-in jobs and a runtime check listing expected tasks ([ADR-0106](adr/0106-schedule-registry.md)). Short term: call `setup_analytics_report_scheduler` from `initialize_platform` or document it in [docs/deployment.md](../deployment.md).

**Dependencies and regression risks.** Must keep the singleton Beat guarantee and existing `PeriodicTask` names to avoid duplicates.

**Acceptance criteria.** After `initialize_platform` on an empty database, every enabled job exists exactly once; creating a report schedule results in a generated report within one dispatcher interval in an integration test.

---

## ARCH-015: API error mapping is per call site with three body shapes and uncaught 500s

| Field | Value |
| --- | --- |
| Severity / Priority | Medium / P2 |
| Component | All API views |
| References | `backend/config/settings/base.py` (`REST_FRAMEWORK`, no `EXCEPTION_HANDLER`); `backend/apps/returns/views.py:201-212`; `backend/apps/settlements/gateway_bridge.py:131-136`; `backend/apps/rbac/views.py:62`; `backend/apps/products/views.py:80-83` |

**Evidence.** 23 view-level `except` blocks translate Django `ValidationError`, mostly to 400 and in the bridge to 409. Error bodies use `{"detail": "..."}`, `{"detail": [...]}` or `{"error": "..."}` (31 sites). Anything not caught (`ProtectedError`, a Django `ValidationError` from a new code path) becomes 500; probe ARCH-003 reproduced one.

**Root cause.** No project-level exception handler or error envelope.

**Impact.** Technical: every new view must remember to translate domain errors; status codes for the same kind of conflict differ by endpoint. Business: users see generic server errors for expected conflicts.

**Recommendation.** Add a DRF `EXCEPTION_HANDLER` that maps Django `ValidationError` to 400, domain conflicts and `ProtectedError` to 409, and emits one envelope with a stable `code`; migrate call sites gradually; document in the OpenAPI schema.

**Dependencies and regression risks.** Changing bodies is an API contract change; update `frontend/src/lib/api/errors.ts` and tests in the same change.

**Acceptance criteria.** No view catches Django `ValidationError` only to rebuild a response; a test asserts that a protected delete returns 409 with the standard envelope; OpenAPI validation still passes with `--fail-on-warn`.

---

## ARCH-009: Request logging writes to the primary database on every request

| Field | Value |
| --- | --- |
| Severity / Priority | Low / P3 (impact unmeasured) |
| Component | `observability` |
| References | `backend/apps/observability/middleware.py:16-31`; `backend/apps/observability/services.py:92`; `backend/config/settings/base.py` (`OBSERVABILITY_EXCLUDED_PATH_PREFIXES`) |

**Evidence.** One `RequestLog` insert per request outside excluded prefixes, synchronously after the response is built; failures are swallowed.

**Root cause.** Self-contained observability without an external log pipeline.

**Impact.** Adds one write per request to the transactional database and grows a large table that the cleanup task trims. Whether this matters at expected traffic is unknown.

**Recommendation.** Measure with the load-test suite; if significant, sample successful requests or write structured logs to stdout and keep only errors and slow requests in the database.

**Acceptance criteria.** A recorded load-test result comparing p95 latency and database write rate with logging on and off; decision recorded.

---

## ARCH-010: One Celery queue for all workloads; inconsistent task naming

| Field | Value |
| --- | --- |
| Severity / Priority | Low / P3 |
| Component | Celery configuration |
| References | `backend/config/settings/base.py:245-264`; `compose.yaml` (`--concurrency=2`); `backend/config/celery.py:17-19`; `backend/apps/observability/tasks.py:11,26`; `backend/apps/analytics/tasks.py:24,29,107` |

**Evidence.** No `task_routes` or queues; long jobs (reports, audits, media optimisation; 30-minute hard limit) share workers with the 60-second reservation-expiry job and security-notice retries. Several tasks rely on implicit names while others set `name=` explicitly.

**Impact.** Under load, time-sensitive jobs can wait behind long ones. Correctness is preserved because capture rechecks the reservation deadline. Implicit names break if modules move (relevant to ARCH-006).

**Recommendation.** Add explicit names to all tasks; when measured latency warrants it, route long-running tasks to a second queue served by the same image.

**Acceptance criteria.** Every `@shared_task` has `name=`; a test asserts it. Queue split only with a measured need.

---

## ARCH-011: Documentation drift: permission cache and backend structure

| Field | Value |
| --- | --- |
| Severity / Priority | Low / P3 |
| Component | `.claude/skills/mallbyte-database/SKILL.md:15`, `.claude/skills/mallbyte-security/SKILL.md:30`, `backend/README.md:171-205`, `backend/apps/rbac/utils.py:6-7,48-58` |

**Evidence.** The skills say role or grant writes must invalidate the RBAC permission cache, but `get_user_permissions` reads the database every time and its docstring explains why caching was removed; `clear_user_permissions_cache` deletes a key nothing writes. `backend/README.md` lists 15 apps and omits `settlements`, `localization`, `mediaopt` and `common`.

**Impact.** Contributors follow obsolete rules or reintroduce a cache that the code deliberately avoids.

**Recommendation.** Update the two skills and `backend/README.md`; remove or document the vestigial cache helpers.

**Acceptance criteria.** No document claims a permission cache; `backend/README.md` structure matches `INSTALLED_APPS`.

---

## ARCH-012: Pending email verification is kept only in Redis (accepted architectural decision)

| Field | Value |
| --- | --- |
| Type | Accepted architectural decision (2026-12-14), not an open defect |
| Severity / Priority | n/a / Accepted |
| Component | `accounts` |
| References | `backend/apps/accounts/utils.py:8-54`; `backend/apps/accounts/views.py:711-806` (`EmailVerifyRequestView`, `EmailVerifyConfirmView`); `backend/config/settings/cache.py`; `.claude/skills/mallbyte-database/SKILL.md` |

**Decision.** Pending email verifications stay in Redis with a TTL and the existing safeguards. They are not migrated to PostgreSQL. A pending verification is short-lived, reproducible state: it is the only copy, but losing it loses no account data, because the user can restart verification.

**Evidence.** The verification token hash (SHA-256; the raw token is never stored), target email and account security epoch (`auth_version`) are stored only under `email_verify_<user id>` with a one-hour TTL. Outside `DEBUG` the cache must be Redis; there is no silent fallback to process-local memory (`backend/config/settings/cache.py`).

**Safeguards kept.**

- Both endpoints require an authenticated account.
- The token is compared as a hash with a constant-time comparison and is bound to the target email and the current `auth_version`, so a security-epoch change invalidates it.
- Confirmation runs in a transaction with the user row locked, re-checks that the email is not used by another account, and deletes the pending entry after commit (single use).
- The pending entry is deleted when the verification email cannot be sent, but only while it is still that request's proof (compared under the user-row lock since 15 December 2026, finding R4), and a new request overwrites the previous entry.

**Restart after Redis data loss (verified from code).** If the entry is evicted, flushed or expires, `pending_email_for_token` returns nothing and confirmation answers 400 "Invalid or expired token." without changing the account. The email address, `email_verified` and `email_verified_at` change only on a successful confirmation, so loss never leaves a half-applied change: the account keeps its current verified email and can still sign in, because initial sign-up verification uses the database-backed OTP flow, not this Redis entry. The user restarts by requesting a new link, which issues a new random token; the lost token cannot be revived. If Redis were restored from an older snapshot, a revived entry keeps its original one-hour expiry and its `auth_version` binding.

**Impact.** Outstanding verification links stop working after a cache flush or eviction; the user requests a new link. No data is lost and no security property is weakened.

**Acceptance criteria.** The database skill records this as the documented exception to "never store the only copy of data in Redis"; no PostgreSQL migration is planned.

---

## ARCH-013: Oversized modules and demo code inside production apps

| Field | Value |
| --- | --- |
| Severity / Priority | Low / P3 |
| Component | `analytics`, `accounts`, `support`, `orders`, `settlements` |
| References | `9f5f2cf:backend/apps/analytics/services.py` (1,631 lines); `backend/apps/support/views.py` (917); `backend/apps/accounts/views.py` (905); `backend/apps/orders/serializers.py` (862); `backend/apps/analytics/marketplace_demo/fixture.py` (726); `backend/apps/analytics/management/commands/seed_analytics_demo.py` (841); `backend/apps/settlements/demo_gateway.py` |

**Evidence.** Large multi-purpose modules; demo fixtures and demo endpoints ship in the production image and are disabled by settings rather than excluded.

**Impact.** Harder review and navigation; demo code adds cross-app imports (`analytics` → `settlements` services) to the production dependency graph.

**Recommendation.** Split `analytics/services.py` by report family; move demo tooling into a dedicated app that is installed only when a demo setting is on.

**Acceptance criteria.** No module above an agreed size threshold without a recorded reason; production `INSTALLED_APPS` excludes demo tooling.

---

## ARCH-014: Frontend route guards chosen by path prefix; feature-level cycles

| Field | Value |
| --- | --- |
| Severity / Priority | Low / P3 |
| Component | `frontend/src/app/[locale]/(admin)/admin/layout.tsx`, `frontend/src/features/*` |
| References | `frontend/src/app/[locale]/(admin)/admin/layout.tsx:12-19`; [DEPENDENCY_MAP.md](DEPENDENCY_MAP.md#frontend-feature-dependencies) |

**Evidence.** The admin layout picks one of five guard components with string prefix checks; the same areas are also listed in `src/components/layout/workspace-nav.ts`. Eight two-way feature import pairs exist.

**Impact.** Adding an admin area requires remembering a second place; a missed prefix falls back to the generic admin guard (the API still enforces access).

**Recommendation.** Derive guards from the workspace navigation definition or from nested route-group layouts; move shared types used across features into the owning feature's `types.ts` and import one way.

**Acceptance criteria.** One declaration per admin area; a test fails if an admin route has no explicit guard.

---

## Potential risks (not confirmed defects)

| ID | Risk | Why it is not a finding | What would confirm it |
| --- | --- | --- | --- |
| R-01 | Horizontal scaling needs shared media storage | Single-host deployment is the documented target | A decision to run more than one API host |
| R-02 | Redis is one instance for broker, cache, throttles and results | Production uses an external managed service whose availability guarantees are unknown | Provider SLA and failover test |
| R-03 | Analytics queries run on the primary database | No measurement of report cost | `EXPLAIN` and timing of large reports on realistic data |
| R-04 | Frontend and API must deploy together (no API versioning) | Release workflow deploys both from one commit | A need for independent client releases (mobile app) |
| R-05 | `RequestLog` table growth between cleanups | Cleanup task exists; volume unknown | Table size at expected traffic |

## Unverified assumptions

- The external payment adapter might exist outside this repository; nothing in the repository references one.
- Production infrastructure (proxy, managed PostgreSQL and Redis, backups) is operator-supplied and was not observable.
- No performance, load or failover measurements were taken; statements about throughput are structural only.

## Phase 4 remediation status

Patches are in `Mallbyte_Phase4_Remediation.zip`; each applies on its own to `9f5f2cf`.

| ID | Item | Result |
| --- | --- | --- |
| ARCH-002 | `Payment.mark_success` now writes the `payment_success` event (with the acting user when known) and the `payment_successful` notification in the capture transaction, so the mock view, signed bridge and demo gateway behave the same; idempotent replays add nothing. | Fixed (01) |
| ARCH-003 | `StockMovement.product` and `StockTransfer.product` are `PROTECT` (migration `inventory.0006`); catalog deletes blocked by order or ledger history return 409 `catalog_record_in_use` and change nothing; deletes without history still work. | Fixed (02) |
| ARCH-008 | `initialize_platform` installs the analytics report dispatcher (idempotent, one `PeriodicTask`). | Partially fixed (03) |
| SEC-001 | Password login (`/api/auth/token/`) returned 403 for any privileged email before checking the password, revealing which addresses belong to staff accounts. The refusal now happens only after the password is verified; wrong passwords give the same 401 for all accounts. | Fixed (05) |
| SEC-002 | Known vulnerabilities in development-only dependencies: backend `virtualenv`, `filelock`, `black` (pip-audit); frontend `cross-spawn` (npm audit, critical on Windows). Pins and the lockfile entry bumped. | Fixed (04) |
| SEC-003 | Frontend dev dependency `minimatch` 10.x under `@typescript-eslint/typescript-estree` (high, lint tooling only). No patched 10.x release exists and the parent requires `^10.2.2`. | Unresolved (wait for upstream) |
| ARCH-011 | Skills no longer describe a permission cache. | Partially fixed (06) |

Assessed in Phase 4 and **not** vulnerabilities:

- Base settings defaults (`DEBUG=True`, placeholder `SECRET_KEY`, `ALLOWED_HOSTS="*"`): the production image sets `DJANGO_SETTINGS_MODULE=config.settings.production` (`backend/Dockerfile.production`), which forces `DEBUG=False`, requires `SECRET_KEY` and `MFA_FERNET_KEY` from the environment, and sets explicit hosts, CORS, CSRF, HSTS and secure cookies. Development defaults by design.
- OTP brute force: six-digit codes expire after 120 s, one unused code per email, and verification is throttled per normalised email (10/hour) and per IP.
- Refresh tokens: the refresh endpoint re-checks the account security epoch and privileged MFA state before issuing an access token.
- Payment object access: querysets are scoped to the owner unless the caller has `view_all_payments` / `manage_payments`; mock capture is disabled outside `DEBUG`.
- Production Python dependencies (`requirements/production.txt`) and frontend production dependencies (`npm audit --omit=dev`): no known vulnerabilities on 2026-12-14.

Deferred hardening (not an exploitable defect on its own): OTP codes are stored in plain text (`backend/apps/accounts/models.py`); hashing them needs a field and data migration and changes to several test modules. The observability host runner and LLM incident egress were not reviewed in Phase 4.

## Phase 5 performance status

Measured on `380072d` with lightweight micro-benchmarks (Django test client, isolated PostgreSQL 16 test database, Redis cache); details in `PHASE5_PERFORMANCE_REPORT.md` of `Mallbyte_Phase5_Performance.zip`.

| ID | Measurement | Result |
| --- | --- | --- |
| ARCH-004 | 4 processes × 100 `GET /api/auth/profile/` with one user's token took 3.6–5.1 s, against 1.3–1.7 s with four users' tokens: the `FOR NO KEY UPDATE` user-row lock serialised one user's parallel reads. | **Partially fixed**: safe methods (GET, HEAD, OPTIONS) lock the user row `FOR SHARE`; other methods keep `FOR NO KEY UPDATE`. After: 1.3–1.6 s, equal to distinct users. Commit ordering against security and privilege changes is unchanged and covered by `apps/accounts/tests/test_bearer_lock_scope.py`. Still open: request-wide transaction, SMTP inside the email-verification request transaction. |
| ARCH-009 | `RequestLog` insert: 0.32–0.40 ms mean with 15 indexes and 300,000 rows, about 3 % of a 10–22 ms API request. Observability metrics for 7 days at that volume: 347 ms, polled once a minute by staff dashboards only. | Not significant at this scale; no change. Re-measure if request volume grows by an order of magnitude. |
| ARCH-010 | Not measurable without a worker load test; no evidence of queue delay. | No change (queue split only with a measured need). |

## Phase 6 status and open items

Documentation and configuration review on `main` at `7eec920` (Phase 5 merged as PR #24; backend CI, image, audit, integration and lint checks green on that commit).

| ID | Item | Result |
| --- | --- | --- |
| ARCH-011 | `backend/README.md` architecture list, project structure and API table now match `INSTALLED_APPS` (18 apps plus the `apps/common` package) and `config/urls.py`; no document claims a permission cache. The unused helpers `clear_user_permissions_cache` and `clear_role_permissions_cache` in `backend/apps/rbac/utils.py` remain as code (they delete a key nothing writes). | Fixed (documentation) |
| DOC-601 | `backend/docs/PRODUCTION_RUNBOOK.md` and `backend/docs/STAGING_AND_RECOVERY.md` ran `migrate` and `collectstatic` directly, so a manual rollout skipped the Beat schedules that `initialize_platform --remote` installs (observability scheduler, analytics report dispatcher from Phase 4, media schedules). `scripts/mallbyte-server.py` already used `initialize_platform`. Both runbooks now call it. | Fixed (documentation) |

Open after Phase 6. Nothing below was fixed in Phase 6; see [Final remediation status](#final-remediation-status) for what changed afterwards.

| Item | Status |
| --- | --- |
| ARCH-001 real payment provider | Intentionally deferred commercial requirement; the mock gateway and its production safeguards stay. |
| ARCH-012 pending email verification in Redis | Accepted architectural decision; not a defect. |
| ARCH-004 request-wide transaction; SMTP inside the email-verification request | Open. Unsafe same-user requests still run one at a time by design. Moving SMTP out changes the current 503-on-send-failure response and needs a product decision. |
| ARCH-005, ARCH-008, ARCH-015 | Partially fixed; application services, a single schedule registry and a global error handler are deferred. |
| ARCH-006, ARCH-007, ARCH-013, ARCH-014 | Deferred refactoring. |
| ARCH-009, ARCH-010 | Measured or assessed in Phase 5 with no change; revisit only with load-test evidence. The Phase 5 numbers are in-process micro-benchmarks on one container, not staging load tests. |
| SEC-003 `minimatch` 10.x (frontend lint tooling) | Unresolved; waits for an upstream release. |
| OTP codes stored in plain text | Deferred hardening (needs a field and data migration). |
| Observability host runner and LLM incident egress | Not security-reviewed. |

## Final remediation status

Merged in PR #26 at `0373e5b3` after `454734c5`. The original patch archive and its test report are historical, external evidence. See [current scope and follow-up merges](CURRENT.md).

| ID | Change | Result |
| --- | --- | --- |
| OTP plaintext | `OTP.code` replaced by `code_hash`, an HMAC-SHA256 of email and code under `OTP_HASH_KEY` (derived from `SECRET_KEY` when unset). Migration `accounts.0026` hashes existing rows in place (a code valid during deployment still works once), then drops the column; rollback retires unused codes. Expiry, single use, one unused code per email, throttles and MFA are unchanged. | **Fixed** |
| Host runner | Reviewed: argv-only Docker calls, host allowlist, two-person approval, expiry, token over stdin, advisory lock, audit log. Fixed: the runner now rejects a malformed claim from the web container (UUID id, string target, token format) before any restart of the claimed target; the bridge refuses an operation whose requester was deactivated or whose approver lost `approve_observability_operations` after approval, and records it as failed with an audit entry; the lock directory is forced to 0700. | **Fixed** |
| LLM incident egress | Reviewed: opt-in, provider allowlist, route templates, no stack traces, `store: false` for OpenAI only. Fixed: credentials that are not written as `key=value` (DSN passwords, JWTs, provider keys, PEM keys, `Basic` credentials, compound names such as `DB_PASSWORD`, long opaque tokens) and IPv6 addresses are targeted by best-effort outbound redaction; local log masking also masks `Basic` and `Token` credentials. | **Fixed** |
| SEC-003 | `@typescript-eslint/*` 8.76.0 (inside `eslint-config-next`'s `^8.56.0` range) now depends on `minimatch ^11.0.1`, resolving to 11.0.13, outside both advisories (fixed in 11.0.8). The `overrides` pin to 11.0.1 is removed. Remediation-time `npm audit` reported zero vulnerabilities. This is a historical result. | **Fixed** |
| ARCH-004 | Email-sending endpoints run outside the request transaction; the verification request re-checks the token under the user-row lock in a short transaction. 503 on delivery failure unchanged. ADR-0003 accepted. | **Fixed** (request-wide transaction for other requests kept by decision) |
| ARCH-005 | Seller fulfilment and staff order status changes are application services in `apps/orders/fulfillment_workflows.py`; views call them. | Partially fixed: checkout, cancellation and returns entry points not moved |
| ARCH-006 | `config/module_layers.py` declares the context layers; `config/tests/test_module_dependencies.py` fails on a new cross-layer import and on a stale allow-list entry. 20 known violations recorded. | Partially fixed: identity apps still import commerce (roadmap C2) |
| ARCH-007 | `apps/common/state_machine.py`; `Payment`, `Shipment` and `ReturnRequest` declare `STATUS_TRANSITIONS`, checked against the stored row on every status-writing save and in `clean()`, which alone keeps a loaded-value shortcut (see [limitations](CURRENT.md#commerce-and-model-boundaries); stale-save gaps R1 and R2 closed 15 December 2026). Unreachable states investigated: no ordinary API workflow enters shipment `in_transit`, `out_for_delivery`, `failed`, `returned` or return `draft`, `under_review`, `inspecting`, `refund_pending`, `replaced`, `closed`; they are retained (no data check was possible on real databases, and removing them needs a migration and frontend message changes) and have no inbound transition. | Partially fixed: order and seller fulfilment tables and the unsupported return resolutions remain open (product decision) |
| ARCH-008 | `apps/observability/schedules.py` lists every periodic job and its installer; `verify_platform_runtime schedules` reports missing required jobs and tasks with more than one enabled schedule. Installers, names and singleton Beat are unchanged. | **Fixed** |
| ARCH-009 | Not changed (Phase 5 measurement: not significant). | Unchanged by decision |
| ARCH-010 | Every task declares `name=` equal to its former implicit name, so persisted schedules and queued messages resolve; enforced by a test. No queue split. | **Fixed** (naming) |
| ARCH-013 | The former 1,631-line module is now a [package](../../backend/apps/analytics/services/) of six report-family modules; `apps.analytics.services` re-exports the same 41 names. | Partially fixed: demo tooling still ships in production apps |
| ARCH-014 | `frontend/src/features/auth/admin-area-guards.ts` is the one declaration of admin area guards; the admin layout uses it; a test fails when an admin route directory has no declared guard. Guards remain presentation only; the API enforces permissions. | **Fixed** (guards); feature-level two-way imports unchanged |
| ARCH-015 | `apps/common/api_errors.py` is the DRF `EXCEPTION_HANDLER` (messages translated in the `common` catalog): existing bodies unchanged; uncaught Django `ValidationError` returns 400 in serializer-error shape; `ProtectedError`/`RestrictedError` return 409 `{"detail", "code": "protected"}`; both mark the request transaction for rollback as the former 500 did. The remediation reported a byte-identical OpenAPI schema. The documentation pass validated generation separately. | **Fixed** |

## Later work, 1 January 2027

The entries above stay as written. Four of them were touched again by pull requests that wait for their merge. Their state is in the [pull request register](../PR_INTEGRATION_REGISTER.md).

| ID | Later change | Source |
| --- | --- | --- |
| SEC-003 | New advisories for `minimatch` appeared after this correction. They need 11.0.25. | [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) |
| ARCH-004 | The signed capture confirmation becomes the fourth route outside the request transaction. | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) |
| ARCH-009 | Finished task logs can be deleted after 30 days, failed ones after 90. The switch is off. Request logging itself is unchanged. | [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64), [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77) |
| ARCH-010 | The wait in the shared queue was measured: up to 18.9 s beside two long reports on the large synthetic dataset. The queue was not split. | [PERF-13](../performance/STATUS.md#perf-13) |
