---
name: mallbyte-security
description: Mallbyte authentication, authorization and data protection rules. Use when touching sign-in, OTP, MFA/TOTP, JWT or refresh cookies, sessions, RBAC roles and permissions, object ownership or seller isolation, privileged accounts, throttling, file uploads, private media, personal data, secrets, dependency advisories, CORS/CSRF or production security settings.
---

# Mallbyte security

Scope: any change that decides who can do what, that handles credentials, tokens or personal data, or that accepts untrusted files and packages. The API is the only authority; frontend checks are presentation only.

## Verified authentication model

- Sign-in: email OTP via `/api/auth/otp/request/` and `/api/auth/otp/verify/` (`backend/apps/accounts/urls.py`). Privileged accounts, including delegated users, receive a challenge without tokens before MFA (`/api/auth/mfa/setup/`, `complete/`, `verify/`, code in `apps/accounts/mfa*.py`).
- Tokens: Simple JWT access token (1 day) and refresh token (7 days, no rotation) in `SIMPLE_JWT` in `backend/config/settings/base.py`. Refresh travels in an HttpOnly cookie (`AUTH_REFRESH_COOKIE_NAME`, path `/api/auth/`); refresh endpoint `CookieTokenRefreshView` at `/api/auth/token/refresh/`.
- Store only the email-bound HMAC of a code. Preserve `OTP_HASH_KEY` or the stable fallback across migration. Keep request, reset and email verification SMTP after their short transactions. The last rechecks the actor under lock.
- The default JWT path authenticates through `MFAGuardedJWTAuthentication` (`apps/accounts/mfa_authentication.py`): tokens carry `auth_version`; changes to security fields (email, password, privilege flags) and `User.invalidate_sessions()` in `apps/accounts/models.py` bump it and so revoke older tokens. Use `invalidate_sessions()` rather than hand-editing `auth_version`. A privileged user whose token lacks MFA proof gets a 401.
- Pending MFA challenges are bound to the account security epoch and stored hashed (`backend/docs/MFA_CHALLENGE_REVOCATION.md`).
- Frontend keeps the access token in memory only; only a logout marker is persisted (`frontend/src/lib/auth/session-storage.ts`).

## Verified authorization model

- Default permission is `IsAuthenticated`. Role and permission checks: `apps/rbac/permissions.py` (`HasPermission`, `HasAnyPermission`, `IsSuperAdmin`, role classes) and `apps/accounts/permissions.py`.
- Commerce cross-customer access uses explicit permissions: `view_all_*` for read and `manage_*` for changes in orders, payments, shipments and returns (`apps/rbac/commerce.py`, `backend/docs/COMMERCE_AUTHORIZATION.md`). `is_staff` grants Django admin access only, not commerce API access.
- Roles whose permissions go beyond self-service require MFA and a verified, active account (`role_requires_mfa`, `validate_assignment` in `apps/rbac/privileges.py`).
- Django admin is mounted only when `DJANGO_ADMIN_ENABLED` (defaults to `DEBUG`), so password-only admin cannot bypass API MFA in production.
- Sellers are the tenants. In a shared order each seller sees only their own lines, fulfilment, shipments, returns, statement and analytics. Scope the queryset by seller before aggregating.

## Mandatory checks for every security-relevant change

1. Every new endpoint declares its permission classes explicitly; public endpoints are deliberate and reviewed.
2. Object access is scoped in the queryset (owner, seller or permission), not by filtering after fetch. Another user's object returns 404 or 403 consistently with neighbouring endpoints.
3. Serializers do not accept ownership, role, status or price fields from clients unless the actor is authorised to set them. Related IDs are checked against the same scope.
4. Role or grant changes cannot escalate the actor's own privileges. Permissions are read from the database on each check; do not reintroduce a permission cache.
5. Sensitive flows (OTP, MFA, password reset, email verification) keep their throttle scopes from `DEFAULT_THROTTLE_RATES`; client IP comes from `apps/accounts/client_ip.py`, which trusts forwarded headers only from `AUTH_TRUSTED_PROXY_NETWORKS` (`backend/docs/TRUSTED_PROXY_IP.md`).
6. Private files (financial reports, return evidence, support attachments) are served only through permission-checked views (`backend/docs/PRIVATE_FINANCIAL_AND_RETURN_MEDIA.md`).
7. Regression tests cover the denied path (anonymous, wrong owner, other seller, missing permission, revoked grant, non-MFA privileged token), not only the allowed path. A rejected write leaves no state change and no queued effect.
8. The same rule holds on every other way in: list and detail, export, download, admin, task and signed bridge.

