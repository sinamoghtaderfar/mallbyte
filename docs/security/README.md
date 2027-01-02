# Security

Verified on 1 January 2027 against the source of `main` ([`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13)) and of the [candidate](../PROJECT_STATUS.md#revisions) ([`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55)). This page describes every implemented control, what the open drafts change, and what does not exist. Uploads have [their own page](FILE_UPLOADS.md).

**In short**

- The API is the only authority. Every check in the browser only decides what is shown.
- The controls below are implemented and tested. They have never been exercised in production, and no external penetration test has been made.
- `main` carries known dependency advisories. **The deployed dependency set must exclude affected Pillow 13.0.0. The pending pin still blocks release.**
- There is no Content Security Policy for pages, no malware scan and no request limit at the gateway.

The repository has no security policy for outside reporters (`SECURITY.md`). Who receives reports is the owner's decision and is not invented here.

## Trust boundaries

```mermaid
flowchart LR
    B["Browser<br/>access token in memory"] -->|HTTPS| P["Operator's TLS proxy<br/>sets the client address"]
    P --> N["Next.js<br/>public pages, no secrets"]
    P --> G["Nginx gateway<br/>15 MiB body limit, private paths 404"]
    G --> D["Django API<br/>authentication, permission, scope"]
    N -->|public reads only| D
    D --> PG[("PostgreSQL<br/>constraints, row locks")]
    D --> R[("Redis<br/>throttles, cache, tasks")]
    D --> PUB["Public media"]
    D --> PRI["Private media<br/>only through checked downloads"]
    X["External payment adapter"] -->|signed message| D
    D -->|only if switched on| AI["AI provider<br/>fixed addresses, redacted data"]
```

The TLS proxy, DNS, firewall, PostgreSQL and Redis of a production system belong to the operator and are not part of this repository.

## Controls

