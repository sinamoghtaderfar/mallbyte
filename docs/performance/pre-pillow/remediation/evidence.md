# Evidence for the corrections

All data is synthetic. Raw logs stay on the laptop where the work was done and are not in Git.

**Environment:** laptop with two physical cores (four threads) and 16 GB, shared with a running development stack. PostgreSQL 16 and Redis 7 in disposable containers, Python 3.13, Node 22, Chromium from Playwright 1.58.2 with one worker. Heavy steps ran one after another.

## Red and green per correction

*Before* is the new test on the unchanged base of the branch. *After* is the same test with the correction. *Suites* are the affected suites on the branch, each on a new database.

| Finding | New tests | Before | After | Suites |
| --- | --- | --- | --- | --- |
| R-01, R-06 | `settlements/tests/test_ledger_locks.py` | 4 of 22 fail: the purchase waits for the payout, refund against purchase ends with SQLSTATE 40P01, both with the ledger switch on and off | 22 pass | 307 pass |
| R-02 | `settlements/tests/test_statement_export.py` | 2 of 3 fail: limits of 45,000 ms for every fetch, answer after the deadline | 3 pass | 165 pass |
| R-03 | `settlements/tests/test_payout_eligibility_limits.py` | 4 of 5 fail: no deadline, no refusal, two handlers without limits | 5 pass | 161 pass |
| R-04 server | `analytics/tests/test_report_admission.py` | 12 failures in 9 tests | pass | 518 before the third commit. One failed: the catalog export needed 7 queries instead of 6, see [changed tests](#existing-tests-that-were-changed). |
| R-04, one statement for both locks | `test_report_admission.py` and the unchanged query count in `test_export_rows.py` | 2 of 24 fail: 2 statements instead of 1, 7 queries instead of 6 | 73 pass with the neighbouring modules | complete run below |
| R-04 browser | `lib/api/reports.test.ts`, `report-capacity.test.tsx` and two `api.test.ts` | 9 of 21 fail | 25 pass | 445 pass |
| Translations of `apps/common` | `localization/tests/test_catalogs.py` | 1 failure | passes | with R-04 |
| R-05 components | `chart-failure.test.tsx`, `dashboard-plot-failure.test.tsx` | 4 of 4 fail, the page is empty | 4 pass | 388 pass |
| R-05 Chromium | `e2e/chart-loading.spec.ts` | 2 of 6 fail: aborted file (English) and 404 (Persian) replace the page | 6 pass, also against the production build | in the full runs below |
| R-07 | `accounts/tests/test_closing_check.py` | 4 of 6 fail, one for each query form. The other two check the results and pass. | 6 pass | 172 pass |
| Statistics of the demo data, second commit of #84 | `analytics/tests/test_marketplace_demo.py` | 1 of 1 fails: zero rows recorded for 20 orders and 60 lines | passes | 27 pass while autovacuum is running |
| R-08 | `observability/tests_hardening/test_platform_boot.py` | 1 of 8 fails: a session that is already open still finds the lock | 18 pass | same module |
| R-09 | `observability` retention tests | 1 of 11 fails: two runs delete at the same time after a lost session | 28 pass | same modules |
| Ruff | none, no behaviour changes | 10 findings | 0 in the combined tree | 293 pass |

**Does the R-01 test depend on the right thing?** With the advisory lock removed in a copy, 6 of the 20 tests written by then failed. So the tests also prove that two postings of one seller still exclude each other.

**What the refund and checkout tests check (R-06):** both orders of arrival, no 40P01, exact stock reservations, one posting per confirmation, complete rollback after an error between the lines of two sellers, free locks afterwards, and that the next purchase and the repeated confirmation succeed.

## Existing tests that were changed

No assertion is looser than on the base of its branch.

| PR | Change in existing tests |
| --- | --- |
| #82 | Only additions over the whole range. **But the second commit raised the query count of the catalog export in `test_export_rows.py` from 6 to 7, to allow for the separate account lock. That was the wrong answer:** the same extra statement later broke the budget of #57. The third commit removed the statement and put the 6 back. |
| #77 | Two tests of the former lock session were replaced by three for the lock of a batch. A refused run now also returns its numbers, and the test compares them. |
| #81 | An import and an unused loop variable, no assertion |
| #76, #84 | Only additions |
| #78, #79, #80, #83 | None, their tests are new files |

## Before and after

One run per value unless stated otherwise. L has 100,340 orders and 28,700 ledger entries for its largest seller.

### R-01: checkout beside a payout confirmation of the same store, L

| Seller | Main | #53 with #36 | Corrected |
| --- | ---: | ---: | ---: |
| Largest | 0.95 s | 11.86 s | **0.47 s** |
| Median, 288 entries | 0.23 s | 5.39 s | **0.20 s** |
| Payout itself, largest / median | 1.27 / 0.06 s | 12.18 / 5.77 s | 10.79 / 6.45 s |

The payout is not faster. That is PERF-02.

### R-02: total deadline of the seller statement CSV

With a budget of 2.5 s and fetches of 1 s the refusal arrived after 4.45 s before and 2.52 s after. Simulated fetches of 20 s now get 45, 25 and 5 s instead of 45 s each.

### R-03: payout eligibility, L

Before: 14.9 and 11.96 s for the largest seller, 6.47 and 5.96 s for the median one, without any limit. After: the same work with a deadline of 12 s. The figures are not faster.

### R-04: public pages and purchases beside seller reports, L

Three rounds of 30 s per configuration, no failed requests. Ranges are the lowest and highest value of the rounds. A visitor requests the public categories every 250 ms, whether or not the last answer has arrived. Two buyers keep buying: clear the cart, add a product and check out are together one purchase. Three sellers open the yearly analytics page, wait two seconds after its answer and open it again. "Large" is the largest seller with two median ones, "median" three median sellers. "Before" is the combination `af176b2a`, "corrected" the same combination with the nine drafts, before the third commit of #82. No payout, refund or closure ran meanwhile, so the other corrections have no part in the difference.

| Configuration | Sellers | Public request, median | 95 % within | Slowest | Over 1 s | Purchases | Purchase, median | 95 % within | Report pages complete / refused / too slow |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No reports, 3 workers | – | 0.09–0.11 s | 0.17–0.25 s | 0.45 s | 0 of 360 | 249 | 0.20–0.23 s | 0.38–0.45 s | – |
| **Before**, 3 workers, 2 slots | large | 14.13–18.06 s | 23.40–27.06 s | 27.57 s | 358 of 360 | 8 | 27.21–43.04 s | 32.09–43.39 s | 10 / 3 / 6 |
| | median | 11.29–13.87 s | 18.92–19.88 s | 20.35 s | 358 of 360 | 10 | 22.52–30.58 s | 23.67–30.58 s | 14 / 5 / 0 |
| Corrected, 3 workers, 2 slots | large | 0.30–0.35 s | 0.59–1.13 s | 1.43 s | 13 of 360 | 136 | 0.56–0.80 s | 1.63–2.40 s | 7 / 37 / 5 |
| | median | 0.31–0.36 s | 0.73–1.55 s | 1.72 s | 32 of 360 | 130 | 0.65–0.89 s | 1.62–3.06 s | 11 / 37 / 0 |
| **Corrected, 3 workers, 1 slot (default)** | large | 0.14–0.22 s | 0.27–0.78 s | 1.29 s | 2 of 359 | 203 | 0.26–0.40 s | 0.57–1.42 s | 4 / 85 / 3 |
| | median | 0.14–0.21 s | 0.34–0.71 s | 0.96 s | 0 of 360 | 198 | 0.29–0.41 s | 0.69–0.84 s | 6 / 83 / 0 |
| **Before**, staging, 2 workers, 2 slots | large | 19.03–23.54 s | 28.96–33.79 s | 34.63 s | 360 of 360 | 6 | 36.97–63.11 s | 36.97–63.20 s | 8 / 0 / 4 |
| **Corrected, staging, 2 workers, 1 slot** | large | 0.15–0.26 s | 0.42–1.30 s | 1.45 s | 18 of 360 | 176 | 0.33–0.55 s | 1.00–2.98 s | 0 / 80 / 6 |
| Corrected, 2 slots, tabs from before the release | large | 0.31–0.36 s | 0.73–1.48 s | 1.68 s | 20 of 360 | 135 | 0.60–0.74 s | 1.68–2.77 s | 0 / 46 / 8 |

**Limits of this measurement.** Load generator, web server and database shared one laptop with a running development stack. Rounds of the same configuration differ by up to a factor of three, so small differences between rows mean nothing. The sellers are more impatient than real ones: they reopen the page two seconds after a refusal. The large seller's yearly reports do not fit into the deadline every time, with or without this change.

### R-07: financial check before a store is closed, L

Two rounds, in seconds. The last step of a closure first locks the evidence and then runs the check. Every other step and the page itself run the check only.

| Store | Part | Before | Corrected |
| --- | --- | ---: | ---: |
| Ordinary (median), 288 entries | Check | 25.1 and 26.1 | 8.6 and 10.3 |
| | Locks | 19.4 and 19.8 | 4.5 and 3.6 |
| | Last step in total | **44.4 and 45.9** | **13.0 and 14.0** |
| Largest, 28,700 entries | Check | 18.2 and 17.9 | 15.6 and 12.7 |
| | Locks | 7.7 and 5.7 | 6.6 and 5.8 |
| | Last step in total | 25.9 and 23.6 | 22.2 and 18.5 |

The review had measured the check alone, with 18.59 and 17.12 s. The locks were found in this work. A first idea, to classify only the refund evidence of the seller, was wrong: it changed 20.7 to 19.0 s for the largest store and 24.8 to 27.1 s for the ordinary one, and was dropped. The plans of the slowest queries then showed the real causes.

Results stayed equal: byte-identical checklists, revisions, reports with samples and lock counts for all 10 sellers of S, before and after more than 400 rows of a disposable copy had been changed to contradict each other (712 findings of eight kinds), and an identical report for the whole platform.

### R-08: repeated initialization

| | main | Corrected |
| --- | ---: | ---: |
| A session that was already open found the old lock | 14 of 600 | 0 of 600 |
| A completely new run was refused | 0 of 1,440 | 0 of 1,440 |

The review described the second case as affected too. That was wrong.

### Demo command: which visit of autovacuum matters

Evidence check of one payout inside the transaction of the demo command, default data, code of #36:

| Statistics | Time |
| --- | ---: |
| No visit | 0.61 s |
| Visit to the tables that are over the threshold on #36 | 0.57 s |
| Visit to `orders_orderitem` too, as with the tests of #84 | **22.83 s** |
| After ANALYZE inside the transaction | 0.71 s |
| After another visit | 0.82 s |

On GitHub the large demo test took more than 933 s on the first commit of #84 and 54 s on the second. The backend job then needed 760 s instead of being stopped after 1,216 s.

## Checks of the combined revision `740563d7`

The local combination of `af176b2a` and the nine drafts. Every check in this table ran on this revision.

| Check | Result |
| --- | --- |
| Complete backend suite, pinned package versions, PostgreSQL 16 with autovacuum | **1,704 tests in 17 minutes, all pass.** Among them 271 for analytics, 170 for settlements, 201 for accounts and closing, 84 for orders, 79 for returns and 27 for payments. |
| `check`, `makemigrations --check --dry-run`, `migrate` on an empty database, `migrate --check`, `localization_catalogs --check`, `spectacular --validate --fail-on-warn`, `pip check` | All exit 0. The nine drafts add no migration. |
| Ruff over the whole backend | 0 findings |
| `compileall`, shell syntax, tests of the server and operations tools | Exit 0, 35 tests pass |
| Complete Vitest | 142 files, 1,282 tests, all pass |
| ESLint, production build, `tsc` for the application and for the browser tests | All exit 0. ESLint shows the same 10 warnings as before. |
| All 20 Playwright specs in Chromium, one worker, development server as on GitHub, in three parts | 150 of 151 pass. One navigation assertion timed out. See the trace analysis below. |
| The same specs against the production build | **151 of 151 pass**, in one run |
| A purchase over HTTP on a complete disposable stack, from the application of two sellers to refund, reports, downloads and sign-out | 46 of 46 checks pass, no error in the logs |
| `pip-audit --strict` | **Fails with one finding: Pillow 13.0.0**, GHSA-rr9w-vmjp-9cg9 |
| `npm audit`, with and without development packages | 0 findings |

**An earlier combination had failed.** On `33bbd9b9` one of 1,702 backend tests failed, in three subtests: 41 statements instead of 40 on the platform dashboard. #82 was corrected with its third commit, #84 got its second one, and everything above was run again or for the first time on the new combination.

**The failed browser test.** "A promoted OTP-only editor must obtain independent approval" in `auth-mfa.spec.ts` waits up to 10 s for `/admin/content`. Its trace shows that every request of the sign-in was answered correctly and that the page itself was not delivered in time. Cold development compilation under memory pressure is a possible cause. On a fresh development server the test passes in 15.1, 6.8 and 5.6 s, against the production build in 2.7 s. None of the drafts changes this page or this test. On GitHub the same limit stopped a test of `deep-screens.spec.ts` on #76, whose frontend is the one of main. The one retry allowed there passed.

**Why three parts.** The first run was stopped after 67 tests, because the computer had run out of memory. The unfinished file and all later ones followed in two smaller parts.

The original run reused the image comparisons and gateway tests of #75. The [independent review](final-review.md#final-admission-measurement) measured #82 again after its third commit.

## Reproduce

The new tests are part of each branch. From `backend/` in an isolated environment as described in [linux-verification.md](../../../linux-verification.md):

```sh
python manage.py test apps.settlements.tests.test_ledger_locks apps.settlements.tests.test_statement_export \
  apps.settlements.tests.test_payout_eligibility_limits apps.analytics.tests.test_report_admission --noinput -v 2
```

The first module needs #53 and #36, the second #70 and #36, the third #49 and #36, the last #74.
