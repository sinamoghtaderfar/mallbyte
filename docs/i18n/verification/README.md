# Full-stack browser verification

> Historical full-stack evidence. The original seed and settings under `.local/` are machine-local prerequisites. Use an isolated database, cache, broker, media and mail setup. There is no `test:e2e` npm script. See the [current browser runner](../../../frontend/docs/PLAYWRIGHT_E2E.md).

The i18n branch was checked end to end in a real browser against an isolated
stack: the Django API on its own PostgreSQL 17 cluster with synthetic data, the
production Next.js build, file-based email and real sign-in. Nothing touched the
development database, media, `.env`, `compose.override.yaml` or Docker volumes.

The images in this folder are a curated subset (cropped, converted to WebP) of
the 704 captures. The authenticator setup screen is deliberately left out
because it shows a TOTP setup key, even though that key belongs to a synthetic
account on a throwaway database.

## What a run does

`frontend/e2e/verification/i18n-fullstack.verify.ts`, run through
`frontend/e2e/verification/playwright.config.ts` (opt-in; outside the default `*.spec.ts` suite, the application type check, `next build` or the Docker build context; `frontend/e2e/tsconfig.json` type-checks it):

1. Captures every screen in 4 languages × 2 palettes (light, dark) × 4 widths
   (390, 768, 1024, 1440):
   - public: home, product list, product detail, product with a missing
     translation (English fallback), CMS page, FAQ, sign-in;
   - customer, signed in with an email code requested from `/fa`: profile, orders,
     notifications, cart, addresses;
   - seller, signed in from `/de`: dashboard, products, store settings, product
     editor with the translation manager open;
   - admin, signed in from `/tr` with an email code, the operator password and a
     **real authenticator enrollment** (the TOTP code is computed from the setup
     key on screen, then the recovery codes are confirmed): overview, content,
     categories, orders, users, CMS translations dialog.
2. Checks each capture: `<html lang>` and `dir` match the language, `data-theme`
   matches the palette, no horizontal overflow, no draft translation leaks
   (the seed plants `DRAFT xx` decoys), no `MISSING_MESSAGE` in the console, and
   no HTTP error.
3. Reads the sign-in emails from the file-based mail backend and records their
   subject, `Content-Language` and the HTML `lang`/`dir`.
4. Writes `results.json` (or `VERIFY_RESULTS_FILE`) next to the screenshots.

## Results (7 December 2026)

| | |
| --- | --- |
| Captures | 704 (22 screens × 32), plus the authenticator setup screen |
| Sign-in emails | `fa` «کد تأیید MallByte شما», `de` „Ihr MallByte-Bestätigungscode“, `tr` "MallByte doğrulama kodunuz"; `Content-Language` and the HTML `lang`/`dir` (`fa`/`rtl`, `de`/`ltr`, `tr`/`ltr`) matched the page language each time |
| Problems found and fixed | horizontal overflow of 14 px (`de`) and 42 px (`tr`) on product pages at 390 px: the review pagination buttons did not wrap. Fixed in `product-reviews-section.tsx` and recaptured clean |
| Recapture after the fixes | 96 captures (product detail, product fallback, CMS translations dialog), 0 problems; all five tests passed |
| Problems remaining | none |

The first full run (2 h 12 min, 688 captures) stopped at the German CMS
translations dialog: the script looked for the button by the start of its label,
but the German and Turkish labels put text after the record name. The script
now matches both ends of the label. That screen and the two product screens
were then recaptured with `VERIFY_SCREENS`.
Earlier runs found and led to fixes for: an unlocalized footer, a seller seed
without the vendor role, and refresh-token throttling caused by hundreds of page
loads from one address (the isolated API raises `AUTH_IP_THROTTLE_RATE` through
its environment only; the application default is unchanged).

Full-page captures of pages scrolled before the screenshot can show the sticky
header part-way down the image; this is how full-page screenshots render sticky
elements, not a layout fault.

## Running it

Everything lives under `.local/` (git-ignored). Use a separate PostgreSQL
cluster and ports; never point this at the development database.

