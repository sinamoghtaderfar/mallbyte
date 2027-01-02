---
name: mallbyte-release-validation
description: Read-only readiness assessment of one Mallbyte release candidate. Use when asked whether a commit, branch or pull request can be merged or released, whether CI passed for an exact SHA, whether migrations, backups, rollback and smoke criteria are covered, or what is still missing before a deployment. Use mallbyte-devops to change workflows, images or environments.
---

# Mallbyte release validation

Output: a decision (**go**, **hold** or **unknown**) for one candidate and one stage, with the evidence behind it. The assessment never authorizes, starts or performs a release. The owner merges and deploys.

## Stay passive

Read Git, GitHub and files. Do not dispatch or rerun a workflow, publish an image, probe a live host, restore a backup, change a setting or mark a pull request ready as part of the assessment.

## 1. Fix the candidate

```sh
git rev-parse <ref>
gh pr view <number> --json number,state,isDraft,headRefOid,baseRefName,mergeable,mergeStateStatus
gh api "repos/sinamoghtaderfar/mallbyte/compare/<sha>...main" --jq '{ahead_by, behind_by}'
```

Record the full SHA, the target stage and the time. `ahead_by` counts the commits on `main` that the candidate does not contain. Every item below refers to this SHA. When a new commit arrives, start again.

## 2. Verify CI for exactly this SHA

```sh
gh run list --commit <sha> --json databaseId,name,event,status,conclusion,headSha
gh run view <run-id> --json headSha,conclusion,jobs --jq '.headSha, (.jobs[] | "\(.conclusion)\t\(.name)")'
```

- `.github/workflows/pr-ci-gate.yml` lists the required jobs under `needs`. Read the list from the file at the candidate SHA and require `success` for each. A skipped, cancelled, neutral or missing job is not a success.
- For a pull request, GitHub tests the merge of the head with the base. When `main` moved after the run, the result describes an older merge.
- A local run, a run on another commit and a green badge are not evidence for this SHA.
- A failing dependency audit is a blocker with a package, an advisory and a fixed version. Never recommend merging past it, ignoring the advisory or changing the gate. When no fixed version exists, the answer is hold.
- Open pull requests that add checks count only after they are merged.
- `docs/PR_INTEGRATION_REGISTER.md` holds the dependencies, the patches that exist twice and the approved order. It is dated, so confirm heads and CI yourself.

## 3. Check what CI cannot prove

| Area | Evidence to ask for |
| --- | --- |
| Schema | Migrations in the candidate, their order, lock risk, and whether the previous image can run on the new schema |
| Rollback | A named earlier image digest, the reversal or forward-fix step for each migration, and data that reversal cannot restore |
| Backup | A recent dump with its checksum, the media archive, and the MFA encryption key kept separately |
| Recovery | A dated restore rehearsal on disposable staging (`backend/docs/STAGING_AND_RECOVERY.md`). A checksum alone proves a readable file |
| Configuration | New or changed variables documented and set by the operator. Ask for confirmation, never for values |
| Schedules and workers | `initialize_platform` planned, one Beat, tasks drained or compatible |
| Observability | Who watches which signal, for how long, and the condition that triggers rollback |
| Approval | Protected `production` environment and its reviewers. A workflow file does not prove the remote setting |

## 4. Know the release path

- `.github/workflows/deploy.yml` runs only by manual dispatch on `main`. It repeats the checks, and publishes and deploys only with `authorize_deployment` and the approval of the `production` environment.
- Images are tagged with the commit and deployed by digest.
- The smoke step requires `/auth` with English preference to redirect to `/en/auth` and end in 200, and the API `/healthz/` to answer 200 with status `ok`. Neither proves worker delivery, mail, private media or a schedule.
- Look up the workflow's run history before you say whether a deployment ever happened:

```sh
gh run list --workflow deploy.yml --limit 5 --json databaseId,headSha,conclusion,createdAt
```

## 5. Decide

| Decision | Condition |
| --- | --- |
| Go | Every required item has evidence for this SHA |
| Hold | An item failed, or a known blocker is open |
| Unknown | Evidence is missing and you cannot obtain it passively |

## Report

```text
Candidate: <sha>   Stage: <merge | staging | production>   Time: <UTC>
Decision: go | hold | unknown
| Check | Revision | Evidence | Result |
Blockers: <item, owner, condition that clears it>
Missing proof: <item, how to obtain it>
Rollback: <image digest, migration plan, responsible person>
Not verified: <list>
```

## Common failure patterns

- "CI is green" quoted from the previous commit.
- A pull request called ready because its own checks passed while the gate failed for a reason that already exists on `main`. The gate still blocks.
- A build or an image push reported as a deployment.
- Post-release checks listed as if they had already run.

## Deeper references

`docs/ci-gate.md`, `docs/deployment.md`, `docs/server-bootstrap.md`, `docs/migration-report.md` (Release gates), `backend/docs/PRODUCTION_RUNBOOK.md`, `backend/docs/LOAD_AND_LAUNCH.md`.
