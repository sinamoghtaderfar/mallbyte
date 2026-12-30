---
name: mallbyte-code-review
description: Evidence-based review procedure for Mallbyte changes. Use when asked to review a diff, branch, patch or pull request, assess regression risk, or check a change before handover. Use mallbyte-debugging for a single symptom without a diff and mallbyte-release-validation for a release decision.
---

# Mallbyte code review

Review the change, not the whole repository. A review is read-only unless the owner also asked for fixes. Load the domain skill for each area the diff touches and apply its mandatory rules; this skill adds only the review procedure.

| The diff touches | Load |
| --- | --- |
| Views, services, tasks | `mallbyte-backend` |
| Paths, payloads, status codes, schema | `mallbyte-api-engineering` |
| Models, migrations, locks, cache | `mallbyte-database` |
| Stock, orders, payments, returns, settlements | `mallbyte-business-logic` |
| Metrics, exports, reports | `mallbyte-business-intelligence` |
| Permissions, identity, uploads, dependencies | `mallbyte-security` |
| Screens, state, messages | `mallbyte-frontend`, `mallbyte-ui-ux` |
| Workflows, images, Compose | `mallbyte-devops` |
| Guides, records, skills | `mallbyte-documentation` |

## Procedure

1. **Scope.** Fix the base and head SHA. List changed files (`git diff --stat <base>...<head>` or the patch). Classify each: backend, frontend, migration, workflow, docs. Flag anything under `business-intelligence/` or unrelated to the stated goal.
2. **Intent.** State in one sentence what the change claims to do. Every later finding is relative to that claim.
3. **Correctness.** Trace each changed code path from entry point (URL route, page, task, command) to persistence. Check boundary values, empty and error states, time windows and timezone handling, and money arithmetic.
4. **Security.** For each new or changed endpoint, task or screen: who can call it, what object scope applies, what happens for anonymous, wrong owner, other seller, missing permission and non-MFA privileged users.
5. **Data integrity.** Migrations present and reversible where safe; constraints match the invariant; concurrent writes locked in the documented order; side effects after commit; financial and status history appended, never rewritten.
6. **Contract.** API path, payload, status codes and error codes match the frontend caller, OpenAPI and every locale in `frontend/src/i18n/locales.ts`.
7. **Performance.** New queries per row, missing pagination or indexes on new filters, unbounded exports.
8. **Tests.** A regression test exists for each fix and fails without it; denied paths covered; no weakened or skipped assertions, raised timeouts or added retries.
9. **Docs.** User-visible behavior, commands or environment variables changed without a matching doc update; proposed work described as merged.

## Evidence rules

- Every finding cites `path:line` and the concrete input or sequence that breaks. No finding without a reproducible argument.
- Run the narrowest relevant checks (see `mallbyte-testing`) and quote their actual result. Mark anything inferred but not executed as "not verified".
- Quote CI only for the reviewed head SHA. A failure that also exists on the base is pre-existing: name it, and do not attribute it to the change or excuse it.
- Separate **blocking** (incorrect behavior, security, data loss, failing checks) from **non-blocking** (maintainability, naming, style). Do not pad with style remarks that ruff, ESLint or Prettier already enforce.
- Confirm a suspected bug against the current code before reporting; drop findings that the surrounding code already handles.
- A follow-up review checks the fixes and the code they touched. Raise something new only when it is blocking.

## Output format

```text
Verdict: approve | request changes | needs information
Head: <sha>   Blocking: <n>   Non-blocking: <n>   Checks run: <commands and results>
1. [blocking] path:line: problem. Trigger: ... Impact: ... Fix: ...
```

## Prohibited

Approving without reading the changed code; recommending a merge while a required check fails; reporting unverified tool output as fact; posting review comments to GitHub unless the owner asked; publishing exploit steps for an unpatched weakness in this public repository.
