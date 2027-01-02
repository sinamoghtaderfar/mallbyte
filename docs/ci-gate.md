# Pull request CI gate

Every pull request targeting `main` runs all eleven existing reusable verification workflows. The final job, **Mallbyte CI Gate**, succeeds only if every dependency reports success; failure, cancellation and skipped jobs fail closed. There are no path filters on the gate, so documentation-only changes receive the same check. This deliberately trades extra CI time for predictable branch protection.

The component workflows retain their existing push, manual, scheduled and reusable triggers; the standalone pull-request triggers are replaced by the central gate to avoid duplicate runs. The production release workflow remains unchanged and cannot be triggered by this gate. No deployment secrets are passed to the reusable workflows.

## Dependency security

The reusable `dependency-security.yml` workflow checks Python runtime requirements with `pip check` and strict `pip-audit`. Two independent Node 22 jobs audit the committed frontend lockfile. Run both from `frontend/` to reproduce the checks.

```sh
npm audit --package-lock-only --omit=dev --audit-level=low
npm audit --package-lock-only --include=dev --audit-level=low
```

The first report covers the runtime dependency tree. The second includes development tools as well. Compare the affected package paths across both reports to identify development-only findings. The standalone image may also contain traced files or bundled modules, so check the built artifact when assessing exposure.

Both audits fail on any finding rated low or higher and propagate npm errors, including registry failures. Each report runs even if the other fails. Any failed audit fails the existing `dependency-security` dependency of **Mallbyte CI Gate**. The frontend quality job still runs `npm ci` to validate lockfile consistency.

## Enable branch protection

1. Open a PR targeting main and confirm that all eleven reusable workflows and the final gate succeed on its latest commit.
2. Merge the CI gate PR after manual review.
3. In Settings > Rules > Rulesets > Protect Main Branch, enable **Require status checks to pass**. Select the exact emitted **Mallbyte CI Gate** check from GitHub Actions (not the individual path-filtered jobs). Require branches to be up to date before merging for strict protection.
4. Verify on a new PR. Do not enable the check before the workflow is available on main and GitHub recognizes its check name.

Existing PRs may need to update their branch or receive a new commit before the gate is emitted. Check all existing PRs before enabling the required status. The ruleset should target only the default branch; no bypass is necessary for a solo maintainer with zero required reviews.

**State on 1 January 2027.** The ruleset Protect Main Branch is active. It forbids deletion and force pushes, and it requires a pull request with resolved conversations. Step 3 is still open: the ruleset contains no required status check, so GitHub allows a merge after a failed gate. Until this changes, check the gate by hand before every merge. The [pull request register](PR_INTEGRATION_REGISTER.md) shows the last result of every open pull request.

## Troubleshooting

Inspect failed reusable jobs in the PR Actions run. The final gate prints each dependency result and never treats skipped or cancelled jobs as success. Fix the cause and rerun failed jobs or push a new commit. A superseded run is cancelled by the concurrency policy. Keep the gate dependency list and expected job count synchronized when adding or removing verification workflows.

This workflow validates pull requests only. It creates disposable integration data, including the `ci-integration` CMS page for localized SSR checks. It does not deploy or seed a persistent environment. Existing main-branch push and release verification workflows remain available.

## Verification on 2 January 2027

Read-only inspection of [Protect Main Branch](https://github.com/sinamoghtaderfar/mallbyte/rules/28203588) supersedes the 1 January note. The active default-branch ruleset forbids force pushes and deletion. It requires a pull request, resolved conversations, the exact GitHub Actions check **Mallbyte CI Gate** (integration 15368) and a branch up to date with main. The bypass actor list is empty. The minimum approval count is zero. No requested status-check setting is missing. To verify after any future drift, open Settings → Rules → Rulesets → Protect Main Branch, check the default branch target and strict required check from step 3 above, verify that no bypass actors are listed and inspect the latest PR run. A failed gate always stops integration.
