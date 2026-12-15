---
name: mallbyte-release-validation
description: "Assess a specific Mallbyte release candidate, CI evidence, smoke criteria and rollback readiness. Read-only decision support. Use devops to edit platform configuration."
---

# Mallbyte Release Readiness

Record the candidate SHA, target, time and evidence sources. Keep the assessment passive. Never dispatch a workflow, publish an image, deploy, run a live probe, restore a backup or change protection settings as part of this check.

1. Compare candidate identity to the checked-out revision. Inspect the [PR gate](../../../.github/workflows/pr-ci-gate.yml) and [deployment workflow](../../../.github/workflows/deploy.yml) separately. Require evidence for each applicable check on the right revision. The PR gate requires all eleven dependencies to succeed. Skips, cancellation or another SHA cannot establish success.
2. Check manual dispatch, main branch condition, explicit deployment input, release job dependencies, production environment and image references. Confirm operator approval evidence where required. A workflow file cannot prove remote protection settings or a successful run.
3. Check migration order, drained writers, compatible rollback image, secret continuity, backup provenance and a disposable recovery rehearsal. See [recovery instructions](../../../backend/docs/STAGING_AND_RECOVERY.md). Verify available checksum sidecars alongside the matching dump. A checksum alone cannot prove restoration.
4. Separate pre-release criteria from observed post-release results. The release smoke follows `/auth` with English preference, looks for `/en/auth` in redirect headers and requires final 200. API `/healthz/` requires direct 200 and JSON `status` equal to `ok`. Check worker delivery, Beat freshness and private storage evidence separately.

## Evidence

From the repository root inspect local identity and scope.

```sh
git rev-parse HEAD
git --no-optional-locks status --short --branch
git diff --check
```

In a disposable Linux verification copy, `python -B scripts/test_deployment_and_backup_portability.py` checks workflow text and synthetic checksum relocation. Check skips for missing Bash or sha256sum. This is offline evidence only.

Return go, hold or unknown for the requested stage. Give per-check revision, evidence, missing proof, blockers and rollback owner. An assessment never authorizes release.
