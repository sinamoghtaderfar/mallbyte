# Browser E2E checks

This suite runs a real Chromium browser against a real Next.js dev server and **mocked** Django API responses.

It covers:
- Seller report whose chart code arrives, is slow or cannot be loaded
- Public catalog deep links, filters, pagination, browser history
- Unauthenticated access denial for /admin/super
- Email OTP -> privileged MFA enrollment -> TOTP -> one-time recovery-code display
- Existing privileged account recovery-code login
- Cumulative layout shift of cart, checkout, profile, orders and the workspace start pages while they load, on a phone and a desktop, in English and Persian
- The shared page frame while the pages of one area change: the same header and footer, no repeated request, closed menus, the scroll position, a sign-out in another tab and a sign-in with another account

These checks test the browser integration contract only. They do **not** test Django's OTP delivery, database transactions, real payments, email provider, Celery, or staging infrastructure. Those require a seeded, isolated end-to-end environment and separate live-service tests.

The default spec files also exercise sessions, account deletion, appearance, cart images, CMS banners, deep screens, keyboard dialogs, contrast, locale switching, seller applications and offboarding, and shared navigation. The separate [full-stack i18n exercise](../../docs/i18n/verification/README.md) uses disposable live services.

The appearance scenario blocks client chunks to check that the server-rendered picker waits for hydration. The keyboard scenario checks the selected value, applied preference and local storage before reloading. The parser-blocking appearance script still paints the saved theme independently of React and authentication. To check for timing regressions, run `e2e/appearance.spec.ts:4` with `--retries=0 --repeat-each=6` first with `--workers=1` and then with `--workers=2` on a free loopback port.

Run from `frontend/` in a fresh Linux or WSL checkout. The runner is installed separately from application dependencies. Set `PLAYWRIGHT_PORT` to an unused port if 3000 is occupied. Outside CI the runner can reuse an existing server. `PLAYWRIGHT_CHANNEL=msedge` selects an installed Edge browser.

```sh
npm ci
mkdir -p .playwright-runner
npm install --prefix .playwright-runner --no-save @playwright/test@1.58.2
ln -s ../.playwright-runner/node_modules/@playwright node_modules/@playwright
.playwright-runner/node_modules/.bin/playwright install chromium
.playwright-runner/node_modules/.bin/playwright test
```

The default mock helpers fail closed for unrecognized `/api/**` requests, so they never use or mutate live API data.
Do not supply real credentials in tests. CI saves screenshots/traces only after failures.