## Uploads and resource limits

- Public images go through `PublicImageField` in `apps/mediaopt/policy.py`: one static JPEG, PNG or WebP with a matching extension, at most 8 MiB, 8,192 px per side and 16 million pixels. The picture is decoded completely, encoded again without metadata and stored under a generated name.
- Support and return evidence goes through `validate_support_attachment` in `apps/support/attachment_validation.py`: PDF, PNG, JPEG or TXT, at most 8 MiB, checked by content. Stored names are generated, never taken from the client, and the original bytes are kept.
- The default throttle, `apps.mediaopt.limits.UploadThrottle`, counts uploads only, and only while `UPLOAD_LIMITS_ENABLED` is on. It is off by default, and switching it on needs the owner's approval. Give a new anonymous, expensive or mail-sending endpoint its own scope. Page size is capped at 100, the gateway body at 15 MB (`backend/deploy/nginx/mallbyte-api.conf`) and signed bridge bodies at 64 KiB.
- Reject oversized input before decoding it, and bound every loop, page, export range and task batch that a client can influence.
- `docs/security/FILE_UPLOADS.md` lists every upload control, its switch and the known gaps.

## Dependencies and secrets

- `.github/workflows/dependency-security.yml` runs `pip check` and `pip_audit --strict` on the production requirements for every pull request and weekly (`backend/docs/DEPENDENCY_SECURITY.md`).
- Resolve an advisory by moving to a released patched version, when the task authorizes a dependency change. When no patched release exists, report the package, the advisory and the reachable code, and leave the gate red. Never add an ignore entry, drop the job or recommend merging past it.
- Secrets come from the environment. Name the variable in documentation, never its value. If you find a committed credential, stop, tell the owner privately and do not repeat it in output.

## Review checklist (OWASP API Security Top 10, 2023)

| Risk | Look at |
| --- | --- |
| Object and function level authorization | Queryset scope, related IDs, permission codes, admin and export paths |
| Authentication | OTP, MFA, `auth_version`, cookie flags, logout |
| Property level authorization | Writable fields, over-broad response fields |
| Resource consumption, sensitive business flows | Throttles, page and upload limits, checkout idempotency, discount use |
| Server-side request forgery, unsafe consumption of APIs | Outbound destinations, signed bridge verification, provider responses |
| Misconfiguration, inventory management | `production.py`, CORS, `DJANGO_ADMIN_ENABLED`, OpenAPI coverage |

This is a prompt for review. It is not a compliance claim.

## Privacy

- Do not log tokens, OTP codes, MFA secrets, recovery codes, passwords or full request bodies of auth endpoints.
- Responses expose only fields the viewer needs; account deletion and seller offboarding preserve required financial records (`backend/apps/accounts/lifecycle.py`, `backend/apps/accounts/offboarding.py`, `docs/seller-offboarding.md`).
- Test data uses `example.test` style identities.

## Production configuration (`backend/config/settings/production.py`)

`DEBUG = False`, secure session and CSRF cookies, HSTS, SSL redirect (health check exempt), explicit `CSRF_TRUSTED_ORIGINS` and CORS origins with credentials. Never weaken these to make a deployment work.

## Prohibited

- Storing tokens or credentials in browser storage, URLs or logs.
- Granting access through `is_staff`, user ids, email domains or other implicit signals.
- Disabling throttles, MFA, CSRF, permission checks or dependency audits in non-test settings or CI.
- Publishing a working exploit for an unpatched weakness in this public repository.
