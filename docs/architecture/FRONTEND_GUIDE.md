# Frontend guide

Verified on 1 January 2027 against `main` ([`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13)) and the [candidate](../PROJECT_STATUS.md#revisions) ([`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55)). The candidate holds the reviewed work of [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) to [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) and the earlier frontend parts of the performance program. None of it is merged.

**In short**

- One Next.js application serves the store, the customer account, the seller workspace and the administration in four languages.
- It decides only what to show. Django decides what an account may read or change, and it owns every amount.
- The candidate changes how pages load, how they fit small screens and how they work with a keyboard. It adds no page and no feature.
- Layout shift and request counts improved and were measured. The mobile targets for blocking time and for the performance score are still missed, on the product list also the one for the largest content.

## Structure

Next.js 16 with the App Router, React 19, TypeScript in strict mode, Tailwind CSS 4, next-intl 4, Zustand 5, Axios, React Hook Form with Zod, and Recharts. There is no component library: the design system is in the repository.

| Folder | Content |
| --- | --- |
| [`src/app/[locale]/`](../../frontend/src/app/%5Blocale%5D/) | 59 page templates. They stay thin and render a feature |
| [`src/features/`](../../frontend/src/features/) | 31 modules, one per subject. Most hold their own API calls, types, components and tests |
| [`src/components/ui/`](../../frontend/src/components/ui/) | The design system: buttons, inputs, dialogs, states, prices, tables |
| [`src/components/layout/`](../../frontend/src/components/layout/) | Header, footer, account and workspace navigation |
| [`src/lib/`](../../frontend/src/lib/) | API client, endpoint list, error texts, session storage |
| [`src/i18n/`](../../frontend/src/i18n/), [`messages/`](../../frontend/messages/) | Languages, formats, search engine links, translated texts |
| [`e2e/`](../../frontend/e2e/) | Browser tests |

```mermaid
flowchart LR
    B[Browser] -->|page request| P[Locale proxy]
    P --> S[Next.js server]
    S -->|public catalog and content, anonymous| A[Django API]
    S -->|HTML, scripts, texts of the area| B
    B -->|JSON with access token| A
    B -->|refresh cookie, only for /api/auth/| A
```

The server part of Next.js reads public data only: product metadata, the catalog header, content pages and the sitemap. Everything personal is requested by the browser. Background: [ADR-0006](adr/0006-client-rendered-frontend.md).

## Routes and areas

Every address starts with a language, for example `/fa/products/12`. The [proxy](../../frontend/src/proxy.ts) redirects an address without a language: first to the language chosen in the selector, then to the best match of the browser, then to English.

| Area | Routes | Shown to |
| --- | --- | --- |
| Public | Home, `products`, `products/[id]`, `pages/[slug]`, `faq`, `verify-email` | Everyone |
| `(auth)` | `auth` | Everyone |
| `(customer)` | Cart, checkout, orders, returns, addresses, profile, wishlist, support and the seller application | Signed-in accounts |
| `(seller)` | `seller/` with analytics, finance, orders, returns, products, store, closure | Sellers |
| `(admin)/admin` | `admin/` with orders, returns, shipments, inventory, sellers, categories, content, finance, monitoring, users, roles | Staff, by permission |
| `(operations)` | `warehouse/transfers` | Warehouse staff |

