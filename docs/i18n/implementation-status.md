# Internationalization implementation status

Historical resume record for the `feat/internationalization-rtl-support`
branch. It was updated at every checkpoint while the work was in progress and
is kept for its verification evidence. New work starts from `main`.

## Branch

- Branch: `feat/internationalization-rtl-support`, from `main`.
- State: merged into `main` as
  [PR #13](https://github.com/sinamoghtaderfar/mallbyte/pull/13) (merge commit
  `aa17a30b`) on 8 December 2026. Not deployed.

## Commits

| Commit | Scope |
| --- | --- |
| `c513db7f` | next-intl foundation: `/en`, `/fa`, `/de`, `/tr` routing, locale proxy, typed message bundles, language and appearance selectors, RTL foundation, self-hosted Vazirmatn, formatting helpers, glossary and conventions |
| `cfe1ec7a` | Sign-in (email code, TOTP, recovery codes), route guards and session notices in four languages |
| `2d5e3f1c` | Proxy, preference and formatting tests |
| `8b12ffa5` | Storefront, accounts and operations workspaces localized; `content-language.ts` |
| `562b89fb` | SEO: canonical, hreflang, x-default, OG locales, noindex, `robots.ts`, `sitemap.ts` |
| `a1b28901` | Backend: `apps/localization`, request language, content translation tables and API, multilingual search, localized notifications and emails, migrations |
| `177b553a` | Backend gettext catalogs for `fa`, `de`, `tr` |
| `ded670ee` | Translation manager; CMS and seller workspaces; footer |
| `f56386a9` | Literal Unicode ranges in `next/font` declarations |
| `510936de` | Browser tests for locale routing, RTL and SEO |
| (final) | Review pagination wraps on narrow screens; opt-in full-stack verification; docs |

## Final verification (7 December 2026)

| Check | Result |
| --- | --- |
| Backend full suite (isolated PostgreSQL 17, serial) | 1203 tests; 3 failures + 1 error, all in `apps.analytics` financial and seller analytics tests. Pre-existing on `main` and Windows-only: see *Analytics test flakiness* below |
| `manage.py check`, `makemigrations --check`, `spectacular --validate --fail-on-warn`, `localization_catalogs --check`, ruff | all clean |
| Frontend `tsc --noEmit`, ESLint | 0 errors |
| Vitest | 125 files, 1041 tests passing |
| Playwright e2e (installed Chrome) | 70 passing; `e2e/i18n.spec.ts` 8/8 |
| Full-stack browser verification | 704 captures + authenticator setup, real email codes (`fa`, `de`, `tr`) and TOTP enrollment; all checks clean after the pagination fix. See [verification/README.md](verification/README.md) |
| Migration upgrade from `main` | populated with `main`'s code, upgraded, data unchanged, legacy content served in four languages, `main`'s code writes on the upgraded schema, schema rollback and re-upgrade clean |
| Search benchmark | see the README's *Search measurements* |

## Analytics test flakiness (pre-existing, not a regression)

On the Windows verification machine, `apps.analytics` financial and seller
analytics tests fail intermittently on `main` as well. Six identical runs of
the two test modules on unchanged `main` code gave 1, 3, 5, 1, 4 and 2 failing
tests. The cause:

- The `all` and rolling periods end at the request's `timezone.now()` and use a
  strict `<` bound (`end_exclusive_at`).
- The tests create payments with `paid_at=timezone.now()` immediately before
  the request.
- Python 3.12 on Windows reads the wall clock with `GetSystemTimeAsFileTime`,
  whose resolution is 15.6 ms. Both calls often return the same instant, so
  the payment falls outside the window.

GitHub's Linux runners have microsecond clocks, and `main`'s CI passes. In
`apps.analytics` this branch only marks messages for translation; the window
logic (`financial.py`, `seller_services.py`), the tests and every financial
calculation are unchanged.

## Notes

- The bundled Playwright Chromium on the verification machine is broken, so
  browser runs used `PLAYWRIGHT_CHANNEL=chrome`. No browser was downloaded.
- Vitest on Node 26 needs `NODE_OPTIONS=--no-experimental-webstorage` (CI uses Node 22).
- `.local/main-check` is a detached `main` worktree used only for comparison
  runs (`git worktree remove .local/main-check`).

## Isolated verification resources

Local to the verification machine; never the development environment, its
database, media, `.env` or `compose.override.yaml`.

| Resource | Location | Notes |
| --- | --- | --- |
| PostgreSQL 17 cluster | `.local/i18n-pg/data`, `127.0.0.1:55433` | databases `mallbyte_i18n` (browser verification), `mallbyte_i18n_upgrade`, `mallbyte_i18n_perf_main`, `mallbyte_i18n_perf_branch`; synthetic data only |
| Python virtualenv | `.local/i18n-venv` | backend requirements |
| Environment | `.local/i18n-env.sh` | `source` before running Django against the cluster |
| Verification settings, seed, mail, screenshots | `.local/i18n_verify` | see [verification/README.md](verification/README.md) |
| Benchmark output | `.local/perf/*.json` | |

```bash
pg_ctl -D .local/i18n-pg/data -l .local/i18n-pg/server.log start
pg_ctl -D .local/i18n-pg/data stop
```

The cluster data is kept after testing; remove it only when explicitly decided.
