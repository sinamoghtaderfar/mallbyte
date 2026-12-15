# MallByte — Controlled Celery Restarts Runbook

Run from `backend/`. The examples use `monorepo` (root Compose development). For a [managed deployment](../../../docs/server-bootstrap.md), match the installed `--environment` and `--project`. Inspect `mallbyte-observability-ops-<project-or-environment>.timer` and its matching `.service`. Use the same Compose project and files for every diagnostic command.

A preview is a shortlist. At claim time the bridge rechecks an active requester and an approver who still has `approve_observability_operations`. The host validates the UUID, target and token format and independently permits only a single running worker or Beat container. The managed runner shares the deployment lock. Check application health separately after a restart.

## Why a separate control plane

The Django web process can request/approve an operation, but **cannot** call Docker, spawn a shell, mount `/var/run/docker.sock` or execute a restart. A separate **host-only** `deploy/observability_ops/host_runner.py` claims already approved requests from the DB, performs a hard-allowlisted Docker Compose restart and sends outcome back. Never put the host runner in a web/Celery entrypoint.

## Initial host setup (after Backend tests and migration)

```bash
# Run from backend/ in the selected checkout.
python3 deploy/observability_ops/host_runner.py --environment monorepo --dry-run
# Only after reviewing runbook and confirming Docker Compose works on the host:
python3 deploy/observability_ops/install_timer.py --environment monorepo --install
systemctl --user status mallbyte-observability-ops-monorepo.timer
systemctl --user list-timers --all | grep mallbyte-observability
```

The `monorepo` target selects the root development Compose project and its private environment file. Use `development` for the backend-only project. Both run from the `backend/` directory. The `systemd --user` timer checks for one approved request per minute. Use a managed account on the trusted Linux Docker host. Docker group membership grants host privileges. For an unattended host, configure the user manager's lifetime under the site's operations policy.

## What can be restarted

- `celery_worker`: only an **already running** service, after different authorized operator requests and admin approves.
- `celery_beat`: same, but first make sure **exactly one Beat** process exists, otherwise tasks may dispatch twice.
- `redis`: blocked by the host runner, including if someone changes a Django setting. Use the Redis-specific runbook, and do not enable one-click Redis restart.
- The runner never starts a missing service and never accepts shell commands/paths/target names from the HTTP request.

## Live execution procedure

1. Diagnose the service: check `/api/observability/health/`, worker/Beat logs, Redis and DB health.
2. Open `/admin/observability`, create a request with a meaningful reason and choose only Worker or Beat.
3. A **different** admin account approves it before its 30-minute expiry. Self-approval is forbidden even for superusers.
4. On the host, the active timer claims it, performs one restart, checks container running state, records `succeeded` or `failed` and audits the action. Status `succeeded` means Docker restart + container running; it **does not prove tasks processed correctly**, so perform follow-up health and queue checks.
5. Check result in the UI, logs, and the new health snapshot. For a failure, investigate and resolve manually; do not repeatedly approve restarts.

## Manual host-only smoke test

```bash
# Run from backend/ in the selected checkout.
python3 deploy/observability_ops/host_runner.py --environment monorepo --dry-run
# Only after a different admin has approved a genuine operation:
python3 deploy/observability_ops/host_runner.py --environment monorepo
```

The real runner processes **one** approved operation per invocation. Do not test live restart on an important task queue without a maintenance window.

## Shut down automation

```bash
systemctl --user disable --now mallbyte-observability-ops-monorepo.timer
# Or remove its managed service/timer files:
python3 deploy/observability_ops/install_timer.py --environment monorepo --uninstall
```

Disabling the timer does **not** revoke approved DB requests; review/cancel outstanding approvals before re-enabling. Approval expiry is enforced at claim.

## Failure handling

- If `approved` remains: check timer status and journal `journalctl --user -u mallbyte-observability-ops-monorepo.service -n 80`; verify web container running and Docker permissions.
- If `failed`: check Compose service health/exit status and preserve task logs, assess whether restart caused in-flight task retries. No automatic retry of host restart.
- If `running` is stuck: the host runner may have died after claim. **Never blindly set it back to approved**; check Docker events/timestamps and audit trail, then reconcile under change control. A finished operation uses a one-time token that is never exposed over HTTP.
- Celery tasks must be idempotent where possible; Worker restart can interrupt tasks or cause redelivery. Verify financial tasks carefully before retrying anything.

## Security boundary

No Docker socket in `web` or `celery_worker`, no unrestricted user-defined Compose args, no direct restarts on GET/POST, no supervisor privilege via Django user roles. This host runner itself has high OS privilege and requires normal host change-management/audit controls.

Select `--environment staging` or `--environment production` explicitly on those hosts. The runner and timer use only that environment’s fixed Compose file; there is no development fallback. Unit names use the managed project when supplied, otherwise the environment. Remove the old `mallbyte-observability-ops.timer` unit before replacing an existing installation.
