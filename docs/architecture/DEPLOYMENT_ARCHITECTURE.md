# Deployment architecture

Runtime topology and delivery as specified in the repository at baseline `9f5f2cf`. The production workflow and host scripts exist but have **never been executed** (`.github/workflows/deploy.yml` had 0 runs at audit time; check with `gh api repos/sinamoghtaderfar/mallbyte/actions/workflows/deploy.yml/runs`). Operator procedures are authoritative in [docs/deployment.md](../deployment.md) and [docs/server-bootstrap.md](../server-bootstrap.md); this document describes the shape and failure behaviour.

## Production topology (specified)

<!-- diagram: deployment-production.mmd -->
```mermaid
%% Deployment topology: production as specified in the repository (implemented files,
%% never executed: deploy.yml has 0 runs at baseline). Host-side pieces are operator-supplied.
flowchart TB
    subgraph gh["GitHub"]
        wf["deploy.yml<br/>workflow_dispatch on main"]
        ghcr[("GHCR<br/>backend and frontend images by digest")]
        env["production environment<br/>required reviewers"]
    end
    subgraph host["Single Linux host (operator-provisioned)"]
        hook["restricted SSH release command<br/>operator-supplied"]
        tls["TLS reverse proxy<br/>operator-supplied"]
        subgraph compose["Docker Compose: backend/compose.production.yaml + deploy/compose.remote.yaml"]
            fe["frontend :3000<br/>Next.js standalone"]
            gwy["gateway :8080<br/>nginx"]
            web["web :8000<br/>Gunicorn 3 workers"]
            wk["celery_worker"]
            bt["celery_beat x1"]
            vol[("volumes: public_media,<br/>private_support_media, staticfiles")]
        end
        timer["observability host_runner<br/>systemd user timer"]
    end
    pg[("Managed PostgreSQL<br/>TLS required")]
    rd[("Managed Redis")]
    smtp["SMTP relay"]

    wf --> env --> ghcr
    wf -->|"SSH: deploy sha digests"| hook
    hook -->|"pull digests, initialize_platform --remote, roll out"| compose
    tls -->|"storefront"| fe
    tls -->|"API"| gwy
    gwy --> web
    fe -->|"INTERNAL_API_BASE_URL"| tls
    web --> pg
    web --> rd
    wk --> pg
    wk --> rd
    bt --> pg
    bt --> rd
    web --> vol
    wk --> vol
    gwy --> vol
    web --> smtp
    wk --> smtp
    timer -->|"restart worker or beat"| compose
```

_Source: [diagrams/deployment-production.mmd](diagrams/deployment-production.mmd)_

| Element | Specification | Evidence |
| --- | --- | --- |
| Host | One Linux host running Docker Compose; images pulled by digest; rebuild disabled | `deploy/compose.remote.yaml`, `scripts/mallbyte-server.py` |
| API | Gunicorn, 3 workers, 60 s timeout, non-root user | `backend/Dockerfile.production:25-28` |
| Gateway | Nginx on 127.0.0.1:8080; serves static and public media, returns 404 for private prefixes, 15 MB upload limit | `backend/deploy/nginx/mallbyte-api.conf` |
| Frontend | Next.js standalone on 127.0.0.1:3000, `cap_drop: ALL`, `no-new-privileges`, tmpfs `/tmp` | `deploy/compose.remote.yaml` |
| Worker and Beat | Same backend image; Beat must not be scaled | `backend/compose.production.yaml` |
| Data services | External managed PostgreSQL with TLS (`DB_SSLMODE` require or stricter) and Redis | `backend/config/settings/production.py` |
| Storage | Named volumes `public_media`, `private_support_media`, `staticfiles` on the host | `backend/compose.production.yaml` |
| Migrations | `initialize_platform --remote` under an advisory lock during rollout | `scripts/mallbyte-server.py:310` |
| Ingress and TLS | Operator-supplied reverse proxy in front of ports 3000 and 8080 | [docs/deployment.md](../deployment.md) |

## Local topology

<!-- diagram: deployment-local.mmd -->
```mermaid
%% Deployment topology: local development stack, root compose.yaml (implemented).
flowchart LR
    dev["Developer browser"]
    subgraph appnet["network: app"]
        fe["frontend<br/>next dev, 127.0.0.1:3000"]
    end
    subgraph both["networks: app + data"]
        web["web<br/>runserver, 127.0.0.1:8000"]
    end
    subgraph datanet["network: data"]
        mig["migrate<br/>initialize_platform, one-shot"]
        wk["celery_worker<br/>concurrency 2"]
        bt["celery_beat"]
        db[("db<br/>postgres:16-alpine")]
        rd[("redis<br/>redis:7-alpine")]
    end
    dev --> fe
    dev --> web
    fe -->|"http://web:8000"| web
    mig --> db
    web --> db
    web --> rd
    wk --> db
    wk --> rd
    bt --> db
    bt --> rd
```

