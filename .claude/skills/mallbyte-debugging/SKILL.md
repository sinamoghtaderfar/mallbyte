---
name: mallbyte-debugging
description: Root-cause diagnosis for Mallbyte. Use when something fails and the cause is unknown, such as a failing or slow request, wrong stored state, a missing notification, task, report or observability snapshot, a hydration or session problem, a container that will not start, or a red CI job. Use mallbyte-testing once the cause is known and needs coverage, and mallbyte-performance when the result is correct but too slow.
---

# Mallbyte debugging

Goal: name the cause with evidence, then prove the fix with a test that failed before it. Do not change code until step 4 has an answer.

## 1. Record the symptom

Expected and actual result, exact revision, environment, actor and role, locale, time range, and whether it happens always or sometimes. Quote the first error, not the last one.

## 2. Reproduce it deterministically

- Use an isolated environment and synthetic data (`mallbyte-testing`). Read development or production state only with permission, and never write to it.
- Shrink the case until one input, one actor and one starting state trigger it.
- When it fails only sometimes, find what varies: clock, ordering, cache state, a parallel request, worker timing or port reuse. Run it many times and record the rate.

## 3. Find the first boundary that differs

Walk the path in order and stop at the first difference between a healthy and a failing case.

| Boundary | What to compare | Where |
| --- | --- | --- |
| Route and locale | Prefix, redirect, language header | `frontend/src/i18n/`, `frontend/src/proxy.ts` |
| Client state | Session generation, refresh, stale store | `frontend/src/lib/api/client.ts`, `frontend/src/lib/auth/session-storage.ts` |
| HTTP | Status, body, `X-Request-ID`, CORS and cookie | `backend/apps/observability/middleware.py` |
| Access | Token version, MFA, permission, queryset scope | `mallbyte-security` |
| Transaction | Committed or rolled back, lock wait | `backend/apps/accounts/mfa_authentication.py`, `backend/apps/common/api_errors.py` |
| After commit | Callback ran, message published | `transaction.on_commit` in the owning service |
| Worker | Task registered, claimed, retried, finished | `backend/apps/observability/schedules.py`, worker log |
| Schedule | Row exists, is enabled, one Beat runs | `python manage.py verify_platform_runtime schedules` |
| Stored result | The row, its history and its media file | Owning model |

A 503 with code `report_busy` or `report_timeout` is the report limit in `backend/apps/common/report_deadlines.py`, not an outage. One request ID does not reach the worker. Correlate through time, task name and record ID. The `schedules` probe passes even when a required row is disabled, so check `enabled` yourself. The `worker` and `media` probes enqueue tasks, so leave them out of a passive inspection.

## 4. State one falsifiable cause

Write "X happens because Y" and run the check that would disprove it. Compare with a neighbouring path that works. If the check disproves the cause, return to step 3. After three failed hypotheses, question the assumption they share.

## 5. Fix the cause and prove it

- Add the regression test first and watch it fail for this cause.
- Fix the place where the wrong state begins, not the screen or endpoint that shows it.
- Search for the same pattern elsewhere. Report other occurrences, and fix them only when they are in scope.
- Run the focused test, then the affected suite once.

A restart, a cleared cache, a longer timeout or a retry can hide a symptom. None of them proves a cause or a recovery.

## CI failures

```sh
gh pr checks <number>
gh run view <run-id> --json headSha,conclusion,jobs
gh run view <run-id> --log-failed
```

Confirm that the run belongs to the HEAD you are looking at. Then classify the failure:

| Class | Evidence | Next step |
| --- | --- | --- |
| Caused by the change | Passes on the base, fails on the branch | Fix it |
| Already on `main` | The same job fails on the base for the same reason | Report it with the base run. Do not suppress it |
| Flaky | The same commit gives different results | Find the varying input, report the rate |
| Infrastructure | Registry, network or runner error before the check itself | Rerun once and say so |

A failing dependency audit is a finding about a package, not noise. A cancelled job often follows another failure in the same workflow, so read that one first.

## Safety

- Keep tokens, codes, cookies, personal data and private files out of notes, prompts and logs, even after `backend/apps/observability/sanitization.py` has run.
- The AI diagnosis feature needs its own permission, consent and an enabled provider. Do not send logs to an external service.
- Restarting a worker or running a host action follows `backend/docs/observability/RUNBOOK_OPERATION_RECOVERY.md` and needs approval.

## Result

Return the symptom, the first failing boundary, the cause with its evidence, the ruled-out alternatives, the failing and passing test runs, and the remaining doubt. When the cause stays unknown, say so and name the next most useful check.

## Deeper references

`backend/docs/observability/RUNBOOK_INCIDENTS.md`, `backend/docs/observability/RUNBOOK_CELERY_RESTART.md`, `backend/docs/observability/RUNBOOK_REDIS.md`, `docs/linux-verification.md`.
