---
name: testing-debugging
description: Plans Mallbyte regression tests and investigates failures. Use when adding/fixing tests, choosing a test layer, finding the root cause of a failure, diagnosing flaky behavior, selecting validation commands or debugging CI failures.
---

# Testing and debugging

Use the repository's actual test runners: Django's `manage.py test`, Vitest/Testing Library, and the separately provisioned Playwright runner. Do not substitute pytest.

## Find the cause

1. Record symptom, expected result, revision, environment, actor and locale. Reproduce it with the smallest input in an isolated environment.
2. Walk the path from route to stored result (browser, request, access, transaction, after-commit effect, worker) and stop at the first boundary that differs from a healthy case.
3. State one cause and the check that would disprove it. A restart, a retry or a longer timeout proves nothing.
4. For CI, confirm the run's `headSha`, read `gh run view <run-id> --log-failed` and classify the failure: caused by the change, already on the base, flaky or infrastructure. Never suppress a failing audit or gate.

## Prove it with a test

1. Write the narrowest regression test and show that it fails before the fix on the expected assertion. Show the passing run after it, or say why the failing run was not possible.
2. Choose the lowest layer that can fail: service, API, PostgreSQL concurrency with separate connections, component, then browser.
3. Make deterministic tests with isolated data, explicit time, mocked HTTP/providers and no sleeps. Test denied paths for security-sensitive changes.
4. Run only on isolated services. Backend tests can clear Redis and dispatch Celery tasks: use a disposable Compose project per `docs/linux-verification.md`, or a dedicated PostgreSQL plus isolated Redis. Never use a development or production DB/cache/broker.
5. Frontend unit tests use jsdom and mocked HTTP; Playwright defaults to mocked APIs, which prove nothing about Django. Choose a free `PLAYWRIGHT_PORT` to avoid reusing a development server.
6. A test that passes only on a retry is flaky: report the rate and fix the cause. Do not raise timeouts, add retries, loosen assertions or skip tests.
7. Run the affected suite once before handoff and rely on CI for the rest. Report exact commands, counts, failures and checks not run.

## Commands

From `backend/` in isolated services: `python manage.py test apps.accounts --noinput -v 2` (replace with the owning app), `python manage.py check`, and `ruff check apps/content apps/observability config` (the CI scope) plus every file you changed.

From `frontend/`: `npm run test:run`, `npm run lint`, `npm run typecheck`. Browser setup and pinned Playwright runner instructions are in `frontend/docs/PLAYWRIGHT_E2E.md` and `docs/linux-verification.md`.

## References

`docs/linux-verification.md`, `docs/ci-gate.md`, `backend/docs/observability/RUNBOOK_INCIDENTS.md`, `frontend/vitest.config.ts`, `frontend/e2e/`, and the tests adjacent to the changed feature.
