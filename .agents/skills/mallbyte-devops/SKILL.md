---
name: mallbyte-devops
description: "Configure or troubleshoot Mallbyte Compose topology, images, environment origins, Celery scheduling or GitHub Actions wiring. Use release-validation for a candidate readiness decision."
---

# Mallbyte Platform Engineering

Identify the intended environment and Compose files before interpreting service names or ports. Inspect [root development Compose](../../../compose.yaml), [backend Compose](../../../backend/compose.yaml) and the [bootstrap guide](../../../docs/server-bootstrap.md) only as applicable. Never print expanded secrets or run initialization as a diagnostic.

1. For root development distinguish browser `localhost:3000` and `localhost:8000` defaults from container `http://web:8000`. Map `FRONTEND_PORT` and `API_PORT`, then verify `FRONTEND_URL` for mail links, `SITE_URL` for site origin, public build input `NEXT_PUBLIC_API_BASE_URL` and server-side `INTERNAL_API_BASE_URL`. Rebuild public bundles after changing their API origin. Check CORS, cookies and proxy trust. Pair the [remote overlay](../../../deploy/compose.remote.yaml) with [staging](../../../backend/compose.staging.yaml) or [production](../../../backend/compose.production.yaml). The base files publish the gateway on loopback 8080 and API on 8000 by default.
2. Follow [initialization](../../../backend/apps/observability/management/commands/initialize_platform.py) through the deployment lock, migrations, observability setup, analytics dispatcher and media policy. Keep the [Beat singleton](../../../backend/apps/observability/beat_scheduler.py) lock separate. Preserve existing observability intervals and enabled flags. Analytics setup enables its minute dispatcher. Check stable task names and installer ownership. Financial audits remain opt-in.
3. For CI, trace changed paths, `workflow_call`, minimum permissions, required jobs and [gate dependencies](../../../.github/workflows/pr-ci-gate.yml). Keep PR checks separate from publication and secret-bearing deployment. Check image build inputs and runtime listeners independently.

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

Provide the actual topology and the checks run. A valid configuration leaves runtime delivery unproven. Do not restart services, install units, remove volumes or dispatch workflows without separate approval.
