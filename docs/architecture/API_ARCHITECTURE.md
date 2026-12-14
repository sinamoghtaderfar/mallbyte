# API architecture

REST API of the Django backend at baseline `9f5f2cf`. The generated OpenAPI schema (`/api/schema/`, browsable at `/swagger/`) is the authoritative endpoint reference; this document describes structure and conventions. See also [backend/docs/OPENAPI_CONTRACTS.md](../../backend/docs/OPENAPI_CONTRACTS.md).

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
| Throttling | Scoped rates for auth, OTP, MFA, password reset, AI and ops endpoints; stricter values in production | `backend/config/settings/base.py`, `backend/config/settings/production.py` |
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
    API->>DB: store OTP with expiry
    API->>SMTP: send code synchronously
    API-->>FE: 200
    U->>FE: enter code
    FE->>API: POST /api/auth/otp/verify/
    API->>DB: lock user row, verify OTP, mark email verified
    alt account is not privileged
        API-->>FE: 200 access token in body, Set-Cookie refresh HttpOnly path /api/auth/
        FE->>FE: keep access token in memory only
    else privileged account
        API->>DB: AdminMFAChallenge.issue
        API-->>FE: 200 mfa_required, challenge
        U->>FE: authenticator or recovery code
        FE->>API: POST /api/auth/mfa/verify/ or setup + complete
        API->>DB: lock device, check code, consume challenge
        API-->>FE: 200 MFA-verified tokens, refresh cookie
    end
    Note over FE,API: later, on 401 the client calls refresh once
    FE->>API: POST /api/auth/token/refresh/ with cookie
    API->>DB: check auth_version and MFA claim of refresh token
    API-->>FE: new access token or 401 with cleared cookie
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
    TX->>DB: BEGIN, path under /api/ with Bearer scheme
    TX->>AU: dispatch
    AU->>DB: SELECT user FOR NO KEY UPDATE
    AU->>AU: auth_version matches token, privileged token has MFA claim
    AU->>V: request.user
    V->>DB: HasPermission: permission codenames by DISTINCT join, not cached
    V->>DB: queryset scoped by owner, seller or view_all permission
    V-->>TX: response
    alt status 500 or above
        TX->>DB: ROLLBACK
    else any other status
        TX->>DB: COMMIT and run on_commit callbacks
    end
    TX-->>RL: response
    RL->>DB: INSERT RequestLog, outside the request transaction
    RL-->>FE: response with X-Request-ID
```

_Source: [diagrams/seq-authorization-request.mmd](diagrams/seq-authorization-request.mmd)_

Key properties:

- **Revocation without a token blacklist**: every request re-reads the user and compares the token's `auth_version` (`backend/apps/accounts/mfa_authentication.py:62-75`). Access tokens live one day and refresh tokens seven days without rotation (`backend/config/settings/base.py:215-217`); revocation relies on this per-request check.
- **Request-scoped transaction**: `BearerTransactionMiddleware` wraps every `/api/` request with a Bearer header in `transaction.atomic()` and rolls back only on status 500 or higher (`backend/apps/accounts/mfa_authentication.py:13-34`). Inside it, authentication locks the user row with `SELECT ... FOR NO KEY UPDATE` (`:64-67`). Concurrent Bearer requests from the same user are therefore serialised for the duration of each request, and on-commit hooks run at the end of the whole request. This is undocumented outside the code (ARCH-004, [ADR-0003](adr/0003-request-scoped-transaction.md)).
- **Authorization data is never cached**: permission codenames are read with one `DISTINCT` join per check (`backend/apps/rbac/utils.py:22-45`). The skills describe a permission cache that no longer exists (ARCH-011).
- **Commerce scoping**: `view_all_<resource>` and `manage_<resource>` permissions gate cross-customer access; otherwise querysets are scoped to the owner or seller (`backend/apps/rbac/commerce.py`, [backend/docs/COMMERCE_AUTHORIZATION.md](../../backend/docs/COMMERCE_AUTHORIZATION.md)).
- **Password login also exists** at `/api/auth/token/` (`ThrottledTokenObtainPairView`, `backend/config/urls.py:15-19`) next to OTP sign-in. Its security posture belongs to Phase 4.

## Errors and contracts

| Case | Behaviour | Evidence |
| --- | --- | --- |
| Serializer validation | 400 with field keys (DRF default) | DRF |
| Domain rule raised as Django `ValidationError` | Caught per call site (23 `except` blocks in view modules) and mapped to 400 in most views, 409 in signed bridge views; body `{"detail": [messages]}` | `backend/apps/returns/views.py:201-212`, `backend/apps/settlements/gateway_bridge.py:131-136` |
| Domain conflict as `APIException` | 409 with translated `default_detail` (for example `ReturnConflict`) | `backend/apps/returns/customer_workflows.py:24-27` |
| Hand-built error bodies | `{"error": "..."}` in 31 places, mainly `accounts` and `rbac` views | `backend/apps/rbac/views.py:62` |
| Uncaught Django exceptions | 500, because `REST_FRAMEWORK` sets no `EXCEPTION_HANDLER`. Executed probe: deleting a category whose product has order history returns **500** (`ProtectedError` re-raised at `backend/apps/products/views.py:80-83`) | ARCH-003, ARCH-015 |

The frontend reads errors through `getApiErrorMessage` and per-field helpers, so it tolerates the three body shapes (`frontend/src/lib/api/errors.ts:87-110`).

## Contract governance

- The OpenAPI schema is generated from serializers and `backend/config/openapi*.py` extensions and must validate with `--fail-on-warn` (`.claude/skills/mallbyte-backend/SKILL.md`). Executed at baseline: passes.
- Frontend endpoint paths are hand-maintained in `frontend/src/lib/api/endpoints.ts` and feature `api.ts` files; there is no generated client. Contract drift is caught by tests on both sides and the full-stack smoke in `monorepo-ci.yml`, not by schema comparison.
- Signed integration endpoints are a contract with an external party that exists only in code: header names `X-Settlement-Timestamp` and `X-Settlement-Signature`, HMAC-SHA256 over `timestamp + "." + body`, per-purpose secrets of at least 32 characters (`backend/apps/settlements/gateway_bridge.py:40-71`). No document describes it (ARCH-001).
