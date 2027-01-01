# MallByte Production Deployment Runbook

These manual commands run from `backend/` with the reviewed source release. Set backend `FRONTEND_URL` explicitly and match [ports, origins and Redis assignments](../../docs/ports-and-environments.md). Supply the frontend separately or follow [managed bootstrap](../../docs/server-bootstrap.md). For an authorized digest-based rollout use the [release hook](../../docs/deployment.md) and skip local builds. Pause incompatible writers before [schema changes](../../docs/architecture/CURRENT.md#identity-and-request-ordering). Verify one Beat instance, run `python manage.py verify_platform_runtime schedules` in the deployed web container and separately check worker delivery and fresh snapshots.

This is a deployment **scaffold**, not a completed deployment. Do not expose it publicly before the security and disaster-recovery checklist is complete.

The [operations overview](../../docs/operations/README.md) lists all procedures, settings and checks in one place. Several open pull requests extend this runbook. The [register](../../docs/PR_INTEGRATION_REGISTER.md) shows which of them need an operational step.

## Prerequisites

- A trusted HTTPS reverse proxy terminating TLS and forwarding only expected headers.
- Managed PostgreSQL with strong credentials and tested backups.
- Use authenticated TLS Redis for production. Review the [bootstrap requirements](../../docs/server-bootstrap.md) for all three endpoints.
- A secure secret store for `SECRET_KEY`, database/Redis/SMTP credentials and API keys.
- Appropriate DNS, firewall, monitoring and operational ownership.

## Configuration

1. Copy `.env.production.example` to `.env.production` on the deployment host.
2. Replace all placeholders with real noncommitted secrets.
3. Set `ALLOWED_HOSTS` to the API hostnames and retain `127.0.0.1` for the container's HTTP liveness probe. Set `CSRF_TRUSTED_ORIGINS` and `CORS_ALLOWED_ORIGINS` to the exact HTTPS origins in use.
4. Keep the API listener private. Send public API traffic through the trusted proxy to the gateway on loopback 8080 by default.
5. Persist `/app/media`, `/app/private_media`, `/app/static`; expose public media/static via an authenticated or trusted web layer as applicable. NEVER expose private_support_media directly.
6. Set up the separate Celery worker and beat using the production image and the same environment, with only one beat scheduler.

## PostgreSQL compilation policy

Django opens PostgreSQL connections with `DB_JIT=off` by default. The report plans in [PERF-01](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/FINDINGS_REGISTER.md#perf-01) spent much of their time compiling expressions. The [connection setting](../config/settings/database.py) applies to API processes, management commands, Celery workers and Beat. It preserves libpq startup options and appends the chosen JIT policy. Production still configures TLS, connection lifetime and health checks independently.

Set the same value in the service environment for every Django process. Root Compose also accepts it in the root environment file. Use `on` for an explicit comparison. Use `default` to remove the override and restore normal libpq, role and server behavior, including any inherited `PGOPTIONS`. Other values fail at startup. Recreate affected processes after a change so persistent connections pick up the setting. No server restart or migration is needed. Verify from a fresh process in both the API and worker environments.

```sh
python manage.py shell -c 'from django.db import connection
with connection.cursor() as cursor:
    cursor.execute("SHOW jit")
    print(cursor.fetchone()[0])'
```

A future read-only BI connection should start with the same explicit policy and validate it with representative reporting queries. An independent client would need to supply its own connection option. No reporting role or server-wide default is provisioned here.

### PERF-01 verification on 25 December 2026

Compared `4cd0cfdc` with the connection change using the [audit probes](https://github.com/sinamoghtaderfar/mallbyte/tree/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/scripts/benchmark) on an isolated copy of the synthetic data after the audit. The copy held 100,340 orders on L and 11,803 on M. The host was an i5-6300U with two physical cores and nearly full swap. The PostgreSQL 16 container had 1.5 GiB and the API probe shared CPUs 0–2 with it. These are in-process Django request timings over TLS to PostgreSQL, without the gateway or Gunicorn timeout.

| Admin request on L | Server default on | Application off |
| --- | ---: | ---: |
| Monthly platform dashboard | 50.765 s | 2.899 s |
| Monthly financial cash flow | 47.383 s | 3.107 s |
| Reconciliation | 95.233 s | 15.823 s |

Run the named `api_probe.py` cases sequentially, with identical actors and data. For this comparison Django's clock was fixed at 17:00 UTC on 25 December for both runs. The dashboard median after one warm-up covers four samples from 2.697 to 3.992 s. Cash flow covers two from 3.043 to 3.172 s. The remaining slow timings are single observations. On L, `pg_stat_statements` counted 7,091 compiled functions before and zero after. Over 11 warm requests each, product detail moved from 36.68 to 37.93 ms, seller directory from 89.04 to 76.49 ms and support summary from 55.77 to 32.42 ms. The product detail ranges overlapped. These timings do not establish production capacity.

SHA-256 of the response bytes matched before and after for all three L reports. On M the same checks also covered settlement alerts and the all-time payments CSV. No response fields were excluded. Reconciliation remains slow and needs separate planning.

The production and development connections and a Celery loader process reported JIT off. A fresh production connection with `DB_JIT=default` recovered the server value of on, retaining TLS and an independent application name. With the change overlaid on [PR #36 at 2f2776c4](https://github.com/sinamoghtaderfar/mallbyte/commit/2f2776c4ff61f47a80eac6f28de98f7af2ceeb6b), the monthly large-seller dashboard returned 200 on its separate 100,000-order copy with zero JIT functions. The three timed samples after warm-up took 29.97–32.97 s. This exceeds the browser timeout. The remaining seller and refund workload belongs to a separate phase.

## Preflight checks

```sh
docker compose --env-file .env.production -f compose.production.yaml config --quiet
docker compose --env-file .env.production -f compose.production.yaml build web celery_worker celery_beat
docker compose --env-file .env.production -f compose.production.yaml run --rm web python manage.py check --deploy
# Migrates, installs Beat schedules (observability, report dispatcher, media) and collects static files under a deployment lock.
docker compose --env-file .env.production -f compose.production.yaml run --rm web python manage.py initialize_platform --remote
docker compose --env-file .env.production -f compose.production.yaml up -d --no-build web celery_worker celery_beat gateway
docker compose --env-file .env.production -f compose.production.yaml ps
```

`check --deploy` may surface further issues. Resolve all warnings; do not bypass production checks.

## Health checks

GET `/healthz/` is an intentionally minimal unauthenticated liveness endpoint. It does NOT attest to database/Redis availability; use authenticated monitoring and operational dependency checks separately.

### Gateway upstream recovery (PERF-09)

The gateway uses [nginx upstream DNS resolution](https://nginx.org/en/docs/http/ngx_http_upstream_module.html#resolve)
(open source 1.27.3 or later). The Compose network supplies
[Docker DNS](https://docs.docker.com/engine/network/#dns-services) at
`127.0.0.11`. The shared upstream resolves the IPv4 address of `web` with
a one-second DNS validity interval. This interval does not guarantee a
one-second interruption. The gateway never retries an upstream request.

Validate with `nginx -t` in the gateway image. Apply the gateway configuration
once through the normal approved release. Routine replacements of `web`
then need no gateway reload. After a replacement, verify the web container
is healthy and poll `/healthz/` through the trusted proxy for up to ten
seconds. Verify `/gateway-healthz` separately. If only the latter works,
pause the rollout and compare the current web address with `getent hosts web`
inside the gateway. Check Docker DNS, the upstream logs and the loaded
configuration. Never automatically replay a failed purchase or payment.
Rolling back to the original static configuration requires reloading the
gateway after any change of the web address.

Run `bash deploy/nginx/check-upstream-recovery.sh` from `backend/` to repeat
the CI check with two disposable HTTP fixtures. It reserves a different
address for the replacement while the first address is still occupied.

### Replacement measurements on 25 December 2026

On the isolated [audit stack](https://github.com/sinamoghtaderfar/mallbyte/tree/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/scripts/benchmark)
with synthetic S, the original gateway still returned 502 after Django
answered 200 directly at its new address. The gateway process probe stayed
green. The CI fixture failed its ten-second deadline on the old configuration.

With nginx 1.30.6, alternate two fixed IPv4 addresses for `web` on the test
network. Run `docker compose up -d --wait --no-deps --force-recreate web`
in that project ten times without the stack startup wrapper, which reloads
nginx. Keep the gateway container and its start time unchanged. Probe the
new address directly and both endpoints through the benchmark edge every
200 ms when responsive. The proxied API probe waits up to six seconds per
request. Group responses by request start. These windows overlap.

| Observation across ten replacements | Result |
| --- | --- |
| From command start to Compose reporting healthy | 239 HTTP 200, 54 HTTP 502, 10 client timeouts |
| After first direct API success, including the post-health window | 302 of 302 HTTP 200 through the gateway |
| Ten checks per replacement after Compose reported healthy | 100 of 100 HTTP 200 |
| Gateway process checks across the windows | 759 of 759 HTTP 200 |

Recovery from first observed direct success to a successful proxied response
took 0.010–0.402 s (median 0.154 s). The sampling interval limits precision.
From first failed probe to restored service, the observed interruption was
7.283–10.699 s (median 8.760 s). In all ten cases the proxy recovered before
Compose reported healthy. A single API instance still interrupts traffic
during replacement.

### Response compression at the gateway (PERF-14)

The gateway enables gzip under `/api` for JSON and CSV. [nginx also includes
HTML](https://nginx.org/en/docs/http/ngx_http_gzip_module.html#gzip_types), including an API
response rendered as HTML. The client must accept gzip and the response status must be 200, 403
or 404. A known `Content-Length` below 1,000 bytes prevents compression. This size check cannot
exclude small responses with no declared length.

The more specific `/api/auth` prefix disables gzip for every content type. These responses can
hold tokens, codes and personal data whose values could be exposed through compressed lengths.
This exclusion applies to the path. Other authenticated responses, including orders and report
exports, can be compressed. The gateway leaves images and already encoded responses alone.
It does not enable gzip for `/admin/`, static files or public media.

The repository does not contain the outer HTTPS proxy, so check on the real host whether that proxy
or a CDN already compresses. Run the same request before and after the release:

```sh
curl -s -o /dev/null -D - -H 'Accept-Encoding: gzip' https://<api host>/api/products/products/ | grep -iE 'content-encoding|vary|via'
curl -s -o /dev/null -D - -H 'Accept-Encoding: gzip' https://<api host>/api/auth/profile/ | grep -i content-encoding
```

Use a populated catalog so the first response is eligible for gzip. Expect one
`content-encoding` header for the catalog and none for the profile. A small or unauthorized
profile response alone cannot confirm the exclusion. Verify the outer proxy separately with a
large synthetic authentication response in staging. Keep compression disabled there for
`/api/auth/` as well.

Run `bash deploy/nginx/check-response-compression.sh` from `backend/` to repeat the CI check. To roll
back, restore the previous gateway file, validate it with `nginx -t` and reload the gateway. There is
no stored state.

### Compression measurements on 26 December 2026

On the isolated [audit stack](https://github.com/sinamoghtaderfar/mallbyte/tree/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/scripts/benchmark)
with nginx 1.30.6, synthetic L and the application revision `4cd0cfdc`. Every decompressed body was
identical to the uncompressed one.

| Answer | Before | After |
| --- | --- | --- |
| 20 products | 11,972 bytes | 950 bytes |
| 100 products | 59,666 bytes | 2,847 bytes |
| Category tree | 23,263 bytes | 2,573 bytes |
| Orders CSV of November | 1,678,843 bytes | 162,125 bytes |
| Catalog CSV | 8,008,746 bytes | 1,084,830 bytes |
| Seller list under `/api/auth/` | 18,775 bytes | 18,775 bytes |

Gateway CPU time per answer, replayed 60 to 1,500 times from a static fixture: 0.26 to 0.58 ms for 20
products and 6.6 to 13.8 ms for the orders CSV. Private memory of the gateway with 32 readers of that
CSV at once rose from 5 to 14 MiB. The default gzip level 1 is used: level 6 saves another 6 to 26
percent of the bytes and takes 1.1 to 2.1 times the CPU time.

On a simulated phone network (150 ms, 1.6 Mbit/s) with synthetic S, ten requests each, the median time
of one answer fell from 216 to 169 ms for 20 products, from 441 to 192 ms for 100 products and from
276 to 171 ms for the category tree. Whole pages gained less than the spread between their runs.

## Release policy

- Do not run this in production with `DEBUG=True` or insecure placeholder credentials.
- Deploy only green CI commits and make database changes backward-compatible.
- Test full checkout, seller operations, permissions and support attachments in staging.
- Verify the recovery procedure with a real backup restore and rehearse rollback.
- Set alerts for elevated 5xx, worker failures, expired TLS certificates and storage usage.
- Before launch, complete the separate MFA and security review for privileged accounts.

## Synchronous report protection

Only the decorated GET handlers for analytics, reconciliation, balances,
statements, settlement alerts and the catalog export use these PostgreSQL
limits. Set positive integer environment values on the web service and restart
workers to change them. No change to connection JIT, DNS resolution, upstream
retries or worker counts is needed.

Payout eligibility and settlement readiness read the same ledger evidence as
the statements and reports, so they use the same limits: 503 `report_timeout`
after the read deadline and 503 `report_busy` without a free slot. A confirmed
payout runs this check inside its own write and has no report deadline.

| Setting | Default | Scope |
| --- | ---: | --- |
| REPORT_READ_MS | 12000 | Interactive report generation, below the 15 s API client |
| REPORT_EXPORT_MS | 45000 | Synchronous CSV and catalog XLSX generation, below 60 s settlement downloads |
| REPORT_LOCK_MS | 2000 | Each lock wait within the remaining SQL budget |
| REPORT_SLOTS | 1 | Reports that run at the same time in one database, 1 or 2 |

Keep lock ≤ read < 15000 ms, read ≤ export < 55000 ms. Gunicorn's 60 s
worker timeout and the gateway's 65 s upstream read timeout remain backstops.
Use an export-aware client for CSV and the scheduled report path for long
analytics exports. The existing Celery hard limit (1800 s) is independent.
Checkout, captures, refunds, payouts, scheduling and other writes retain their
existing transaction and retry rules. No automatic replay is introduced.

Purchases and public pages come before reports. One report at a time leaves two
of the three web workers of the production image, and one of the two in
`compose.staging.yaml`, to them. A second slot needs at least three workers and
costs purchases time even then, because each report also keeps a processor of
the database busy. Measured on 29 December 2026 with large synthetic data on two
cores: 95 % of the purchases beside reports were complete within 0.6 to 1.4 s
with one slot and within 1.6 to 3.1 s with two.

After authentication and permissions a report takes two transaction advisory
locks without queuing: one for the account, so that one account cannot take both
slots where there are two, and a slot. Without them the answer is HTTP 503 with
code `report_busy` and `Retry-After: 5`, and the web worker is free again at
once. Only the list of seller balances needs no slot: it is one short page
beside the reconciliation.

PostgreSQL cancellation, lock timeout or exhaustion of the shared handler
budget returns HTTP 503 with code `report_timeout`, without `Retry-After`: the
same report would probably be too slow again. Both answers include a localized
detail. Discard failed results. Request a shorter period or retry the read
later. Keep export deadlines above expected workloads and below infrastructure
limits. The expensive refund evidence and payment export paths still need
PERF-02 and PERF-03 after #36. A slow report may now fail visibly.

The web client sends the reports of a tab one after another. It never repeats a
refused report by itself: the page shows the detail and a button. Release the
frontend and the backend together. A tab that was open before the release still
sends its reports at once and shows the refusal until somebody reloads it. A
long export can hold the slot for `REPORT_EXPORT_MS`. Other reports are refused
in that time and purchases are not. Leaving a page does not end a report that
already runs. Its deadline does.

Before each Django SQL execution, transaction-local timeouts shrink to the
remaining budget, preserving stricter existing limits. While the rows of a file
are read they shrink again about once per second, because the database driver
fetches rows without a Django execution. Errors unwind the atomic block before
a response is created. Success restores previous values. Slots release when the
enclosing transaction ends, also after a failure or a lost database session.
Monitor report 503s, worker saturation and pg_stat_activity. Many `report_busy`
answers mean that reports are too slow, not that more slots are needed. Roll
back the web change as a unit if needed.

CSV rows are read 1,000 at a time and staged, so memory does not grow with the
file. The payments export is the exception until PERF-03. The Excel version of
the catalog works the same way and holds only the compressed workbook in memory.
HTTP 200 is sent only after the last row, with the length of the file: a failed
export is an error answer, and a download that breaks off is shorter than
announced. Staged files spill past 1 MiB to the temporary directory of the web
container and end with the response. A scheduled report is staged in the
temporary directory of the Celery worker before it is stored. In both containers
keep room for one file per process: a slot ends with the transaction, but a file
stays until the client has it. While a worker reads the rows of a scheduled
report, PostgreSQL keeps the result of the query in its own temporary files:
31 MiB for 100,000 orders and 262 MiB for 150,000 reviews of the benchmark data.

Seller analytics checks the same read deadline while consuming allocation,
refund and fallback rows. A named PostgreSQL cursor can issue several FETCH
commands without another Django execute call. Each row checks expiry and
refreshes the remaining SQL limits when about a second has elapsed. A slow
fetch can still consume the remaining budget. A timeout returns 503 without
partial figures. Watch seller report timeouts separately from successful
requests. Reverting the seller callback restores the old per-fetch exposure
without changing data, queries, roles or ownership rules.

For XLSX the web worker checks the same budget after each row and before
compressing the workbook. Expiry closes the query and discards the worksheet.
Compression already in progress cannot be interrupted. A final check after
compression rejects a late response. The budget starts inside the handler.
Queueing, authentication, Python CPU between checks, rendering and delivery
have no end-to-end timer here. A disconnect does not reliably cancel WSGI work.
Admission control limits
concurrent heavy computation, but cannot reserve a worker during authentication
or guarantee a storefront latency bound.

The seller statement CSV reads its rows inside the handler, because a single
unsupported row withholds the whole file. It checks the export budget at every
row and shortens the limit of the next fetch, as other exports do. On expiry the
query and the private file are closed and the answer is `report_timeout`, never
a shorter statement.

## Production runtime hardening

- Docker liveness probes on `/healthz/` are intentionally exempt from HTTP-to-HTTPS redirects; all other routes remain HTTPS-only.
- PostgreSQL requires TLS by default (`DB_SSLMODE=require`); prefer `verify-full` with your provider's CA file and hostname validation. Do not use `disable` or `prefer` in production.
- Django's static root is `/app/static`. The separate **internal, loopback-only** Nginx gateway listens at `127.0.0.1:8080` and mounts **only** public media and collected static files read-only; private support attachments are never mounted into the gateway.
- The operator's public TLS reverse proxy should forward HTTPS requests to port 8080 (not to the Django development port), must overwrite `X-Forwarded-Proto=https`, and must restrict the origin to trusted traffic. Never forward client-controlled proxy headers unchanged.
- Both `/healthz/` (Django app) and `/gateway-healthz` (gateway process) are intentionally non-sensitive *liveness* responses. Neither checks PostgreSQL/Redis readiness.
- Public media is available under `/media/`; static assets under `/static/`. In production, remember `python manage.py collectstatic --noinput` with the shared static volume mounted before deploying. The web/gateway share named volumes within their own Compose project.
- Private attachments must always be served via authenticated Django API endpoints, never via `/media/` or a public static mount.
- Protect public upload types and size limits separately; the gateway denies direct requests under `/private_media/`.

**Do not deploy a new gateway if the existing reverse-proxy routing is not updated at the same time.** Existing loopback port 8000 is retained for application debugging; production traffic should use the internal gateway at 8080 via TLS termination.
