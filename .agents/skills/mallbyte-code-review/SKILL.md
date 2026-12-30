---
name: mallbyte-code-review
description: "Use when reviewing a specific Mallbyte diff, branch or pull request for introduced regressions and missing tests. Use debugging for an isolated symptom. Review stays read-only unless fixes are explicitly requested."
---

# Mallbyte Change Review

Establish the requested base, the exact head SHA and whether staged, unstaged or new files are in scope. Work from the checkout without switching branches. At the root, start with these read-only commands.

```sh
git --no-optional-locks status --short --branch
git diff --stat
git diff --cached --stat
git diff --check
git diff --cached --check
```

For committed changes compare the agreed base to head using the merge base. For example, use `git diff origin/main...HEAD` only when that local reference matches the agreed target. For a pull request, use `gh pr view <number> --json headRefOid,baseRefName` and `gh pr diff <number>`. Inspect untracked files separately. Do not fetch, stage or rewrite history as part of review.

1. Read the full changed path and its callers. Compare behavior before and after the patch. Separate pre-existing issues from regressions and intended changes. A check that already fails on the base is not a finding against the patch, but it still blocks the merge.
2. Trace one realistic actor through endpoint, permission, scoped queryset, serializer, transaction and side effects. Check other entry points and actual mitigations. For money, check decimals, currency, stored snapshots, replay and missing evidence. For migrations, check existing rows, locks and rollback. For UI changes include localized navigation, refresh races, keyboard access and Persian layout. For platform changes check the [PR gate](../../../docs/ci-gate.md).
3. Challenge each candidate with a counterexample. Examples include a filtered object lookup that prevents a cross-seller read, or a [mapped error](../../../backend/apps/common/api_errors.py) that already forces rollback. Check whether a test reaches the disputed branch.
4. Select focused verification from the [test guide](../../../docs/engineering/CODEX_SKILLS_GUIDE.md#validation-environments). Under read-only constraints use available evidence or report checks as proposed. Never run a test that writes into a protected checkout.

Lead with findings ordered by impact. Give file and line, trigger, consequence, confidence and a minimal correction or test. Separate blocking findings from suggestions. Identify assumptions and coverage gaps. If nothing actionable remains, say so and list residual risks.

A follow-up review checks the corrections and what they touch. Do not reopen accepted points or start another round without a new material finding.
