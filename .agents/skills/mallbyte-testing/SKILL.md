---
name: mallbyte-testing
description: "Choose test layers, write Mallbyte regression tests or stabilize flaky Django, Vitest and Playwright cases. Use debugging when the failing production boundary is still unknown."
---

# Mallbyte Test Engineering

Define one observable invariant and a counterexample. Find the nearest fixture. For a regression, demonstrate failure against the affected behavior and success after an authorized fix, or explain why the comparison was unavailable.

## Select the lowest useful layer

- For DRF use `APITestCase` and assert status, body, ownership and stored effects. Exercise actual credentials for token behavior. Use `TestCase` for services and `TransactionTestCase` with separate connections for locks. Capture commit callbacks explicitly, patch delivery at the lookup site and check rollback separately.
- For timing, freeze the clock where it is read and test a calendar boundary. [Report tests](../../../backend/apps/analytics/tests/test_time_range_boundaries.py) and [stock concurrency](../../../backend/apps/inventory/tests/test_stock_concurrency.py) illustrate different failure modes. Never hide a race with sleeps or extra retries.
- For React use [Vitest setup](../../../frontend/src/test/setup.ts), role-based interactions and awaited user-visible outcomes. Include denied, pending and error states. For a journey, extend the [strict API mock](../../../frontend/e2e/helpers/mock-api.ts) and exercise the real route in Chromium.

## Run and interpret

Apply [isolation and runner setup](../../../docs/engineering/CODEX_SKILLS_GUIDE.md#validation-environments) first. Even focused Django tests can clear caches or publish tasks. Never use development services.

From isolated `backend/` run the relevant module, then widen when warranted.

```sh
python manage.py test apps.analytics.tests.test_time_range_boundaries --noinput
python manage.py test --noinput -v 2
```

From prepared `frontend/` use a verified free port.

```sh
npm run test:run -- src/i18n/__tests__/messages.test.ts
PLAYWRIGHT_PORT=3417 .playwright-runner/node_modules/.bin/playwright test e2e/i18n.spec.ts
```

Report counts, skips and repeat results. [Mocked browser checks](../../../frontend/docs/PLAYWRIGHT_E2E.md) cannot establish Django authorization, SMTP, worker delivery or database consistency. Identify any connected test still needed.
