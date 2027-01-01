---
name: security-authorization
description: Protects Mallbyte authentication, authorization, privacy and private media. Use when handling OTP, MFA, JWT/cookies, sessions, RBAC, permissions, seller isolation, account identity, personal data, uploads, throttling, resource limits, secrets, vulnerable dependencies or security settings.
---

# Security and authorization

The Django API is the security authority. Frontend visibility checks never grant access. Read `docs/architecture/CURRENT.md`, `backend/docs/COMMERCE_AUTHORIZATION.md`, `backend/docs/TRUSTED_PROXY_IP.md`, and the current code before changing a flow.

## Workflow

1. Identify the actor, credential, trust boundary, state transition and all denied paths. Declare endpoint permissions explicitly and scope object access in the queryset. A seller reaches only its own lines of a shared order. Check exports, downloads, tasks, admin and related IDs as well.
2. Preserve email OTP digesting and the stable effective `OTP_HASH_KEY`; privileged accounts require MFA before receiving tokens. Access tokens stay in memory; refresh is an HttpOnly cookie.
3. Preserve `auth_version` invalidation, security-epoch-bound challenges, throttles, trusted-proxy IP handling, and short transactions before SMTP. Use `User.invalidate_sessions()` rather than manually editing the version.
4. Keep role grants non-escalating and permission checks database-backed. `is_staff` is not commerce authorization. Serve private files only through permission-checked views.
5. Bound untrusted input. Reuse `PublicImageField` in `backend/apps/mediaopt/policy.py` and `backend/apps/support/attachment_validation.py` for uploads. Limits per account are off by default and need the owner's approval. `docs/security/FILE_UPLOADS.md` lists the controls and gaps. Give sensitive or expensive endpoints a throttle scope, and cap lists, batches and exports.
6. For a vulnerable dependency, take a reviewed upgrade or hold. Never ignore the advisory or relax the audit.
7. Test allowed and denied behavior: anonymous, wrong owner, other seller, missing permission and non-MFA privileged actors where applicable. A rejected write changes nothing and queues nothing. Do not log tokens, OTPs, MFA/recovery secrets, passwords or auth request bodies.

Check the change against the OWASP API Security Top 10, first of all object-level, property-level and function-level authorization and unrestricted resource consumption.

## Prohibited

Do not store secrets in browser storage, URLs or logs; weaken MFA, throttles, CSRF, permissions or production security; introduce implicit access based on identity fields; or publish a working exploit for an unpatched weakness. This repository is public.

## Validation

Run focused isolated account/RBAC/API tests, plus `python manage.py check` and applicable OpenAPI checks from `backend/`. Follow `docs/linux-verification.md` before running backend tests; never target the development or production DB/cache/broker.
