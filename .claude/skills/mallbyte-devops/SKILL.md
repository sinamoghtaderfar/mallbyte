---
name: mallbyte-devops
description: Mallbyte build, run and delivery infrastructure. Use when changing Dockerfiles, compose files, GitHub Actions workflows, the CI gate, dependency audit jobs, environment variables, the local Linux development stack, server bootstrap, Nginx gateway, backups, Celery scheduling, observability runbooks or the production release workflow. Use mallbyte-release-validation to judge whether a candidate is ready.
---

# Mallbyte DevOps

Scope: platform configuration. A readiness decision about one candidate belongs to `mallbyte-release-validation`, and dependency advisories to `mallbyte-security`.

## Local stack (root, the supported development path)

- `python3 scripts/init-dev-env.py` writes a private root `.env` once (`SECRET_KEY`, `DB_PASSWORD`); keep it across restarts. Template: `.env.example`.
- `docker compose up -d --build --wait --wait-timeout 300`, then `docker compose ps --all` (the `migrate` service must exit 0).
- Services in `compose.yaml`: `migrate`, `db` (PostgreSQL 16), `redis` (7), `web` (Django), `celery_worker`, `celery_beat`, `frontend` (built from `frontend/Dockerfile.production` target `development`). Two networks: app (frontend, web) and data (migrate, web, worker, beat, db, redis). Only `127.0.0.1:${FRONTEND_PORT:-3000}` and `127.0.0.1:${API_PORT:-8000}` are published.
- Source under `frontend/src`, `frontend/messages`, `frontend/public`, `backend/apps`, `backend/config` is mounted; rebuild after dependency or Dockerfile changes; `docker compose restart celery_worker celery_beat` after task changes. Run exactly one Beat.
- `backend/Makefile` targets drive the older backend-only stack (`backend/compose.yaml` + `compose.dev.yaml`), not the root project.
- Several Compose projects can run on this host. Check `docker compose ls` first, use your own `COMPOSE_PROJECT_NAME` and ports, and act only on the project you started.

For host and internal URLs see `docs/ports-and-environments.md`. The release smoke check follows `/auth` in English and requires the localized redirect header plus a final 200. Check API liveness separately.

## Images

`backend/Dockerfile` (development, Python 3.13-slim), `backend/Dockerfile.production` (Gunicorn), `frontend/Dockerfile.production` (Node 22 Alpine, standalone, non-root). `NEXT_PUBLIC_API_BASE_URL` is a required build argument and is visible to browsers; one image per API origin.

## CI (`.github/workflows/`)

- `pr-ci-gate.yml` calls the reusable verification workflows on every PR to `main`; the final **Mallbyte CI Gate** job fails closed on any failed, cancelled or skipped dependency (`docs/ci-gate.md`). Adding or removing a workflow requires updating the gate's `needs` list and its expected count; read both from the file rather than from docs.
- Component workflows are the other files in `.github/workflows/` (`ls .github/workflows`); read a workflow's `run:` steps for its exact commands. `monorepo-ci.yml` is the full-stack integration check and `dependency-security.yml` audits the Python runtime packages and the npm lockfile.
- The npm audit runs twice on the committed lockfile, for the runtime packages and for the complete tree. Both must be clean.
- Conventions to keep: third-party actions pinned to a full commit SHA with a version comment, `persist-credentials: false` on checkout, `permissions: contents: read` unless a job needs more, the Node and Python versions already used by the other workflows, no secrets passed to reusable verification workflows.
- Evidence belongs to one commit. Read a run's `headSha` and compare it with the branch head before you quote its result.

## Delivery

- `deploy.yml` is `workflow_dispatch` only, restricted to `main`, reruns all checks, and publishes to GHCR and deploys only when `authorize_deployment` is checked and the protected `production` environment approves. Before stating release status, check its run history (`gh api repos/sinamoghtaderfar/mallbyte/actions/workflows/deploy.yml/runs?per_page=5` or the Actions tab). Operator prerequisites are in `docs/deployment.md` and `docs/migration-report.md` ("Release gates").
- Host side: `docs/server-bootstrap.md`, `scripts/mallbyte-server.py`, `deploy/compose.remote.yaml`, `deploy/systemd/`, gateway config in `backend/deploy/nginx/`.
- Staging: `backend/compose.staging.yaml`, `frontend/compose.staging.yaml` and `backend/docs/STAGING_AND_RECOVERY.md`.

## Backup and recovery

- `backend/ops/postgres-backup.sh` refuses mismatched client versions and non-staging names without an explicit variable. It writes the dump and a checksum. Media, private attachments, Redis and the MFA encryption key need their own backups.
- `backend/ops/postgres-restore-staging.sh` is destructive and staging-only. A recovery claim needs a recorded drill with the restored counts and the measured recovery time.
- Rollback needs an image that can run against the migrated schema. Check this before release, not during an incident.

## Observability and scheduling

- `apps/observability` plus runbooks in `backend/docs/observability/`. Periodic jobs are registered in `apps/observability/schedules.py`; financial audits are opt-in through `install_financial_audit_schedule`.
- `python manage.py verify_platform_runtime schedules` checks schedule records. The `dependencies`, `worker`, `media` and `snapshot` probes are separate, and the `worker` and `media` probes enqueue real tasks.

## Mandatory checks for infrastructure changes

```sh
docker compose config --quiet                       # root compose renders
sh -n backend/docker/entrypoint.sh                  # shell syntax
python -B -m unittest discover -s scripts -p test_mallbyte_server.py
```

Then run the component workflow's own commands locally where possible and state which ones could not run (for example no Docker available). `docker compose config` without `--quiet` prints resolved secrets; do not paste it.

## Common failure patterns

- Publishing database or Redis ports on non-loopback interfaces.
- Two Beat schedulers in one project, duplicating scheduled jobs.
- Treating `docker compose down -v` as harmless: it deletes database, Redis and media volumes.
- A new workflow that is not wired into `pr-ci-gate.yml`, or a path filter that skips a needed check.
- Floating action tags (`@v4`) or `pull_request_target` with untrusted checkout.
- Reading a green build as a deployment, or an old green run as evidence for a new commit.

## Prohibited

- Running `deploy.yml`, pushing images or touching production hosts without explicit owner approval.
- Weakening container hardening (non-root user, dropped capabilities, `no-new-privileges`) or TLS settings.
- Removing, skipping or making optional a security or verification job so that a pull request can merge.
- Removing volumes, containers or worktrees you did not create.
