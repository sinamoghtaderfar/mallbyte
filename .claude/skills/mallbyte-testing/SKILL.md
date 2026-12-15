---
name: mallbyte-testing
description: How to write and run Mallbyte tests. Use when adding or fixing Django API tests, Vitest component or unit tests, Playwright browser tests, regression tests for a bug, flaky or time-dependent tests, or when choosing which checks to run before handing over a change.
---

# Mallbyte testing

## Isolation first (applies to focused and full runs)

Django creates a separate `test_<DB_NAME>` database, but backend tests still use the configured Redis cache (several call `cache.clear()`) and the configured Celery broker. Never run backend tests, even a single module, inside the development Compose project, and never point them at a database, Redis or broker that a development stack or worker uses. Use one of:

1. **Disposable Compose project** (Docker available): follow "Verify a disposable copy of the exact commit" in `docs/linux-verification.md`. It exports a unique `COMPOSE_PROJECT_NAME`, separate ports and its own volumes. Run test commands in that shell only, and confirm `docker compose ls` shows the disposable project before running `docker compose down -v` there.
2. **No Docker**: a virtualenv with `backend/requirements/development.txt`, a PostgreSQL 16 instance used only for tests, the `DB_*` variables for it, `DJANGO_SETTINGS_MODULE=config.settings.base`, `CACHE_BACKEND=locmem` (allowed because base settings run with `DEBUG`), and `CELERY_BROKER_URL`/`CELERY_RESULT_BACKEND` pointing at a Redis that no development worker consumes.

Keep the opt-in full-stack verification on disposable services. Default frontend tests are isolated by design: Vitest uses jsdom and mocked HTTP; the default Playwright suite mocks the API and fails closed. Set `PLAYWRIGHT_PORT` to a free port so Playwright starts its own server instead of reusing a running development server on 3000.

## Backend (Django test runner, not pytest)

- Runner: `python manage.py test` from `backend/`. `pytest.ini` exists but pytest is not in `backend/requirements/`; do not switch runners.
- Layout: `apps/<app>/tests/test_*.py`, `apps/<app>/tests.py` or `apps/<app>/test_*.py` (for example `backend/apps/rbac/`).
- Base classes: `APITestCase` for endpoints, `TestCase` for services, `TransactionTestCase` only when the test needs real commits or concurrent locking.
- Clear the cache in `setUp` when a test depends on throttles or cached responses.
- Time: patch the clock where the module under test reads it, for example `patch("apps.analytics.financial.timezone.now", return_value=...)`. Never rely on two `now()` calls returning different or equal values.
- After-commit work: `self.captureOnCommitCallbacks(execute=True)`. Task dispatch: patch `<module>.<task>.delay` as existing tests do. Email: `django.core.mail.outbox`.

Commands, from `backend/` in an isolated environment (prefix with `docker compose exec -T web` inside a disposable project):

```sh
python manage.py test apps.<app> --noinput -v 2        # focused
python manage.py test --noinput --parallel 4           # full suite
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py spectacular --validate --fail-on-warn --file /tmp/schema.yaml
python manage.py localization_catalogs --check
ruff check apps/content apps/observability config  # CI scope (static-quality.yml); also lint every file you changed
```

## Frontend unit and component tests (Vitest)

- Config `frontend/vitest.config.ts` (jsdom, setup `src/test/setup.ts`). Tests sit in `__tests__/` folders or next to the file as `*.test.ts(x)`.
- The setup renders through `NextIntlClientProvider` with the real English messages and throws on missing keys: assert on English text and never stub translations.
- Mock HTTP with `axios-mock-adapter`; interact through Testing Library `userEvent` and accessible queries (`getByRole`, `getByLabelText`).

```sh
cd frontend
npm run test:run                      # whole suite
npx vitest run src/features/auth  # focused
npx vitest run src/i18n               # message completeness, ICU, placeholders, route bundles
npm run lint && npm run typecheck
```

Use the Node version from `.github/workflows/frontend-ci.yml`. On Node 25 or newer prefix Vitest with `NODE_OPTIONS=--no-experimental-webstorage`.

## Browser tests (Playwright)

- Specs in `frontend/e2e/*.spec.ts`; mocks in `frontend/e2e/helpers/mock-api.ts`. Add a mock for every new endpoint a spec touches.
- `@playwright/test` is not in `frontend/package.json`; install the pinned runner exactly as `.github/workflows/browser-e2e.yml` does, then run `playwright test [e2e/<spec>.spec.ts]` from that runner and `npx tsc --noEmit -p e2e/tsconfig.json`.
- `PLAYWRIGHT_CHANNEL=chromium` (or `chrome`) uses an installed browser.

## Rules

- Every bug fix gets a regression test that fails before the fix. Security changes test denied paths (`mallbyte-security`).
- Deterministic tests: fixed clocks, explicit ordering, no real network, mail, payment or SMS providers, no wall-clock sleeps. Each test creates its own data; never depend on seed commands or other tests.
- Re-run only failing tests while fixing; run the affected suite once before handover. Report the commands run and their counts; label anything not run as not verified.

## Prohibited

Skipping, deleting or loosening an assertion to get green; `@skip` without a stated reason; retries that hide flakiness; running tests against development or production data stores.
