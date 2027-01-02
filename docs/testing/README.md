# Testing

**2 January 2027 update.** See the [regression matrix and validation methods](../TARGETED_REMEDIATION.md#validation) for seller figures, dropped checkout responses, receipt alerts, list parameters, report ties, spreadsheet cells, isolated Redis, audit claims and remote role restrictions.

Verified on 1 January 2027 against `main` ([`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13)), the [candidate](../PROJECT_STATUS.md#revisions) ([`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55)) and the GitHub runs at the exact heads. This page says which tests exist, how to run them safely and which results count for which revision.

**In short**

- Backend tests need their own PostgreSQL and Redis. **Never run them inside the development stack**: they clear the configured cache.
- On the final combined code ([`3466d480`](https://github.com/sinamoghtaderfar/mallbyte/commit/3466d480ceb710c3b555cdb97ec8fe065c61d35d)) all suites pass: 1,704 backend, 1,293 unit and 169 browser tests in [one GitHub run](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52883343946).
- The browser suite uses a **mocked API**. The real one is used by the full-stack check of `monorepo-ci`, by three [scripts that are started by hand](#what-is-covered), by the page measurements of the benchmark ([#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43)) and by one [purchase that was run by hand](#performance-recovery-and-load).
- No automated accessibility scan, no coverage threshold and no test on real devices exists. Keyboard, focus and dialogs are covered by [ordinary browser tests](#accessibility-layout-and-languages).

## Results by revision

Each row is one revision and one place. Do not add rows together: they repeat the same tests.

| Revision | What it is | Backend | Unit and component | Browser | Where |
| --- | --- | ---: | ---: | ---: | --- |
| [`e0f4e2bb`](https://github.com/sinamoghtaderfar/mallbyte/commit/e0f4e2bb20d10889bb25ee4eda08d9b58d7df927) ([#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86)) | `main` plus one line of CI configuration | 1,411 in 818 s | 1,070 in 129 files | 78 | [GitHub, 29 December 2026](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52575005298) |
| `740563d7` | Backend candidate | 1,704 in 17 min | 1,282 in 142 files | 151 of 151 on the production build, 150 of 151 on the development server | Local, [29 December 2026](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/evidence.md#checks-of-the-combined-revision-740563d7) |
| [`3466d480`](https://github.com/sinamoghtaderfar/mallbyte/commit/3466d480ceb710c3b555cdb97ec8fe065c61d35d) ([#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100)) | **Final combined code** | 1,704 in 891 s | 1,293 in 143 files | 169 | [GitHub, 31 December 2026](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52883343946) |
| [`3466d480`](https://github.com/sinamoghtaderfar/mallbyte/commit/3466d480ceb710c3b555cdb97ec8fe065c61d35d) | The same | Not repeated | Not repeated | 169 on the production build | Local, [31 December 2026](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-independent-review-2026-12.md#validation-of-the-final-revision) |
| [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55) ([#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101)) | Same code with one more document | Cancelled at the 20-minute limit | 1,293 | 169 | [GitHub, 31 December 2026](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52890485796) |

Older totals, such as 1,476 and 1,585 backend tests in the P2 work, belong to earlier combinations. They stay in the [reports](../performance/STATUS.md#records) where they were recorded.

A passing suite does not make a draft ready for release. The latest gate for every reviewed draft through #108 failed. The current pin still has an open [Pillow advisory](../security/README.md#dependency-security).

## Frameworks

| Area | Tool | Location |
| --- | --- | --- |
| Backend | Django test runner (`manage.py test`). `pytest.ini` exists, but pytest is not installed and not used | `backend/apps/*/tests/`, `test_*.py`, `tests.py`, `backend/config/tests/` |
| Unit and component | Vitest, Testing Library, jsdom, mocked HTTP | `frontend/src/**/*.test.ts(x)` |
| Browser | Playwright 1.58.2 with Chromium, installed apart from the application | `frontend/e2e/*.spec.ts` |
| Server and operations scripts | Python `unittest` | `scripts/`, `backend/ops/tests/`, `backend/deploy/observability_ops/` |
| Load | k6 | `backend/ops/loadtest/` |
| Static checks | Ruff, ESLint, TypeScript, `compileall`, `manage.py check`, OpenAPI validation | [Commands](#commands) |

## What is covered

| Category | Examples | Notes |
| --- | --- | --- |
| API and business rules | One folder per app, for example [orders](../../backend/apps/orders/tests/) and [returns](../../backend/apps/returns/tests/) | `APITestCase` and `TestCase`, rolled back after each test |
| [Concurrency](#concurrency) | Last unit in stock, double checkout, refund against payout | `TransactionTestCase` with real commits |
| Financial rules | [settlements](../../backend/apps/settlements/tests/), [analytics](../../backend/apps/analytics/tests/) | Allocation, evidence, reconciliation, seller isolation, report windows |
| Security | [accounts](../../backend/apps/accounts/tests/), [rbac](../../backend/apps/rbac/) | Denied paths: anonymous, wrong owner, missing permission, no MFA, old token |
| API contract | [config/tests](../../backend/config/tests/) | Real answers compared with the documented schema. Undocumented fields fail |
| Architecture | `test_module_dependencies.py` | New imports against the layer rules fail. The list of old exceptions can only shrink |
| Redis | Upload quotas with atomic counters ([#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65)), cache settings | The quota test is skipped without a real Redis |
| Migrations | Hashing of sign-in codes, catalog constraints, private media | A few migrations are run forward and back. There is no test for every migration |
| Languages | [Backend catalogs](../../backend/apps/localization/tests/), [messages](../../frontend/src/i18n/__tests__/) | Missing keys, placeholders and plural forms in four languages. Components render the real English texts |
| Layout | Browser tests for narrow screens, tables, layout shift ([#90](https://github.com/sinamoghtaderfar/mallbyte/pull/90), [#92](https://github.com/sinamoghtaderfar/mallbyte/pull/92), [#93](https://github.com/sinamoghtaderfar/mallbyte/pull/93)) | Specific pages and widths |
| [Accessibility](#accessibility-layout-and-languages) | Keyboard, focus, dialogs, contrast of forms | Written as ordinary browser tests |
| Integration and end to end | `monorepo-ci` starts the complete stack and checks it with plain requests. Three scripts drive Chromium against a real Django server: [store closure](../seller-offboarding.md#verification), [pictures](../media-optimization.md#reproducing-the-isolated-check) and [languages](../i18n/verification/README.md) | The scripts are from December 2026 and not part of CI. No run on the candidate is recorded |

## Commands

Run every backend command in a disposable project. The [verification guide](../linux-verification.md#verify-a-disposable-copy-of-the-exact-commit) creates one with its own ports, volumes and passwords, and removes it afterwards.

```sh
# Backend, inside the disposable project
docker compose exec -T web python manage.py check
docker compose exec -T web python manage.py makemigrations --check --dry-run
docker compose exec -T web python manage.py spectacular --validate --fail-on-warn --file /tmp/schema.yaml
docker compose exec -T web python manage.py localization_catalogs --check
docker compose exec -T web python manage.py test apps.orders --noinput -v 2   # one app
docker compose exec -T web python manage.py test --noinput                    # everything, 14 to 20 minutes
docker compose exec -T web ruff check apps/content apps/observability config  # the scope of CI
```

```sh
# Frontend, from frontend/, with Node 22
npm ci
npm run test:run
npx vitest run src/features/auth      # one feature
npm run lint
npm run build
npm run typecheck                     # after the build: it also checks the generated route types
npx tsc --noEmit -p e2e/tsconfig.json # browser tests
```

Install and run the browser suite as described in [browser checks](../../frontend/docs/PLAYWRIGHT_E2E.md). Set `PLAYWRIGHT_PORT` to a free port. Otherwise Playwright reuses whatever already answers on port 3000.

The full Ruff check `ruff check apps config` is clean only with [#81](https://github.com/sinamoghtaderfar/mallbyte/pull/81). On `main` it reports known findings outside the CI scope.

## GitHub Actions

Every pull request to `main` runs these workflows. The last job, **Mallbyte CI Gate**, fails if one of them fails, is cancelled or is skipped.

| Workflow | What it proves | Job limit |
| --- | --- | ---: |
| `backend-ci` | Settings check, no missing migration, all backend tests on PostgreSQL 16 and Redis 7 | 20 min, 30 with [#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86) |
| `frontend-ci` | Unit tests, lint, production build, types | 15 min |
| `browser-e2e` | Chromium suite on the development server with mocked API | 20 min |
| `monorepo-ci` | The complete local stack starts. Worker, Beat, CORS and a page rendered from the real API work | 30 min |
| `dependency-security` | `pip-audit`, and with [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) two `npm audit` jobs. Also every Monday | 10 min |
| `static-quality` | Ruff for the CI scope, `compileall`, tests of the server scripts | 5 min |
| `production-image-ci`, `frontend-image-ci` | Production images build, start and run without root. Production settings are safe even with development flags | 20 min each |
| `production-gateway-ci` | Compose files, Nginx configuration, private folders not mounted. With [#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47) and [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55) also recovery and compression | 12 min |
| `staging-recovery-ci` | Staging compose, syntax of the backup scripts, refusal to restore into production | 10 min |
| `loadtest-static-ci` | The smoke script has valid syntax and keeps its safety guard. With [#67](https://github.com/sinamoghtaderfar/mallbyte/pull/67) k6 itself also loads it. No load is sent | 8 min |

The active rule on 2 January 2027 requires the [gate](../ci-gate.md#enable-branch-protection), a current branch and resolved discussions. Verify exact heads before integration.

**Backend limit.** With the additional tests the backend job needs 14 to 20 minutes. It was cancelled at 20 minutes on [#89](https://github.com/sinamoghtaderfar/mallbyte/pull/89), [#92](https://github.com/sinamoghtaderfar/mallbyte/pull/92), [#94](https://github.com/sinamoghtaderfar/mallbyte/pull/94) and [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) without a failing test. The owner approved 30 minutes, which is the only change in [#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86). It removes no test and no check.

## Concurrency

These tests open several real PostgreSQL connections, because a mocked lock proves nothing:

| Question | Test |
| --- | --- |
| Can two customers buy the last unit? | [test_stock_concurrency.py](../../backend/apps/inventory/tests/test_stock_concurrency.py), [test_checkout_integrity.py](../../backend/apps/orders/tests/test_checkout_integrity.py) |
| Do purchases between sellers, suspension and store closure end in a deadlock? | [test_bearer_checkout.py](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/orders/tests/test_bearer_checkout.py) ([#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53)) |
| Can a refund and a payout spend the same balance? | [test_ledger_locks.py](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/settlements/tests/test_ledger_locks.py) ([#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83)) |
| Is a signed capture kept when the order expires at the same moment? | [test_capture_receipts.py](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/settlements/tests/test_capture_receipts.py) ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) |
| Can two return requests claim the same unit? | [test_return_submission_concurrency.py](../../backend/apps/returns/tests/test_return_submission_concurrency.py) |
| Does a revoked account lose access during a request? | [test_bearer_lock_scope.py](../../backend/apps/accounts/tests/test_bearer_lock_scope.py) |
| Can one account take all report capacity? | [test_report_admission.py](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/analytics/tests/test_report_admission.py) ([#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74), [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82)) |

Some of them are skipped on a database other than PostgreSQL. Use PostgreSQL 16, as CI does.

## Accessibility, layout and languages

Three kinds of evidence exist. They are not the same:

1. **Tests in the repository**: keyboard use of dialogs, focus, skip link, contrast of forms, narrow layouts, table scrolling and layout shift. They run on every pull request.
2. **A recorded sweep** of 31 December 2026 on [#94](https://github.com/sinamoghtaderfar/mallbyte/pull/94): 60 route and role pairs in four languages at nine widths (2,160 samples) and 240 axe runs. The scripts are not in the repository. [Record](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-validation-2026-12.md#browser-coverage).
3. **A repeated check** of the final revision by the reviewer: 88 axe runs without a finding and no page wider than the screen on 60 routes between 320 and 1440 pixels. [Record](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-independent-review-2026-12.md#what-was-checked).

None of this proves conformance with WCAG. Automated rules find only part of the problems. Tests with a screen reader and with real devices were not made.

Languages: every message exists in English, Persian, German and Turkish and is checked by tests. Persian pages run from right to left. An opt-in [full-stack check](../i18n/verification/README.md) signs in and uses real data in all four languages.

## Performance, recovery and load

| Kind | State |
| --- | --- |
| Benchmarks | Measured by hand on synthetic data. Tooling in [scripts/benchmark](https://github.com/sinamoghtaderfar/mallbyte/tree/f5994ce7fb83383e61c39940e284111ade819e55/scripts/benchmark) arrives with [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43). Not part of CI. Results: [performance status](../performance/STATUS.md) |
| Load test | `catalog-smoke.js` only reads the catalog. It refuses a target that is neither local nor named staging unless `ALLOW_EXTERNAL_LOAD` is set. `marketplace.js` ([#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43)) adds a mixed load with purchases and accepts a local target only. See [load and launch](../../backend/docs/LOAD_AND_LAUNCH.md) |
| Complete purchase over the real API | Run by hand on `740563d7`, from the application of two sellers to refund, reports, downloads and sign-out: 46 of 46 checks pass ([record](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/evidence.md#checks-of-the-combined-revision-740563d7)). The script is not in the repository |
| Backup and restore | CI checks script syntax, client versions and the refusal to restore into production. A full restore of synthetic databases was rehearsed by hand ([record](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/DATABASE_AUDIT.md#consistent-extraction-and-recovery)), once also together with public and private files ([record](../verification/media-initialization/README.md)) |
| Real payments, mail and SMS | Not tested. No provider is connected |

## Known limits

| Limit | Detail |
| --- | --- |
| `auth-mfa.spec.ts`, "A promoted OTP-only editor…" | Timed out once on a cold development server of a small computer. Passes alone and on the production build |
| `deep-screens.spec.ts` | Needed the one allowed retry in the run of [#76](https://github.com/sinamoghtaderfar/mallbyte/pull/76) |
| `initialize_platform` test on `main` | Can fail now and then, because PostgreSQL may release the lock of a closed session a moment late. Fixed by [#76](https://github.com/sinamoghtaderfar/mallbyte/pull/76) |
| Demo data test | Depended on when PostgreSQL's automatic maintenance ran. Took 933 s instead of 54 s once. Fixed by [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) |
| Retries | GitHub repeats a failed browser test once. A test that needed it is reported as flaky, not hidden. Local runs never repeat |
| Password hashing | Large local runs used a fast test-only hasher. GitHub used the normal one |
| Lint | ESLint reports 10 known warnings and no error |
| Coverage | Not measured |
| Local hardware | Two processor cores. Run one heavy suite at a time and one Playwright worker |

## Rules for new tests

- A bug fix starts with a test that fails without it.
- A security change tests who is refused, not only who is allowed.
- Use fixed clocks and explicit order. No real network, mail or payment.
- Never skip or loosen a test to get a green result.

Details for contributors and coding agents: [testing skill](../../.agents/skills/mallbyte-testing/SKILL.md).
