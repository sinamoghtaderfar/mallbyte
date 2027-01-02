# Ports and environments

Use the origin seen by the browser for redirects and cookies. A published host port and a container listener are independent. Check the effective mapping with `docker compose ps` from the correct checkout and project.

| Context | Browser / host | Internal destination | Configuration |
| --- | --- | --- | --- |
| [Root development](../compose.yaml) | `localhost:3000` and `localhost:8000` on loopback | Next.js 3000, Django 8000, server fetches to `http://web:8000` | Root ignored `.env` sets `FRONTEND_PORT` and `API_PORT`. Source, messages and public assets are mounted. |
| Root data network | No published database or broker ports | `db:5432`, `redis:6379` | PostgreSQL 16, Redis 7. Broker DB 0, cache DB 1, results DB 2. Migration job, web, worker and Beat reach the data network. |
| [Backend-only Compose](../backend/compose.yaml) with [development overlay](../backend/compose.dev.yaml) | API 8000, PostgreSQL 5433 to 5432, optional Mailpit UI 8025 | SMTP to `mailpit:1025` when configured | Use the backend Makefile and private `.env.docker`. Avoid port conflicts with root Compose. |
| Standalone `npm run dev` | Usually `http://localhost:3000` | Local Next.js server | With its implicit default, Next.js can retry a busy port on a higher number. Set `PORT` in the process environment or pass `npm run dev -- --port 3001` for a fixed choice. |
| [Default Playwright](../frontend/playwright.config.ts) | `http://127.0.0.1:3000` | Explicit `--hostname 127.0.0.1 --port` | `PLAYWRIGHT_PORT` overrides the port. Local reuse is enabled outside CI. Mock target is `http://localhost:8000`. Use a free port and a separate checkout when another Next dev server owns the build directory. |
| [Standalone staging frontend](../frontend/compose.staging.yaml) | Loopback 3000 | Next.js 3000 | Set the public API origin at build and public site URL for runtime. |
| [Managed remote overlay](../deploy/compose.remote.yaml) and backend staging or production | Public HTTPS through the host proxy | Loopback defaults `FRONTEND_PORT=3000`, `GATEWAY_PORT=8080`, `API_PORT=8000` to container ports 3000, 8080, 8000 respectively | Send API and public media traffic to the gateway. It reaches Gunicorn on 8000. External PostgreSQL and Redis use provider addresses. The 2 January candidate examples use broker DB 0, cache DB 1 and results DB 2. |

## If you see 3001

The configured default is **3000**. The earlier 3001 observation has no confirmed cause. A direct development server retry, an explicit port, a host override or forwarded port can all produce different observations. Compare startup logs, the selected Compose project, forwarding rules and the port owner before drawing conclusions. Compose and the Playwright command use explicit mappings or ports.

For a root Compose override, set `FRONTEND_PORT=3001` in the private root environment, rerun the documented Compose start and forward that same host port. This changes the published frontend, backend `FRONTEND_URL`, allowed browser origin and runtime `SITE_URL`. Container ports stay fixed. Changing `API_PORT` in root Compose updates the browser API origin. A standalone Next.js retry does **not** make these matching changes.

## Origins and verification

- `NEXT_PUBLIC_API_BASE_URL` is the public Django origin without an extra `/api`. A production bundle needs rebuilding when this changes. `INTERNAL_API_BASE_URL` is a server-side override for fetches. Browser clients cannot resolve Compose service names.
- Set backend `FRONTEND_URL` to the environment's public storefront origin for email links and product QR images. The base default is `http://localhost:3000`. Set `SITE_URL` separately for canonical links and the sitemap. Only the remote overlay substitutes `FRONTEND_URL` when `SITE_URL` is empty. The standalone site helper falls back to localhost and `PORT` or 3000.
- Use matching schemes, hostnames and ports in `CORS_ALLOWED_ORIGINS` for credentialed browser requests. Use the actual trusted HTTPS origins in production `CSRF_TRUSTED_ORIGINS` and API hostnames in `ALLOWED_HOSTS`. CORS and Django CSRF checks serve different purposes. Keep cookie settings appropriate to the deployment. Mixing localhost with 127.0.0.1 can change cookie behavior.
- For staging use separate storefront and API origins, data stores, storage, secrets and SMTP. The production examples require TLS Redis. A Redis database number alone does not isolate a destructive test from a shared instance.

## Windows and Linux

Run the [Linux guide](linux-verification.md) in a Linux checkout using WSL2 or VS Code Remote SSH. Forward both ports privately and preserve their numbers. For standalone frontend work in PowerShell, use Node 22 and run from `frontend/`. Copy `.env.example` to a new private `.env.local` only if needed. Do not overwrite an existing environment.

```powershell
npm.cmd ci
npm.cmd run dev
```

Check the actual listener from another PowerShell window with `Get-NetTCPConnection -LocalPort 3000,3001 -State Listen`. Visit the printed origin with `/en/auth` and verify the corresponding API's `/healthz/`. Use the separate [browser setup](../frontend/docs/PLAYWRIGHT_E2E.md) for mocked tests. The production systemd runner requires Linux.
