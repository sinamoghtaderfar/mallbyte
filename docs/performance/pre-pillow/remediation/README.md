# Corrections after the independent review · 29 December 2026

The independent review of #44–#53 and #66–#75 found nine defects, R-01 to R-09. **Seven are corrected. R-03 now has limits and R-07 is much faster for ordinary stores, but the slow classification of refund evidence behind both is PERF-02.** Everything is a draft. Nothing was merged, released or activated, no data was changed, and #36–#75 were not modified.

**The release stays blocked.** Pillow has no fixed version ([below](#security)), #36 is not on main, and PERF-02, PERF-03 and Financial Snapshot Consistency are open.

| Document | Content |
| --- | --- |
| [evidence.md](evidence.md) | Red and green tests, measurements, checks of the combination |
| [integration.md](integration.md) | Order of integration and Power BI checklist |
| [ownership-plan.md](ownership-plan.md) | Plan for order lines without a recorded seller |
| [review-request.md](review-request.md) | What the next reviewer should compare and doubt |

## Status

| Finding | Root cause | Correction | Draft | State |
| --- | --- | --- | --- | --- |
| **R-01** Purchases wait for a payout | The payout locks the seller's account exclusively while it checks the whole statement. Checkout needs the same row. | Postings share the account lock with checkout and serialize on one advisory lock per seller | #83 | Corrected |
| **R-02** Statement CSV exceeds its deadline | Rows are read in steps that do not pass through Django. Each step got the full limit again. | The view checks the common deadline at every row | #78 | Corrected |
| **R-03** Payout eligibility without limits | #36 made it an expensive report, the limits of #49 did not cover it | The existing deadline and slot, also for the staff readiness report | #79 | Limited. The calculation is as slow as before (PERF-02). |
| **R-04** Reports occupy all web workers | One page sent three reports at once, one of them exempt from the slots. Staging has two workers for two slots. | One report at a time, no exemption for the seller page, one report per account, immediate refusal, reports of a tab one after another | #82 | Corrected as the owner decided |
| **R-05** A missing chart file removes the page | The nearest error boundary was the one of the route | Every plot has its own boundary with a translated note | #80 | Corrected |
| **R-06** Refund and purchase deadlock | Same exclusive lock as R-01, taken in another order | None of its own, R-01 removes the cause | #83 | Corrected, proven in both orders |
| **R-07** Closing check takes 17–19 s | Four query forms read far more than the store: all sale credits of the platform, every order against every line of the store, one classification twice, and a cursor that PostgreSQL plans for its first rows | Equivalent queries. No check was removed. | #84 | Reduced. Last step of a closure: 45 to 14 s for an ordinary store, 25 to 20 s for the largest. The rest is PERF-02. |
| **R-08** `initialize_platform` finds its own lock | The lock ended only when PostgreSQL noticed the closed session | Explicit release before closing | #76 | Corrected |
| **R-09** Two cleanups after a lost lock session | The lock lived in another session than the deletion | Each batch takes the lock inside its own transaction | #77 | Corrected. Retention stays off. |
| Ten Ruff findings | Import order, `zip` without `strict`, needless comprehensions, an unused variable | By hand, no rule disabled. One of them is corrected in #38. | #81 | Zero in the combined tree |

## Drafts

| PR | Finding | Branch | Built on | Head |
| --- | --- | --- | --- | --- |
| [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) | R-01, R-06 | `fix/settlement-lock-contention` | #53 and #36 | `7104f4efff317d34492b970613deb06018ba515d` |
| [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78) | R-02 | `fix/statement-export-deadline` | #70 and #36 | `1edb1d266c584c0d009a09b7e9e87de2607d1100` |
| [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79) | R-03 | `fix/payout-eligibility-limits` | #49 and #36 | `b3674f479c5d8385ca95a2b24a5b0e4ceb02ab74` |
| [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) | R-04 | `fix/storefront-report-admission` | #74 | `64b945c7299ef2591e63cb5aa7546ae997887853` |
| [#80](https://github.com/sinamoghtaderfar/mallbyte/pull/80) | R-05 | `fix/chart-load-failure` | #72 | `1801dce62233323cff6d1f3fcbc06d41289753de` |
| [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) | R-07 | `fix/store-closing-check-time` | #36 | `17fa17952986caa638398f8a691fe6b363a3ca71` |
| [#76](https://github.com/sinamoghtaderfar/mallbyte/pull/76) | R-08 | `fix/initialize-platform-lock` | main | `12f7525605997cfd4fac7f367adaf2ab6ba9777a` |
| [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77) | R-09 | `fix/task-log-retention-lock` | #64 | `677b68dffb2f46dd75a2bcf5a55a944a491009f6` |
| [#81](https://github.com/sinamoghtaderfar/mallbyte/pull/81) | Ten Ruff findings | `refactor/ruff-full-tree` | #52 | `da0a3d1bd9579a53ee009ddbdbdb543a99b4d188` |

Every draft targets `main` and contains its parents. Review only its last commit, the last two for #84 and the last three for #82. On each of these heads ten of the twelve CI jobs are green. The dependency audit fails because of Pillow and, without #37, sqlparse, and therefore the gate itself fails too.

## How many reports at the same time (R-04)

The owner decided that public pages and purchases come before reports. The number was chosen with a measurement on L: a visitor every 250 ms, two buyers, three sellers who keep opening the yearly view.

| Configuration, one year of analytics of the largest and two median sellers | Public request, 95 % within | Purchase, 95 % within | Purchases completed |
| --- | ---: | ---: | ---: |
| No reports, 3 workers | 0.17–0.25 s | 0.38–0.45 s | 249 |
| Before: 3 workers, 2 slots | 23.4–27.1 s | 32.1–43.4 s | 8 |
| Corrected, 3 workers, 2 slots | 0.59–1.13 s | 1.63–2.40 s | 136 |
| **Corrected, 3 workers, 1 slot: the new default** | **0.27–0.78 s** | **0.57–1.42 s** | **203** |
| Before: staging, 2 workers, 2 slots | 29.0–33.8 s | 37.0–63.2 s | 6 |
| Corrected, staging, 2 workers, 1 slot | 0.42–1.30 s | 1.00–2.98 s | 176 |

Three rounds of 30 s each, ranges over the rounds, no failed requests. A second slot costs purchases time even with a free worker, because each report also keeps a processor of the database busy. One slot is therefore the default. The price: over both groups of sellers 10 report pages were complete in the same time instead of 18, and 168 openings were refused instead of 74. The complete table is in [evidence.md](evidence.md#r-04-public-pages-and-purchases-beside-seller-reports-l).

More workers or longer limits were not used. The admission sits in front of the calculation, so PERF-06 can replace the three requests of the page by one without changing it.

## Found on the way

- **Translations that were never loaded.** Django did not know the catalogs of `apps/common`. Report refusals, forbidden status changes and protected deletions were English in every language, also on main. Corrected in #82, with a test over all catalogs.
- **The review was wrong about R-08.** It said that an immediate second run of the command can be refused. That was never observed for a new process (0 of 1,440). Only a session that was already open is affected (14 of 600).
- **One statement too many.** The complete run of the combination failed in one test: the platform dashboard needed 41 statements, and #57 allows 40. The account lock of #82 was a statement of its own. A test on its branch had shown that earlier, and the second commit of #82 had wrongly raised the number in that test. The third commit takes both locks in one statement, and both tests are [as they were](evidence.md#existing-tests-that-were-changed).
- **New tests made an old test too slow on GitHub.** The demo command loads its marketplace in one transaction. While the table of order lines had 49 dead rows from earlier tests, autovacuum stayed away. The new tests of #84 raised that to 64, above its threshold of 50. A worker then recorded the table as empty, PostgreSQL planned the payout checks for zero rows (22.8 s instead of 0.6 s each), and the job was stopped after 20 minutes. The command now refreshes the statistics itself, and on GitHub the test takes 54 s again. Any later draft with tests that create order lines would have met this.
- `docs/architecture/DATA_FLOW.md` and `diagrams/seq-refund.mmd` of #42 still describe the former exclusive lock of a refund. Update them when #83 is merged.

## What remains

| Risk | Consequence | Next step |
| --- | --- | --- |
| Financial reports of large sellers are slow | They are refused after 12 s. While one runs, others are refused. | PERF-02, PERF-03, PERF-06 |
| A payout check still takes 6–11 s on L | Refunds and payouts of the same store wait for each other. Purchases do not. | PERF-02 |
| A long CSV export holds the only slot for up to 45 s | Other reports are refused in that time | Scheduled exports for large periods, PERF-03 |
| Tabs opened before the release of #82 | They show the refusal until they are reloaded | Release frontend and backend together |
| A session that waits for an exclusive account lock can be delayed by a stream of purchases | Suspending a very busy store may take longer. Not observed. | Watch during the final load test |
| Closing a very large store still takes about 20 s on L | The browser stops waiting after 15 s, the server completes the decision | PERF-02. Until then refresh the case before repeating a decision, see the [runbook](../../../seller-offboarding.md). |
| The backend job on GitHub is stopped after 20 minutes, and the combination has 1,704 tests instead of 1,411 on main | By the times of the last 67 jobs, more than every fourth run would be stopped | Owner decides on a higher limit or a split job, see [integration.md](integration.md#decide-before-step-3-the-time-limit-of-the-backend-job) |
| Unresolved historical lines: 47, 2,018 and 341 in the old datasets | Reconciliation cannot be signed off | [Plan](ownership-plan.md) |

Rollback: none of the corrections has a schema change. Each draft can be reverted on its own; git did this on the combination without a conflict for all nine. #82 can also be relaxed by `REPORT_SLOTS=2` and a restart.

## Security

Checked at the beginning and at the end of the mission, on 29 December 2026: the newest release is 13.0.0 of 16 October. [GHSA-rr9w-vmjp-9cg9](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9) (CVE-2026-137940, medium) covers every version up to 13.0.0 and names no fixed one. The milestone 13.1.0 is due on 2 January 2027 and has one open issue. That is a plan, not a release.

`pip-audit` reports exactly this one finding for the combined revision. `npm audit` reports none, with and without development packages.

The audit, the gate and both policy switches are unchanged. No dependency was upgraded.
