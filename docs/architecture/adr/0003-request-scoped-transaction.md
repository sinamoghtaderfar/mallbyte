# ADR-0003: Request-scoped transaction and user-row lock for Bearer API requests

- **Status:** Accepted, in effect (reviewed for ARCH-004; see the final remediation change below).
- **Date:** reconstructed 2026-12-14 from baseline `9f5f2cf`

## Implementation at a9bf7711

The initial decision below records the old lock scope. The Phase 5 and final sections supersede it. The global API handler also marks mapped validation and deletion failures for rollback.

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

## Final remediation change (2026-12-14): no SMTP inside a request transaction

The three endpoints that send email (`otp_request`, `password_reset_request`, `email_verify_request`) are listed in `OWN_TRANSACTION_URL_NAMES` in `backend/apps/accounts/mfa_authentication.py`, and the middleware does not wrap them. Each commits its own state before calling SMTP:

- OTP and password-reset requests are anonymous flows that do not act for the Bearer user. `OTP.generate_otp` commits the new code in its own transaction; mail goes out afterwards.
- Email-verification requests act for the signed-in user. The view opens a short `transaction.atomic()`, calls `relock_bearer_user()` (the same `MFAGuardedJWTAuthentication` check and `FOR NO KEY UPDATE` user-row lock the middleware would have taken), records the pending address in the cache, and commits. A security change that starts while this block runs still commits after it, as before.

Delivery failure behaviour is unchanged: SMTP failure returns `503` with the existing message; the OTP is marked used, or the pending verification address is cleared. No API contract changed. Amendment (2026-12-15, finding R4): the verification cleanup deletes the pending entry only while it still holds this request's proof, comparing under the same user-row lock, so a newer request's proof survives an older failed delivery (`apps/accounts/tests/test_email_verification_delivery_race.py`). Tests: `apps/accounts/tests/test_mail_outside_transaction.py` asserts that each send runs outside any transaction and after the code is committed, that a revoked token is refused before any mail, and that other Bearer writes still run inside the request transaction.

The request-wide transaction for all other Bearer requests is kept on purpose: it is the commit-order guarantee, and narrowing it further would need a per-endpoint audit of views that rely on rollback on 5xx. Status: decision recorded, in effect.

## Amendment (1 January 2027): the signed capture is a fourth exception

#36 adds `settlement-capture-confirmed` to `OWN_TRANSACTION_URL_NAMES`. It is not on `main` yet. The view accepts a signature only, so an `Authorization` header that happens to be sent must not join its two steps:

1. The receipt of the capture is committed under the order and payment locks.
2. A second transaction posts stock, order and ledger, or records that the capture needs a review.

A refused posting can therefore never remove the evidence that money was taken. No account acts in this request, so the order between a request and a security change of its account is not affected. Tests: `apps/settlements/tests/test_capture_receipts.py`.

The decision itself is unchanged: every other Bearer request keeps its request-wide transaction.
