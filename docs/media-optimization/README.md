# Browser and worker measurements

> Historical evidence from the recorded exercise. The original images and any measurements are preserved. For current header and appearance behavior see the [design guide](../../frontend/docs/design-system.md).

Chromium ran against a separate PostgreSQL 16, Redis, Mailpit, Django and production-built Next.js project on loopback. The fixture used one approved print seller, one publicly listed product, two gallery images, stock and seven published promotions. The photograph was a 2,400 × 1,350 JPEG and the graphic was a transparent 900-pixel-wide PNG. Each phase used the same original files, product, first-party API, viewport height of 900 CSS pixels, default device scale factor and unthrottled network. An extra upload used for lifecycle verification was moved to a separate unpublished fixture product before the final comparison.

The [234 recorded navigations](browser-samples.csv) cover the original storefront, the first responsive implementation and the category layout fix. For each phase there are 54 guest and 24 authenticated samples. Each guest route used a fresh Chromium context, then a warm repeat. Authenticated checks used delivered OTPs, cleared the browser cache for the cold navigation and reused it for the warm navigation. CDP counted image responses and summed encoded transfer bytes, including response overhead. Cached responses can count without transferring bytes. Guest LCP and layout-shift entries were observed until network idle plus 200 ms. The shift measure sums entries without recent input during that navigation. Authenticated samples recorded transfer and image selection only. This small, local fixture measures neither production percentiles nor real-device decoding time.

## Cold 390px samples

| Visitor and page | Original bytes | Final bytes | Change | Original → final LCP (ms) | Original → final CLS |
|---|---:|---:|---:|---:|---:|
| guest / | 686,292 | 56,710 | -91.7% | 1216 → 1120 | 0.095 → 0.095 |
| guest /products | 637,984 | 14,632 | -97.7% | 856 → 1148 | 0.100 → 0.100 |
| guest /products?category=1 | 662,138 | 33,015 | -95.0% | 888 → 288 | 0.489 → 0.000 |
| guest /products?search=acer | 637,984 | 14,632 | -97.7% | 1080 → 1344 | 0.125 → 0.100 |
| guest /products/1 | 662,138 | 39,777 | -94.0% | 1188 → 1044 | 0.344 → 0.344 |
| artist /cart | 637,984 | 11,244 | -626,740 B | — | — |
| artist /checkout | 24,162 | 16,666 | -7,496 B | — | — |
| artist /seller/store | 24,162 | 28,432 | +4,270 B | — | — |
| curator /admin/super | 0 | 0 | +0 B | — | — |

## Category layout shift

At 390px, the intermediate cold sample worsened from 0.489 to 0.696 even as transferred bytes fell. Nine additional traces recorded the affected DOM nodes and API completion times. In one mobile trace, the filter controls moved the content grid by 48 px, the global promotion moved the main element by 90 px, and the category banner moved the grid about 359 px. The category introduction subsequently moved the banner another 114 px. These movements followed separately resolving API calls above the grid. The image containers already reserved their aspect ratios. The catalog also began with an empty server-side URL snapshot and fetched the unfiltered listing during hydration.

The category route now reads the public category, global banner and targeted banner in parallel on the server and includes the actual filters in the initial render. A bounded upstream timeout allows client recovery. The result count reserves its line. Later category selections still use the existing client filtering workflow. This moves three anonymous reads onto the request path and can increase time to first byte during API slowness.

| Viewport | Original / intermediate / final CLS | Original → final LCP (ms) | Original → final bytes | Three cold traces before fix | Three cold traces after fix |
|---|---|---:|---:|---|---|
| 390px | 0.489 / 0.696 / 0.000 | 888 → 288 | 662,138 → 33,015 | 0.441 / 0.303 / 0.303 | 0.000 / 0.000 / 0.000 |
| 820px | 0.271 / 0.271 / 0.000 | 1272 → 356 | 1,889,798 → 41,357 | 0.272 / 0.272 / 0.272 | 0.000 / 0.000 / 0.000 |
| 1440px | 0.204 / 0.294 / 0.000 | 1504 → 480 | 1,889,798 → 67,418 | 0.126 / 0.226 / 0.233 | 0.000 / 0.000 / 0.000 |

The cart moved from the original 625,468-byte JPEG to the 2,478-byte 160px file. The 320px card file was 5,866 bytes. Across viewports, timing and shift vary with hydration, processor load and the order in which other page content arrives. Seller settings now shows two additional images. Signed-in checkout did not show a transfer improvement in every sample. The desktop Super Admin landing screen displayed no product photographs in either version. Product-management preview delivery was separately exercised through the seller workflow.

## Storage and quality

The 19 fixture registrations retained 5,745,612 original bytes and added 59 derivatives totalling 1,555,682 bytes. Total image payload on disk grew to 7,301,294 bytes (+27.1%). This counts file contents, excluding database rows and filesystem allocation overhead. Logical duplicates across separate CMS records remain independently owned. The original photograph stayed byte-identical in the upload check.

| Product width | WebP bytes | RGB PSNR against same-size Lanczos reference |
|---:|---:|---:|
| 160 | 2,478 | 35.14 dB |
| 320 | 5,866 | 38.24 dB |
| 640 | 13,850 | 41.23 dB |
| 1200 | 31,006 | 42.67 dB |
| 1920 | 58,362 | 43.09 dB |

The red leaf outline and veins remain visible in the tablet gallery. Separate encoder tests inspect alpha and EXIF removal. Quality measurements describe this photograph only.

The 19 worker jobs accumulated 17.176 s of processing time, ranging from 175 to 1,789 ms per job, with a single prefork child on an i5-6300U. The worker container reached 232,718,336 bytes peak memory. Its cumulative CPU counter was 25.484 s at collection, including startup and subsequent upload verification. The worker child reached 200,948 KiB peak RSS. The original version had no derivative processing stage. No baseline worker CPU delta was measured. Budget storage for originals plus derivatives and validate throughput with representative production uploads before choosing concurrency.

## Screenshots

All three screenshots show synthetic catalog content. Photograph adapted from *Red Acer* by mendhak, distributed in Ubuntu Wallpapers under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The screenshots containing the adapted photograph use the same license.

[390px homepage](mobile-home.png) · [820px product gallery](tablet-gallery.png) · [1440px category](desktop-category.png)
