---
name: mallbyte-debugging
description: "Use when a Mallbyte request, task, page, snapshot, container or CI job fails and the cause is unknown. Use testing for harness-only flakiness and performance for cost measurement."
---

# Mallbyte Diagnostics

Record the symptom, expected result, revision, environment, role, locale and a narrow time range. Start read-only. Reproduce in a disposable environment using synthetic data where possible, and reduce the case until one input and one starting state trigger it.

1. Locate the first divergent boundary. Compare the browser origin and locale route with the API call, response, transaction outcome and deferred work. Use a sanitized `X-Request-ID` from [request logging](../../../backend/apps/observability/middleware.py) when available. Correlate with timestamps and approved task identifiers. Do not assume one ID propagates to workers. A 503 with code `report_busy` or `report_timeout` is the [report limit](../../../backend/apps/common/report_deadlines.py), not an outage.
2. For missing work inspect the commit callback, publication, broker, registration, claim, retry and final record. The [registry](../../../backend/apps/observability/schedules.py) probe checks required name/task pairs and duplicate enabled rows. A disabled required row can pass. For missing snapshots inspect the enabled flag, interval, Beat ownership, worker processing and freshness separately.
3. State a falsifiable hypothesis and one check that would rule it out. Distinguish a missing row from a disabled job or an old successful result. Compare an adjacent healthy path before suggesting a change.
4. Fix the place where the wrong state begins. Add the regression test first and show that it fails for this cause. A restart, a longer timeout, a retry or a cleared cache proves neither a cause nor a recovery.
5. For CI, confirm the run's `headSha` and read `gh run view <run-id> --log-failed`. Classify the failure as caused by the change, already present on the base, flaky or infrastructure, and give the evidence. Never suppress a failing audit or gate.
6. Follow [incident handling](../../../backend/docs/observability/RUNBOOK_INCIDENTS.md). Minimize evidence even after [sanitization](../../../backend/apps/observability/sanitization.py). AI diagnosis needs separate permission, consent, evidence and an enabled provider. Do not send logs externally or initiate host actions. Preserve independent request and approval checks in [operations recovery](../../../backend/docs/observability/RUNBOOK_OPERATION_RECOVERY.md).

## Evidence

In an authorized isolated `backend/` environment with initialized schedules, check the registry. Run regressions with separate disposable test services.

```sh
python manage.py verify_platform_runtime schedules
python manage.py test apps.observability.tests_hardening.test_schedule_registry apps.observability.tests_hardening.test_ai_egress_redaction --noinput
```

Worker and media probes can enqueue tasks. Avoid them during passive inspection. Return a sanitized timeline, first failed boundary, confidence, remaining alternatives and the regression check. When the cause stays unknown, say so.