| Control | On main | Candidate, awaiting merge | Source |
| --- | --- | --- | --- |
| [Sign-in](#sign-in) | Code by email, MFA for privileged accounts, password for others | No change | [accounts](../../backend/apps/accounts/) |
| [Sessions and tokens](#sessions-and-tokens) | HttpOnly cookie for one path, account version in every token | Renewal has its own limits ([#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46)) | [auth_tokens.py](../../backend/apps/accounts/auth_tokens.py) |
| [Authorization](#authorization) | Permissions from the database at every check, scoped queries | Ownership of order lines from checkout ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) | [privileges.py](../../backend/apps/rbac/privileges.py) |
| [Browser protection](#browser-protection) | Explicit CORS origins, CSRF checks for the admin, secure cookies | `Retry-After` readable across origins ([#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46)), more answers marked private ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) | [production.py](../../backend/config/settings/production.py) |
| [Rate limits](#rate-limits) | Sign-in, codes, MFA, reset, evidence | Session renewal ([#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46)), uploads, off by default ([#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65), [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71)) | [throttles.py](../../backend/apps/accounts/throttles.py) |
| [Report protection](#rate-limits) | None | Deadlines and one report at a time ([#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49), [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79), [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82)) | [Runbook](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/PRODUCTION_RUNBOOK.md) |
| [Private files](#private-data) | Separate storage, authorized downloads, gateway denies the paths | Same rules, stronger checks of the content ([#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38)) | [Record](../../backend/docs/PRIVATE_FINANCIAL_AND_RETURN_MEDIA.md) |
| [Audit trail](#audit-trail) | Append-only histories and logs | Optional retention for the task log ([#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64), [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77)) | [observability](../../backend/apps/observability/) |
| [Dependencies](#dependency-security) | Python audit in the gate | npm audits in the gate ([#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40)) | [Workflow](../../.github/workflows/dependency-security.yml) |

## Sign-in

| Step | Behavior |
| --- | --- |
| Code by email | Six random digits, valid for 120 seconds by default (`OTP_CODE_EXPIRY_SECONDS`). One unused code per address, enforced by the database. Only a keyed hash bound to the address is stored |
| Password | Possible for ordinary accounts with a verified address. Privileged accounts are refused, but only after a correct password, so that nobody can probe for staff accounts |
| MFA | Required for every [privileged account](#authorization). The first factor returns a challenge without tokens. It is valid for 5 minutes and 5 attempts and is bound to the version of the account and its permissions |
| Authenticator | TOTP with 30-second steps, one step of tolerance, a used step cannot be replayed. The secret is encrypted with `MFA_FERNET_KEY`, which production requires |
| Recovery | Ten single-use codes, stored as password hashes |
| Enrollment of staff | Needs the approval of another administrator, except for the first operator-provided Super Admin. See the [onboarding guide](../privileged-role-onboarding.md) and the [MFA runbook](../../backend/docs/PRIVILEGED_MFA_RUNBOOK.md) |

Passwords pass Django's four validators. Changes of address, password, status or privilege flags queue a notice by email and consume open codes. The last enrolled Super Admin cannot be removed or disabled.

## Sessions and tokens

| Topic | Behavior |
| --- | --- |
| Access token | JWT (HS256, signed with `SECRET_KEY`), valid for 1 day. The browser keeps it in memory only and sends it as a Bearer header |
| Refresh token | Valid for 7 days, not rotated. It travels only in the HttpOnly cookie `mallbyte_refresh` with `SameSite=Lax`, the path `/api/auth/` and `Secure` in production |
| Revocation | Every token carries the version of the account. Changing credentials, status or privileges raises the version, which ends all sessions at once. So does signing out. Privileged tokens also carry the version of the MFA device and a digest of the permissions, so a changed role ends them |
| Order of changes | Each Bearer request runs in one database transaction that holds the account row. A revocation therefore commits before or after a request, never in the middle. [ADR-0003](../architecture/adr/0003-request-scoped-transaction.md) |
| Exceptions | Three routes that send mail manage their own short transactions. In the candidate the signed capture route is the fourth ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) |
| Sign-out | Ends all sessions of the account, clears the cookie and tells other tabs. Of the session only a sign-out marker stays in the browser, never a token |
| Errors | In the candidate only 401 and 403 end a session. Before, every failed renewal did, also a timeout ([#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46)) |

**Limits of this design.** A stolen access token stays valid until it expires or the account version changes. The refresh token is not rotated, so its reuse is not detected. Sign-in and renewal answer 500 while Redis is unavailable.

## Authorization

- The default permission is `IsAuthenticated`. Public endpoints are marked one by one.
- Roles grant named permissions. The API reads them from the database at every check, and there is no permission cache. Grants can expire.
- An account is **privileged** if it is staff or Super Admin, moderates reviews, or holds any permission beyond a seller's own shop. Privileged accounts need MFA.
- `is_staff` opens the Django admin only. It gives no access to orders, payments, shipments or returns. Those need `view_all_*` or `manage_*` permissions. See [commerce authorization](../../backend/docs/COMMERCE_AUTHORIZATION.md).
- Objects are scoped in the query: a customer finds only own orders, a seller only own lines. A foreign object answers 404, or 403 where the whole endpoint is refused.
- Only a Super Admin manages roles and grants, and every change is recorded. See [account and role security](../../backend/docs/RBAC_ACCOUNT_SECURITY.md).
- The Django admin is not mounted in production. Elsewhere it needs a session with MFA.
- The generated API description (`/api/schema/`) and the Swagger page (`/swagger/`) need no sign-in, in every environment. They show addresses and field names, no data.

**Seller isolation.** On `main` the seller of an order line is taken from the allocation if one exists, otherwise from the current product. A product that changes hands can therefore show an old sale to the wrong seller. [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) records the seller at checkout, makes the value immutable in the database and hides unresolved old lines from every seller. This correction is awaiting merge. See [seller ownership](../finance/README.md#seller-ownership).

**Financial authorization.** No user account can confirm a capture, a refund or a payout. Only a signed message can, and in development a mock payment. Staff permissions cover returns, reports, audits and the cancellation of a payment attempt. See [finance](../finance/README.md#who-may-do-what).

## Browser protection

| Topic | State |
| --- | --- |
| CSRF | API calls authenticate with a header that other sites cannot send. The only cookie-based calls are session renewal and sign-out: both are POST requests, the cookie is `SameSite=Lax`, and CORS hides the answer from other origins. Django's CSRF check protects the admin |
| CORS | Production allows only the listed origins, with credentials. `CORS_ALLOW_ALL_ORIGINS` is forced off |
| XSS | React escapes all text. The source contains no raw HTML insertion, CMS text is rendered as text, and CMS links are restricted to safe destinations |
| Spreadsheets | Exported text that could start a formula is prefixed with an apostrophe |
| Headers from Django | `nosniff`, `X-Frame-Options: DENY`, HSTS for one year with subdomains and preload, redirect to HTTPS except for the health check |
| Headers from the gateway | `nosniff` for files, and for public media a policy that forbids scripts |
| Caching | Private answers are marked `private, no-store`. On `main` this covers accounts and roles, in the candidate also orders, payments, returns, shipments, support, reviews and seller reports |

**Missing: a Content Security Policy for pages.** Neither Next.js nor the gateway sends one, and the web application sets no security headers of its own. An operator can add headers at the TLS proxy. A policy needs its own design, because the pages use inline scripts of the framework.

## Rate limits

The client address comes from the gateway only if the request arrives from a network in `AUTH_TRUSTED_PROXY_NETWORKS`. See [trusted proxies](../../backend/docs/TRUSTED_PROXY_IP.md).

| Limit | Key | Development | Production | State |
| --- | --- | ---: | ---: | --- |
| Password sign-in, and renewal on `main` | Address | 100 per hour | 20 per hour | On main |
| Session renewal | Address | 120 per minute | 120 per minute | Candidate ([#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46)) |
| Session renewal | Session | 180 per hour | 180 per hour | Candidate ([#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46)) |
| MFA | Address | 20 per hour | 10 per hour | On main |
| Codes, request and check together | Address | 30 per hour | 10 per hour | On main |
| Codes, request and check together | Email | 10 per hour | 5 per hour | On main |
| Password reset | Address | 20 per hour | 10 per hour | On main |
| Password reset | Email | 10 per hour | 5 per hour | On main |
| Return evidence | Account | 20 per hour | 20 per hour | On main |
| AI diagnosis, operations requests | Account | 10 per day, 10 per hour | Same | On main |
| Reports | Account and platform | 1 at a time, 12 s, exports 45 s | Same | Candidate ([#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49), [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82)) |
| Pictures, attachments, imports | Account | See [uploads](FILE_UPLOADS.md#limits-per-account) | Same | Candidate ([#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65), [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71)), **off by default** |

The counters live in Redis and are approximate under very high concurrency, except the upload counters, which are exact. There is no general request limit per account or address, neither in the API nor at the gateway.

## Input validation

- Serializers accept only named fields. Owner, role, status, price and currency are never taken from a client that may not set them.
- Totals, shipping and discounts are calculated on the server. See [checkout integrity](../../backend/docs/CHECKOUT_INTEGRITY.md).
- Invariants are also constraints in PostgreSQL: unique keys, allowed amounts, one open code per address, one unfinished refund per payment.
- Queries use the ORM or parameters. No user text becomes SQL.
- A product import accepts at most 1,000 rows. CMS links and navigation targets are validated on write.
- Errors keep stable codes and translated texts. Production answers contain no tracebacks.

## Private data

| Data | Protection |
| --- | --- |
| Financial reports, return evidence, return labels, support files | Stored outside the public folder. Every download checks the account and is sent as an attachment with `private, no-store`. The gateway answers 404 for the old public paths |
| Picture metadata | Removed from public pictures in the candidate ([#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38)). On `main` a public original keeps location and camera data |
| Private evidence | Keeps its original bytes on purpose, including metadata, because it is evidence |
| Request log | Path, status, duration, account, network address and browser name. These are personal data and are deleted after 30 days by default. Unknown query values, tokens and passwords are masked. Request bodies are not stored |
| Deleted accounts | Cannot sign in. Financial history is kept. See [seller offboarding](../seller-offboarding.md) |
| AI diagnosis | Off unless a key is configured. Needs a permission and consent for each request, sends only reduced facts, and only to two fixed addresses. See the [runbook](../../backend/docs/observability/RUNBOOK_AI_DIAGNOSIS.md) |
| Test data | Synthetic only. Evidence in this repository contains no customer data |

## Audit trail

| Record | Content | Kept |
| --- | --- | --- |
| Role and account changes (`AdminLog`) | Actor, target, change | Unlimited |
| Business audit (`AuditLog`) | Create, update, delete, export, approval | 365 days by default |
| Histories of orders, fulfilments, shipments, returns, store closures, tickets | Every step with actor and time | Unlimited |
| Payment events | Creation, success, failure and cancellation of a payment. In the candidate also received signed captures and those that need a review ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) | Unlimited |
| Settlement records | Refunds, allocations, ledger entries, payouts. The application never changes or deletes them | Unlimited |
| Request and error logs | Masked | 30 days by default |
| Task log | One row per background task | Unlimited. 30 and 90 days in the candidate once [retention](../operations/README.md#data-retention) is switched on |

The retention of request logs runs from a schedule. Logs and evidence live in the same database as the business data, so an administrator of the database can change them. There is no external write-once copy.

## Secrets

- Real values live in private environment files or the operator's secret store. Templates contain placeholders only. Names are listed in the [environment reference](../operations/ENVIRONMENT.md).
- `SECRET_KEY` signs tokens, and `MFA_FERNET_KEY` encrypts authenticator secrets. Losing the second one locks out every privileged account, so back it up under controlled access. Changing the first one ends all sessions.
- `OTP_HASH_KEY` is optional. Without it the key is derived from `SECRET_KEY`.
- The three settlement bridges use separate secrets of at least 32 characters.
- Values that start with `NEXT_PUBLIC_` are compiled into the browser bundle and must never be secret.
- GitHub Actions gets no application secrets. Deployment secrets belong to the protected `production` environment, which does not exist yet.

## Secure deployment

Production images run as an ordinary user, not as root. The [host deployment file](../../deploy/compose.remote.yaml) also drops all Linux capabilities of the **frontend** container and forbids privilege escalation in it. On main the other services still use Docker defaults for these restrictions. The 2 January candidate drops all capabilities, blocks new privileges and uses read-only roots for the remote API, initialization, worker, Beat and gateway. See [runtime paths](../operations/README.md#gateway). Staging and production files publish no port of PostgreSQL or Redis. Actions are pinned to full commits, and workflows have read-only permissions by default. PostgreSQL requires TLS (`DB_SSLMODE`). The manual release workflow deploys images by digest after all checks and an approval.

**No production deployment has ever been run.** The operator's part is listed in [deployment](../deployment.md#runtime-prerequisites).

## Dependency security

The 1 January inventory includes a 2 January update for Pillow. "Fixed in a draft" means that `main` is still affected.

| Package | Advisory | Severity | On `main` | Fixed by | State |
| --- | --- | --- | --- | --- | --- |
| **Pillow** | [GHSA-rr9w-vmjp-9cg9](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9), CVE-2026-137940 | Medium | 13.0.0, affected | [Pillow 13.1.0](https://pypi.org/project/pillow/13.1.0/) per the [maintainer advisory](https://github.com/python-pillow/Pillow/security/advisories/GHSA-rr9w-vmjp-9cg9) on 2 January. Separate approval pending | **Open. Blocks release and merge** |
| sqlparse | [GHSA-xmww-55xg-h3vc](https://github.com/advisories/GHSA-xmww-55xg-h3vc), CVE-2026-112307 | Medium | 0.6.0, affected | 0.6.1 in [#37](https://github.com/sinamoghtaderfar/mallbyte/pull/37) | Fixed in a draft |
| minimatch | [GHSA-p9q2-3w37-w9wr](https://github.com/advisories/GHSA-p9q2-3w37-w9wr), [GHSA-69rp-mmxg-f33g](https://github.com/advisories/GHSA-69rp-mmxg-f33g), [GHSA-x3pc-7mcg-p4r2](https://github.com/advisories/GHSA-x3pc-7mcg-p4r2) | Medium | 11.0.13, affected, development only | 11.0.25 in [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) | Fixed in a draft |
| js-yaml | [GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j), CVE-2026-162278 | High | 4.3.2, affected, development only | 4.3.3 in [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98) | Fixed in a draft |
| vite | [GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) | Critical | 8.3.5, affected, development only | 8.3.7 in [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) | Fixed in a draft |
| es-toolkit | [GHSA-mc5p-3gj7-h877](https://github.com/advisories/GHSA-mc5p-3gj7-h877) | High | 1.50.0, affected, runtime | 1.53.1 in [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) | Fixed in a draft |
| parse5 | [GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84) | High | 8.0.1, affected, development only | 8.1.1 in [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) | Fixed in a draft |
| axios | [GHSA-26pv-57r2-4g6r](https://github.com/advisories/GHSA-26pv-57r2-4g6r) | Medium | 1.21.0, affected, runtime | 1.22.0 in [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) | Fixed in a draft |
| semver | [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) | Medium | 6.3.1 and 7.8.5, affected, one copy runtime | 6.3.2 and 7.8.6 in [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) | Fixed in a draft |

| Lockfile or pins | Findings on 1 January 2027 |
| --- | --- |
| Python on `main` (46 pins) | Pillow, sqlparse |
| Python in the candidate | Pillow |
| npm on `main` | 3 in the runtime tree, 8 packages in the complete tree |
| npm in the final frontend revision [`3466d480`](https://github.com/sinamoghtaderfar/mallbyte/commit/3466d480ceb710c3b555cdb97ec8fe065c61d35d) | 0 in both |

- The Pillow advisory concerns integer division and modulo in `ImageMath`. The application does not call it, and the upload checks are no replacement for a fixed release. The finding is not suppressed and there is no exception.
- CI on `main` audits Python only, for every pull request and every Monday. [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) adds two npm audits to the same workflow. Until it is merged, a green job on a `main`-based branch says nothing about npm.
- "0 findings" is true for the day of the check. Four npm advisories appeared on 30 and 31 December 2026 alone.

History: [dependency record](../../backend/docs/DEPENDENCY_SECURITY.md). Next step: the [upgrade checklist](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/final-review.md#upgrade-checklist).

## What does not exist

| Gap | Effect | Decision |
| --- | --- | --- |
| Approved pin and validation of Pillow 13.1.0 | Known advisory in the current pin | Blocks the release |
| Content Security Policy for pages | No second barrier if a script injection is ever found | Optional, no approval |
| Malware scan | A harmful PDF can be stored and downloaded as an attachment | Optional, no approval |
| Request or connection limit at the gateway | Floods reach the API workers | Optional, no approval. The operator's proxy can limit |
| Storage quota | One account can fill storage over time | Optional, no approval |
| Rotation of refresh tokens | Reuse of a stolen cookie is not detected | Design decision |
| External test, field monitoring, incident exercise | Controls are proven only by tests and review | Before or after the first release, owner decision |

## Changing a control

Security rules for contributors and agents are in the security skill ([Claude](../../.claude/skills/mallbyte-security/SKILL.md), [Codex](../../.agents/skills/mallbyte-security/SKILL.md), [Copilot](../../.github/skills/security-authorization/SKILL.md)). Each change needs a test of the refused path: anonymous, wrong owner, missing permission, privileged without MFA.

## Schema access decision

On the 2 January candidate the schema and Swagger UI remain public at /api/schema/ and /swagger/ through the API and gateway. They describe routes and fields. API permissions still apply to actual business objects. The owner can retain public discovery, restrict both paths at a trusted edge with direct API ingress closed, or require an authenticated permission for both views and adapt documentation clients. No access policy changed.

Only a signed review event can initiate the new operational alert. See [receipt and financial boundaries](../finance/README.md#candidate-amendment-2-january-2027). The [checkout retry](../../backend/docs/CHECKOUT_INTEGRITY.md#candidate-amendment-2-january-2027) uses the existing user-scoped replay contract.
