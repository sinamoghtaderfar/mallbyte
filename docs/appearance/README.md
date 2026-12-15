# Adaptive appearance verification

> Historical evidence from the recorded exercise. The original images and any measurements are preserved. For current header and appearance behavior see the [design guide](../../frontend/docs/design-system.md).

The shared Appearance control offers Light, Dark and System on the storefront, in all account and staff workspaces, and on the sign-in page. The [design guide](../../frontend/docs/design-system.md) describes the preference, document attributes, Tailwind tokens and chart integration.

## Browser coverage

Verification used headless Chromium and the standalone Next.js image, separate Docker Compose projects with synthetic PostgreSQL data, a local Mailpit inbox and a media worker. The public matrix covered the homepage, product detail, search, category filtering and sign-in in **both palettes at 390, 768, 1024 and 1440 pixels**. It checked the resolved background, horizontal overflow, hydration warnings and uncaught errors. The product gallery opened its optimized image with no CSS filter and closed with Escape. Reopening a persistent browser profile retained Dark with the OS set to Light.

Customer and seller sign-in used delivered email codes. The administrator also supplied a real TOTP. Each palette was checked on customer profile, cart, checkout, seller dashboard, admin dashboard, Super Admin Console, CMS, financial operations and observability. Tests reloaded the pages, checked the expected heading, and opened the observability chart tooltip. The Dark checkout was tested at 390px. A customer selected Dark before sign-in and retained it after sign-out. The combined run reached the normal refresh throttle after completing the Light workspace matrix. A separate disposable fixture verified the Dark matrix with the same authentication and throttle settings.

| View | Before | Light | Dark |
| --- | --- | --- | --- |
| Storefront, 1440px | [Before](before-home.jpg) | [Light](light-home.jpg) | [Dark](dark-home.jpg) |
| Product, 390px | [Before](before-product.jpg) | [Light](light-product.jpg) | [Dark](dark-product.jpg) |
| Admin control center | [Before, 1280px](before-admin.jpg) | [Light, 1440px](light-admin.jpg) | [Dark, 1440px](dark-admin.jpg) |
| Seller dashboard, 1440px | | | [Dark](dark-seller.jpg) |
| Sign-in | | | [390px](dark-auth.jpg) · [1440px](dark-auth-desktop.jpg) |

## Contrast and interaction

Chromium sampled the resolved colors through a canvas, then calculated relative luminance and contrast for 13 pairs in each mode. Examples below show the contrast ratio to one.

| Pair | Light | Dark |
| --- | ---: | ---: |
| Page text / canvas | 15.80 | 16.49 |
| Muted text / sunken surface | 4.90 | 7.56 |
| Primary action label / fill | 18.74 | 15.43 |
| Ember action label / fill | 5.05 | 7.16 |
| Text / tooltip | 17.21 | 12.58 |
| Focus / canvas | 6.10 | 9.83 |
| Input outline / surface | 4.03 | 4.41 |

Checks included native keyboard selection, focus retention at 2× Chromium page scale, reduced-motion settings, loading and error feedback, cross-tab changes and stored appearance before hydration with Next.js JavaScript chunks blocked. The selector retained its bounding box when switched. Visual review also identified a low-contrast fixed ink panel in the compiled CSS. Fixed editorial surfaces now have explicit colors, with a browser regression assertion on the actual sign-in panel. Measurements cover representative text, controls and interaction paths. Screen-reader and cross-browser certification remain outside this evidence.

## Homepage measurements

Three cold page contexts per width and revision used the same host, synthetic catalog and standalone build configuration. The baseline was main at `1543b6b7`. The table shows medians. LCP uses the last buffered largest-contentful-paint entry and the shift score sums layout shifts without recent input during the capture window. JavaScript bytes sum Resource Timing transfers for JS resources, including prefetched chunks. Each sample ended 500 ms after network idle.

| Viewport | LCP before → Light | Shift score before → Light | JS bytes before → Light |
| --- | ---: | ---: | ---: |
| 390px | 1,664 ms → 1,616 ms | 0.0954 → 0.0954 | 218,329 → 211,648 |
| 1440px | 2,340 ms → 1,480 ms | 0.2918 → 0.2918 | 291,043 → 239,340 |

The initializer adds one same-origin, 1,644-byte source file on a cold load. Selecting a theme requires no API call or additional bundle. Prefetch timing and local machine load affect transfer and LCP samples. Desktop homepage CLS already exceeded 0.25 in the baseline. This short synthetic benchmark does not establish a general LCP improvement or production Core Web Vitals.

## Automated results

Eight focused unit/component tests passed in 9.02 seconds. The nine appearance browser tests passed against the final standalone build in 28.7 seconds. The final image prerendered 46 pages. Local lint reported zero errors and ten warnings, including existing image and effect-dependency warnings. Full-suite outcomes appear on the pull request under the Mallbyte CI Gate.

## Reproducing the checks

From the repository root, use the Node version from frontend CI and run:

```sh
cd frontend
npm ci
npm run test:run
npm run lint
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000 npm run build
npm run typecheck
```

With the repository's isolated Playwright runner installed as in `.github/workflows/browser-e2e.yml`, run the Chromium suite from `frontend/`:

```sh
.playwright-runner/node_modules/.bin/playwright test
```

The committed tests cover normalization, blocked storage, persistence, keyboard access, contrast, routing and authentication transitions. The GitHub browser job exercises the development server. The standalone image job and the browser review exercise production packaging. Use an isolated backend, disposable media and locally delivered OTPs to repeat the authenticated visual checks. Modern browser support for CSS color schemes and the existing Tailwind 4 stack is assumed. The preference is scoped to the current browser profile and origin.
