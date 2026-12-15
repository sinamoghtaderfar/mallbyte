---
name: testing-debugging
description: Plans Mallbyte regression tests and investigates failures. Use when adding/fixing tests, diagnosing flaky behavior, selecting validation commands or debugging CI failures.
---

# Testing and debugging

Use the repository’s actual test runners: Django’s `manage.py test`, Vitest/Testing Library, and the separately provisioned Playwright runner. Do not substitute pytest.

## Workflow

1. Reproduce the reported behavior and locate the narrowest regression test that fails before the fix.
2. Make deterministic tests with isolated data, explicit time, mocked HTTP/providers and no sleeps. Test denied paths for security-sensitive changes.
3. Run only on isolated services. Backend tests can clear Redis and dispatch Celery tasks: use a disposable Compose project per `docs/linux-verification.md`, or a dedicated PostgreSQL plus isolated Redis. Never use a development or production DB/cache/broker.
4. Frontend unit tests use jsdom and mocked HTTP; Playwright defaults to mocked APIs. Choose a free `PLAYWRIGHT_PORT` to avoid reusing a development server.
5. After a focused test passes, run the affected suite and applicable static checks. Report exact commands, counts and checks not run.

## Commands

From `backend/` in isolated services: `python manage.py test apps.accounts --noinput -v 2` (replace with the owning app), `python manage.py check`, and `ruff check apps config`.

From `frontend/`: `npm run test:run`, `npm run lint`, `npm run typecheck`. Browser setup and pinned Playwright runner instructions are in `frontend/docs/PLAYWRIGHT_E2E.md` and `docs/linux-verification.md`.

## References

`docs/linux-verification.md`, `docs/ci-gate.md`, `frontend/vitest.config.ts`, `frontend/e2e/`, and the tests adjacent to the changed feature.
