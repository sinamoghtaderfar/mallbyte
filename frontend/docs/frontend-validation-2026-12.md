# Frontend validation, 30 December 2026

> **1 January 2027.** Three later drafts belong to this work: [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98) corrects a js-yaml advisory, [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99) the picture space of the home page and [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) words that were cut inside buttons. The final combined frontend is `3466d480ceb710c3b555cdb97ec8fe065c61d35d`, see the [independent review](frontend-independent-review-2026-12.md). The runs of [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) and [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96) that were still queued have ended. In both, only the dependency audits and the gate that depends on them failed: Pillow in both, sqlparse in [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) and js-yaml in [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96). Results and figures below are unchanged.

**Release blocked.** With the exception of the isolated #95 security patch, these drafts inherit the Pre-Pillow integration candidate described in [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87). The target is main so the entire CI gate runs. The default GitHub comparison includes older work outside this frontend mission. Do not merge any draft directly. Review only the linked increments, follow the controlled sequence in #87 first, then apply frontend changes in the order shown after their prerequisites and release checks pass. Use the documentation increment last.

## Review map

[All application changes](https://github.com/sinamoghtaderfar/mallbyte/compare/740563d7cdb0395be669f1f973c6682b7e7ca48b...d566360766c62ac8f4aeb5447c0761edd80bdebb) start at the approved application revision `740563d7cdb0395be669f1f973c6682b7e7ca48b`. The combined application is `d566360766c62ac8f4aeb5447c0761edd80bdebb`, with frontend tree `2ba38f0cf21a779288d28e5e6f7287c3b015cb2c`. The 90 changed files are all in frontend. The backend, runtime dependency versions and API contracts remain those of the approved application.

| Draft and branch | Parent | Increment ending at | Run for this commit |
|---|---|---|---|
| [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) `fix/frontend-accessible-layouts` | `740563d7` | [ad18ff5d1257b5d58ba22f462b86553482c7cb18](https://github.com/sinamoghtaderfar/mallbyte/compare/740563d7cdb0395be669f1f973c6682b7e7ca48b...ad18ff5d1257b5d58ba22f462b86553482c7cb18) | [CI 52638725161](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52638725161) |
| [#89](https://github.com/sinamoghtaderfar/mallbyte/pull/89) `fix/frontend-commerce-recovery` | `ad18ff5d` | [7cfbe1c399a6452b0eaa92b6aa7999d95fb66ff0](https://github.com/sinamoghtaderfar/mallbyte/compare/ad18ff5d1257b5d58ba22f462b86553482c7cb18...7cfbe1c399a6452b0eaa92b6aa7999d95fb66ff0) | [CI 52639083548](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52639083548) |
| [#90](https://github.com/sinamoghtaderfar/mallbyte/pull/90) `fix/frontend-public-discovery` | `7cfbe1c3` | [b1248baf38a18f260bb626832845299955d3c476](https://github.com/sinamoghtaderfar/mallbyte/compare/7cfbe1c399a6452b0eaa92b6aa7999d95fb66ff0...b1248baf38a18f260bb626832845299955d3c476) | [CI 52639134469](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52639134469) |
| [#91](https://github.com/sinamoghtaderfar/mallbyte/pull/91) `refactor/frontend-route-payloads` | `b1248baf` | [289b1f4a0e20ab5b1952f60901d7d6f0d25a9527](https://github.com/sinamoghtaderfar/mallbyte/compare/b1248baf38a18f260bb626832845299955d3c476...289b1f4a0e20ab5b1952f60901d7d6f0d25a9527) | [CI 52640304462](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52640304462) |
| [#92](https://github.com/sinamoghtaderfar/mallbyte/pull/92) `fix/frontend-workspace-usability` | `289b1f4a` | [263c62cf4198c94ac537aed450d4221d010e58d6](https://github.com/sinamoghtaderfar/mallbyte/compare/289b1f4a0e20ab5b1952f60901d7d6f0d25a9527...263c62cf4198c94ac537aed450d4221d010e58d6) | [CI 52669457057](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52669457057) |
| [#93](https://github.com/sinamoghtaderfar/mallbyte/pull/93) `refactor/frontend-storefront-demand` | `263c62cf` | [eaaaec20cd135f3d11259fcb9afd3e385ad59116](https://github.com/sinamoghtaderfar/mallbyte/compare/263c62cf4198c94ac537aed450d4221d010e58d6...eaaaec20cd135f3d11259fcb9afd3e385ad59116) | [CI 52672879309](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52672879309) |
| [#94](https://github.com/sinamoghtaderfar/mallbyte/pull/94) `fix/frontend-translated-layouts` | `eaaaec20` | [e869eda3fc5540453d276cd3ab7f9a9a866aebf5](https://github.com/sinamoghtaderfar/mallbyte/compare/eaaaec20cd135f3d11259fcb9afd3e385ad59116...e869eda3fc5540453d276cd3ab7f9a9a866aebf5) | [CI 52673579174](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52673579174) |
| [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) `fix/minimatch-security-11-0-25` | `4cd0cfdc` | [29f7fdb7d2295135342a95db1ad26b5a29417da8](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13...29f7fdb7d2295135342a95db1ad26b5a29417da8) | [CI 52818758199](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52818758199) |
| [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96) `fix/frontend-mobile-loading` | `e869eda3` | [d566360766c62ac8f4aeb5447c0761edd80bdebb](https://github.com/sinamoghtaderfar/mallbyte/compare/e869eda3fc5540453d276cd3ab7f9a9a866aebf5...d566360766c62ac8f4aeb5447c0761edd80bdebb) | [CI 52819865500](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52819865500) |

The #96 branch first carries [the #95 patch](https://github.com/sinamoghtaderfar/mallbyte/compare/e869eda3fc5540453d276cd3ab7f9a9a866aebf5...d5e7b5a03a30f3eb8ecc91467444812b26fc387e) at `d5e7b5a03a30f3eb8ecc91467444812b26fc387e`. [The rendering change alone](https://github.com/sinamoghtaderfar/mallbyte/compare/d5e7b5a03a30f3eb8ecc91467444812b26fc387e...d566360766c62ac8f4aeb5447c0761edd80bdebb) starts there. The integration sequence uses exactly one copy of the security patch.

## What changed and why

| Priority | Observed friction | Implementation and evidence |
|---|---|---|
| High | At 320 px the admin orders document measured 555 px and seller orders 392 px. The active account and seller links could sit entirely outside the viewport. | Contained off-screen table labels, let translated controls wrap and reveal the active link within the rail. Both documents measured 320 px afterwards. RTL navigation stays at the same vertical offset. |
| High | A long unbroken search widened the document to 1,870 px. An invalid range replaced good results. A failed request had no direct retry. | Responsive query typography, bounded removable chips, linked price errors and retry on the existing URL. Mobile apply moves focus to the results. |
| High | Product detail moved during loading. Only six thumbnails were reachable. | Match the loading structure to the gallery and summary. Reserve a square image, keep every thumbnail reachable and show a discount only once per card. The eight-image regression and the CLS observations below cover both issues. |
| High | Checkout failures could occur outside the viewport. Quantity and removal controls were ambiguous when repeated. | Focus the order error, connect coupon errors, hide redundant address navigation at checkout and associate controls with the relevant item. The server still owns totals. No change to payment, cart mutation ordering or retry semantics. |
| High | Wide operational tables did not consistently offer a keyboard scroll target. Some active subsections were off screen. | Localized overflow guidance and a focusable group only when needed. Covered orders, sellers, inventory, transfers, shipments, returns, audit details, financial and chart data, CMS, roles and observability. Navigation and table improvements preserve row actions and report sequencing. |
| Medium | The address form lacked useful autofill hints. A selected support conversation could open below a long list. | Shipping autofill, a jump to saved addresses, contextual actions and focusable errors. Ticket selection and close restore context without focusing background refreshes. Wishlist and review actions identify their subject. |
| Medium | A missing banner left a blank surface. The homepage could show a link to absent categories. | Use actual featured products, localized fallback copy, accessible FAQ navigation and bounded images. Keep the CMS destination safety checks. No fabricated ratings, stock or offers. |
| Medium | Eager private route prefetching, unused translation strings, an unused font preload and requests for invisible filters consumed bandwidth. | Limit speculative routes, split customer messages, load mono on demand and defer hidden references. Start featured products immediately, fetch four displayed records and request lower rows near visibility or keyboard focus. Abort stale reads and prevent abandoned view tracking. |
| High | In the development build React repeated the first featured product read before scrolling. | Chromium recorded exactly two identical featured queries despite cancellation. Schedule the initial reads in a microtask and skip discarded mounts. Keep the existing observer and abort cleanup. Confirm immediate featured loading, one fetch per lower section, and fallback without intersection observation. |
| High | Mobile German and Turkish download labels, German shipment controls and long tracking codes could overflow or clip. German profile controls could be obscured. | Bound card actions to the available space, wrap carrier and tracking content, allow localized notification text to break and keep switches usable. Keep order status pills intact inside the scrollable table. |
| High | A history response lacking an availability summary rejected without a message. The return form could show “Order not found” and no retry. | Separate the absence of an error from an empty error message. The translated failure title and GET-only retry stay available. No quantities or claims are inferred from incomplete data. |
| Medium | A single seller catalog page contained two disabled actions. The observability timestamp lacked contrast in the light palette. | Keep the count on a single page and both controls for multi-page navigation. Use the existing semantic status color at full opacity for the timestamp. |
| High | Two below-fold shelves animated 48 placeholders indefinitely until the visitor scrolled. | Use static placeholders with the original geometry and status. Reuse unchanged product rows. See the separate mobile measurements. |

### Boundaries

- The discovery, cart and checkout changes preserve the existing four locales and server-supplied amounts. UI controls never grant permissions. There is no new cache of customer data.
- Header and footer CMS requests use distinct placements. Product feeds use distinct filters. Authorization checks remain live. Combining checks across account changes or sharing completed session responses would require a separate security review.
- Malformed product IDs reach the localized missing-page boundary. Unknown URLs returned HTTP 404. A valid ID can identify an unpublished product inspectable by a seller or moderator. Its anonymous 404 still sets noindex and can leave an HTTP 200 shell. An upstream 503 does not establish absence. A stronger status guarantee for valid IDs needs an authenticated server-side visibility contract. No changes to the existing sitemap, canonical URLs or private noindex policy.
- Measurements used isolated synthetic services. No live payments, email, user data or changes to running development services. The tests verify frontend compatibility against the existing contracts. A full authenticated live Django browser run and production field telemetry remain separate work. See the [independent review handoff](frontend-review-handoff.md) for priorities.

## Browser coverage

A production Chromium pass opened 60 route and role pairs per locale, covering all 59 page entries including the catch-all, with two distinct support identities. It used direct navigation, reduced motion, synthetic identities, local API fixtures, a light preference for English, German and Turkish and a dark preference for Persian. Detail IDs represent one record each.

| Role | Screens inspected |
|---|---|
| Guest | Home, catalog, product, authentication, FAQ, CMS article, email verification, unknown URL |
| Customer | Cart, checkout, addresses, notifications, orders, order detail, payment, return form, profile, history, returns and detail, seller application and status, support, wishlist |
| Seller | Overview, analytics, financial statement, offboarding, orders and detail, catalog, product detail, create and edit, returns and detail, store |
| Administrator | Control center, categories, CMS, inventory, orders, returns and detail, seller directory and detail, offboarding, shipments and detail, users |
| Analytics | Financial reporting, analytics, finance controls, audit monitoring |
| Support, warehouse, observability and super administrator | Support inbox and ticket, transfers, metrics, incident workflows and super administrator console |

For each visit, check 320, 360, 390, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels. The script checked document width and sampled visible control and heading bounds outside intentional scroll regions. At 390 px it inspected language direction, main landmark, primary heading, robots and axe rules tagged WCAG 2 A/AA, 2.1 A/AA, 2.2 AA and best practice. The 240 visits produced 2,160 geometry samples. There was one main landmark per visit and no uncaught page exception. All 208 signed-in visits had noindex. The four unknown URL visits returned HTTP 404. Content availability and data state depended on the fixtures.

The sweep at `926f1917` found eight widths with document overflow, one clipped carrier selector and seven axe findings. Three involved snapshot contrast. Four involved the missing heading for a return history response without an availability summary. The seller report fixture with a different owner showed a safe failure. A separate matching-owner case checks the data presentation. No relaxation of ownership checks, report capacity or sequential loads was needed.

A separate Chromium run at 768 px with the browser default font set to 32 px showed no document overflow or off-screen controls in 14 German and Persian cases covering home, catalog, detail, cart, checkout, seller products and administrator orders. Forcing only the CSS root size to 200% without changing the responsive breakpoints caused overflow in those cases. A custom user stylesheet can still break the layout. Neither run constitutes a full screen-reader, device, high-zoom or WCAG conformance audit.

## Before and after

These are unedited Chromium viewport captures with synthetic data. Widths are in CSS pixels. The baseline is the approved application except for the last row, which compares the translated CSV action immediately before and after the final layout fix. Guest comparisons use the #96 production build. Other comparisons use the unchanged settled screens captured on #94. Open the image links for full resolution. The quantity and removal descriptions are available to assistive technology and do not change the cart text.

| Journey | Before | After |
|---|---|---|
| Home without a CMS banner, desktop | ![Home without a CMS banner, desktop before](ui-evidence/validation-2026-12/en-guest-home-1440-before.jpg) | ![Home without a CMS banner, desktop after](ui-evidence/validation-2026-12/en-guest-home-1440-after.jpg) |
| Home on a phone | ![Home on a phone before](ui-evidence/validation-2026-12/en-guest-home-390-before.jpg) | ![Home on a phone after](ui-evidence/validation-2026-12/en-guest-home-390-after.jpg) |
| Persian catalog and discount, dark mode | ![Persian catalog and discount, dark mode before](ui-evidence/validation-2026-12/fa-guest-products-390-before.jpg) | ![Persian catalog and discount, dark mode after](ui-evidence/validation-2026-12/fa-guest-products-390-after.jpg) |
| Product gallery and selection outline | ![Product gallery and selection outline before](ui-evidence/validation-2026-12/en-guest-products-1-390-before.jpg) | ![Product gallery and selection outline after](ui-evidence/validation-2026-12/en-guest-products-1-390-after.jpg) |
| Cart with repeated item controls | ![Cart with repeated item controls before](ui-evidence/validation-2026-12/en-customer-cart-390-before.jpg) | ![Cart with repeated item controls after](ui-evidence/validation-2026-12/en-customer-cart-390-after.jpg) |
| Checkout with a single saved address | ![Checkout with a single saved address before](ui-evidence/validation-2026-12/en-customer-checkout-390-before.jpg) | ![Checkout with a single saved address after](ui-evidence/validation-2026-12/en-customer-checkout-390-after.jpg) |
| Administrator orders and table guidance | ![Administrator orders and table guidance before](ui-evidence/validation-2026-12/de-admin-admin-orders-320-before.jpg) | ![Administrator orders and table guidance after](ui-evidence/validation-2026-12/de-admin-admin-orders-320-after.jpg) |
| Persian orders with RTL scrolling | ![Persian orders with RTL scrolling before](ui-evidence/validation-2026-12/fa-admin-admin-orders-390-before.jpg) | ![Persian orders with RTL scrolling after](ui-evidence/validation-2026-12/fa-admin-admin-orders-390-after.jpg) |
| Seller catalog with active navigation | ![Seller catalog with active navigation before](ui-evidence/validation-2026-12/en-seller-seller-products-390-before.jpg) | ![Seller catalog with active navigation after](ui-evidence/validation-2026-12/en-seller-seller-products-390-after.jpg) |
| German analytics download, 320 px | ![German analytics download, 320 px before](ui-evidence/validation-2026-12/csv-before.jpg) | ![German analytics download, 320 px after](ui-evidence/validation-2026-12/csv-after.jpg) |

## Measurement method

The final CDP profiles compare `740563d7` with `d5663607`. The historical Lighthouse table compares `740563d7` with `926f1917`, before the development replay and layout corrections. The mobile follow-up compares #94 and #96 under matched conditions. Treat the other numbers as single observations per profile, without statistical or real-user guarantees.

- Production Next.js 16.4.5 standalone served locally under Node 22. Playwright 1.58.2 used a single Chromium worker with isolated synthetic HTTP responses. The catalog supplied a set of 12 products with small generated SVG covers and a mix of availability and discounts. Responses waited 60 ms for ordinary reads and 180 ms on the CMS homepage. Real API, image processing, CDN and device costs can differ.
- Start a fresh browser context per URL and viewport. Use a second document navigation to the same URL for warm cache. Use CDP at 390 × 844 with a 3× CPU slowdown, 80 ms latency and 5 Mbps down, or 1440 × 900 with native CPU, 25 ms and 20 Mbps down. Both use 2 Mbps up. Load to DOM ready and a visible main heading, wait for network idle up to 12 seconds and allow another 1,150 ms. Count requests including preflight and prefetch. Use encoded lengths for wire bytes and browser resource entries for decoded script size.
- Observe FCP and LCP before input. Use the largest layout shift session with a one-second gap and five-second cap, excluding recent input. Click the header search box, type “paper” at 85 ms intervals and observe for 350 ms. Report the longest interaction event with an interaction ID at a 16 ms reporting threshold. On the warm listing also time the first product click to the visible matching detail heading. Script and layout durations use CDP deltas. They include other page work and cannot isolate React hydration. The heap is a point sample.
- Use Lighthouse 13.9.1 separately with standard simulated mobile and desktop profiles and a fresh Chromium process per URL. Its throttling, timing window and choice of largest element can differ from CDP. Use its total blocking time. No field INP was collected.
- Run builds and local browser tasks serially. The host has two physical cores. Exclude an interrupted comparison during heavy host load (load averages above 27, typing timed out). The final cold and warm CDP window ran with one-minute load between 2.4 and 3.4 and over 6 GiB available. The measurements can still include background host activity.

## Browser samples

Arrows run from the approved frontend to the combined #96 production build. Times are milliseconds. Wire size includes all CDP responses observed in the initial load window. Decimal kB use 1,000 bytes. RSC counts requests containing the Next router query parameter, including speculative loads. API counts include browser requests to API paths. Server-side reads and post-scroll demand are outside this window.

| Route | Width | Cache | FCP | LCP | CLS | Max interaction | Open detail |
|---|---|---|---|---|---|---|---|
| /en | 390 | cold | 1168 → 1656 | 3420 → 1656 | 0.021 → 0.000 | 56 → 32 | — |
| /en | 390 | warm | 408 → 420 | 1184 → 420 | 0.021 → 0.000 | 32 → 40 | — |
| /en/products | 390 | cold | 632 → 592 | 632 → 2124 | 0.017 → 0.000 | 104 → 40 | — |
| /en/products | 390 | warm | 832 → 384 | 832 → 1356 | 0.017 → 0.000 | 96 → 80 | 854 → 760 |
| /en/products/1 | 390 | cold | 772 → 492 | 2604 → 1992 | 0.312 → 0.000 | 40 → 40 | — |
| /en/products/1 | 390 | warm | 356 → 320 | 852 → 852 | 0.312 → 0.000 | 40 → 40 | — |
| /en | 1440 | cold | 336 → 340 | 1008 → 340 | 0.009 → 0.000 | 80 → 40 | — |
| /en | 1440 | warm | 192 → 144 | 608 → 144 | 0.007 → 0.000 | 104 → 112 | — |
| /en/products | 1440 | cold | 412 → 328 | 412 → 328 | 0.003 → 0.003 | 64 → 72 | — |
| /en/products | 1440 | warm | 312 → 312 | 312 → 312 | 0.003 → 0.003 | 64 → 48 | 424 → 395 |
| /en/products/1 | 1440 | cold | 356 → 412 | 904 → 948 | 0.205 → 0.000 | 48 → 64 | — |
| /en/products/1 | 1440 | warm | 252 → 284 | 596 → 656 | 0.205 → 0.000 | 72 → 56 | — |


### Requests and transfers

| Route | Width | Cache | Requests | RSC | API | Fonts | Wire kB | Change | JS kB |
|---|---|---|---|---|---|---|---|---|---|
| /en | 390 | cold | 42 → 33 | 7 → 2 | 8 → 6 | 4 → 3 | 434.9 → 351.5 | -19.2% | 237.8 → 223.7 |
| /en | 390 | warm | 42 → 33 | 7 → 2 | 8 → 6 | 4 → 3 | 76.5 → 30.4 | -60.2% | 0.2 → 0.2 |
| /en/products | 390 | cold | 46 → 39 | 6 → 2 | 7 → 5 | 4 → 3 | 395.5 → 365.5 | -7.6% | 224.9 → 225.7 |
| /en/products | 390 | warm | 46 → 39 | 6 → 2 | 7 → 5 | 4 → 3 | 43.7 → 36.9 | -15.5% | 0.2 → 0.2 |
| /en/products/1 | 390 | cold | 48 → 41 | 11 → 6 | 10 → 10 | 4 → 3 | 428.2 → 361.6 | -15.6% | 243.8 → 229.4 |
| /en/products/1 | 390 | warm | 48 → 41 | 11 → 6 | 10 → 10 | 4 → 3 | 64.8 → 35.8 | -44.8% | 0.2 → 0.2 |
| /en | 1440 | cold | 56 → 39 | 21 → 8 | 8 → 6 | 4 → 3 | 438.1 → 355.3 | -18.9% | 237.8 → 223.7 |
| /en | 1440 | warm | 56 → 39 | 21 → 8 | 8 → 6 | 4 → 3 | 76.2 → 33.9 | -55.5% | 0.2 → 0.2 |
| /en/products | 1440 | cold | 70 → 45 | 27 → 4 | 7 → 7 | 4 → 3 | 439.6 → 369.5 | -15.9% | 239.7 → 225.7 |
| /en/products | 1440 | warm | 70 → 45 | 27 → 4 | 7 → 7 | 4 → 3 | 67.5 → 39.0 | -42.2% | 0.2 → 0.2 |
| /en/products/1 | 1440 | cold | 59 → 42 | 22 → 7 | 10 → 10 | 4 → 3 | 430.9 → 361.0 | -16.2% | 243.8 → 229.4 |
| /en/products/1 | 1440 | warm | 60 → 43 | 23 → 8 | 10 → 10 | 4 → 3 | 65.1 → 32.8 | -49.6% | 0.2 → 0.2 |


### Browser work

| Route | Width | Cache | Decoded JS kB | Script ms | Layout ms | Used heap MB |
|---|---|---|---|---|---|---|
| /en | 390 | cold | 739.3 → 699.5 | 978 → 918 | 117 → 152 | 7.0 → 6.2 |
| /en | 390 | warm | 737.6 → 697.8 | 383 → 301 | 35 → 28 | 10.6 → 9.0 |
| /en/products | 390 | cold | 702.7 → 705.0 | 740 → 817 | 86 → 72 | 6.9 → 6.5 |
| /en/products | 390 | warm | 701.0 → 703.3 | 785 → 508 | 61 → 56 | 10.4 → 10.5 |
| /en/products/1 | 390 | cold | 761.2 → 720.4 | 1079 → 803 | 112 → 61 | 7.1 → 6.6 |
| /en/products/1 | 390 | warm | 759.5 → 718.8 | 379 → 377 | 41 → 36 | 9.6 → 10.9 |
| /en | 1440 | cold | 739.3 → 699.5 | 296 → 212 | 37 → 45 | 7.4 → 6.7 |
| /en | 1440 | warm | 737.6 → 697.8 | 163 → 119 | 14 → 8 | 10.7 → 10.1 |
| /en/products | 1440 | cold | 744.7 → 705.0 | 334 → 260 | 86 → 28 | 7.1 → 6.3 |
| /en/products | 1440 | warm | 743.1 → 703.3 | 309 → 221 | 11 → 12 | 9.7 → 9.4 |
| /en/products/1 | 1440 | cold | 761.2 → 720.4 | 339 → 284 | 21 → 21 | 7.6 → 6.8 |
| /en/products/1 | 1440 | warm | 759.5 → 718.8 | 307 → 234 | 12 → 10 | 11.4 → 10.4 |

## Historical Lighthouse profiles

The four scores use Lighthouse's standard zero to 100 scale. Metrics here belong to the earlier 740563d7 → 926f1917 runs. Blocking time comes from Lighthouse.

| Route | Profile | Speed | Accessibility | Best practices | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|---|
| /en/products | mobile | 67 → 75 | 100 → 100 | 96 → 96 | 100 → 100 | 1214 → 1194 | 3950 → 3487 | 905 → 644 | 0.017 → 0 |
| /en | mobile | 62 → 77 | 100 → 100 | 96 → 96 | 92 → 100 | 1213 → 1203 | 4946 → 1203 | 887 → 1108 | 0.021 → 0 |
| /en/products | desktop | 87 → 100 | 100 → 100 | 96 → 96 | 100 → 100 | 374 → 338 | 374 → 338 | 313 → 70 | 0.003 → 0.003 |
| /en | desktop | 96 → 99 | 100 → 100 | 96 → 96 | 92 → 100 | 360 → 352 | 1192 → 352 | 105 → 116 | 0.011 → 0.004 |

## Mobile follow-up on the final candidate

The earlier 1,108 ms homepage TBT prompted a separate investigation. Its immediate predecessor had scored 887 ms. A later diagnostic on #94 alone produced 614 ms. The single measurements are sensitive to host and scheduling variance. In that diagnostic Lighthouse attributed substantial work to script evaluation, rendering and layout. Its only binary best-practices miss came from the synthetic guest refresh returning HTTP 401. The guest bootstrap and its failure semantics are unchanged.

In the 390 × 844 Chromium test at 3× CPU slowdown, a visitor could leave the two lower shelves waiting below the viewport indefinitely. Their 48 moving background gradients stayed active after network idle. Both shelves failed the new regression. With the existing static skeleton style and memoized product shelves, all 48 elements still reserve space and the status announcements stay present. The same test found zero repeating animations.

| Three seconds without input | #94 | #96 |
|---|---|---|
| Home style recalculations | 181 | 0 |
| Home main-thread task time | 1,276 ms | 5 ms |
| Listing main-thread task time | 5 ms | 6 ms |

This probe measures work after loading. A separate Lighthouse run measured startup. Three paired samples per page used fresh mobile Chromium sessions on standalone production builds with identical fixtures. The order was #94 then #96, #96 then #94, and #94 then #96. One browser ran at a time. The only other dependency difference is the development-only security patch.

Across 65 measurements during these runs, one-minute load ranged from 2.90 to 4.80. At least 6.3 GiB was available. These samples do not isolate background CPU activity.

| Route | Build | TBT runs (ms) | Median TBT | Performance runs | Median performance | Median FCP | Median LCP | Max CLS | Median thread work |
|---|---|---|---|---|---|---|---|---|---|
| /en | #94 | 701, 1177, 552 | 701 | 82, 76, 86 | 82 | 1321 | 1321 | 0.000 | 4275 |
| /en | #96 | 280, 649, 571 | 571 | 94, 84, 85 | 85 | 1203 | 1203 | 0.000 | 2963 |
| /en/products | #94 | 1452, 1644, 793 | 1452 | 64, 60, 71 | 64 | 1236 | 3677 | 0.000 | 4555 |
| /en/products | #96 | 640, 593, 439 | 593 | 74, 74, 81 | 74 | 1266 | 3508 | 0.000 | 2688 |

All six final mobile runs scored 100 for accessibility, 96 for best practices and 100 for SEO.

## Acceptance and interpretation

| Target | Current evidence |
|---|---|
| LCP ≤ 2.5 s | All 12 final CDP observations met the threshold. Lighthouse mobile listing missed it with a 3.51 s median. Mobile listing cold CDP LCP increased from 632 to 2,124 ms. The two methods do not establish a uniform speedup. |
| CLS ≤ 0.1 | Met in the measured windows. The largest product detail shifts fell from 0.312 and 0.205 to zero. |
| INP ≤ 200 ms | Unverified. The largest observed post-change search interaction was 112 ms. No field INP was collected. |
| TBT ≤ 200 ms | Missed on both mobile routes in all three pairs. The earlier desktop samples met it. |
| Lighthouse performance ≥ 90 | Both earlier desktop scores exceeded 90. One mobile home run scored 94. The mobile medians of 85 and 74 still fall short. |
| Accessibility, best practices and eligible SEO ≥ 95 | Met on the measured routes. These scores do not certify every route or guarantee indexing. |

Median TBT improved about 18.5% on home and 59.2% on the listing against #94. The third home pair got about 19 ms worse. The home ranges overlap. The initial 1,108 ms and the follow-up median of 571 ms come from different sessions. Report the paired result separately. The disappearance of indefinitely repeating animations is directly reproducible. Precise timing gains vary with load.

The cold mobile home used nine fewer initial requests (21.4%) and two fewer API requests. Desktop listing RSC traffic fell from 27 requests to four. Warm listing-to-product navigation took 94 ms less on mobile and 29 ms less on desktop in the final CDP visit. An intermediate mobile run was 34 ms slower. Cold home mobile FCP rose 488 ms, desktop product LCP rose 44 ms, and the mobile listing remained variable. Loading a shelf on demand moves work to scroll or focus. It does not remove that work when the user visits it.

The largest cold JS response stayed at 72,121 bytes. Home and product detail each loaded 15 scripts instead of 16 on both profiles. Desktop listing followed that pattern, while mobile listing kept 15 and transferred an extra 829 bytes of JS. Home dropped 14,105 JS bytes (5.9%), product detail 14,344 (5.9%). Font transfers dropped from 96,888 to 73,460 bytes per cold page. Next.js and React startup work remains substantial. No speculative framework changes, delayed user validation or content removal were used.

## Targeted security correction

The [GitHub advisory for CVE-2026-162207](https://github.com/advisories/GHSA-p9q2-3w37-w9wr) lists 11.0.25 as the first patched 11.x release. This tree enters through the development dependency `@typescript-eslint/typescript-estree@8.76.0`, which accepts `^11.0.1`. Its presence matters for tooling that compiles untrusted glob patterns. The resolved package is development-only. No application import or new pattern input was introduced.

[Draft #95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) is intentionally independent. Its [single-file diff](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13...29f7fdb7d2295135342a95db1ad26b5a29417da8) starts on verified main. The approved Pre-Pillow candidate already has other frontend dependency fixes. The carried change after #94 has the same stable patch ID `abb16586e55897355093c8903f9b81de4718f513`. Apply once. Never replace the candidate lockfile with the older main tree.

| Lock entry | Before | After | Evidence |
|---|---|---|---|
| Nested minimatch | 11.0.13 | 11.0.25 | [npm metadata](https://registry.npmjs.org/minimatch/11.0.25), Node 20 or ≥22, BlueOak-1.0.0 |
| Nested brace-expansion | 5.1.4 | 5.1.6 | [Required minimum](https://registry.npmjs.org/brace-expansion/5.1.6) for the updated range, MIT |
| @isaacs/nonrecursive-glob-match | 1.1.0 | 1.1.13 | [Required minimum](https://registry.npmjs.org/@isaacs/nonrecursive-glob-match/1.1.13), BlueOak-1.0.0 |

Verified the three npm registry tarballs against the published SHA-512 digests and checked their metadata. Each tree retained minimatch 3.1.5 elsewhere. Only the three entries above changed, including the two dependency ranges inside the minimatch entry. The direct manifest, runtime dependency selection and CI policies remain unchanged relative to their respective parents.

| Isolated Node 22.24.0, npm 10.9.9 | #95 on main | #94 with the #95 patch |
|---|---|---|
| `npm ci`, then `npm ls minimatch brace-expansion @isaacs/nonrecursive-glob-match --all` | Both passed | Both passed |
| `npm audit --omit=dev --audit-level=low` | 3 findings, exit 1 | 0 findings, exit 0 |
| `npm audit --include=dev --audit-level=low` | 5 findings, exit 1 | 0 findings, exit 0 |

Neither audit reports minimatch. Standalone main retains findings for [Axios](https://github.com/advisories/GHSA-26pv-57r2-4g6r), [es-toolkit](https://github.com/advisories/GHSA-mc5p-3gj7-h877) and [semver](https://github.com/advisories/GHSA-rfgr-cjwv-66j6). The development audit also reports [parse5](https://github.com/advisories/GHSA-wp8c-jm64-5g84) and [Vite](https://github.com/advisories/GHSA-p4f5-76q4-ffq7). Their versions predate this change. Retain the approved fixes and recheck the resolved tree at integration. Do not waive these findings or the separate Python [Pillow advisory](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9).

## Validation record

All local work used isolated trees. The responsive and browser tests used a single Chromium worker. The CI links in the review map select the exact head SHAs. A successful individual job can coexist with a failed overall gate.

- The original phone navigation, table width, catalog and gallery checks reproduced failures before the corrections. Error recovery, right-to-left focus, malformed IDs and private visibility cases were added. The #91 CI run passed 1,289 unit and 157 browser tests.
- The focused account and table work passed 319 unit tests. The #92 browser suite passed 158 cases. The new catalog demand and cancellation checks failed against the earlier implementation. The focused run then passed 196 unit tests and 24 browser checks across the initial production run and a targeted recheck. The corrected test scrolls to the actual section and checks the product.
- The first #93 run found two identical featured reads during development effect replay. A profile recovery case also required a retry there. The duplicate reproduced with the development server and in Strict Mode. After the fix, five focused unit tests passed and the demand and session recovery checks passed twice each in development without retries. GitHub on `eaaaec20` passed 1,292 unit tests and 160 browser cases.
- Before #94, six new browser checks failed. The carrier case initially scrolled the hidden control into view, so the final test checks its original position as well. A unit check detected redundant seller navigation. The final focused run passed 64 unit tests and 19 browser cases. The production build passed. GitHub at `e869eda3` passed 1,292 unit tests in 143 files and 167 browser cases. The full-stack job includes a real Next.js render against Django and PostgreSQL. Browser workflows with mocked APIs remain separate.
- On #96 the repeating-skeleton test first failed on both lower shelves. The production build and six focused Chromium tests passed, including shelf demand, query recovery, filters, banners and checkout. The latest locale visits cover 12 cases at nine widths. The earlier #94 checks cover 64 cases at nine widths. Replacing only the affected rows in the original matrix leaves 240 route/role/locale results with zero recorded document overflow, off-screen control flags, axe violations or uncaught page exceptions. These are incremental results spanning revisions. Only the touched routes were rechecked on #96.

### CI and integration

Through #94 the frontend build, Chromium, runtime npm audit and full-stack jobs passed. The Python audit for Pillow blocked all seven heads. The development npm audit also failed on #92–#94 after the minimatch advisory appeared. The backend test job was cancelled on #89, #92 and #94 after about 1,217 seconds. A cancellation provides no passing result. There were no backend or timeout changes in this stack. The original #93 run was superseded by the corrected head. Use the linked jobs for current conclusions.

| Draft | Unit tests passed | Chromium passed | Django job | Failed audits |
|---|---|---|---|---|
| #88 | [1282](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52638725161/job/162894893621) | [154](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52638725161/job/162894893462) | [success](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52638725161/job/162894893045) | Pillow |
| #89 | [1286](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52639083548/job/162896095174) | [156](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52639083548/job/162896095220) | [cancelled](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52639083548/job/162896094330) | Pillow |
| #90 | [1289](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52639134469/job/162896261692) | [157](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52639134469/job/162896261109) | [success](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52639134469/job/162896261567) | Pillow |
| #91 | [1289](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52640304462/job/162900175936) | [157](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52640304462/job/162900175750) | [success](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52640304462/job/162900175751) | Pillow |
| #92 | [1289](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52669457057/job/162996894732) | [158](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52669457057/job/162996894718) | [cancelled](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52669457057/job/162996894646) | Pillow, minimatch |
| #93 | [1292](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52672879309/job/163008328961) | [160](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52672879309/job/163008329051) | [success](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52672879309/job/163008328563) | Pillow, minimatch |
| #94 | [1292](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52673579174/job/163010410408) | [167](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52673579174/job/163010409843) | [cancelled](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52673579174/job/163010410122) | Pillow, minimatch |

### Standalone security patch and current queue

At 19:34 UTC on 30 December 2026, the exact-head runs for [#95](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52818758199) and [#96](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52819865500) were still queued. No final conclusion was available. Check the linked runs before any integration decision. Do not infer the cause or override the checks.

The isolated main-based patch at `29f7fdb7` passed ESLint with ten warnings, production build, application TypeScript and all 1,070 Vitest tests in 129 files. The single-worker unit run took 462.06 seconds. Its two failed audits are listed separately in the security section. No failing local test or audit was ignored.

### Local check of the combined revision

Node 22.24.0, npm 10.9.9 and Next.js 16.4.5 ran in isolated containers. The combined candidate passed the production build, ESLint (zero errors and ten warnings), application typecheck, browser typecheck and all 1,292 Vitest tests in 143 files. The single-worker unit run took 504.68 seconds. The browser evidence above distinguishes the complete #94 suite from the targeted #96 recheck. There was no live customer traffic, shared worker or alternate authentication mode.

### Decision

Keep all drafts open for independent review. The dependency fix is verified in the combined lockfile. Release remains blocked. Do not treat a queued job or a cancelled backend run as a pass. At integration, follow #87, revalidate the backend candidate with the separately approved CI budget, preserve all security gates, verify the dependency tree again, rerun the complete gate on the exact assembled revision and check the remaining mobile targets on representative devices. Backend-dependent HTTP status guarantees, authenticated field measurements and any future image service changes are outside this frontend increment.
