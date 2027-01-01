---
name: mallbyte-release-validation
description: "Use when assessing whether one Mallbyte commit, pull request or release candidate has the CI evidence, migration safety, backups, smoke criteria and rollback it needs. Read-only decision support. Use devops to edit platform configuration."
---

# Mallbyte Release Readiness

Record the candidate SHA, target, time and evidence sources. Keep the assessment passive. Never dispatch or rerun a workflow, publish an image, deploy, run a live probe, restore a backup or change protection settings as part of this check.

1. Compare candidate identity to the checked-out revision. Inspect the [PR gate](../../../.github/workflows/pr-ci-gate.yml) and [deployment workflow](../../../.github/workflows/deploy.yml) separately. Read the required jobs from the gate's `needs` list at the candidate revision, and require `success` for each on the exact SHA. Skips, cancellation or another SHA cannot establish success. A pull request run tests a merge with the base, so a newer `main` makes it older evidence.
2. Treat a failing dependency audit as a blocker. Name the package, advisory and fixed version. Without a fixed version the answer is hold. Never recommend merging past it or weakening the gate. Checks that exist only in an open pull request do not count yet. The [pull request register](../../../docs/PR_INTEGRATION_REGISTER.md) holds dependencies, patches that exist twice and the approved order. It is dated, so confirm heads and CI yourself.
3. Check manual dispatch, main branch condition, explicit deployment input, release job dependencies, production environment and image digests. Confirm operator approval evidence where required. A workflow file cannot prove remote protection settings or a successful run.
4. Check migration order, drained writers, compatible rollback image, secret continuity, backup provenance and a disposable recovery rehearsal. See [recovery instructions](../../../backend/docs/STAGING_AND_RECOVERY.md). Verify available checksum sidecars alongside the matching dump. A checksum alone cannot prove restoration.
5. Separate pre-release criteria from observed post-release results. The release smoke follows `/auth` with English preference, looks for `/en/auth` in redirect headers and requires final 200. API `/healthz/` requires direct 200 and JSON `status` equal to `ok`. Check worker delivery, Beat freshness and private storage evidence separately. Name who watches which signal and what triggers rollback.

## Evidence

From the repository root inspect identity, scope and CI for the exact revision.

```sh
git rev-parse HEAD
git --no-optional-locks status --short --branch
gh pr view <number> --json headRefOid,isDraft,mergeStateStatus
gh run list --commit <sha> --json databaseId,name,status,conclusion
gh run view <run-id> --json headSha,conclusion,jobs
gh run list --workflow deploy.yml --limit 5
```

In a disposable Linux verification copy, `python -B scripts/test_deployment_and_backup_portability.py` checks workflow text and synthetic checksum relocation. Check skips for missing Bash or sha256sum. This is offline evidence only.

Return go, hold or unknown for the requested stage. Give per-check revision, evidence, missing proof, blockers and rollback owner. An assessment never authorizes release.
