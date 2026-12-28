# MallByte Production Deployment Runbook

These manual commands run from `backend/` with the reviewed source release. Set backend `FRONTEND_URL` explicitly and match [ports, origins and Redis assignments](../../docs/ports-and-environments.md). Supply the frontend separately or follow [managed bootstrap](../../docs/server-bootstrap.md). For an authorized digest-based rollout use the [release hook](../../docs/deployment.md) and skip local builds. Pause incompatible writers before [schema changes](../../docs/architecture/CURRENT.md#identity-and-request-ordering). Verify one Beat instance, run `python manage.py verify_platform_runtime schedules` in the deployed web container and separately check worker delivery and fresh snapshots.

This is a deployment **scaffold**, not a completed deployment. Do not expose it publicly before the security and disaster-recovery checklist is complete.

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
