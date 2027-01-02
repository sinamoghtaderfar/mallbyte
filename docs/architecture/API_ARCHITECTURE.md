# API architecture

> Counts, probes and numbered source references belong to the original architecture audit. The [diagram index](diagrams/README.md) identifies current and historical figures. Use [current architecture](CURRENT.md) for the merged behavior at `a9bf7711`.

REST API of the Django backend at baseline `9f5f2cf`. The generated OpenAPI schema (`/api/schema/`, browsable at `/swagger/`) is the authoritative endpoint reference; this document describes structure and conventions. See also [backend/docs/OPENAPI_CONTRACTS.md](../../backend/docs/OPENAPI_CONTRACTS.md).

## Contract update for 4cd0cfdc

Offline schema generation again enumerated 296 paths and 435 operations. Matching counts do not establish payload compatibility. [Financial contract v2](../../backend/docs/REFUND_EVIDENCE_REPORTING.md) defines distinct payment and event counts, invalid evidence diagnostics and the payments CSV cutoff. [Checkout keys](TRD.md#trd-idem-001) are optional and the current UI omits them. Use [journeys](../product/APP_FLOW.md) for method and path examples and [the matrix](../engineering/TRACEABILITY.md) for verification. The original component and anonymous-access counts below were not remeasured.

## Contract update for the combined pull requests

Checked on 1 January 2027 by generating the schema of `main` ([`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13)) and of the combined drafts ([`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55)) offline. Both have 296 paths, 435 operations and 350 component schemas, and 47 operations answer without a sign-in. No address changes. The following parts of the contract change, and none of them is on `main` yet:

| Request | Change | Source |
| --- | --- | --- |
| `GET /api/orders/orders/` | `status` filters on the server, and the order of the rows is fixed: newest first | [#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45) |
| Lists of stock, movements, transfers, shipments and returns | More filters and, on request, totals. The generated schema does not list these parameters, the [list record](../../backend/docs/STAFF_LIST_PAGINATION.md#api-behavior) does | [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52) |
| `GET /api/settlements/seller/statement/`, `export/` and `payout-eligibility/` | 409 with the code `statement_unavailable` when the seller of a past sale is not proven | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) |
| Synchronous reports and exports | 503 with `report_busy` and `Retry-After`, or with `report_timeout` | [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49), [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78), [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79), [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) |
| `POST /api/settlements/integrations/capture-confirmed/` | The receipt is stored before the answer. A 503 with the ledger off and a 409 after a refused posting both keep it | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) |
| `POST /api/auth/token/refresh/` | Limits of its own | [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46) |
| Every throttled answer | The browser can read `Retry-After` across origins | [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46) |
| Requests with files | 429 when an account reached its [upload limit](../media-optimization.md#upload-limits), only while the limits are on | [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65), [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) |
| Orders, payments, shipments, returns, support, reviews, seller reports and statements | Every answer carries `Cache-Control: private, no-store`. On `main` only account and role answers and private downloads do | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) |

## Surface

Measured from `python manage.py spectacular --validate --fail-on-warn` at the baseline (the command passed): 296 paths, 435 operations (186 GET, 140 POST, 37 PUT, 29 PATCH, 43 DELETE), 350 component schemas, 44 operations that allow anonymous access.

| Prefix | Operations | App |
| --- | ---: | --- |
| `/api/products/` | 82 | `products` (+ translation routes from `localization`) |
| `/api/content/` | 74 | `content` (+ translation routes) |
| `/api/auth/` | 49 | `accounts` (+ JWT routes in `config/urls.py`) |
| `/api/rbac/` | 39 | `rbac` |
| `/api/observability/` | 32 | `observability` |
| `/api/support/` | 24 | `support` |
| `/api/inventory/` | 23 | `inventory` |
| `/api/analytics/` | 20 | `analytics` |
| `/api/settlements/` | 20 | `settlements` (incl. signed integrations and DEBUG-only demo) |
| `/api/notifications/` | 16 | `notifications` |
| `/api/returns/` | 15 | `returns` |
| `/api/orders/` | 13 | `orders` |
| `/api/reviews/` | 12 | `reviews` |
| `/api/shipping/` | 8 | `shipping` |
| `/api/payments/` | 6 | `payments` |
| `/api/discounts/` | 1 | `discounts` |

Non-API routes: `/` (API home), `/healthz/` (liveness), `/admin/` only when `DJANGO_ADMIN_ENABLED` (`backend/config/urls.py:12`), media files only when `DEBUG`.

## Conventions

| Convention | Implementation | Evidence |
| --- | --- | --- |
| Resource style | DRF routers and viewsets (37 viewset classes) for CRUD-like resources; `APIView`/generic views (82 classes) for workflows and reports; workflow transitions as `@action` POSTs (`/mark-shipped/`, `/approve/`, `/checkout/`) | `backend/apps/*/urls.py` |
| Versioning | None. Frontend and backend release together | [ADR-0001](adr/0001-modular-monolith.md) |
| Pagination | `StandardPageNumberPagination`, `page_size` 20, client `page_size` up to 100 | `backend/config/pagination.py` |
| Default permission | `IsAuthenticated`; public endpoints opt in with `AllowAny` | `backend/config/settings/base.py` `REST_FRAMEWORK` |
| Throttling | Scoped rates for auth, OTP, MFA, password reset, AI and ops endpoints; stricter values in production. The default throttle counts uploaded files per account when the [upload limits](../media-optimization.md#upload-limits) are on | `backend/config/settings/base.py`, `backend/config/settings/production.py`, `backend/apps/mediaopt/limits.py` |
| Language | `RequestLanguageMiddleware` selects `lang` parameter, `Accept-Language`, account language, then English; translated output varies by language | `backend/apps/localization/middleware.py` |
| Idempotency | `Idempotency-Key` on checkout; `idempotency_key` and gateway references on signed financial events | `backend/apps/orders/serializers.py:700-729`, `backend/apps/settlements/models.py:54,149` |
| Exports | CSV and spreadsheet values pass through `safe_spreadsheet_value` | `backend/apps/common/exports.py` |

## Authentication and authorization pipeline

<!-- diagram: seq-authentication.mmd -->
```mermaid
%% Sequence: email OTP sign-in with MFA step for privileged accounts (implemented).
%% backend/apps/accounts/views.py (OTPRequestView, OTPVerifyView, CookieTokenRefreshView),
%% backend/apps/accounts/mfa_views.py, frontend/src/lib/auth/session-storage.ts
sequenceDiagram
    autonumber
    actor U as User
    participant FE as Next.js client
    participant API as Django API
    participant DB as PostgreSQL
    participant SMTP as SMTP relay
    U->>FE: enter email
    FE->>API: POST /api/auth/otp/request/
    Note over API: throttles otp_ip, otp_email
    API->>DB: store email-bound v1 HMAC and expiry
    API->>SMTP: send code synchronously after issuance transaction
    API-->>FE: 200
    U->>FE: enter code
    FE->>API: POST /api/auth/otp/verify/
    API->>DB: lock existing account, verify and consume OTP, get or create account, verify email
    alt account is not privileged
        API-->>FE: 200 access token in body, Set-Cookie refresh HttpOnly path /api/auth/
        FE->>FE: keep access token in memory only
    else privileged including delegated access
        API->>DB: AdminMFAChallenge.issue
        API-->>FE: 200 mfa_required and challenge, no login tokens
        Note over U,API: first setup may require approval and a password
        U->>FE: authenticator or recovery code
        FE->>API: POST /api/auth/mfa/verify/ or setup + complete
        API->>DB: lock device, check code, consume challenge
        API-->>FE: 200 MFA-verified access and HttpOnly refresh cookie
    end
    Note over FE,API: later, on 401 the client calls refresh once
    FE->>API: POST /api/auth/token/refresh/ with cookie
    Note over API: own limits, refresh_ip first and refresh_session once the session is verified
    API->>DB: check auth_version and MFA claim of refresh token
    API-->>FE: new access token or 401, clearing a rejected cookie when present
```

_Source: [diagrams/seq-authentication.mmd](diagrams/seq-authentication.mmd)_

<!-- diagram: seq-authorization-request.mmd -->
```mermaid
%% Sequence: authenticated API request pipeline (implemented).
%% backend/config/settings/base.py MIDDLEWARE; apps/accounts/mfa_authentication.py;
%% apps/rbac/permissions.py, apps/rbac/utils.py
sequenceDiagram
    autonumber
    participant FE as Next.js client
    participant LM as RequestLanguageMiddleware
    participant RL as RequestLogMiddleware
    participant TX as BearerTransactionMiddleware
    participant AU as MFAGuardedJWTAuthentication
    participant V as DRF view and permissions
    participant DB as PostgreSQL
    FE->>LM: request with Authorization Bearer
    LM->>RL: language resolved
    RL->>TX: start timer
    alt OTP request, password reset request, email verification request or signed capture
        TX->>V: dispatch without request-wide transaction
        Note over V,DB: email change rechecks Bearer under a user lock, a capture is trusted by its signature only
        V->>DB: commit a short write before SMTP or before the capture is posted
        V-->>TX: result
    else other Bearer API routes using JWT authentication
        TX->>DB: BEGIN
        TX->>AU: dispatch
        AU->>DB: GET, HEAD, OPTIONS use FOR SHARE, writes use FOR NO KEY UPDATE
        AU->>AU: check auth_version and required MFA claim
        AU->>V: authenticated user
        V->>DB: applicable RBAC joins and scoped queryset
        V-->>TX: response
        alt 5xx or rollback marked, including mapped validation and deletion errors
            TX->>DB: ROLLBACK
        else normal completion
            TX->>DB: COMMIT and run on_commit callbacks
        end
    end
    TX-->>RL: response
    RL->>DB: if logged, insert RequestLog, outside the request transaction
    RL-->>FE: response with X-Request-ID
```

_Source: [diagrams/seq-authorization-request.mmd](diagrams/seq-authorization-request.mmd)_

Key properties:

- **Revocation without a token blacklist**: guarded JWT authentication re-reads the user and compares the token's `auth_version` (`backend/apps/accounts/mfa_authentication.py`). Access tokens live one day and refresh tokens seven days without rotation (`backend/config/settings/base.py:215-217`); revocation relies on this per-request check.
- **Request ordering.** See [ADR-0003](adr/0003-request-scoped-transaction.md) for the exceptions (three that send email and, in the combined drafts, the signed capture), shared safe-method locks, write locks and 5xx rollback. The global handler also marks open transactions for rollback on the mapped errors below.
- **Authorization data is never cached**: permission codenames are read with one `DISTINCT` join per check (`backend/apps/rbac/utils.py:22-45`). Legacy key-deletion helpers do not cache authorization.
- **Commerce scoping**: `view_all_<resource>` and `manage_<resource>` permissions gate cross-customer access; otherwise querysets are scoped to the owner or seller (`backend/apps/rbac/commerce.py`, [backend/docs/COMMERCE_AUTHORIZATION.md](../../backend/docs/COMMERCE_AUTHORIZATION.md)).
- **Password login also exists** at `/api/auth/token/` (`ThrottledTokenObtainPairView`, `backend/config/urls.py:15-19`) next to OTP sign-in. Password issuance requires verified email and refuses privileged accounts.

## Errors and contracts

| Case | Behaviour | Evidence |
| --- | --- | --- |
| Serializer validation | 400 with field keys (DRF default) | DRF |
| Domain rule raised as Django `ValidationError` | Caught per call site (23 `except` blocks in view modules) and mapped to 400 in most views, 409 in signed bridge views; body `{"detail": [messages]}` | `backend/apps/returns/views.py:201-212`, `backend/apps/settlements/gateway_bridge.py:131-136` |
| Domain conflict as `APIException` | 409 with translated `default_detail` (for example `ReturnConflict`) | `backend/apps/returns/customer_workflows.py:24-27` |
| Hand-built error bodies | `{"error": "..."}` in 31 places, mainly `accounts` and `rbac` views | `backend/apps/rbac/views.py:62` |
| Unhandled Django validation and protected or restricted deletion | The baseline 500 probe is historical (ARCH-003). The global handler now maps validation to 400 and protected or restricted deletion to 409 with `code` equal to `protected`. Catalog conflicts can use `catalog_record_in_use`. | [Handler](../../backend/apps/common/api_errors.py) |

The frontend reads errors through `getApiErrorMessage` and per-field helpers, so it tolerates the three body shapes (`frontend/src/lib/api/errors.ts:87-110`).

## Contract governance

- The OpenAPI schema is generated from serializers and `backend/config/openapi*.py` extensions and must validate with `--fail-on-warn` (`.claude/skills/mallbyte-backend/SKILL.md`). Executed at baseline: passes.
- Frontend endpoint paths are hand-maintained in `frontend/src/lib/api/endpoints.ts` and feature `api.ts` files; there is no generated client. Contract drift is caught by tests on both sides and the full-stack smoke in `monorepo-ci.yml`, not by schema comparison.
- Signed integration endpoints are a contract with an external party that exists only in code: header names `X-Settlement-Timestamp` and `X-Settlement-Signature`, HMAC-SHA256 over `timestamp + "." + body`, per-purpose secrets of at least 32 characters (`backend/apps/settlements/gateway_bridge.py:40-71`). The audit found no document for it (ARCH-001). The [financial system](../finance/README.md#signed-messages) describes it since 1 January 2027.
