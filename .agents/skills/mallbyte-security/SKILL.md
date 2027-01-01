---
name: mallbyte-security
description: "Use when changing or verifying Mallbyte identity, OTP, MFA, cookies, revocation, RBAC, cross-seller access, uploads, private media, rate limits, resource limits, secrets or vulnerable dependencies. For general patch review start with code-review."
---

# Mallbyte Identity and Access

Define the protected action and the principal, target, grant and ownership relationship. Work defensively with synthetic identities and isolated fixtures. Do not copy tokens, codes, recovery material, email links or private attachments into output. The repository is public, so report an unpatched weakness to the owner without a working exploit.

1. For `/api/auth/otp/request/` and `/api/auth/otp/verify/` trace [account routes](../../../backend/apps/accounts/urls.py), throttles, [keyed OTP verification](../../../backend/apps/accounts/otp_security.py), expiry and one-time consumption. Preserve email-bound HMAC, `OTP_HASH_KEY` or the domain-separated fallback. Ordinary verification returns `access`, `user` and `is_new`. Privileged verification returns a challenge without issuing a JWT.
2. Check [MFA policy](../../../backend/apps/accounts/mfa.py) for staff, superusers and delegated privileged users. The operator-provisioned superuser with a usable password can skip enrolment approval only. Validate challenge revocation, TOTP replay protection and one-time recovery. Keep native admin disabled in production.
3. Follow [actor revalidation](../../../backend/apps/accounts/mfa_authentication.py) through `auth_version` and privileged token validity. Preserve the HttpOnly [refresh cookie](../../../backend/apps/accounts/cookies.py) `mallbyte_refresh` under `/api/auth/` by default, memory-only access and logout. Verify cookie and allowed-origin settings separately. Pending email proof requires the authenticated account and [matching cached state](../../../backend/apps/accounts/utils.py) with a one-hour lifetime.
4. Trace [live grants](../../../backend/apps/rbac/utils.py), [commerce capabilities](../../../backend/apps/rbac/commerce.py), filtered queries, related IDs, object checks and the final mutation. A seller reaches only its own lines of a shared order. Staff status alone grants no commerce capability. Check offboarding and expiry. Include alternate download, export, task and admin paths. Keep private storage behind authorized delivery.
5. Bound untrusted input. [Public images](../../../backend/apps/mediaopt/policy.py) and [private attachments](../../../backend/apps/support/attachment_validation.py) check type, content, size and dimensions before use. Public images are encoded again without metadata, private evidence keeps its bytes. [Upload limits](../../../backend/apps/mediaopt/limits.py) per account are off by default and need the owner's approval. [File uploads](../../../docs/security/FILE_UPLOADS.md) lists every control and the known gaps. Give sensitive or expensive endpoints a throttle scope, page or cap every list, and limit batch and export sizes.
6. Keep secrets in the environment and out of logs, URLs and browser storage. For a vulnerable dependency, take a reviewed upgrade or hold. Never disable the audit, MFA, a throttle or a permission check to pass.
7. Check the result against the OWASP API Security Top 10, first of all object-level, property-level and function-level authorization and unrestricted resource consumption.

## Evidence

Use real authentication paths in isolated `backend/` tests. Forced authentication skips token checks.

```sh
python manage.py test apps.accounts.tests.test_mfa_challenge_revocation apps.accounts.tests.test_session_revocation apps.accounts.tests.test_bearer_lock_scope apps.rbac.test_account_security apps.orders.tests.test_commerce_permissions --noinput
```

Return a role-by-action table covering anonymous, owner, other seller, entitled and revoked users as relevant. Show denied reads disclose no protected data and rejected writes produce no state change or queued effect. Distinguish observed results from inferred policy.
