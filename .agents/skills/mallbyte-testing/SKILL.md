---
name: mallbyte-testing
description: "Use when choosing test layers, writing Mallbyte regression, API, concurrency, component or browser tests, or stabilizing flaky Django, Vitest and Playwright cases. Use debugging when the failing production boundary is still unknown."
---

# Mallbyte Test Engineering

Define one observable invariant and a counterexample. Find the nearest fixture. For a regression, demonstrate failure against the affected behavior and success after an authorized fix, or explain why the comparison was unavailable. The first run must fail on the assertion, not on an import or a fixture.

## Select the lowest useful layer

- For DRF use `APITestCase` and assert status, body, ownership and stored effects. Exercise actual credentials for token behavior. Use `TestCase` for services and `TransactionTestCase` with separate PostgreSQL connections for locks. Capture commit callbacks explicitly, patch delivery at the lookup site and check rollback separately.
- For timing, freeze the clock where it is read and test a calendar boundary. [Report tests](../../../backend/apps/analytics/tests/test_time_range_boundaries.py) and [stock concurrency](../../../backend/apps/inventory/tests/test_stock_concurrency.py) illustrate different failure modes.
- For React use [Vitest setup](../../../frontend/src/test/setup.ts), role-based interactions and awaited user-visible outcomes. Include denied, pending and error states. For a journey, extend the [strict API mock](../../../frontend/e2e/helpers/mock-api.ts) and exercise the real route in Chromium.

## Treat flakiness as a defect

A test that passes only on a retry failed. Report the number of runs and failures, then look for a clock boundary, unordered query, shared cache, unawaited update, reused port or a real race. Wait for the observable condition. Never raise a timeout, add a sleep or retry, loosen an assertion or skip the test to get green.

## Run and interpret

Apply [isolation and runner setup](../../../docs/engineering/CODEX_SKILLS_GUIDE.md#validation-environments) first. Even focused Django tests can clear caches or publish tasks. Never use development services.

From isolated `backend/` run the relevant module. Run the affected suite once before handoff. The pull request runs every suite, so repeat a full local run only when the change reaches that far.

```sh
python manage.py test apps.analytics.tests.test_time_range_boundaries --noinput
python manage.py test --noinput -v 2
```

From prepared `frontend/` use a verified free port.

```sh
npm run test:run -- src/i18n/__tests__/messages.test.ts
PLAYWRIGHT_PORT=3417 .playwright-runner/node_modules/.bin/playwright test e2e/i18n.spec.ts
```

Report counts, skips, failures and repeat results, including failures the change did not cause. [Mocked browser checks](../../../frontend/docs/PLAYWRIGHT_E2E.md) cannot establish Django authorization, SMTP, worker delivery or database consistency. Identify any connected test still needed.
