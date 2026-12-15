# System context

> Counts, probes and numbered source references belong to the original architecture audit. The [diagram index](diagrams/README.md) identifies current and historical figures. Use [current architecture](CURRENT.md) for the merged behavior at `a9bf7711`.

C4 levels 1 and 2 for Mallbyte as implemented at baseline `9f5f2cf`.

## Level 1: system context

<!-- diagram: c4-1-system-context.mmd -->
```mermaid
%% C4 Level 1: System context (implemented). Flowchart notation.
%% Source of truth: README.md, compose.yaml, backend/config/settings/base.py,
%% backend/apps/settlements/gateway_bridge.py, backend/apps/observability/ai_diagnosis.py
flowchart TB
    customer["Customer<br/>[Person]"]
    seller["Seller<br/>[Person]"]
    staff["Platform staff<br/>[Person]<br/>admins, finance, support, warehouse, CMS, observability roles"]
    operator["Infrastructure operator<br/>[Person]"]

    mallbyte["Mallbyte marketplace<br/>[Software system]<br/>storefront, seller and admin workspaces,<br/>REST API, background jobs"]

    smtp["SMTP relay<br/>[External system]<br/>OTP, verification and security mail"]
    psp["Payment gateway adapter<br/>[External system, not in this repository]<br/>HMAC-signed capture, refund and payout confirmations"]
    llm["LLM provider API<br/>[External system, optional]<br/>incident diagnosis"]
    github["GitHub Actions and GHCR<br/>[External system]<br/>CI gate, images, manual release"]

    customer -->|"HTTPS: browse, cart, checkout, returns, support"| mallbyte
    seller -->|"HTTPS: catalog, stock, fulfilment, statements"| mallbyte
    staff -->|"HTTPS: moderation, finance, operations"| mallbyte
    mallbyte -->|"SMTP"| smtp
    psp -->|"POST /api/settlements/integrations/*"| mallbyte
    mallbyte -->|"HTTPS, enabled with credential, consent and evidence"| llm
    operator -->|"dispatches deploy.yml"| github
    github -->|"image digests over restricted SSH hook"| mallbyte
```

_Source: [diagrams/c4-1-system-context.mmd](diagrams/c4-1-system-context.mmd)_

### Actors

| Actor | How the system identifies them | Evidence |
| --- | --- | --- |
| Customer | Any authenticated user; self-service permissions | `backend/apps/rbac/privileges.py` (`SELF_SERVICE`) |
| Seller | User with an approved `Seller` profile and vendor role | `backend/apps/accounts/models.py` (`Seller`), `backend/apps/rbac/permissions.py` (`IsVendor`) |
| Platform staff | Users holding RBAC roles with `view_all_*` or `manage_*` permissions; privileged roles require TOTP MFA | `backend/apps/rbac/commerce.py`, `backend/apps/rbac/privileges.py` |
| Infrastructure operator | Not a Mallbyte user; dispatches `.github/workflows/deploy.yml` and operates the host | [docs/deployment.md](../deployment.md) |

### External systems

| System | Direction | Contract | Status at baseline |
| --- | --- | --- | --- |
| SMTP relay | Outbound, synchronous in request for OTP and email verification; via `SecurityNotice` retries for security mail | Django mail backend settings (`EMAIL_*`) | Implemented |
| Payment gateway adapter | Inbound HMAC-signed POSTs to `/api/settlements/integrations/{capture,refund,payout}-confirmed/` | `backend/apps/settlements/gateway_bridge.py:40-71` | Endpoint implemented; **no adapter or PSP client exists in this repository yet** and the endpoints answer 503 unless `SETTLEMENTS_LEDGER_ENABLED` is true (ARCH-001, production-readiness limitation) |
| LLM provider | Outbound from a Celery task when an AI key is configured | `backend/apps/observability/ai_diagnosis.py` | Optional |
| GitHub Actions and GHCR | CI gate on pull requests; explicitly authorized manual release publishes images and calls a restricted SSH command | `.github/workflows/pr-ci-gate.yml`, `.github/workflows/deploy.yml` | `.github/workflows/deploy.yml` has never run (0 runs at audit time) |

## Level 2: containers

<!-- diagram: c4-2-containers.mmd -->
```mermaid
%% C4 Level 2: Containers (implemented). Production shape from
%% backend/compose.production.yaml + deploy/compose.remote.yaml; local shape in deployment-local.mmd.
flowchart LR
    browser["Web browser<br/>[Client]"]

    subgraph mallbyte["Mallbyte (one release commit, two images)"]
        direction LR
        next["Next.js app<br/>[Container: Node 22, Next.js 16, React 19]<br/>App Router pages, client features, SSR for public metadata and CMS pages"]
        gateway["API gateway<br/>[Container: Nginx]<br/>static and public media, proxies API"]
        web["Django API<br/>[Container: Gunicorn, Django 5.2, DRF]<br/>18 installed local apps, JWT + MFA auth"]
        worker["Celery worker<br/>[Container: Celery 5]<br/>default queue"]
        beat["Celery Beat<br/>[Container: exactly one]<br/>SingletonDatabaseScheduler"]
        pubmedia[("Public media volume")]
        privmedia[("Private media volume")]
        static[("Static files volume")]
    end

    pg[("PostgreSQL<br/>[External managed in production]<br/>business data, Beat schedules, observability logs")]
    redis[("Redis<br/>[External managed in production]<br/>broker, cache and throttles, task results")]

    browser -->|"HTTPS via operator TLS proxy"| next
    browser -->|"HTTPS JSON, Bearer JWT, refresh cookie"| gateway
    next -->|"server-side fetch: CMS content and public metadata"| gateway
    gateway -->|"HTTP :8000"| web
    gateway --> static
    gateway --> pubmedia
    web --> pg
    web --> redis
    web --> pubmedia
    web --> privmedia
    beat -->|"advisory lock, schedules"| pg
    beat -->|"enqueue"| redis
    worker -->|"consume, results"| redis
    worker --> pg
    worker --> pubmedia
    worker --> privmedia
```

_Source: [diagrams/c4-2-containers.mmd](diagrams/c4-2-containers.mmd)_

| Container | Technology | Responsibility | Scaling note |
| --- | --- | --- | --- |
| Next.js app | Node 22, Next.js 16 standalone, React 19 | Pages for all audiences; server-side fetch for CMS content and public metadata | Stateless; `NEXT_PUBLIC_API_BASE_URL` is compiled into the image |
| API gateway | Nginx (`backend/deploy/nginx/mallbyte-api.conf`) | Serves static and public media, blocks private media prefixes, proxies to Gunicorn | Production only |
| Django API | Gunicorn with 3 workers (`backend/Dockerfile.production:28`), Django 5.2, DRF | All business logic and persistence | Stateless processes, but media volumes are host-local |
| Celery worker | Celery 5 | Report generation, media optimisation, audits, reservation expiry, notices | One default queue |
| Celery Beat | `SingletonDatabaseScheduler` | Dispatches periodic tasks | Exactly one, enforced by a PostgreSQL advisory lock |
| PostgreSQL 16 | External managed service in production, container locally | Business data, schedules, observability logs | Single primary |
| Redis | External managed service in production, Redis 7 locally | Broker (db 0), cache and throttles (db 1), task results (db 2) locally | Single instance |

The existing high-level diagram in [README.md](../../README.md#architecture) shows the local stack and remains accurate; this document adds the production containers and external systems.
