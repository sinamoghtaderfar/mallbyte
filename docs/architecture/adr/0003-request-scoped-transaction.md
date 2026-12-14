# ADR-0003: Request-scoped transaction and user-row lock for Bearer API requests

- **Status:** Inferred, in effect. A review is proposed (ARCH-004).
- **Date:** reconstructed 2026-12-14 from baseline `9f5f2cf`

## Context

Access tokens live one day. Revocation works by comparing the token's `auth_version` (and MFA claim) with the user row on every request. Without ordering, a request authenticated just before a privilege change could commit after it.

## Decision (as implemented)

`BearerTransactionMiddleware` runs each `/api/` request that carries a Bearer header inside one `transaction.atomic()` and rolls back on status ≥ 500 (`backend/apps/accounts/mfa_authentication.py:13-34`). `MFAGuardedJWTAuthentication.get_user` locks the user row with `SELECT ... FOR NO KEY UPDATE` when inside that transaction (`:62-67`). Privilege changes lock the same row, so they serialise with in-flight requests.

## Consequences

- Strong ordering between authorization and security changes.
- Same-user Bearer requests run one at a time; slow work inside a request (SMTP, exports) holds a connection, a transaction and the lock.
- `on_commit` hooks run after the whole request; handled 4xx responses commit earlier writes.

## Proposed review

Keep the ordering guarantee where it matters (privileged and security-changing endpoints), remove network I/O from request transactions, and decide scope after measuring same-user concurrency (roadmap B6, D1, D2). Coordinate with the Phase 4 security audit.

## Phase 5 change (2026-12-14)

Measured same-user concurrency: four parallel reads with one token took about three times as long as with four tokens. Safe-method requests now lock the user row `FOR SHARE` instead of `FOR NO KEY UPDATE`. Security and privilege changes update or exclusively lock that row, which conflicts with both modes, so the commit-order guarantee holds. Unsafe methods keep `FOR NO KEY UPDATE`, so they still run one at a time per user and never upgrade a shared lock. The request-wide transaction and the SMTP call inside it remain open review items.