- One list assigns a guard to each administration area: [`admin-area-guards.ts`](../../frontend/src/features/auth/admin-area-guards.ts). An unknown area gets the general staff guard. Guards only hide; the API refuses.
- **On `main`** most pages bring their own header and footer. **Candidate:** the layout of an area holds them, so they stay in place between two pages and load menus and permissions again only after five minutes ([#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61)). A cart change is never overwritten by an older answer ([#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66)).
- **Candidate:** account pages are static files without private data ([#91](https://github.com/sinamoghtaderfar/mallbyte/pull/91)). Seller pages are created on request, so that the menu does not load every page of the area in advance ([#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61)).

## Design system

The [design system](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/design-system.md) describes colours, type, spacing and every shared component. Tokens live in [`globals.css`](../../frontend/src/app/globals.css).

- Light and dark appearance follow the saved choice. A small script applies it before the first paint.
- Fonts are served by the application itself. In the candidate the font for codes is loaded only where it is needed ([#91](https://github.com/sinamoghtaderfar/mallbyte/pull/91)).
- Actions with consequences ask through `ConfirmDialog`. Some older screens still use the plain browser question, see [known limits](#known-limits).
- New in the candidate: `TableScroll` for wide tables ([#92](https://github.com/sinamoghtaderfar/mallbyte/pull/92)), paged lists with their own request ([#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52)), a navigation placeholder ([#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58)) and still placeholders ([#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96)).

## Screen sizes

Every page is responsive: one layout serves phone, tablet and desktop. The largest change happens at 1,024 pixels.

| Part | Below 1,024 pixels | From 1,024 pixels (`lg`) |
| --- | --- | --- |
| Header | Menu behind a button, search in a row of its own | Menu always visible, search beside the logo |
| Menu of the account and the workspaces | A row that scrolls sideways | A column that stays in view |
| Filters of the product list | Behind a button | A column beside the products |
| Product, cart, checkout and order | One column | Two columns. In cart, checkout and order the summary stays in view |

- Below 640 pixels (`sm`) the choice of language and appearance moves into the menu, and confirmations open at the lower edge of the screen.
- A wide table scrolls inside its own frame, so that the page itself does not move sideways. In the candidate the frame also works with the keyboard ([#92](https://github.com/sinamoghtaderfar/mallbyte/pull/92)).
- Widths from 320 to 1,920 pixels were checked in a browser, see [accessibility](#accessibility). Real phones and tablets were not.

## Session

- The access token exists in memory only. The refresh token is a cookie that scripts cannot read. Browser storage holds no credential, only a mark that the user signed out and the chosen appearance.
- After a 401 the client refreshes once and repeats the request once. Several requests share one refresh.
- Each sign-in has a number. An answer that belongs to an earlier sign-in is dropped, also after a sign-out in another tab.
- **Candidate:** only 401 and 403 end a session. A limit or a server failure keeps it, waits for `Retry-After` and offers a button ([#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46)). Requests of a guest are no longer repeated when the session check ends ([#48](https://github.com/sinamoghtaderfar/mallbyte/pull/48)).

Code: [`client.ts`](../../frontend/src/lib/api/client.ts), [`session-storage.ts`](../../frontend/src/lib/auth/session-storage.ts), [`auth-provider.tsx`](../../frontend/src/features/auth/auth-provider.tsx). Rules of the server: [security](../security/README.md#sessions-and-tokens).

## Languages and direction

| Language | Direction | Digits |
| --- | --- | --- |
| English `en`, German `de`, Turkish `tr` | Left to right (LTR) | Latin |
| Persian `fa` | Right to left (RTL) | Persian, except in identifiers and codes |

- English is the source. Every text exists in all four languages: 3,415 messages each in the candidate. Tests fail on a missing key, a wrong placeholder or a text that an area does not load.
- Layout uses logical sides (`start`, `end`), so Persian needs no separate styles. Order numbers, addresses and codes stand in `<Ltr>`. Charts run left to right.
- Numbers, amounts and dates are formatted only through `useFormat()`. Dates use the Gregorian calendar in all languages.
- Names of products and categories come from the API in the language of the page, or in the original language if there is no published translation.

| Texts sent to the browser | On `main` | Candidate ([#91](https://github.com/sinamoghtaderfar/mallbyte/pull/91)) |
| --- | --- | --- |
| Store | Store and account texts together | Store texts only |
| Customer account | The same | Store and account texts |
| Seller, staff, warehouse | All texts | All texts |

Rules: [i18n conventions](../i18n/conventions.md). Adding a language: [i18n guide](../i18n/README.md#adding-a-language).

## Loading data

| Topic | On `main` | Candidate | Source |
| --- | --- | --- | --- |
| Loading state (skeletons) | Placeholders; some pages move when the data arrives | Placeholders have the size of the content and stand still while they wait | [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58), [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96), [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99) |
| Outdated requests (cancellation) | The answer is ignored | The request is also cancelled: search, lists, product page | [#93](https://github.com/sinamoghtaderfar/mallbyte/pull/93) |
| Repeated requests (deduplication) | Header data again on every page | Shared between the pages of an area | [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61) |
| Lower shelves of the home page (deferred content) | Requested at once | Requested when they come near the screen or get the focus | [#93](https://github.com/sinamoghtaderfar/mallbyte/pull/93) |
| Charts | Part of the page | Loaded after the figures. If a chart fails, the table stays | [#72](https://github.com/sinamoghtaderfar/mallbyte/pull/72), [#80](https://github.com/sinamoghtaderfar/mallbyte/pull/80) |
| Links loaded in advance (prefetch) | Nearly every visible link | Not for products, account links and support | [#91](https://github.com/sinamoghtaderfar/mallbyte/pull/91) |
| Stock, transfers, shipments and the customer's returns | All rows are loaded and filtered in the browser | One page at a time, filtered by the server | [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52) |
| Orders for staff | 20 orders in no fixed order, and no way to the others | All orders in pages, and the server filters by status | [#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45) |
| Returns for staff and sellers, orders of a customer, content lists | In pages, and filters apply to the loaded page only | The same | |
| Reports of one tab | In parallel | One after another, because the API calculates one report per account | [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) |

**Rule for every screen:** a loading state, an empty state with a next step, and an error message with a retry. A failed request must not leave an empty screen. Two error boundaries catch unexpected failures: one for every page below a language and one for content pages.

## Store

- **Discovery:** search, filters, order and page are part of the address, so a list can be shared and the back button works. In the candidate, active filters can be removed one by one and a wrong price range keeps the last good list ([#90](https://github.com/sinamoghtaderfar/mallbyte/pull/90)).
- **Product page:** the large view of a picture is a dialog and returns the focus. On `main` only the first six pictures can be reached, in the candidate all of them ([#89](https://github.com/sinamoghtaderfar/mallbyte/pull/89)).
- **Cart:** changes run one after another, and a failed change reads the cart again. Amounts come from the server.
- **Checkout:** address, optional code, one order for several sellers. In the candidate an error gets the focus and repeated buttons name their product ([#89](https://github.com/sinamoghtaderfar/mallbyte/pull/89)). The browser sends no `Idempotency-Key` yet, although the API supports it.
- **Currency:** catalog and order answers of the API contain no currency. Those pages therefore show amounts without one. Payment and finance pages show it.

## Accounts and workspaces

- **Customer:** orders, returns with pictures, support tickets, addresses and notifications. Filters of the order list apply to the loaded page only.
- **Seller:** the workspace shows data of the own store only. In the candidate a statement can answer "not available" when a past sale has no proven seller ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)). Meaning of the figures: [finance](../finance/README.md#reports-and-exports).
- **Administration:** each area needs its own permission. Staff without it see a message instead of the page. See [who may do what](../finance/README.md#who-may-do-what) for financial steps.

## Accessibility

What is built:

- Labels for every field, visible focus, a dialog that keeps and returns the focus, status texts in addition to colours, and reduced motion.
- **Candidate:** a wide table can be scrolled with the keyboard and says so ([#92](https://github.com/sinamoghtaderfar/mallbyte/pull/92)). The active link of a menu is visible on a phone ([#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88)). Words in buttons are not cut ([#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100)). Long translated labels wrap ([#94](https://github.com/sinamoghtaderfar/mallbyte/pull/94)).

What was checked:

| Check | Revision | Result |
| --- | --- | --- |
| axe, rules tagged WCAG 2.0 to 2.2 A and AA, 11 pages, four languages, 320 and 1440 px | [`3466d480`](https://github.com/sinamoghtaderfar/mallbyte/commit/3466d480ceb710c3b555cdb97ec8fe065c61d35d) | 0 findings in 88 runs |
| axe on 60 routes in four languages at 390 px | [`e869eda3`](https://github.com/sinamoghtaderfar/mallbyte/commit/e869eda3fc5540453d276cd3ab7f9a9a866aebf5), touched routes again on [`d5663607`](https://github.com/sinamoghtaderfar/mallbyte/commit/d566360766c62ac8f4aeb5447c0761edd80bdebb) | 0 findings in 240 runs |
| Page width on 60 routes at nine widths from 320 to 1920 px | The same | No page wider than the screen in 2,160 samples |
| 12 gallery pictures by keyboard, `en` and `fa` | [`3466d480`](https://github.com/sinamoghtaderfar/mallbyte/commit/3466d480ceb710c3b555cdb97ec8fe065c61d35d) | All reachable |

**This is not a statement of WCAG conformance.** Nobody has tested the final revision with a screen reader, on a real phone or with high zoom. A user style sheet that only doubles the text size can still break the layout.

## Search engines

- Each public page has a canonical address, links to its other languages and a description. Accounts and workspaces are never indexed.
- The [sitemap](../../frontend/src/app/sitemap.ts) lists the home page, the product list, the FAQ, content pages and products. It is rebuilt at most once an hour and reads at most ten pages per list.
- `SITE_URL` must be set in production, otherwise the links point to the development address. See the [environment reference](../operations/ENVIRONMENT.md).
- **Candidate:** a malformed product number answers 404 ([#90](https://github.com/sinamoghtaderfar/mallbyte/pull/90)). When the API is down, a product page no longer tells search engines to remove it ([#56](https://github.com/sinamoghtaderfar/mallbyte/pull/56)).
- A valid number of an unpublished product still answers 200 with `noindex`, because its seller may open it.

## Performance

All figures come from a laptop with synthetic data and mocked answers, never from real users. They show the direction of a change, not what customers will see.

**Comparison of three builds.** 390 × 844 pixels, processor slowed three times, 80 ms latency, 5 Mbit/s. Median with the lowest and highest value.

| Page | Measure | Baseline [`740563d7`](https://github.com/sinamoghtaderfar/mallbyte/commit/740563d7cdb0395be669f1f973c6682b7e7ca48b) | [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96) [`d5663607`](https://github.com/sinamoghtaderfar/mallbyte/commit/d566360766c62ac8f4aeb5447c0761edd80bdebb) | Final [`3466d480`](https://github.com/sinamoghtaderfar/mallbyte/commit/3466d480ceb710c3b555cdb97ec8fe065c61d35d) |
| --- | --- | --- | --- | --- |
| Home | Largest content, ms | 2,920 (2,548–3,316) | 596 (528–1,040) | 700 (496–944) |
| | Blocking time, ms | 694 (514–949) | 397 (346–593) | 408 (337–576) |
| | Layout shift | 0.021 | 0 | 0 |
| | Requests | 42 | 33 | 33 |
| Product list | Largest content, ms | 648 (476–1,104) | 588 (544–1,000) | 840 (432–1,224) |
| | Blocking time, ms | 555 (398–654) | 449 (333–615) | 454 (335–637) |
| | Layout shift | 0.017 | 0 | 0 |
| | Requests | 56 | 39 | 39 |
| Product | Largest content, ms | 2,264 (2,160–3,080) | 2,716 (2,216–3,148) | 2,428 (2,080–2,620) |
| | Blocking time, ms | 493 (440–647) | 664 (437–934) | 446 (418–679) |
| | Layout shift | 0.312 | 0 | 0 |
| | Requests | 48 | 41 | 41 |

The clear gains are the layout shift, the number of requests and the first view of the home page. For the product list and the product page the ranges overlap, so no gain in speed is proven there.

**Targets** for a phone, Lighthouse, median of three runs on [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96):

| Target | Home | Product list | State |
| --- | --- | --- | --- |
| Blocking time at most 200 ms | 571 ms | 593 ms | **Missed** |
| Performance score at least 90 | 85 | 74 | **Missed** |
| Largest content within 2.5 s | 1.20 s | 3.51 s | **Missed on the list** |
| Layout shift at most 0.1 | 0 | 0 | Met |
| Accessibility score at least 95 | 100 | 100 | Met on these pages |
| Response to input at most 200 ms | - | - | Not verified, no data from real users |

Method, all samples and earlier runs: [validation record](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-validation-2026-12.md) and [independent review](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-independent-review-2026-12.md#performance-evidence). Findings PERF-21 to PERF-25 and their state: [performance status](../performance/STATUS.md).

## Tests

| Kind | On `main` | Final revision [`3466d480`](https://github.com/sinamoghtaderfar/mallbyte/commit/3466d480ceb710c3b555cdb97ec8fe065c61d35d) |
| --- | --- | --- |
| Vitest, unit and component | 1,070 in 129 files | 1,293 in 143 files |
| Playwright, Chromium with a mocked API | 78 | 169 |

Commands, environments and what the tests do not cover: [testing](../testing/README.md). Set-up of the browser runner: [Playwright guide](../../frontend/docs/PLAYWRIGHT_E2E.md).

## Dependencies

- Runtime packages with known advisories on `main`: Axios, es-toolkit and one copy of semver. [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) updates them.
- Development only: parse5, Vite and another copy of semver ([#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40)), minimatch ([#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95)) and js-yaml ([#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98)).
- With all three the complete npm audit reports nothing. [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) and [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98) have copies inside [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96) and [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99) and must be applied once. See the [register](../PR_INTEGRATION_REGISTER.md#patches-that-exist-twice) and [dependency security](../security/README.md#dependency-security).

## Known limits

- The mobile targets above.
- If no product is featured, or its request fails, the top of the home page moves slightly: 0.047 at 390 px and 0.094 at 768 px. The limit is 0.1.
- The plain browser question is still used for some steps: cancelling an order, deleting a product, variant or picture, stock transfers, the support center and the monitoring page.
- Customer orders, seller returns, content lists and the status filter of staff returns filter only the loaded page.
- No signed-in browser run against a real Django server exists for the final revision. The integration check in CI covers a content page, the language redirect and one protected address.
- The application sends no Content Security Policy for its pages. See [security](../security/README.md#browser-protection).

## Where to change what

| Change | Start here |
| --- | --- |
| New page | A thin route in `src/app/[locale]/`, the screen in `src/features/`. Add the area to the guards and the navigation |
| New API call | [`endpoints.ts`](../../frontend/src/lib/api/endpoints.ts) and the `api.ts` of the feature. Add a mock for the browser tests |
| New text | `messages/en/` and the same key in `fa`, `de` and `tr`. Use a namespace that the area loads |
| New component | Look in `src/components/ui/` first. Extend it there, and the design system document with it |
| Amount or date | `useFormat()` and `<Price>`. Never calculate totals in the browser |
| Action with consequences | `ConfirmDialog`, a message for 409 and a retry for 503 |
| Before handing over | `npm run lint`, `npm run typecheck`, `npm run test:run` and the affected browser tests |
