---
name: delivery-operations
description: Validates Mallbyte Docker, CI/CD, dependency audits, release readiness, deployment, backup and operations. Use when editing Compose, Dockerfiles, Actions, environments, gateways or recovery scripts, or when judging whether a commit or pull request is ready to merge or release.
---

# Delivery and operations

The supported local stack is root `compose.yaml`; `backend/Makefile` targets the older backend-only stack. The manual release workflow is `.github/workflows/deploy.yml`. Production deployment requires explicit owner authorization; do not deploy.

## Change infrastructure

1. Read the exact workflow `run:` steps or operator runbook and verify every flag, path, environment variable and port against the current source.
2. Keep app/data network separation, loopback-only dev port publishing, non-root production containers, TLS hardening, one Beat instance and isolated test services.
3. Changes to component workflows must preserve `.github/workflows/pr-ci-gate.yml` dependencies and its expected count. Keep actions pinned and permissions minimal.
4. `dependency-security.yml` audits the locked Python runtime packages. Fix a finding with a reviewed upgrade, or hold. Never ignore an advisory or remove the job. The same workflow audits the committed npm lockfile twice, for the runtime packages and for the complete tree.
5. Treat `down -v`, restore and host changes as destructive; require disposable data and explicit preconditions. Never run production workflows or touch hosts without authorization.

## Judge a release candidate

Stay passive and answer go, hold or unknown for one exact SHA.

1. Read `docs/PR_INTEGRATION_REGISTER.md` for dependencies, duplicate patches and the approved order. It is dated, so confirm heads and CI. Read the required jobs from the gate's `needs` list. Each must be `success` in a run whose `headSha` is the candidate. Skipped, cancelled or older runs prove nothing.
2. Check migration order and lock risk, a rollback image that works with the new schema, a recent backup with checksum, and a dated restore rehearsal.
3. Check operator configuration, one Beat, worker compatibility, monitoring and the condition that triggers rollback.
4. Report blockers, missing proof and the rollback owner. Never recommend merging past a failed check. The owner merges and deploys.

State whether a check validates source/configuration, a disposable runtime or a real deployment; do not infer deployment status from a build.

## Validation

From repository root, use `docker compose config --quiet`. From `backend/`, use `sh -n docker/entrypoint.sh` and `python -B -m unittest discover -s ../scripts -p test_mallbyte_server.py` where applicable (these are the static-quality workflow commands). Follow exact disposable-stack procedures in `docs/linux-verification.md`. Read CI evidence with `gh run list --commit <sha>` and `gh run view <run-id> --json headSha,conclusion,jobs`. Check deployment run history before making release-status claims.

## References

`docs/ci-gate.md`, `docs/deployment.md`, `docs/server-bootstrap.md`, `docs/linux-verification.md`, `backend/docs/STAGING_AND_RECOVERY.md`, `backend/docs/observability/`, and the owning workflow under `.github/workflows/`.
