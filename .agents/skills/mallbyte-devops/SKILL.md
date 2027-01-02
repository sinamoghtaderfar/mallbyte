---
name: mallbyte-devops
description: "Use when configuring or troubleshooting Mallbyte Compose topology, images, environment origins, Celery scheduling, GitHub Actions, dependency audits, backups or observability wiring. Use release-validation for a candidate readiness decision."
---

# Mallbyte Platform Engineering

Identify the intended environment and Compose files before interpreting service names or ports. Inspect [root development Compose](../../../compose.yaml), [backend Compose](../../../backend/compose.yaml) and the [bootstrap guide](../../../docs/server-bootstrap.md) only as applicable. Never print expanded secrets or run initialization as a diagnostic.

1. For root development distinguish browser `localhost:3000` and `localhost:8000` defaults from container `http://web:8000`. Map `FRONTEND_PORT` and `API_PORT`, then verify `FRONTEND_URL` for mail links, `SITE_URL` for site origin, public build input `NEXT_PUBLIC_API_BASE_URL` and server-side `INTERNAL_API_BASE_URL`. Rebuild public bundles after changing their API origin. Check CORS, cookies and proxy trust. Pair the [remote overlay](../../../deploy/compose.remote.yaml) with [staging](../../../backend/compose.staging.yaml) or [production](../../../backend/compose.production.yaml). The base files publish the gateway on loopback 8080 and API on 8000 by default.
2. Follow [initialization](../../../backend/apps/observability/management/commands/initialize_platform.py) through the deployment lock, migrations, observability setup, analytics dispatcher and media policy. Keep the [Beat singleton](../../../backend/apps/observability/beat_scheduler.py) lock separate. Preserve existing observability intervals and enabled flags. Analytics setup enables its minute dispatcher. Check stable task names and installer ownership. Financial audits remain opt-in.
3. For CI, trace `workflow_call`, minimum permissions, required jobs and [gate dependencies](../../../.github/workflows/pr-ci-gate.yml). The gate has no path filter. Adding or removing a job changes its `needs` list and the expected count together. Pin actions to a full commit. Keep PR checks separate from publication and secret-bearing deployment.
4. The [dependency audit](../../../.github/workflows/dependency-security.yml) checks the locked Python runtime packages on pull requests and weekly. Fix a finding with a reviewed upgrade, or hold. Never ignore an advisory, relax the audit or remove the job. The same workflow audits the committed npm lockfile twice, for the runtime packages and for the complete tree.
5. Read [backup and recovery](../../../backend/docs/STAGING_AND_RECOVERY.md) before touching storage or the scripts in `backend/ops/`. A checksum proves a readable file. Only a rehearsed restore on disposable staging proves recovery.

## Evidence

From the repository root with a prepared local environment, validate without starting containers. Run the bootstrap tests on the supported Linux toolchain.

```sh
docker compose config --quiet
docker compose config --services
python -B -m unittest discover -s scripts -p test_mallbyte_server.py
```

From isolated `backend/` test platform setup when schedules change.

```sh
python manage.py test apps.observability.tests_hardening.test_platform_boot apps.observability.tests_hardening.test_schedule_registry --noinput
```

Provide the actual topology, the exact commit and the checks run. A valid configuration leaves runtime delivery unproven. Do not restart services, install units, remove volumes or dispatch workflows without separate approval.
