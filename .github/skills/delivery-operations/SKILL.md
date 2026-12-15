---
name: delivery-operations
description: Validates Mallbyte Docker, CI/CD, deployment, backup and operations changes. Use when editing Compose, Dockerfiles, Actions, environments, gateways, recovery scripts or release procedures.
---

# Delivery and operations

The supported local stack is root `compose.yaml`; `backend/Makefile` targets the older backend-only stack. The manual release workflow is `.github/workflows/deploy.yml`. Production deployment requires explicit owner authorization; do not deploy.

## Workflow

1. Read the exact workflow `run:` steps or operator runbook and verify every flag, path, environment variable and port against the current source.
2. Keep app/data network separation, loopback-only dev port publishing, non-root production containers, TLS hardening, one Beat instance and isolated test services.
3. Changes to component workflows must preserve `.github/workflows/pr-ci-gate.yml` dependencies and its expected count. Keep actions pinned and permissions minimal.
4. Treat `down -v`, restore and host changes as destructive; require disposable data and explicit preconditions. Never run production workflows or touch hosts without authorization.
5. State whether checks validate source/configuration, disposable runtime, or a real deployment; do not infer deployment status from a build.

## Validation

From repository root, use `docker compose config --quiet`. From `backend/`, use `sh -n docker/entrypoint.sh` and `python -B -m unittest discover -s ../scripts -p test_mallbyte_server.py` where applicable (these are the static-quality workflow commands). Follow exact disposable-stack procedures in `docs/linux-verification.md`. Check deployment run history before making release-status claims.

## References

`docs/ci-gate.md`, `docs/deployment.md`, `docs/server-bootstrap.md`, `docs/linux-verification.md`, `backend/docs/STAGING_AND_RECOVERY.md`, and the owning workflow under `.github/workflows/`.