```bash
# 1. Isolated database (example: a PostgreSQL 17 cluster on port 55433)
pg_ctl -D .local/i18n-pg/data -l .local/i18n-pg/server.log -w start

# 2. Settings module for the isolated API, kept in .local/i18n_verify/verify_settings.py:
#    `from config.settings.base import *`, then its own MEDIA_ROOT, the filebased
#    EMAIL_BACKEND (EMAIL_FILE_PATH=.local/i18n_verify/mail), FRONTEND_URL and
#    CORS for http://localhost:3310, and CELERY_TASK_ALWAYS_EAGER = True. The
#    database settings come from the environment (DB_NAME, DB_PORT, ...).
cd backend
export PYTHONPATH=../.local/i18n_verify DJANGO_SETTINGS_MODULE=verify_settings
python manage.py migrate
python ../.local/i18n_verify/seed_verification.py   # synthetic users, products, translations, CMS
AUTH_IP_THROTTLE_RATE=100000/hour python manage.py runserver 127.0.0.1:8310 --noreload

# 3. Production frontend build against that API
cd frontend
NEXT_PUBLIC_API_BASE_URL=http://localhost:8310 SITE_URL=http://localhost:3310 npx next build
NEXT_PUBLIC_API_BASE_URL=http://localhost:8310 SITE_URL=http://localhost:3310 npx next start -p 3310

# 4. Verification
VERIFY_BASE_URL=http://localhost:3310 VERIFY_API_URL=http://localhost:8310 \
VERIFY_MAIL_DIR=../.local/i18n_verify/mail VERIFY_OUTPUT_DIR=../.local/i18n_verify/screens \
VERIFY_ADMIN_PASSWORD_FILE=../.local/i18n_verify/admin-test-password.txt \
PLAYWRIGHT_CHANNEL=chrome .playwright-runner/node_modules/.bin/playwright test -c e2e/verification/playwright.config.ts
```

The seed creates three `.test` accounts. The admin is a superuser with a random
password written only to `admin-test-password.txt`; reseeding removes its
authenticator so each run enrolls through the real setup screen. Optional:
`VERIFY_SCREENS=public/product-detail,admin/cms-translations` recaptures only
those screens.

Afterwards stop only the isolated API, web server and cluster
(`pg_ctl -D .local/i18n-pg/data stop`) and keep its data unless removal is
explicitly wanted.

## Screenshots

| Screen | Image |
| --- | --- |
| Home, English, light, 1440 | ![](public--home--en-light-1440.webp) |
| Home, Persian (RTL), dark, 1440 | ![](public--home--fa-dark-1440.webp) |
| Home, German, light, 390 | ![](public--home--de-light-390.webp) |
| Home, Turkish, dark, 768 | ![](public--home--tr-dark-768.webp) |
| Product list, Persian, light, 1024 | ![](public--products--fa-light-1024.webp) |
| Product detail, Persian, light, 390 | ![](public--product-detail--fa-light-390.webp) |
| Product detail, Turkish, light, 390 (after the pagination fix) | ![](public--product-detail--tr-light-390.webp) |
| Missing German translation, English fallback with `lang="en"`, dark, 1440 | ![](public--product-fallback--de-dark-1440.webp) |
| CMS page, Persian, light, 1440 | ![](public--content-page--fa-light-1440.webp) |
| FAQ, Turkish, dark, 1024 | ![](public--faq--tr-dark-1024.webp) |
| Sign-in, Persian, dark, 768 | ![](public--sign-in--fa-dark-768.webp) |
| Customer profile, Persian, dark, 390 | ![](customer--profile--fa-dark-390.webp) |
| Customer orders, German, light, 1440 | ![](customer--orders--de-light-1440.webp) |
| Seller dashboard, German, light, 1440 | ![](seller--seller-dashboard--de-light-1440.webp) |
| Seller translation manager, Persian, light, 1440 | ![](seller--product-translations--fa-light-1440.webp) |
| Seller translation manager, German, dark, 768 | ![](seller--product-translations--de-dark-768.webp) |
| Admin overview, Turkish, light, 1440 | ![](admin--admin--tr-light-1440.webp) |
| Admin users, Persian, dark, 1440 | ![](admin--admin-users--fa-dark-1440.webp) |
| CMS translations dialog, Turkish, light, 1440 | ![](admin--cms-translations--tr-light-1440.webp) |
| CMS translations dialog, Persian, dark, 1024 | ![](admin--cms-translations--fa-dark-1024.webp) |
