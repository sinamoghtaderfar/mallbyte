# Frontend audit

**Measured, main**, 25 December 2026, unless a line says otherwise. Production build of Next.js 16.4.5, laboratory browser Chromium 145.0.7632.6 from Playwright 1.58.2, medium dataset. The browser had [two CPU threads](BASELINE.md#limits-of-the-benchmark-stack). These are laboratory measurements on a development laptop and not data from real visitors.

## Result

- **On desktop the pages are fast.** On M every shop, account and seller page shows its largest content within about two seconds of a first visit. On L the home page and the product list need 2.4 and 2.9 seconds.
- **On a simulated slow phone the content arrives after 3.4 to 5.2 seconds.** Most of that time passes before the first API request, while the scripts load and run.
- **Visitors load everything twice.** A refused session check makes the page start again. The correction halves the requests of the home page and the product list.
- **The report pages show no figures on M with server defaults**, because the browser gives up after 15 seconds. With JIT off they need three to nine seconds.
- **Some staff screens read whole lists, page by page.** On M the shipment screen is complete after 109 seconds, an order opened by staff after two minutes, and the stock screen never.
- **Signed-in pages jump while they load.** The layout shift of cart, checkout, profile and orders is 0.34 to 0.82, and a good value is at most 0.1.
- **JavaScript is split well.** Most pages load 207 to 235 kB, and only pages with charts need the chart library. No page had a script error, and the Persian pages are as fast as the English ones.

## What a page downloads

The build has 61 routes. Sizes are gzip-compressed JavaScript for the first load of a page.

| Page type | JavaScript | Main reason |
| --- | ---: | --- |
| Shared by every page | 135 kB | React DOM 72 kB, Next.js router 46 kB, runtime |
| Storefront, account and most lists | 207 to 214 kB | plus Axios 24 kB, translations runtime 12 kB, icons 12 kB |
| Seller and admin forms | 215 to 235 kB | form and validation libraries |
| Six pages with charts | 321 to 340 kB | Recharts, 109 kB |

- Storefront visitors never download Recharts. Only the six chart pages need it.
- The administrator's start page downloads it as well. Its links to the chart pages are visible, so Next.js [fetches those pages in advance](https://github.com/vercel/next.js/blob/v16.4.5/docs/01-app/03-api-reference/02-components/link.mdx). The page therefore transfers 452 kB of JavaScript in 31 files, although it needs about 230 kB itself. This happens after the page is usable and costs traffic, not waiting time.
- No page uses `next/dynamic`, so a chart page waits for the chart library before it becomes interactive.
- Fonts are local, subset by script and in WOFF2. The Persian font is 46 kB, and the main Latin font 29 kB.
- Every page embeds the messages of the 19 public namespaces: 54 kB in English and 80 kB in Persian, or 15 and 18 kB compressed. Seller and admin pages get another 24 to 29 kB compressed. A [test](../../frontend/src/i18n/__tests__/route-namespaces.test.ts) keeps workspace messages off the storefront.

## How a page is rendered

The browser renders the pages, as [ADR-0006](../architecture/adr/0006-client-rendered-frontend.md) records. The server sends the frame, the headings and placeholders. The browser runs the scripts, checks the session and asks the API for the data. 119 of the 208 component files are client components, among them nearly every screen.

- **Hydration works.** No page reported a script error or a difference between the server's HTML and the first rendering in the browser. Its cost is part of the main thread times below and was not measured on its own.
- **The web server asks the API too**, in four places: title and description of a product, heading and banners of a category, CMS pages, and the sitemap. Only the sitemap is cached, for an hour. A product page therefore costs the API one request more than the browser sends.
- **The web server gives up after three seconds on a product page.** It then tells search engines that the product does not exist, see [PERF-24](FINDINGS_REGISTER.md#perf-24).

Loading product data on the server would shorten the wait on slow devices further. It would change an accepted decision. Correct [PERF-18](FINDINGS_REGISTER.md#perf-18) and measure again before anyone starts it.

## Desktop

Medians of three first visits with an empty cache, at 1440 by 900 pixels and without any throttling. Times are in milliseconds. The largest paint is LCP, layout shift is CLS, and blocking time is TBT.

| Page | First paint | Largest paint | Last API answer | Layout shift | Blocking time | Requests | API requests | kB | Largest paint, repeat visit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 400 | 2,020 | 2,043 | 0.23 | 82 | 72 | 15 | 472 | 1,460 |
| Home, Persian | 400 | 1,632 | 1,661 | 0.12 | 79 | 73 | 15 | 536 | 1,176 |
| Product list | 324 | 1,332 | 1,169 | 0.00 | 101 | 65 | 13 | 498 | 1,168 |
| Product list, Persian | 376 | 1,424 | 1,309 | 0.01 | 71 | 66 | 13 | 548 | 1,124 |
| Product detail | 376 | 1,420 | 1,365 | 0.22 | 19 | 64 | 14 | 451 | 644 |
| Sign-in | 356 | 356 | 511 | 0.00 | 0 | 25 | 1 | 370 | 220 |
| Cart | 292 | 292 | 756 | 0.34 | 0 | 55 | 8 | 374 | 140 |
| Checkout | 248 | 248 | 702 | 0.45 | 0 | 59 | 10 | 380 | 140 |
| Profile | 328 | 900 | 886 | 0.38 | 0 | 57 | 9 | 372 | 616 |
| Orders | 268 | 268 | 1,299 | 0.42 | 51 | 65 | 9 | 389 | 168 |
| Seller dashboard | 168 | 984 | 774 | 0.08 | 124 | 65 | 8 | 396 | 576 |
| Seller analytics | 296 | 1,020 | 1,375 | 0.14 | 171 | 66 | 10 | 525 | 660 |
| Seller orders, Persian | 284 | 1,264 | 1,037 | 0.06 | 157 | 77 | 8 | 477 | 824 |

- **Every page stays under 2.5 seconds**, the [limit for a good largest paint](https://web.dev/articles/lcp).
- On the sign-in, cart, checkout and orders pages the largest text belongs to the frame and is painted before the content. There the last API answer tells when the page is complete.
- A repeat visit transfers 2 to 134 kB instead of 370 to 548.
- The number of requests looks high. Between 2 and 44 of them per page are linked pages that Next.js [fetches in advance](https://github.com/vercel/next.js/blob/v16.4.5/docs/01-app/03-api-reference/02-components/link.mdx), 2 to 35 kB in total.
- Two hours earlier a first pass over the same pages gave the same layout shifts, except on the two home pages. Its largest paints differed by up to a third.

## Mobile

The same pages at 390 by 844 pixels with a four times slower CPU, 150 ms per round trip and 1.6 Mbit/s. These are the [default values of Lighthouse](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md) for a slow phone.

| Page | First paint | Largest paint | Last API answer | Layout shift | Blocking time | Main thread busy | Largest paint, repeat visit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 1,340 | 1,340 | 4,458 | 0.13 | 1,181 | 4,035 | 608 |
| Home, Persian | 1,516 | 4,956 | 4,671 | 0.12 | 1,050 | 4,159 | 2,740 |
| Product list | 1,324 | 5,140 | 4,693 | 0.02 | 1,027 | 3,878 | 2,012 |
| Product list, Persian | 1,408 | 4,908 | 4,468 | 0.02 | 876 | 3,503 | 1,936 |
| Product detail | 1,272 | 4,424 | 4,655 | 0.31 | 849 | 3,270 | 1,632 |
| Sign-in | 1,132 | 3,500 | 3,386 | 0.00 | 688 | 1,565 | 1,116 |
| Cart | 1,120 | 1,120 | 3,876 | 0.55 | 590 | 2,017 | 476 |
| Checkout | 1,128 | 1,128 | 3,939 | 0.82 | 715 | 2,294 | 468 |
| Profile | 1,156 | 1,276 | 4,038 | 0.67 | 811 | 2,145 | 476 |
| Orders | 1,092 | 1,092 | 4,395 | 0.52 | 726 | 2,304 | 456 |
| Seller dashboard | 1,144 | 4,300 | 3,969 | 0.36 | 957 | 2,066 | 1,960 |
| Seller analytics | 1,128 | 4,580 | 5,158 | 0.13 | 1,776 | 3,510 | 1,600 |
| Seller orders, Persian | 1,224 | 4,804 | 4,389 | 0.00 | 1,031 | 2,330 | 1,708 |

- **The content arrives after 3.4 to 5.2 seconds, and most of that time passes before the page asks for it.** In the third run the first API request left 3.0 to 4.6 seconds after the start. Until then the browser downloads and runs the scripts.
- **The largest paint is over 4 seconds on seven of 13 pages**, which [web.dev](https://web.dev/articles/lcp) calls poor. The English home page and the account pages only look faster. Their largest text is already in the server's HTML, and the content follows with the last API answer.
- **Blocking time is 590 to 1,776 ms.** The [usual goal](https://web.dev/articles/tbt) is under 200 ms. Storefront pages run their page scripts twice, see [below](#visitors-load-everything-twice).
- A repeat visit shows its largest paint after 0.5 to 2.7 seconds.

## Persian and right-to-left

| First visit | Home, English | Home, Persian | Product list, English | Product list, Persian |
| --- | ---: | ---: | ---: | ---: |
| Transferred, desktop (kB) | 472 | 536 | 498 | 548 |
| Largest paint, desktop (ms) | 2,020 | 1,632 | 1,332 | 1,424 |
| Last API answer, desktop (ms) | 2,043 | 1,661 | 1,169 | 1,309 |
| Last API answer, phone (ms) | 4,458 | 4,671 | 4,693 | 4,468 |

- A first visit in Persian transfers 50 to 64 kB more: 46 kB for the Persian font, and longer messages.
- The times are alike within the variation between runs. Only the largest paint of the home page on the phone differs a lot, 4,956 instead of 1,340 ms. That is not a slower page: in English a text of the server's HTML is the largest element, and in Persian it is the banner title from the API.
- The home page, the product list and a seller's order list all render from right to left at 1440 and 390 pixels. None of them is wider than the screen, shows an error message or reports a script error.

## Report pages

Measured on M, with 10,000 orders, one page after the other in one browser.

**With server defaults the report pages never show their figures.** The administrator's start page and the platform analytics page each ask for the dashboard and its time series. Each of these two requests ran for 30 to 43 seconds in the API, and the browser gives up after 15.

The abandoned requests go on in the web workers, and the next page finds none free:

| Step | What the browser got |
| --- | --- |
| Start page, third visit | None of its two reports. The lists of waiting sellers and returns and the cart also ran into the 15-second limit. |
| Platform analytics in Persian, right after the English one | The first answer of any kind after 8.3 seconds, then no figures |
| Finance overview (`/admin/financial`), right after that | The session request itself ran into the limit. The page showed "Sign in required" to a signed-in administrator. |

On L, the last of three visits to the start page ended with "Sign in required" after 16 seconds. The reports of the earlier visits still held every worker, so neither the menus nor the session request got an answer.

So one administrator who opens reports can make every visitor's page fail, and can appear signed out on the next page. The causes are [PERF-01](FINDINGS_REGISTER.md#perf-01), [PERF-10](FINDINGS_REGISTER.md#perf-10) and [PERF-08](FINDINGS_REGISTER.md#perf-08).

**With `jit=off` the same pages show their figures after three to nine seconds.** Medians of three cold loads on M:

| Page | Last answer, desktop (ms) | Last answer, mobile (ms) | Largest paint, mobile (ms) | Blocking time, mobile (ms) |
| --- | ---: | ---: | ---: | ---: |
| Administrator's start page | 3,345 | 6,563 | 4,220 | 1,069 |
| Platform analytics | 3,951 | 7,290 | 4,668 | 1,686 |
| Platform analytics, Persian | 3,783 | 8,848 | 5,788 | 2,259 |
| Finance overview, links without figures | 919 | 4,338 | 4,412 | 810 |

What remains has two parts:

- The dashboard and the time series run at the same time and take 2.1 to 3.2 seconds each. Their statements are the subject of [PERF-02](FINDINGS_REGISTER.md#perf-02) and [PERF-15](FINDINGS_REGISTER.md#perf-15).
- On the slowed phone these two requests start only 3.8 to 5.1 seconds after the page. The scripts have to arrive and run first, and the page then waits for session, profile and permissions one after the other.

Both analytics pages ask for the reader's permissions twice.

## Requests of a page

### Visitors load everything twice

A visitor's page sends its data requests, and about 0.2 to 0.7 seconds later it starts again and sends them a second time:

| Page | Data requests needed | Data requests sent |
| --- | ---: | ---: |
| Home | 7 | 14 |
| Product list | 6 | 12 |
| Product detail | 9 | 13 |

Every full page load first asks the API for a session. A visitor has none, so the API answers 401. The web client treats this like a sign-out, so that no private data stays visible: it [drops the answers](../../frontend/src/lib/api/client.ts) that are still under way and [rebuilds the whole page](../../frontend/src/features/auth/auth-provider.tsx). The new page starts again with empty placeholders and new requests. Signed-in users are not affected, because their session check succeeds.

**Prototype.** The browser received a changed script in which a refused session check changes nothing when nobody was signed in. A control run used the same tooling without that change. Medians of three visits on desktop, control and prototype:

| Page | API requests | Time of these requests, together | Largest paint, first visit (ms) | Largest paint, repeat visit (ms) |
| --- | ---: | ---: | ---: | ---: |
| M, home | 15 and 8 | 4.0 s and 3.6 s | 2,016 and 1,900 | 1,964 and 1,184 |
| M, product list | 13 and 7 | 3.1 s and 1.3 s | 1,696 and 1,692 | 1,748 and 1,108 |
| M, product detail | 14 and 10 | 1.6 s and 1.1 s | 1,508 and 1,136 | 1,048 and 688 |
| L, home | 15 and 8 | 8.2 s and 3.6 s | 2,352 and 1,808 | 2,612 and 1,396 |
| L, product list | 13 and 7 | 5.5 s and 1.9 s | 2,868 and 1,984 | 2,976 and 2,400 |
| L, product detail | 14 and 10 | 1.6 s and 1.1 s | 1,192 and 1,036 | 1,684 and 1,008 |

- No request was sent twice any more. The numbers include the session check itself, and their time is that of the last visit.
- On the simulated phone the home page was complete after 3.2 instead of 5.1 seconds, and the product page showed its largest content after 2.9 instead of 3.5. The first visit to the product list gained nothing there.
- The layout shift of the home page on M fell from 0.23 to 0.12, because the banner arrives only once.

**A simpler change breaks pages.** A second prototype skipped only the rebuild. The client then still dropped the answers that were under way, and nothing asked for them again. On M the product list showed "Could not connect to the server" and the product page "Could not load product", although the API had answered every request correctly. The correction therefore has to leave a visitor's running requests alone as well. After a real sign-out they must still be dropped ([PERF-18](FINDINGS_REGISTER.md#perf-18)).

### Signed-in pages wait for three steps

A signed-in page first renews the session, then reads the profile, and only then asks for its data. On this host that takes 0.1 to 0.2 seconds, and every step adds one more round trip on a slow connection. Each full page load of a signed-in user sends seven requests that do not depend on the page: session, profile, permissions, unread notifications, cart and two navigation menus.

### A click inside the application builds the frame again

A click on a link loads no document and renews no session. But five of the seven requests are sent again, because each page file builds its own header and footer ([PERF-22](FINDINGS_REGISTER.md#perf-22)).

| Step | New document | API requests | For header and footer | Last answer (ms) |
| --- | --- | ---: | ---: | ---: |
| Home to product list, visitor | no | 6 | 2 | 630 |
| Product list to cart, customer | no | 6 | 5 | 218 |
| Orders to profile, customer | no | 7 | 5 | 265 |
| Seller dashboard to analytics | no | 8 | 5 | 964 |
| Search in the header, customer | **yes** | 11 | 7 | 1,531 |

The search field in the header is an ordinary form. It loads the whole page again and renews the session, so every search counts against the sign-in limit of [PERF-08](FINDINGS_REGISTER.md#perf-08).

The notification bell asks for the unread count every 45 seconds, only while the tab is visible. That is 18 ms of a worker each time and no finding.

### The browser keeps little data

Three small stores hold what several pages share: the session, the cart and the number of unread notifications. Everything else belongs to the page on the screen, which asks for it again on each visit. No library remembers answers, so two parts of one page that need the same list both ask for it, as the [order detail](#long-lists-and-tables) does. The browser's own storage holds only a mark after a sign-out and the chosen appearance, and no token or business data.

This is simple and never shows old figures after a reload. No finding needs another state library.

### Permission requests of the browser

Site and API have [different origins](../deployment.md). Before a signed-in request to a new address the browser first sends an `OPTIONS` request. On desktop that was 4 to 7 per first page and one round trip each. The API answers it before any database work, and Chromium keeps the answer for [up to two hours](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Access-Control-Max-Age). One origin for both would remove these requests.

## Long lists and tables

Most lists ask for one page of 20 rows and offer page controls. Some do not: the stock, shipment and warehouse transfer screens, the order detail, the return form and a customer's list of returns. They follow the link to the next page until the list is complete, and show nothing of it before that ([PERF-25](FINDINGS_REGISTER.md#perf-25)).

First visits on desktop, one each on S and M, and the median of three on L:

| Screen | List requests | Rows on the page | Complete after | Page elements |
| --- | ---: | ---: | ---: | ---: |
| Stock and its movements, S and M | 191 and 1,910 | 3,820 and none | 17.9 s and never | 132,000 and unknown |
| Shipments, S and M | 47 and 470 | 940 and 9,400 | 6.5 s and 109 s | 27,000 and 264,000 |
| One order, opened by staff, S and M | 98 and 965 | | 7.1 s and 120 s | 700 |
| The same order, opened by its customer, S, M and L | 4, 8 and 52 | | 2.0 s, 3.3 s and 4.1 s | 700 |
| Order list for staff, S and M | 1 and 1 | 20 and 20 | 1.0 s and 0.9 s | 1,000 |

- **On M the stock screen never appears.** All 38,200 rows had arrived after six minutes. While the browser then built the table, the page reached the 3 GiB of memory that its container may use, and the system ended it. A computer with more free memory may get further, which was not tried. The numbers of this one run come from the gateway log and the kernel log, because the page could no longer report them.
- **Ten times the rows take 17 to 20 times as long.** The API counts and sorts the whole list for every page, and [a late page costs more than an early one](DATABASE_AUDIT.md#lists-count-and-sort-every-row).
- **The time follows the size of the platform and not the task.** The order detail shows one order, but it reads all shipments twice and all returns once to find that order's part. For a customer it reads only their own. The customers in the table have 5, 50 and 500 orders.
- **Others wait as well.** An open stock screen keeps up to two of the three web workers busy. On M the product list then takes 252 instead of 124 ms, and 527 instead of 216 ms at the 95th percentile. The API answers half as many of its requests per second.
- **On L nobody tried the stock screen.** It would send 19,100 requests, which take more than an hour at the speed of M (**estimate**).
- **The order list for staff has the opposite problem.** It reads one page, but offers no way to the next one ([PERF-07](FINDINGS_REGISTER.md#perf-07)).

No table draws only its visible rows, and with 20 rows per page none has to.

The API writes `https` into its links to the next page, because the production settings expect a TLS proxy in front. The benchmark has none, so its browser changed these links to `http`. Nothing else differs from the real screens.

## Interaction and layout

**Pages jump while they load.** Layout shift up to 0.1 is [good, and more than 0.25 is poor](https://web.dev/articles/cls). Eight of the 13 pages are over 0.1 on desktop and nine on the phone. Four pages are poor on desktop and six on the phone.

| Page | Shift, desktop and phone | What moves |
| --- | ---: | --- |
| Cart, checkout, profile, orders | 0.34 to 0.45, and 0.52 to 0.82 | The page is [one line high](../../frontend/src/features/auth/components/protected-route.tsx) until the session is known, so the footer stands in the visible area. Navigation and content then push it out. |
| Administrator's start page | 0.46 and 0.13 | The same |
| Seller dashboard | 0.08 and 0.36 | The figures push the sections below them down |
| Product page | 0.22 and 0.31 | The section below the product moves down when the product arrives. On the phone this happened twice in one of three runs. |
| Home page, visitor | 0.23 and 0.13 | The banner from the CMS is higher than its placeholder. On desktop it happens twice, because [visitors load everything twice](#visitors-load-everything-twice). |

[PERF-21](FINDINGS_REGISTER.md#perf-21) covers the signed-in pages, where the shift is largest.

**The phone is busy while it loads.** The main thread works for 0.4 to 1.8 seconds on desktop and for 1.6 to 4.2 seconds on the simulated phone. The long tasks in that time block taps and typing. They add up to at most 0.2 seconds on desktop, and to 0.6 to 1.8 seconds on the phone.

**Pages with charts are the busiest.** On the phone, seller analytics blocks for 1.8 seconds and platform analytics for 1.7 to 2.3, against 0.6 to 1.2 on every other page. They load and run the chart library, 109 kB compressed, and draw every figure in the browser.

## Images

The page weights above say nothing about real pictures. The demo pictures are placeholder graphics of about 5.5 kB, and the image optimization was switched off in the benchmark stack.

The effect of the optimized variants was [measured earlier](../media-optimization/README.md) with a photograph: the pictures of a visitor's home page at 390 pixels went from 686 kB to 57 kB (**historical**). The [image component](../../frontend/src/lib/media/responsive-image.tsx) still offers them at `4cd0cfdc`, in up to five widths, and pictures below the first screen load lazily.

One small gap remains. The [gateway](../../backend/deploy/nginx/mallbyte-api.conf) lets browsers keep every media file for 10 minutes. An optimized file never changes under the same name, so browsers could keep it much longer.

## Proposed corrections

| Finding | Correction | Priority |
| --- | --- | --- |
| [PERF-08](FINDINGS_REGISTER.md#perf-08) Page loads and header searches use up the sign-in limit | A separate limit for session renewal. End the session only after a 401 or 403. | P0 |
| [PERF-01](FINDINGS_REGISTER.md#perf-01) Report pages show no figures | JIT off for the application | P0 |
| [PERF-18](FINDINGS_REGISTER.md#perf-18) Visitors load everything twice | A refused session check leaves a visitor's page and requests alone | P1 |
| [PERF-25](FINDINGS_REGISTER.md#perf-25) Staff screens read whole lists | One page with page controls, search and filters in the API, and a filter for one order | P1 |
| [PERF-21](FINDINGS_REGISTER.md#perf-21) Signed-in pages jump | Keep the space while the page waits for the session | P2 |
| [PERF-22](FINDINGS_REGISTER.md#perf-22) Each page builds its own header and footer | Render them in the layout of each area | P2 |
| [PERF-23](FINDINGS_REGISTER.md#perf-23) An HTML error page is shown letter by letter | Show the general message instead | P2 |
| [PERF-24](FINDINGS_REGISTER.md#perf-24) A busy API makes products "not found" | Treat only the answer 404 as missing | P2 |
| No finding, optional | Load the chart library later, let browsers keep optimized pictures longer, serve site and API from one origin | [P3](OPTIMIZATION_ROADMAP.md#p3-optional) |

None of them changes the design, the texts, the four languages or the reading direction.

## Not covered

- Real devices, real networks and field data. The mobile profile is a simulation with four times slower CPU, 150 ms round trips and 1.6 Mbit/s.
- Interaction latency (INP) needs real interactions and is **not verified**. Total blocking time stands in for it.
- Accessibility was not audited again. No proposal here changes the Ink & Ember design, its contrast or its keyboard behaviour.
- The build was measured with one worker and no CDN. A CDN would change the time to first byte of static files.
