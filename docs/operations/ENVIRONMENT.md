# Environment variables

Verified on 1 January 2027 against `main` ([`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13)) and the [candidate](../PROJECT_STATUS.md#revisions) ([`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55)). The names and defaults in this page were compared with the settings files, the Compose files and the environment templates of both revisions by a script.

**In short**

- A variable marked *Candidate* does nothing on `main`. It arrives with the linked draft.
- **Secret** values belong in a private file or a secret manager. Never put them in Git, an issue, a log or a `NEXT_PUBLIC_*` variable.
- The default is what the code uses when the variable is missing. Templates may contain another value.
- Two switches of the candidate, `UPLOAD_LIMITS_ENABLED` and `OBSERVABILITY_TASK_LOG_RETENTION_ENABLED`, are off and need the owner's approval.

## Where a value comes from

| Stack | Template | Private file | What reaches the application |
| --- | --- | --- | --- |
| Root development stack, `compose.yaml` | [`.env.example`](../../.env.example) | `.env`, written once by `python3 scripts/init-dev-env.py` | **Only the names that `compose.yaml` passes on.** The rest is fixed in that file or falls back to the default. Use a private `compose.override.yaml` for other names; Git ignores it |
| Backend stack alone, `backend/compose.yaml` with `compose.dev.yaml` | [`backend/.env.docker.example`](../../backend/.env.docker.example) | `backend/.env.docker` | The whole file |
| Backend without Docker | [`backend/.env.example`](../../backend/.env.example) | `backend/.env` | The whole file, loaded by the base settings |
| Staging | [`backend/.env.staging.example`](../../backend/.env.staging.example) | `backend/.env.staging` | The whole file |
| Production | [`backend/.env.production.example`](../../backend/.env.production.example) | `backend/.env.production` | The whole file |
| Frontend without Docker | [`frontend/.env.example`](../../frontend/.env.example) | `frontend/.env.local` | The whole file; see [Frontend](#frontend) for the limits |

In the root stack and without Docker, a value that is already set in the shell wins over the file. In staging and production the `environment` block of the Compose file wins over the private file. The names of the GitHub environment for releases, such as `PUBLIC_API_ORIGIN` and `DEPLOY_HOST`, are listed in [deployment](../deployment.md#production-environment-configuration).

## Application

Read by [the base settings](../../backend/config/settings/base.py) and tightened by [the production settings](../../backend/config/settings/production.py).

| Variable | Default | Meaning |
| --- | --- | --- |
| `DJANGO_SETTINGS_MODULE` | set by Compose | `config.settings.base` for development and tests, `config.settings.production` for staging and production. The Compose files set it. |
| `SECRET_KEY` | insecure development value; **required** in production | **Secret.** Signs tokens, sessions and, without `OTP_HASH_KEY`, the codes sent by e-mail. Changing it ends every session. |
| `DEBUG` | `True` | Development switch. The production settings force it off and ignore the variable. |
| `ALLOWED_HOSTS` | `*`; empty in production | Comma-separated host names that the API answers to. |
| `FRONTEND_URL` | `http://localhost:3000` | Origin of the storefront in e-mail links and product QR codes. The remote Compose file also falls back to it for `SITE_URL`. |
| `SUPPORT_PRIVATE_MEDIA_ROOT` | `private_media` beside `manage.py` | Folder of private evidence. It must lie outside the public media folder; the storage class refuses anything else. |

## Database

| Variable | Default | Meaning |
| --- | --- | --- |
| `DB_ENGINE` | `django.db.backends.postgresql` | Django database engine. Only PostgreSQL is supported; `initialize_platform` refuses another engine. |
| `DB_NAME` | `mallbyte_db` | Database name. |
| `DB_USER` | `postgres` | Database role. |
| `DB_PASSWORD` | empty | **Secret.** Password of the role. The root Compose stack requires it. |
| `DB_HOST` | `localhost` | Server name. |
| `DB_PORT` | `5432` | Server port. |
| `DB_SSLMODE` | `require` | Production only: `require`, `verify-ca` or `verify-full`. Any other value stops the start. |
| `DB_SSLROOTCERT` | not set | Production only: path of the provider's certificate authority, needed by the two `verify` modes. |
| `DB_CONN_MAX_AGE` | `60` | Production only: seconds that a worker keeps its connection. Health checks are on. |
| `DB_JIT` | `off` | Compilation of SQL expressions per session: `off`, `on` or `default` (server policy). *Candidate, [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44).* |
| `PGOPTIONS` | empty | Standard PostgreSQL option string. The settings carry it forward when they set `DB_JIT`. *Candidate, [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44).* |

## Redis and background jobs

Three logical databases are used locally: 0 for the job queue, 1 for the cache and throttles, 2 for job results.

| Variable | Default | Meaning |
| --- | --- | --- |
| `REDIS_URL` | `redis://127.0.0.1:6379/0` for the queue | Shared fallback. When both use Redis, set distinct endpoints or database numbers explicitly. A shared logical store fails validation. |
| `CACHE_BACKEND` | `redis` if a Redis address is set or `DEBUG` is off | `redis` or `locmem`. Process-local memory is refused unless `DEBUG` is on. |
| `CACHE_REDIS_URL` | value of `REDIS_URL` | Address of the cache. Throttles, upload quotas and pending e-mail changes live here. |
| `CELERY_BROKER_URL` | value of `REDIS_URL` | Address of the job queue. |
| `FINANCIAL_AUDIT_MAX_ATTEMPTS` | 4 | 1–10 total executions per audit key, including the first. |
| `FINANCIAL_AUDIT_LEASE_SECONDS` | 1800 | 60–86400 seconds before another worker can reclaim a run. See [recovery](../../backend/docs/FINANCIAL_AUDIT_RECOVERY.md). |
| `CELERY_RESULT_BACKEND` | value of `REDIS_RESULT_URL` | Address of the job results. The 2 January templates use database 2 alongside broker 0 and cache 1. Drain before any separately approved migration. |
| `REDIS_RESULT_URL` | `redis://127.0.0.1:6379/2` | Fallback for the job results. |

## Browser access, cookies and TLS

| Variable | Default | Meaning |
| --- | --- | --- |
| `CORS_ALLOWED_ORIGINS` | empty | Comma-separated origins whose pages may call the API. |
| `CORS_ALLOW_ALL_ORIGINS` | `False` | Development only. The production settings force it off. |
| `CORS_ALLOW_CREDENTIALS` | `True` | Lets the browser send the refresh cookie across origins. |
| `CSRF_TRUSTED_ORIGINS` | empty | Production only: origins accepted for cookie-based requests. |
| `AUTH_REFRESH_COOKIE_NAME` | `mallbyte_refresh` | Name of the refresh cookie. |
| `AUTH_REFRESH_COOKIE_PATH` | `/api/auth/` | Path of the refresh cookie. Keep it narrow. |
| `AUTH_COOKIE_SECURE` | the opposite of `DEBUG` | Cookie over HTTPS only. Production forces it on. |
| `AUTH_COOKIE_SAMESITE` | `Lax` | SameSite rule of the refresh cookie. |
| `SECURE_SSL_REDIRECT` | `True` | Production only: redirect to HTTPS. `/healthz/` is exempt. |
| `SECURE_HSTS_SECONDS` | `31536000` | Production only: lifetime of the strict transport rule. |

## Sign-in and its limits

The limits are Django REST Framework rates such as `20/hour`. What they protect is described in [security architecture](../security/README.md).

| Variable | Default | Meaning |
| --- | --- | --- |
| `MFA_FERNET_KEY` | required in production | **Secret.** Encrypts authenticator seeds. **Required** in production, separate from `SECRET_KEY`, and never changed without a migration plan. |
| `OTP_HASH_KEY` | empty | **Secret.** Key for the stored hash of e-mail codes. Empty means: derived from `SECRET_KEY`. |
| `OTP_CODE_EXPIRY_SECONDS` | `120` | Lifetime of an e-mail code. |
| `OTP_EMAIL_SUBJECT` | `Your MallByte verification code` | Subject line of the code message. |
| `AUTH_IP_THROTTLE_RATE` | `100/hour`; production `20/hour` | Password sign-in per client address. On main also token refresh. |
| `MFA_IP_THROTTLE_RATE` | `20/hour`; production `10/hour` | Second-factor steps per client address. |
| `OTP_IP_THROTTLE_RATE` | `30/hour`; production `10/hour` | Code requests and checks per client address. |
| `OTP_EMAIL_THROTTLE_RATE` | `10/hour`; production `5/hour` | Code requests and checks per e-mail address. |
| `PASSWORD_RESET_IP_THROTTLE_RATE` | `20/hour`; production `10/hour` | Password resets per client address. |
| `PASSWORD_RESET_EMAIL_THROTTLE_RATE` | `10/hour`; production `5/hour` | Password resets per e-mail address. |
| `REFRESH_IP_THROTTLE_RATE` | `120/minute` | Token refreshes per client address. *Candidate, [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46).* |
| `REFRESH_SESSION_THROTTLE_RATE` | `180/hour` | Token refreshes per session. *Candidate, [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46).* |
| `AUTH_TRUSTED_PROXY_NETWORKS` | empty | Networks whose forwarded client address is believed. Empty means: nobody's. See [client address behind a proxy](../../backend/docs/TRUSTED_PROXY_IP.md). |

## E-mail

| Variable | Default | Meaning |
| --- | --- | --- |
| `EMAIL_BACKEND` | `django.core.mail.backends.smtp.EmailBackend` | Django mail backend. The root Compose stack uses the console backend, so codes appear in the log of `web`. |
| `EMAIL_HOST` | `smtp-relay.brevo.com` | SMTP server. |
| `EMAIL_PORT` | `587` | SMTP port. |
| `EMAIL_USE_TLS` | `True` | STARTTLS. |
| `EMAIL_USE_SSL` | `False` | TLS from the first byte. Use it instead of `EMAIL_USE_TLS`, not together. |
| `EMAIL_HOST_USER` | empty | SMTP account. |
| `EMAIL_HOST_PASSWORD` | empty | **Secret.** SMTP password or key. |
| `DEFAULT_FROM_EMAIL` | `MallByte <no-reply@mallbyte.local>` | Sender address. |

## Orders and settlement

Read [the financial system](../finance/README.md) before you change one of these. The ledger switch decides which financial evidence exists.

| Variable | Default | Meaning |
| --- | --- | --- |
| `CHECKOUT_SHIPPING_COST` | `0` | Fixed shipping cost of an order, in the shop currency. |
| `ORDER_RESERVATION_TTL_SECONDS` | `1800` | Age at which an unpaid order is cancelled and its stock released. |
| `SELLER_OFFBOARDING_RETURN_HOLD_DAYS` | `0` | Days after delivery before a leaving store may close. The longer of this value and the payout hold counts. `0` holds every store with delivered sales until a policy is set; see [seller offboarding](../seller-offboarding.md). |
| `SETTLEMENTS_LEDGER_ENABLED` | `False` | Records allocations and ledger entries for new captures and refunds. |
| `SETTLEMENTS_PAYOUT_HOLD_DAYS` | `14` | Days between delivery and payout eligibility. |
| `SETTLEMENTS_ALLOW_MOCK_SUCCESS` | `True` | Lets the mock payment succeed without provider evidence. Works with `DEBUG` only; production forces it off. |
| `SETTLEMENTS_ALLOW_SIGNED_MOCK_EVENTS` | `False` | Accepts signed events of the mock provider. Works with `DEBUG` only; production forces it off. |
| `SETTLEMENTS_DEMO_ENABLED` | `False` | Opens the demonstration gateway. Works with `DEBUG` only; production forces it off. |
| `SETTLEMENTS_CAPTURE_BRIDGE_SECRET` | empty | **Secret.** Shared secret for signed capture confirmations. Empty closes the endpoint. |
| `SETTLEMENTS_REFUND_BRIDGE_SECRET` | empty | **Secret.** Shared secret for signed refund confirmations. Empty closes the endpoint. |
| `SETTLEMENTS_PAYOUT_BRIDGE_SECRET` | empty | **Secret.** Shared secret for signed payout confirmations. Empty closes the endpoint. |

## Reports

Only in the candidate. The start fails unless lock ≤ read < 15,000 and read ≤ export < 55,000 milliseconds, because the browser waits 15 seconds and the gateway 65.

| Variable | Default | Meaning |
| --- | --- | --- |
| `REPORT_READ_MS` | `12000` | Time limit of a report shown on a page. *Candidate, [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49).* |
| `REPORT_EXPORT_MS` | `45000` | Time limit of an export. *Candidate, [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49).* |
| `REPORT_LOCK_MS` | `2000` | Longest wait for a database lock inside a report. *Candidate, [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49).* |
| `REPORT_SLOTS` | `1` | Reports that may run at the same time in the whole system: 1 or 2. *Candidate, [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49).* |

## Pictures and uploads

Checked at start by [`media_settings.py`](../../backend/config/media_settings.py); a value outside its range stops the start. Background and limits are described in [file uploads](../security/FILE_UPLOADS.md).

| Variable | Default | Meaning |
| --- | --- | --- |
| `MEDIA_OPTIMIZATION_ENABLED` | `false` | Creates WebP copies of public pictures in the background. |
| `MEDIA_AUTO_BACKFILL_ENABLED` | `false` | Looks for older pictures without a copy. |
| `MEDIA_BACKFILL_BATCH_SIZE` | `20` (1 to 100) | Pictures examined per run. |
| `MEDIA_BACKFILL_INTERVAL_SECONDS` | `60` (10 to 86,400) | Pause between two runs. |
| `MEDIA_BACKFILL_MAX_PENDING_JOBS` | `50` (1 to 500) | Open jobs at which the search pauses. |
| `UPLOAD_LIMITS_ENABLED` | `false` | Turns on all upload quotas below. Off until the owner approves it. *Candidate, [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65).* |
| `UPLOAD_IMAGES_PER_HOUR` | `200` (1 to 10,000) | Pictures per account and hour. *Candidate, [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65).* |
| `UPLOAD_IMAGES_PER_MINUTE` | `20` (1 to 1,000) | Pictures per account and minute. *Candidate, [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65).* |
| `UPLOAD_IMAGES_PER_PRODUCT` | `12` (1 to 100) | Pictures per product. *Candidate, [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65).* |
| `UPLOAD_ATTACHMENTS_PER_HOUR` | `30` (1 to 1,000) | Support and return attachments per account and hour. *Candidate, [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65).* |
| `UPLOAD_IMPORTS_PER_HOUR` | `6` (1 to 100) | Product import files per account and hour. *Candidate, [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65).* |

## Observability

Production forces the three `STORE` switches off. Details are in the [observability documents](../../backend/docs/observability/).

| Variable | Default | Meaning |
| --- | --- | --- |
| `OBSERVABILITY_LOG_RETENTION_DAYS` | `30` | Age at which request and error logs are deleted. |
| `OBSERVABILITY_AUDIT_RETENTION_DAYS` | `365` | Age at which audit entries are deleted. |
| `OBSERVABILITY_TASK_LOG_RETENTION_ENABLED` | `false` | Deletes finished entries of the job log. Off until the owner approves it. *Candidate, [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64).* |
| `OBSERVABILITY_TASK_LOG_RETENTION_DAYS` | `30` | Age at which a successful job entry is deleted. *Candidate, [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64).* |
| `OBSERVABILITY_FAILED_TASK_LOG_RETENTION_DAYS` | `90` | Age at which a failed job entry is deleted. *Candidate, [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64).* |
| `OBSERVABILITY_SNAPSHOT_STALE_SECONDS` | `900` | Age at which a health snapshot counts as stale. |
| `OBSERVABILITY_STORE_TRACEBACK` | `false` | Stores the trace of an error. |
| `OBSERVABILITY_STORE_EXCEPTION_MESSAGES` | `true` | Stores the text of an error. |
| `OBSERVABILITY_STORE_TASK_RESULTS` | `true` | Stores the result of a job. |
| `OBSERVABILITY_TRUST_PROXY_HEADERS` | `false` | Uses the forwarded address in the request log. |
| `OBSERVABILITY_TRUSTED_PROXIES` | empty | Proxies whose forwarded address is used for the request log. |
| `OBSERVABILITY_OPS_ALLOWED_TARGETS` | `celery_worker,celery_beat` | Services that staff may ask the host to restart. |
| `OBSERVABILITY_OPS_RATE` | `10/hour` | Restart requests per account. |
| `OBSERVABILITY_AI_ENABLED` | `auto` | `auto` follows the presence of a key; `false` is the kill switch. |
| `OBSERVABILITY_AI_API_KEY` | empty | **Secret.** Key of the external provider. Without it no diagnosis leaves the system. |
| `OBSERVABILITY_AI_MODEL` | `gpt-5-mini` | Model name. |
| `OBSERVABILITY_AI_RATE` | `10/day` | Diagnoses per account. |
| `OBSERVABILITY_AI_RESPONSES_URL` | `https://api.openai.com/v1/responses` | Endpoint of the provider. Only OpenAI and Groq addresses are accepted. |

## Frontend

`NEXT_PUBLIC_*` values are compiled into the browser bundle, so they are public and fixed at build time. One image serves one API origin.

| Variable | Default | Meaning |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | required for the image build | Public address of the API. |
| `INTERNAL_API_BASE_URL` | the public address | Address that the frontend server uses for its own reads. Never sent to the browser. |
| `SITE_URL` | `http://localhost:3000`, or the port in `PORT` | Origin in canonical links, language links and the sitemap. |

## Compose and images

Read by Docker Compose, not by the application.

| Variable | Default | Meaning |
| --- | --- | --- |
| `COMPOSE_PROJECT_NAME` | `mallbyte-dev` | Name of the stack. A test copy needs its own name so that volumes stay separate. |
| `API_PORT` | `8000` | Local port of the API. All ports are bound to `127.0.0.1`. |
| `FRONTEND_PORT` | `3000` | Local port of the storefront. |
| `GATEWAY_PORT` | `8080` | Local port of the Nginx gateway in staging and production. |
| `MALLBYTE_BACKEND_IMAGE` | required for a remote stack | Tag or digest of the approved backend image. |
| `MALLBYTE_FRONTEND_IMAGE` | required for a remote stack | Tag or digest of the approved frontend image. |
| `MARKETPLACE_TEST_IMAGE` | `mallbyte-dev-django:dev` | Image for the isolated test of the demonstration data. |

## Backup and restore

Read by [`backend/ops`](../../backend/ops/). The scripts also need the five connection values `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` and `DB_PASSWORD`. See [backup and restore](README.md#backup-and-restore).

| Variable | Default | Meaning |
| --- | --- | --- |
| `BACKUP_DIR` | required for a backup | Folder of the backups. A symbolic link is refused. |
| `ALLOW_PRODUCTION_BACKUP` | not set | Must be `YES` if the database name does not contain `staging`. |
| `BACKUP_FILE` | required for a restore | The file to restore. A symbolic link is refused. |
| `CONFIRM_STAGING_RESTORE` | not set | Must be `RESTORE_` followed by the database name, which must contain `staging`. |
| `STAGING_SERVICES_STOPPED` | not set | Must be `YES`, after all staging services were stopped. |

## Demonstration data

Read by the command `seed_marketplace_demo`. The steps are in [the demo guide](../marketplace-demo.md).

| Variable | Default | Meaning |
| --- | --- | --- |
| `MARKETPLACE_DEMO_ENV` | not set | Must be `development` or `demo`. |
| `MARKETPLACE_DEMO_DATABASE` | not set | Must equal the name of the connected database. |
| `MARKETPLACE_DEMO_SELLER_PREFIX` | required | First part of the seller addresses. Private: enter it at the prompt, never in a file. |
| `MARKETPLACE_DEMO_SELLER_DOMAIN` | required | Domain of the seller addresses. Private as well. |
| `MARKETPLACE_DEMO_SUPERUSER_EMAIL` | required | Address of the protected administrator. Private as well. |

## Tests and load checks

Used by developers and CI only. The commands are in [testing](../testing/README.md).

| Variable | Default | Meaning |
| --- | --- | --- |
| `PLAYWRIGHT_PORT` | `3000` | Port of the server that the browser tests start or reuse. |
| `PLAYWRIGHT_CHANNEL` | bundled Chromium | Installed browser to use, for example `chrome`. |
| `CAPTURE_UI_EVIDENCE` | not set | Stores pictures of the deep-screen test. |
| `VERIFY_BASE_URL` | `http://localhost:3310` | Storefront of the full-stack language check in `frontend/e2e/verification`. The steps are in [its guide](../i18n/verification/README.md). |
| `VERIFY_API_URL` | `http://localhost:8310` | API of the same check. |
| `VERIFY_OUTPUT_DIR` | required | Folder for its pictures. |
| `VERIFY_MAIL_DIR` | required | Folder with the messages that the test stack writes. |
| `VERIFY_ADMIN_PASSWORD_FILE` | required | Private file with the password of the test administrator. |
| `VERIFY_RESULTS_FILE` | `results.json` | File for its results. |
| `VERIFY_SCREENS` | all | Limits it to some screens. |
| `BASE_URL` | `http://127.0.0.1:8000` | Target of `catalog-smoke.js`. |
| `VUS` | `3` | Virtual users of `catalog-smoke.js`. |
| `DURATION` | `20s` | Duration of `catalog-smoke.js`. |
| `ALLOW_EXTERNAL_LOAD` | not set | Must be `I_UNDERSTAND` before `catalog-smoke.js` accepts a host that is neither local nor named `staging`. |

## Settings without a variable

These Django settings exist, but no environment variable feeds them. Changing one means changing a settings file.

- `OBSERVABILITY_CPU_WARNING_PERCENT` (90), `OBSERVABILITY_MEMORY_WARNING_PERCENT` (90) and `OBSERVABILITY_DISK_WARNING_PERCENT` (85): warning limits of the health snapshot.
- `CMS_HOMEPAGE_ITEM_LIMIT` (20): entries of a home page list.
- Token lifetimes: one day for access, seven days for refresh.

## Names that no template lists

The defaults of these names suit most installations. Look them up here before you add them to a private file:

`AUTH_COOKIE_SAMESITE`, `AUTH_COOKIE_SECURE`, `AUTH_IP_THROTTLE_RATE`, `AUTH_REFRESH_COOKIE_NAME`, `AUTH_REFRESH_COOKIE_PATH`, `AUTH_TRUSTED_PROXY_NETWORKS`, `CHECKOUT_SHIPPING_COST`, `CORS_ALLOW_ALL_ORIGINS`, `CORS_ALLOW_CREDENTIALS`, `DB_CONN_MAX_AGE`, `DB_ENGINE`, `FRONTEND_URL`, `MFA_IP_THROTTLE_RATE`, `OBSERVABILITY_AI_API_KEY`, `OBSERVABILITY_AI_ENABLED`, `OBSERVABILITY_AI_MODEL`, `OBSERVABILITY_AI_RATE`, `OBSERVABILITY_AI_RESPONSES_URL`, `OBSERVABILITY_AUDIT_RETENTION_DAYS`, `OBSERVABILITY_LOG_RETENTION_DAYS`, `OBSERVABILITY_OPS_ALLOWED_TARGETS`, `OBSERVABILITY_OPS_RATE`, `OBSERVABILITY_SNAPSHOT_STALE_SECONDS`, `OBSERVABILITY_STORE_EXCEPTION_MESSAGES`, `OBSERVABILITY_STORE_TASK_RESULTS`, `OBSERVABILITY_STORE_TRACEBACK`, `OBSERVABILITY_TRUSTED_PROXIES`, `OBSERVABILITY_TRUST_PROXY_HEADERS`, `ORDER_RESERVATION_TTL_SECONDS`, `OTP_EMAIL_THROTTLE_RATE`, `OTP_HASH_KEY`, `OTP_IP_THROTTLE_RATE`, `PASSWORD_RESET_EMAIL_THROTTLE_RATE`, `PASSWORD_RESET_IP_THROTTLE_RATE`, `PGOPTIONS`, `REDIS_RESULT_URL`, `REFRESH_IP_THROTTLE_RATE`, `REFRESH_SESSION_THROTTLE_RATE`, `REPORT_EXPORT_MS`, `REPORT_LOCK_MS`, `REPORT_READ_MS`, `REPORT_SLOTS`, `SECURE_HSTS_SECONDS`, `SELLER_OFFBOARDING_RETURN_HOLD_DAYS`, `SETTLEMENTS_ALLOW_MOCK_SUCCESS`, `SETTLEMENTS_ALLOW_SIGNED_MOCK_EVENTS`, `SETTLEMENTS_CAPTURE_BRIDGE_SECRET`, `SETTLEMENTS_DEMO_ENABLED`, `SETTLEMENTS_LEDGER_ENABLED`, `SETTLEMENTS_PAYOUT_BRIDGE_SECRET`, `SETTLEMENTS_PAYOUT_HOLD_DAYS`, `SETTLEMENTS_REFUND_BRIDGE_SECRET`, `SUPPORT_PRIVATE_MEDIA_ROOT`.

## Points to check before production

- For the 2 January candidate verify separate broker, cache and result databases, including any aliases. See [migration and rollback](README.md#redis-and-audit-settings).
- `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS` and `CORS_ALLOWED_ORIGINS` are empty in production until you set them. Without allowed hosts Django refuses every request. Without origins no browser page can use the API.
- Keep a protected copy of `MFA_FERNET_KEY`. Without it no privileged account can use its authenticator.
- Set `AUTH_TRUSTED_PROXY_NETWORKS` only to the address of your own gateway. A wider range lets clients choose the address that the limits count.
