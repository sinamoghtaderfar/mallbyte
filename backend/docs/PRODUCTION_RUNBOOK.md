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