_Source: [diagrams/deployment-local.mmd](diagrams/deployment-local.mmd)_

The root `compose.yaml` is the supported development path: two networks, only loopback ports, a one-shot `migrate` service running `initialize_platform`, Django `runserver`, Celery worker with concurrency 2, and Next.js `dev`. `backend/compose*.yaml` and `backend/Makefile` drive an older backend-only stack (see `.claude/skills/mallbyte-devops/SKILL.md`).

## Delivery pipeline

| Stage | Implementation |
| --- | --- |
| Pull request | `pr-ci-gate.yml` calls 11 reusable workflows; the final gate job fails on any failed, cancelled or skipped dependency ([docs/ci-gate.md](../ci-gate.md)) |
| Release | `.github/workflows/deploy.yml`: `workflow_dispatch` on `main`, reruns all checks, builds both images, publishes to GHCR, requires the protected `production` environment, calls the restricted SSH hook with commit and digests, probes `/auth` and `/healthz/` |
| Concurrency | Release runs are serialised by a workflow `concurrency` group |
| Rollback | Reapply previous digests through the host hook; data recovery for incompatible migrations is a separate rehearsed plan ([backend/docs/STAGING_AND_RECOVERY.md](../../backend/docs/STAGING_AND_RECOVERY.md)) |

## Service communication

| From | To | Mode | Timeout or limit |
| --- | --- | --- | --- |
| Browser | Next.js, API gateway | HTTPS | Browser default |
| Next.js server | API | HTTP fetch, `cache: "no-store"` | 3 s for product metadata, 12 s for CMS pages (`frontend/src/app/[locale]/products/[id]/page.tsx:23`, `frontend/src/app/[locale]/pages/[slug]/page.tsx:19`) |
| Django | PostgreSQL | psycopg2, `CONN_MAX_AGE` 60 s with health checks in production | `backend/config/settings/production.py` |
| Django | Redis cache | django-redis, 5 s connect and socket timeouts | `backend/config/settings/cache.py` |
| Django, worker | Redis broker | Celery publish | Celery defaults |
| Worker | LLM provider | `urlopen`, 30 s timeout | `backend/apps/observability/ai_diagnosis.py:168` |
| Django | SMTP | Django mail backend inside the request | Backend default |
| Gateway adapter | Django | Signed POST | 300 s or less signature skew (constant in `gateway_bridge.py`) |

## Failure propagation

| Failure | Effect | Containment in code |
| --- | --- | --- |
| PostgreSQL unavailable | All API requests fail; Beat loses its advisory lock and stops (`RuntimeError` on tick) | Liveness `/healthz/` does not write to the database, so containers are not restarted in a loop (`backend/config/views.py`) |
| Redis unavailable | Throttled endpoints, cached metrics, email verification and task publishing fail; publishes registered with `robust=True` are logged and skipped | `backend/apps/accounts/security_mail.py:25`, `backend/apps/mediaopt/apps.py:32-35` |
| Worker down | Reservations are not expired; reports, media jobs and notices queue up; checkout and capture still work because capture rechecks `reservation_expires_at` | `backend/apps/payments/models.py:203-204` |
| Beat down or duplicated | Down: periodic work stops. A second Beat cannot start while the first holds the lock | `backend/apps/observability/beat_scheduler.py` |
| SMTP slow or down | OTP request and email-verification requests block for the SMTP duration and then fail with an error response; email verification runs inside the Bearer request transaction | `backend/apps/accounts/otp_delivery.py:125-137`, `backend/apps/accounts/views.py:729-756` |
| Gateway adapter absent (production-readiness limitation) | No payment can be captured in production until a real provider integration exists; development mock capture is unaffected | ARCH-001 |

## Observability architecture

- Application-level telemetry is stored in PostgreSQL (`RequestLog`, `ErrorLog`, `AuditLog`, `CeleryTaskLog`, `SystemHealthSnapshot`) and exposed under `/api/observability/`. There is no external metrics, tracing or log shipping integration in the repository; Gunicorn writes access and error logs to stdout.
- Runbooks: [backend/docs/observability/](../../backend/docs/observability/). Runtime self-check: `python manage.py verify_platform_runtime`.

## Scalability boundaries (structural, not measured)

No load or capacity measurements were taken in this audit; the repository's load-test assets (`backend/ops/loadtest/`, [backend/docs/LOAD_AND_LAUNCH.md](../../backend/docs/LOAD_AND_LAUNCH.md)) were not executed. Structural limits visible in configuration:

- Horizontal API scaling beyond one host needs shared media storage, because media lives in host-local named volumes.
- Beat is a deliberate singleton.
- Each Bearer request holds a transaction and a lock on the caller's user row until the response is built (ARCH-004).
- Each request inserts a `RequestLog` row into the primary database (ARCH-009).
