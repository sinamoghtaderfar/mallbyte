# Operations

Verified on 1 January 2027 against `main` ([`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13)) and the [candidate](../PROJECT_STATUS.md#revisions) ([`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55)). This page shows how the parts run together and which runbook to follow. The runbooks hold the steps.

**In short**

- **No production deployment has ever run.** The production files and the release workflow are checked in CI only. Backup and restore were also rehearsed by hand with synthetic data. The GitHub environment `production` does not exist yet.
- Local development needs Docker and three commands. PostgreSQL and Redis are never reachable from outside the host.
- One scheduler (Celery Beat) per database. A PostgreSQL lock enforces it.
- Backups cover the database only. Media files, Redis and the key `MFA_FERNET_KEY` need their own copies.
- The known [operational risks](../DOCUMENTATION_SYNC_REPORT.md#operational-risks) are listed with the certainty of each statement.

## Stacks

| Stack | Files | Services | Reachable at |
| --- | --- | --- | --- |
| **Root development**, the normal choice | [`compose.yaml`](../../compose.yaml) | `db`, `redis`, `migrate` (runs once), `web`, `celery_worker`, `celery_beat`, `frontend` | `localhost:3000` and `localhost:8000`, loopback only |
| Backend alone | [`backend/compose.yaml`](../../backend/compose.yaml), [`backend/compose.dev.yaml`](../../backend/compose.dev.yaml) | `web`, `db`, `redis`, worker, Beat, optional Mailpit | See [ports](../ports-and-environments.md) |
| Staging | [`backend/compose.staging.yaml`](../../backend/compose.staging.yaml) and [`deploy/compose.remote.yaml`](../../deploy/compose.remote.yaml) | `web`, `celery_worker`, `celery_beat`, `gateway`, `frontend` | Loopback, behind the host's own HTTPS proxy |
| Production | [`backend/compose.production.yaml`](../../backend/compose.production.yaml) and [`deploy/compose.remote.yaml`](../../deploy/compose.remote.yaml) | The same as staging | The same |

Staging and production expect PostgreSQL, Redis, mail, DNS, certificates and the HTTPS proxy from the operator. The repository does not create them.

```mermaid
flowchart LR
    browser["Browser"] -->|HTTPS| proxy["HTTPS proxy of the host<br/>(not in the repository)"]
    proxy -->|"storefront"| front["Next.js :3000"]
    proxy -->|"API, /media, /static"| gateway["Nginx gateway :8080"]
    gateway --> web["Gunicorn and Django :8000"]
    front -->|"server-side reads"| web
    web --> pg[("PostgreSQL 16")]
    web --> redis[("Redis 7")]
    beat["Celery Beat, one instance"] --> pg
    beat --> redis
    worker["Celery worker"] --> redis
    worker --> pg
    gateway -. "read only" .-> public["Public media and static files"]
    web --> public
    web --> private["Private files"]
    worker --> public
```

## Versions

| Part | Version | Where it is set |
| --- | --- | --- |
| Python | 3.13 | [`backend/Dockerfile`](../../backend/Dockerfile), [`backend/Dockerfile.production`](../../backend/Dockerfile.production) |
| Node.js | 22 | [`frontend/Dockerfile.production`](../../frontend/Dockerfile.production) and the workflows |
| PostgreSQL | 16 | Compose files. Backup tools must have the same major version |
| Redis | 7 | Compose files |
| Nginx | Candidate pin `nginx:1.30.9-alpine` by OCI index digest | Production and staging Compose. With [#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47) it must be 1.27.3 or later |
| Python and npm packages | Pinned | [`backend/requirements/`](../../backend/requirements/), [`frontend/package-lock.json`](../../frontend/package-lock.json). Gunicorn and Celery are limited to a range only |
| Host tools for `mallbyte-server.py` | Docker Compose 2.24 or later, Python 3.10 or later, systemd | [Server bootstrap](../server-bootstrap.md) |

## Local development

```sh
python3 scripts/init-dev-env.py                      # writes a private .env once
docker compose up -d --build --wait --wait-timeout 300
docker compose ps --all                              # migrate must show exit code 0
```

| Task | Command |
| --- | --- |
| Follow the API log. E-mail codes appear here | `docker compose logs -f web` |
| Load changed job code | `docker compose restart celery_worker celery_beat` |
| Create an administrator | `docker compose exec web python manage.py createsuperuser`, then the [onboarding guide](../privileged-role-onboarding.md) |
| Fill a development shop | [Demonstration data](../marketplace-demo.md) |
| Stop and keep all data | `docker compose down` |
| **Stop and delete** the database, Redis and all media | `docker compose down -v` |

Source folders are mounted, so most changes need no rebuild. Rebuild after a change of packages or Dockerfiles. Run tests in a [separate copy](../testing/README.md#commands), never in this stack.

## Configuration by environment

All variables are listed in the [environment reference](ENVIRONMENT.md).

| Topic | Development | Staging and production |
| --- | --- | --- |
| Settings module | `config.settings.base` | `config.settings.production` for both |
| `DEBUG`, mock payment, demonstration gateway | Available | Forced off |
| Django admin | On | Off |
| Web server | `runserver` | Gunicorn, 3 workers, 60 seconds per request |
| Cookies and transport | HTTP allowed | Secure cookies, redirect to HTTPS, HSTS for one year |
| Database transport | Plain, inside the Docker network | TLS required |
| Sign-in limits | Wider | One fifth to one half of the development values |
| E-mail | Written to the log of `web` | SMTP |
| Public picture processing | On in a new `.env` | Off until the operator turns it on |
| Error texts and job results in the database | Stored | Not stored |

Staging uses the production settings on purpose. What differs is the data, the secrets and the addresses.

## Initialization and migrations

`python manage.py initialize_platform` is the only supported way to prepare a database. It takes a deployment lock, applies all migrations and installs missing schedules. Existing schedule settings are kept. With `--remote` it also runs the deployment checks and collects static files. The root stack runs it in the `migrate` service.

Before a migration in staging or production: read the release notes of each change, make a backup, prove that it restores, and keep the old images.

The candidate adds 12 migrations. None of them has run outside test databases.

| Migration | Draft | What an operator must know |
| --- | --- | --- |
| `orders.0006_checkout_seller` | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) | Pause checkout and seller traffic. Apply it **before** the new code, then replace web and worker together. Never reverse it in service: that deletes the recorded sellers. [Steps](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/HISTORICAL_SELLER_OWNERSHIP.md#review-and-rollout) |
| `products.0015_stored_catalog_search` | [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51) | Rewrites three tables and blocks them meanwhile: 21 seconds on 50,000 synthetic products. Plan a maintenance window and free disk space. [Steps](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/CATALOG_QUERIES.md#stored-search-fields-perf-05) |
| `analytics.0005_report_attempts` | [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62) | One small column. It may stay when the code is rolled back |
| Nine migrations that remove duplicate indexes | [#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59) | Run without blocking writes, but outside a transaction. After an interruption look for an invalid index before you repeat the step |

## Deployment

Two paths exist. Both are manual, and both need the owner's approval.

| Path | When | Runbook |
| --- | --- | --- |
| GitHub workflow **Deploy approved production release** | A release from `main` to a prepared host. It repeats all checks, builds both images, records their digests and calls one restricted command over SSH. The operator must write that command, the repository only [specifies](../deployment.md#host-command) it | [Deployment](../deployment.md) |
| `scripts/mallbyte-server.py` with `plan`, `deploy`, `install`, `boot`, `stop` and `uninstall` | A host with a fixed checkout and systemd. `plan` changes nothing | [Server bootstrap](../server-bootstrap.md) |

Before the first release the operator must create the `production` environment with reviewers, prepare the host and its command, provide the external services, and rehearse recovery. The full list is in [runtime prerequisites](../deployment.md#runtime-prerequisites) and [release gates](../migration-report.md#release-gates). The present blockers are in the [project status](../PROJECT_STATUS.md#release-readiness).

Some drafts need more than a merge, for example a joint release of frontend and backend for [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82). They are listed in the [register](../PR_INTEGRATION_REGISTER.md#changes-that-need-more-than-a-merge).

## Health and readiness

| Check | What it proves | What it does not prove |
| --- | --- | --- |
| `GET /healthz/` | Django answers | Database, Redis, worker |
| `GET /gateway-healthz` | Nginx answers | Anything behind it |
| `verify_platform_runtime dependencies` | PostgreSQL and Redis can be used | Worker |
| `verify_platform_runtime worker` | A real job goes through the queue and back | Scheduler |
| `verify_platform_runtime schedules` | Every required schedule exists once | That it is enabled and runs |
| `verify_platform_runtime media` | Picture jobs, storage and worker use the same settings | Old pictures |
| `verify_platform_runtime snapshot --since <time>` | The scheduler produced a healthy snapshot after that time | Anything after it |
| `GET /api/observability/health/` | The latest snapshot, for staff with `view_observability`. 503 before the first one | |
| The storefront page `/auth` with a redirect to `/en/auth` | Next.js and its languages | API |

Run the commands in the web container: `docker compose exec web python manage.py verify_platform_runtime dependencies`.

## Workers and schedules

One worker service reads one queue. The root stack starts it with two processes. The production file sets no number, so Celery starts one process per processor core. A job is stopped after 30 minutes unless it has a shorter limit.

| Job | Interval | Installed by |
| --- | --- | --- |
| Cancel unpaid orders and release their stock | 1 minute, at most 100 orders | Beat settings |
| Send pending security notices again | 5 minutes | Beat settings |
| Start due seller and platform reports | 1 minute | `initialize_platform` |
| Health snapshot | 5 minutes | `initialize_platform` |
| Delete old logs | 24 hours | `initialize_platform` |
| Work off waiting pictures | 1 minute | `initialize_platform`, active only with `MEDIA_OPTIMIZATION_ENABLED` |
| Look for older pictures | 1 minute by default | `initialize_platform`, active only with `MEDIA_AUTO_BACKFILL_ENABLED` |
| Financial audit | Daily at 03:00 UTC by default | By hand: `install_financial_audit_schedule` |
| Continue an interrupted financial audit | 5 minutes | By the same command |

The [registry](../../backend/apps/observability/schedules.py) is the source of this list. A long report can delay the other jobs, because all share one queue ([PERF-13](../performance/STATUS.md#perf-13)).

Staff may ask for a restart of the worker or the scheduler in the operations console. A second administrator must approve it, and a timer on the host carries it out. See [restart runbook](../../backend/docs/observability/RUNBOOK_CELERY_RESTART.md) and [operation recovery](../../backend/docs/observability/RUNBOOK_OPERATION_RECOVERY.md).

## Gateway

**Candidate amendment of 2 January 2027.** Staging, production and gateway tests use Docker Official Images nginx 1.30.9-alpine, index `sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce`. The [upstream advisory list](https://nginx.org/en/security_advisories.html) includes request-body fixes in this release. Review that list and the official registry again before deployment. Renew version and digest together with approval. Run the syntax, replacement and compression tests. Do not rely on an old cached stable tag.

The web service also runs initialization and static collection. Prepare writable media, private and static volumes for UID 1000. Only web needs static write access. Verify public and static read access for gateway UID 101 without granting access to private storage. The application root is read-only. Temporary exports and buffered uploads consume memory in tmpfs. Size the host for concurrent temporary workloads and monitor pressure before rollout. The gateway also needs ephemeral /run and /var/cache/nginx. The stock image warns that its user directive is ignored because the master already runs as the nginx user.

On incompatible hosts stop before rollout and obtain a storage or UID mapping decision. Keep the prior verified secure image and manifests available together. Roll back only to a compatible reviewed pair with functioning DNS recovery. Never change live volume ownership as a diagnostic.

[`mallbyte-api.conf`](../../backend/deploy/nginx/mallbyte-api.conf) serves public media and static files and passes the rest to Django.

| Topic | On `main` | Candidate |
| --- | --- | --- |
| Request body | At most 15 MiB | No change |
| Waiting time for Django | 65 seconds | No change |
| Private folders | 404 | No change |
| Client address | Only from `X-Mallbyte-Client-IP`, which the outer proxy must overwrite | No change |
| Address of the API container | Read once at start. After a new container the gateway answers 502 until it is reloaded | Asked again every second ([#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47)) |
| Compression | None | JSON and CSV, but never sign-in answers ([#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55), [#69](https://github.com/sinamoghtaderfar/mallbyte/pull/69)) |
| Limit for requests per client | None | None |

## Monitoring and logging

- **Metrics and alerts** live inside the application: health snapshots, request log, error log, alerts and incidents, in the operations console. There is no connection to an external monitoring system. If PostgreSQL is down, this view is down too, so an operator needs an external probe as well.
- **Container logs** go to the standard output: Gunicorn access and error log, Celery, Nginx and Next.js. Collecting and rotating them is the task of the host.
- **Request number**: every API answer carries `X-Request-ID`. Use it to find the entry in the request or error log.
- **Warning limits** of the snapshot: processor and memory 90 %, disk 85 %, a request over one second counts as slow, five errors in ten minutes raise an alert.
- **AI diagnosis** is optional and off without a key. It sends filtered data to an external provider, so read the [privacy review](../../backend/docs/observability/RUNBOOK_DIAGNOSIS_QUALITY.md) first.

| Symptom | Runbook |
| --- | --- |
| Jobs do not run | [Celery](../../backend/docs/observability/RUNBOOK_CELERY_RESTART.md) |
| Redis is gone | [Redis](../../backend/docs/observability/RUNBOOK_REDIS.md). The shop keeps selling, but nobody can sign in or renew a session |
| An incident is open | [Incidents](../../backend/docs/observability/RUNBOOK_INCIDENTS.md) |
| A restart request hangs | [Operation recovery](../../backend/docs/observability/RUNBOOK_OPERATION_RECOVERY.md) |
| A financial audit stopped | [Financial audit recovery](../../backend/docs/FINANCIAL_AUDIT_RECOVERY.md) |
| An administrator lost the authenticator | [MFA runbook](../../backend/docs/PRIVILEGED_MFA_RUNBOOK.md) |
| The API answers 503 `report_busy` or `report_timeout` (candidate) | [Report protection](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/PRODUCTION_RUNBOOK.md#synchronous-report-protection) |

## Data retention

| Data | Kept for | How it ends |
| --- | --- | --- |
| Request log, health snapshots, **resolved** errors | 30 days | Daily job, `OBSERVABILITY_LOG_RETENTION_DAYS` |
| Unresolved errors | Without limit | By hand, after they are resolved |
| Audit log | 365 days | Daily job, `OBSERVABILITY_AUDIT_RETENTION_DAYS` |
| Task log | Without limit on `main` | In the candidate 30 days for successful and 90 days for failed jobs, **off by default** ([#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64), [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77)). Turn it on only with the owner's approval, a preview and a proven backup: [runbook](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/observability/RUNBOOK_TASK_LOG_RETENTION.md) |
| Read notifications | Without limit | By hand: `cleanup_notifications --days 30`. No schedule runs it |
| Codes, carts, unread notifications | Without limit | No job exists |
| Orders, payments, returns, ledger, allocations, stock movements | Without limit | Never deleted. Nobody has decided a legal period |
| Accounts | Marked as deleted | The record stays for the financial evidence |

## Backup and restore

| Part | Tool | State |
| --- | --- | --- |
| PostgreSQL backup | [`backend/ops/postgres-backup.sh`](../../backend/ops/postgres-backup.sh) | Checks client versions, tests the archive, sets private rights, writes a checksum. It has no schedule |
| PostgreSQL restore | [`backend/ops/postgres-restore-staging.sh`](../../backend/ops/postgres-restore-staging.sh) | **Deletes the target.** Accepts only a database whose name contains `staging`, a typed confirmation and the statement that all services are stopped |
| Public and private media | Snapshots of the host or provider | Nothing in the repository |
| Redis | Persistence of the provider | Cache can be lost, the job queue needs care. See [server bootstrap](../server-bootstrap.md#4-rollback-backup-and-restore) |
| `MFA_FERNET_KEY` | Secret manager | Without it no privileged account can use its authenticator |

Follow the [backup and restore runbook](../../backend/docs/STAGING_AND_RECOVERY.md#backup). A rehearsal with 100,000 synthetic orders took 27 seconds for the backup, 94 seconds for the restore and 12 seconds for the analysis on a small computer ([record](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/DATABASE_AUDIT.md#consistent-extraction-and-recovery)). A smaller rehearsal, recorded on 4 December 2026, restored a database together with copies of the public and private files, and the checksums were equal ([record](../verification/media-initialization/README.md)). It used eight pictures on one development host, without writes at the same time. Not rehearsed: a backup during writes, a restore from off-site storage, and the loss of a whole host. No target for the acceptable loss of data or the recovery time has been decided.

## Rollback

1. Stop the release at the failed step. The scripts do not continue after an error, and they keep the data.
2. If the database still fits the old code, start the previous image digests again with the same project and volumes.
3. If a migration does not allow that, stop all writers and follow the tested recovery plan. Do not improvise a reverse migration.

| Change | Way back |
| --- | --- |
| Hashed sign-in codes, `accounts.0026` on `main` | Old code cannot read the new table. Use a matched pair of code and schema: [compatibility](../architecture/CURRENT.md#identity-and-request-ordering) |
| `orders.0006` ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) | Roll back the code, keep the column and the trigger |
| `products.0015` ([#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51)) | First the readers, then the migration, in a maintenance window |
| Duplicate indexes ([#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59)) | The reverse migration builds them again without blocking writes: 35 seconds on the large test data |
| Upload limits, task log retention, picture processing | Turn the switch off and recreate `web` and `celery_worker`. Deleted log rows come back only from a backup |
| Gateway ([#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47), [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55), [#69](https://github.com/sinamoghtaderfar/mallbyte/pull/69)) | The old file, then a reload |

## CI and quality gates

Every pull request to `main` runs eleven workflows, and a last job collects them. The list and the time limits are in [testing](../testing/README.md#github-actions); the rules of the gate are in [CI gate](../ci-gate.md).

- A workflow that was cancelled or skipped counts as failed.
- The gate failed on all 73 reviewed heads through #108. The candidate still carries the [Pillow advisory](../security/README.md#dependency-security). Stop integration until all required checks pass..
- On 2 January 2027 the active main rule requires the complete gate and a current branch. Verify again before integration.

## Resources

No minimum has been tested. These are the facts that exist:

| Topic | Value |
| --- | --- |
| Test computer | Two processor cores (Intel i5-6300U), about 15 GiB of memory, everything on one machine |
| Limits in that test | PostgreSQL 1.5 GiB, API 1 GiB with three Gunicorn workers |
| Result there | About 25 mixed requests per second for 25 virtual users on the medium data, with the compiler of PostgreSQL switched off ([#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44)) |
| Limits in the Compose files | None. A single service can take all memory of the host |
| Database connections | One per Gunicorn worker and Celery process, kept for 60 seconds, and one that Beat holds for its lock. Use a direct connection or session pooling for Beat |
| Picture checks | One request with twelve large WebP pictures used 449 MiB. Give the API at least 1.5 GiB for three workers: [measurements](../security/FILE_UPLOADS.md#resources) |

Numbers of a laptop with synthetic data do not predict a production server. See [how to read the figures](../performance/STATUS.md#how-to-read-the-figures).

## Not verified

- The release workflow: written and checked, never run. The command that it calls on the host is not in the repository.
- The boot installation on a real server with a reboot. The deploy and boot commands themselves were rehearsed on a development host ([record](../verification/media-initialization/README.md)).
- Certificates, DNS, firewall, mail to real addresses and the outer proxy.
- A restore outside the two synthetic rehearsals.

## Redis and audit settings

Candidate amendment of 2 January 2027. On standalone Redis use broker database 0, Django cache 1 and Celery results 2. Check [SELECT support](https://redis.io/docs/latest/commands/select/) with the provider. A cluster with database zero only requires distinct compatible endpoints and separate operator approval. Preflight compares normalized hosts, ports and numeric database paths, ignoring credentials. It rejects ambiguous db query overrides. Check DNS aliases, provider routing and database access separately. Numbered databases still share memory, persistence and service failure.

Before any approved cutover, inventory clients and result lifetimes, pause dispatch, drain workers and wait for old results to expire or be consumed. Retain the old store. Do not copy active results, clear cache, flush Redis or move the broker. Keep cache keys for quotas, sessions, rate limits and admission. Apply identical settings to all roles together. Verify queue depth, a synthetic task and its result, login throttling, cache access and one Beat instance before resuming. On failure pause dispatch again and reconcile any work since cutover. Roll back application code with separate stores or use a previously verified isolated endpoint after drain. Never revert to a shared result/cache database. Old results may require an operator-approved reader.

The root Compose file forwards both financial audit settings. Defaults and retry ownership are unchanged. Apply settings consistently across roles during an approved restart. See [audit recovery](../../backend/docs/FINANCIAL_AUDIT_RECOVERY.md).
