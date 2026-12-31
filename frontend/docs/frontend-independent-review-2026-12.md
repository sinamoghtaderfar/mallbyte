# Independent frontend review, 31 December 2026

**Frontend engineering: closed. Release: blocked by Pillow.**

The review covers #88 to #97: the application range `740563d7cdb0395be669f1f973c6682b7e7ca48b` to `d566360766c62ac8f4aeb5447c0761edd80bdebb` (90 files, all in `frontend/`) and the documents at `23edc8047c18d5d4ca87e453dcf520a583788153`. It found two material defects. Both are corrected in separate drafts, with a failing test first. The js-yaml advisory is corrected in a third draft. The new drafts are [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98), [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99) and [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100).

**Final combined frontend revision: `3466d480ceb710c3b555cdb97ec8fe065c61d35d`** (#100). It contains #88 to #97, one copy each of the minimatch and js-yaml corrections, and both defect corrections.

## Verdict for every draft

"Accepted" means that the increment may enter the controlled integration. No draft is ready for release.

| Draft | Reviewed commit | Verdict | Reason or condition |
| --- | --- | --- | --- |
| [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) | `ad18ff5d1257b5d58ba22f462b86553482c7cb18` | Accepted with #100 | The new wrapping rule cut words inside buttons |
| [#89](https://github.com/sinamoghtaderfar/mallbyte/pull/89) | `7cfbe1c399a6452b0eaa92b6aa7999d95fb66ff0` | Accepted | Labels, focus and errors only; totals and payload unchanged |
| [#90](https://github.com/sinamoghtaderfar/mallbyte/pull/90) | `b1248baf38a18f260bb626832845299955d3c476` | Accepted with #99 | The homepage hero collapsed between two answers |
| [#91](https://github.com/sinamoghtaderfar/mallbyte/pull/91) | `289b1f4a0e20ab5b1952f60901d7d6f0d25a9527` | Accepted | 48 account pages became static; they contain no private data |
| [#92](https://github.com/sinamoghtaderfar/mallbyte/pull/92) | `263c62cf4198c94ac537aed450d4221d010e58d6` | Accepted | Keyboard access to wide tables; the return retry only reads |
| [#93](https://github.com/sinamoghtaderfar/mallbyte/pull/93) | `eaaaec20cd135f3d11259fcb9afd3e385ad59116` | Accepted | Obsolete reads are cancelled; each shelf loads once |
| [#94](https://github.com/sinamoghtaderfar/mallbyte/pull/94) | `e869eda3fc5540453d276cd3ab7f9a9a866aebf5` | Accepted | Corrects the 8 overflows and 7 axe findings of its own survey |
| [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) | `29f7fdb7d2295135342a95db1ad26b5a29417da8` | Accepted | Apply once. #96 carries the identical patch as `d5e7b5a03a30f3eb8ecc91467444812b26fc387e` |
| [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96) | `d566360766c62ac8f4aeb5447c0761edd80bdebb` | Accepted | Waiting shelves no longer animate; content unchanged |
| [#97](https://github.com/sinamoghtaderfar/mallbyte/pull/97) | `23edc8047c18d5d4ca87e453dcf520a583788153` | Accepted | Its homepage shift of 0 and its clean audits need the context below |

## js-yaml correction: #98

[GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j) (CVE-2026-162278) was published on 30 December 2026 at 21:02 UTC. The clean audits in #97 are older, so they were correct when they were taken. #98 (`0935451fcd019856cfa755680f99e40bc6eb8541`) starts at `main` and changes one lockfile entry from 4.3.2 to 4.3.3. The combined stack carries the same patch once, as `815931a022645b7593269ada533c9cf33c716846`.

| Check | Result |
| --- | --- |
| Official package | SHA-512, SHA-1 and both registry signatures valid; `lib/` identical to the GitHub tag 4.3.3 |
| Compatibility | Only `@eslint/eslintrc` depends on it, with the range `^4.3.2`; no installation scripts |
| `npm ci`, `npm ls --all` | exit 0; nothing else changed; `minimatch` stays at 11.0.25 and 3.1.5 |
| `npm audit --omit=dev` | 0 findings before and after |
| `npm audit --include=dev` | 1 high before, 0 after |
| ESLint, TypeScript, Vitest, `next build` | 0 errors, exit 0, 1,292 of 1,292, exit 0 |

The installation, tree, audit and quality rows were run on the combined lockfile. On `main` alone, #98 removes only the js-yaml finding; the older findings there are corrected by earlier drafts.

## Defects found and corrected

### Homepage hero collapses while it loads: #99

Without a CMS banner the hero reserved its picture space only until the page content arrived. With a large catalog the featured products arrive later (184 ms against 32 ms in the audit of #43). In between, the column was empty and the page moved twice. The API used for the published comparison answers in the opposite order, so its shift of 0 did not cover this case.

| Layout shift, 3 visits each | Baseline | #96 | Corrected |
| --- | --- | --- | --- |
| 390 px | 0.021 | **0.105** | 0 |
| 768 px | 0.003 | **0.216** | 0 to 0.004 |

### Words cut inside buttons: #100

#88 gave all shared buttons `overflow-wrap: anywhere`, which lets a neighbour squeeze a button below its longest word. "Search" on the category page broke in all four languages at every width, and the German purchase button broke at 1024 px. #100 uses `break-word` and lets the two paging controls wrap.

A scan of 60 routes in four languages at five widths counted 44 cut words on #96 and none on the final revision, without a clipped label or page overflow.

## What was checked

| Area | Evidence of this review | Result |
| --- | --- | --- |
| Scope | Diff of all 90 files read | No backend, configuration, session, cart store, endpoint or report admission file changed. Only optional cancellation signals were added to three product reads |
| Repeated requests | API calls per visit on 12 pages, on the production build and on the development server with React Strict Mode | Production: no address is asked twice, before or after. Strict Mode: 8 calls instead of 15 on the homepage, 10 instead of 12 on the list; a product view is recorded once instead of twice |
| Stale requests | Late answers for a superseded search and a left product page | Both cancelled. The baseline also recorded a view of the product that the reader had left; this is gone |
| Session, private data, cart, checkout, returns | Code read; component and browser suites | Server totals, payload and permissions unchanged |
| Deferred shelves | Component and browser suites | Each shelf loads once, by scrolling, by focus or without `IntersectionObserver` |
| Gallery | 12 pictures by keyboard, `en` and `fa`, 390 and 1440 px | All 12 reachable (6 before); the large view returns the focus |
| Search engines | Status, robots, canonical and language links of 29 addresses | Only change: malformed product numbers answer 404 instead of 200, now with header and footer |
| Layout and languages | 60 routes, four languages including Persian from right to left, 320 to 1440 px | No page overflow, no hidden current link, no page error. Status words that the baseline cut on phones are whole |
| Loading states and layout stability | 24 pages, two widths, three answer orders of 20 to 600 ms | Highest shift 0.014 on the final revision, 0.312 on the baseline |
| Accessibility | axe, WCAG 2.0 to 2.2 A and AA: 11 pages, four languages, 320 and 1440 px | 0 findings in 88 runs of the final revision |

The published evidence was recounted from the raw records: 2,160 layout samples and 240 axe runs. The CI logs show 1,292 Vitest and 167 browser tests at the exact heads of #94, #96 and #97.

## Performance evidence

The published measurements are genuine. Both builds used the same data, container limits and browser, and every visit rendered its real content.

Own control: five cold visits per build in alternating order, 390 px, 3× CPU slowdown, 80 ms latency, 5 Mbit/s and the answer times of the audit. Median and range in milliseconds:

| Page | Measure | Baseline | #96 | Final |
| --- | --- | --- | --- | --- |
| Homepage | LCP | 2,920 (2,548–3,316) | 596 (528–1,040) | 700 (496–944) |
| | Blocking time | 694 (514–949) | 397 (346–593) | 408 (337–576) |
| | Layout shift | 0.021 | 0 | 0 |
| | Requests, transfer | 42, 420 KB | 33, 342 KB | 33, 342 KB |
| Product list | LCP | 648 (476–1,104) | 588 (544–1,000) | 840 (432–1,224) |
| | Blocking time | 555 (398–654) | 449 (333–615) | 454 (335–637) |
| | Layout shift | 0.017 | 0 | 0 |
| | Requests, transfer | 56, 436 KB | 39, 364 KB | 39, 364 KB |
| Product | LCP | 2,264 (2,160–3,080) | 2,716 (2,216–3,148) | 2,428 (2,080–2,620) |
| | Blocking time | 493 (440–647) | 664 (437–934) | 446 (418–679) |
| | Layout shift | 0.312 | 0 | 0 |
| | Requests, transfer | 48, 418 KB | 41, 352 KB | 41, 352 KB |

- **Confirmed:** homepage LCP, because the heading is now part of the first HTML instead of waiting for the content request; layout shift; requests and transfer size. Two homepage shelves are deferred until the reader approaches them, not removed.
- **Likely, with overlapping ranges:** blocking time on the homepage and the list.
- **No clear change:** LCP of the list and the product page. The published rise of the list from 632 to 2,124 ms did not repeat.
- **Desktop:** the published Lighthouse runs at `926f1917` rose from 87 to 100 (list) and from 96 to 99 (homepage). They were inspected, not repeated.
- **Context:** the published blocking time gains of 18.5% and 59.2% compare #96 with #94, not with the baseline. #96 stops placeholders that had moved permanently since #93; the final revision has no running animation at rest.

Not achieved, and not a reason to reopen the work:

- Lighthouse mobile blocking time is 571 ms (homepage) and 593 ms (list); the target is 200 ms.
- Lighthouse mobile performance is 85 and 74; the target is 90. LCP of the list is 3.51 s; the target is 2.5 s.
- Field interaction times, real devices and a run against the live API were not measured.

## Validation of the final revision

| Check on `3466d480` | Where | Result |
| --- | --- | --- |
| Vitest | CI | 1,293 of 1,293 in 143 files |
| Browser suite | CI, development server | 169 of 169 |
| Browser suite | Local, production build, one worker | 169 of 169 |
| Backend suite | CI | 1,704 of 1,704 |
| ESLint, both TypeScript checks, `next build` | Local | 0 errors, 10 known warnings; exit 0 |
| Both npm audits | CI | 0 findings |
| Python audit | CI | 1 finding: Pillow |

Reused without repetition: the 2,160 layout samples and 240 axe runs of #94. The corrections after it touch only the hero placeholder, the wrapping rule of buttons and the paging row, and these were measured again here.

## GitHub CI

State of 31 December 2026 at the exact heads. In every run the Python audit fails because of Pillow, and the gate fails with it. All other failures are listed.

| Draft | Successful jobs | Other failures |
| --- | --- | --- |
| #88, #90, #91 | 12 of 14 | None |
| #89 | 11 of 14 | Backend job cancelled at 20 minutes |
| #92, #94 | 10 of 14 | Backend job cancelled at 20 minutes; complete npm audit (minimatch, corrected by #95) |
| #93 | 11 of 14 | Complete npm audit (minimatch) |
| #95 | 10 of 12 | None |
| #96, #97 | 11 of 14 | Complete npm audit (js-yaml, corrected by #98) |
| [#98](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52877065386) | 10 of 12 | None |
| [#99](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52878418803), [#100](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52883343946) | 12 of 14 | None |

## Remaining risks

| Risk | State |
| --- | --- |
| Pillow 13.0.0, GHSA-rr9w-vmjp-9cg9 | **Release blocker.** No patched release existed on 31 December 2026 |
| Mobile blocking time and score | Targets missed, documented |
| Valid but unpublished product numbers | HTTP 200 with `noindex`; a 404 needs a server-side visibility contract |
| Hero without featured products or after a failed request | Shift of 0.047 (390 px) and 0.094 (768 px); the baseline had 0.021 and 0.003. Below the limit of 0.1 |
| Backend job limit of 20 minutes | Successful runs need 14 to 17 minutes; three runs were cancelled. #86 raises the limit |
| Not covered | No signed-in run against a real Django server, no real device and no screen reader on the final revision |

## Integration order

Steps 1 to 20 of the [controlled plan in #87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) stay as they are. The frontend stack enters after its step 15, on a green head:

1. #88, #89, #90, #91, #92, #93, #94
2. #95 exactly once, through its copy in #96, then #96
3. #97 (documents)
4. #98 exactly once, through its copy in #99, then #99
5. #100
6. this report

Release #88 only together with #100, and #90 only together with #99. If #95 or #98 is merged on its own first, its copy in the stack becomes an empty change and must not be applied again. #86 must come first, because the stack runs the complete backend suite.

## Verdicts

- **Frontend engineering: complete and closed.** No material frontend defect is known on the final combined revision. A new optimization or review round needs a concrete material blocker.
- **Release readiness: not ready.** The Python dependency audit and the CI gate are red because of Pillow. Nothing was merged, deployed or bypassed.

The next mission is the authorized Pillow upgrade with the controlled integration, followed by the remaining financial prerequisites for Power BI.
