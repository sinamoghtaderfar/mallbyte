# P2 execution report

> **1 January 2027.** The report below is unchanged. Three of the [observations](#found-on-the-way) at its end were corrected later: the lock test of `initialize_platform` in [#76](https://github.com/sinamoghtaderfar/mallbyte/pull/76), the shine of the placeholders in [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96), and the moving home and product page in the frontend drafts up to [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100). The independent review of these drafts is in [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75). The [performance status](../STATUS.md) gives the present state of every finding. The [proposal for the task log](PROPOSAL_TASK_LOG_RETENTION.md) and the [plan for the upload limits](PLAN_UPLOAD_LIMITS.md) belong to this report.

27 December 2026. This report covers the twelve findings with priority P2 of the [performance audit](../README.md). It records what was built, measured and left open. The audit itself and its evidence are unchanged.

In the evening of that day the owner approved three more tasks: the correction of #38, PERF-17 and PERF-19. This version contains them. The section [approved follow-up](#approved-follow-up) collects their results. The measurements of the other findings are older and were not repeated.

| | |
| --- | --- |
| Audit | [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43) at `d9cb9fa1` |
| Application baseline | `main` at `4cd0cfdc0ad24e6bad92b383d18b398289ff1a13` |
| P0 and P1 | #44 to #53, draft pull requests, unchanged by this work |
| P2 | #54 to #62, #64 and #65, draft pull requests |
| Remediation of uploads | #38, corrected with two new commits, still a draft |
| Merged, deployed or switched on | Nothing |

## Summary

| State | Findings | Count |
| --- | --- | ---: |
| Done, every acceptance criterion met | PERF-14, PERF-15, PERF-17, PERF-21, PERF-22, PERF-23, PERF-24 | 7 |
| Built and tested, has to wait for #38 | PERF-19 | 1 |
| Partly done, the rest is blocked | PERF-12, PERF-13, PERF-16 | 3 |
| Blocked by another pull request | PERF-06 | 1 |
| No longer justified by measurements | None | 0 |
| **Total** | | **12** |

What a user or an operator notices:

- **Exports no longer fill the memory,** except the payments export. The one that needed most takes 171 MiB instead of 1,266 MiB. Before, two catalog exports in a row killed workers of the API, and the visitor got an error (PERF-12).
- **Pages stay in place while they load.** The largest layout shift of the named private pages is 0.012 instead of 0.808, and usually 0.004 or less (PERF-21).
- **A step between two account or seller pages asks for less:** five requests fewer, for example 2 instead of 7 (PERF-22).
- **Lists and files are small on the way.** One hundred products take 2.8 kB instead of 59.7 kB, and the CSV file of the catalog 1.1 MB instead of 8.0 MB (PERF-14).
- **Failures do less harm.** An error page of the gateway is no longer shown letter by letter (PERF-23), and a product stays in search engines while the API is busy (PERF-24).
- **A broken report ends.** A scheduled report that kills its worker was started again every 35 minutes for ever. Now the third attempt is the last one (PERF-13).
- **The database works less.** A dashboard sends 34 statements instead of 135 (PERF-15). 19 duplicate indexes are gone, so new payments and shipments write 7 to 10 % less log (PERF-16). Neither shortens a request noticeably.
- **Two protections are ready and switched off.** The platform can delete old task logs (PERF-17), and it can limit uploads (PERF-19). Each needs a decision of its own before it is switched on.

What P2 does not change: the time of the slow reports and dashboards, and the time that short tasks wait behind them. PERF-01 (#44) shortens the reports, and PERF-02, PERF-03 and PERF-06 are still open.

**Nothing here is ready for release.** The release gate is red on every pull request because of two known vulnerabilities in Python packages, and Pillow has no fixed release. The measurements also found a [memory problem in #38](ISSUE_WEBP_UPLOAD_MEMORY.md), the open remediation of uploads. It is corrected there. See [what blocks every merge](#what-blocks-every-merge).

## Findings

### Status

| Finding | Problem | Status | Pull request | Branch | Commit | Depends on |
| --- | --- | --- | --- | --- | --- | --- |
| [PERF-06](../FINDINGS_REGISTER.md#perf-06) | Seller analytics adds up every sold line in Python | **Blocked** by #36 | None | None | None | #36 changes the same module and the ownership rules |
| [PERF-12](../FINDINGS_REGISTER.md#perf-12) | Exports are built in memory | **Partly done**, all but the payments export | [#60](https://github.com/sinamoghtaderfar/mallbyte/pull/60) | `refactor/bounded-memory-exports` | `fdb138f1` | #44, #49. The payments part needs PERF-03. |
| [PERF-13](../FINDINGS_REGISTER.md#perf-13) | Long reports block the only queue | **Partly done**, the limit for restarts. The question of a second queue is blocked by PERF-02 and PERF-03. | [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62) | `fix/bounded-report-restarts` | `d9fd4581` | #59, for the order of the migrations. The rest needs #36, PERF-02, PERF-03 and a new measurement. |
| [PERF-14](../FINDINGS_REGISTER.md#perf-14) | The API sends its answers uncompressed | **Done** | [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55) | `fix/gateway-response-compression` | `1dad2118` | #47 |
| [PERF-15](../FINDINGS_REGISTER.md#perf-15) | The dashboard sends 135 statements | **Done** | [#57](https://github.com/sinamoghtaderfar/mallbyte/pull/57) | `refactor/grouped-dashboard-counts` | `b3413c77` | Nothing |
| [PERF-16](../FINDINGS_REGISTER.md#perf-16) | 22 indexes exist twice | **Partly done**, 19 of 22 | [#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59) | `refactor/remove-duplicate-indexes` | `978e5bcd` | Nothing. The other three need #36 and #51. |
| [PERF-17](../FINDINGS_REGISTER.md#perf-17) | The task log is never cleaned up | **Done**, switched off | [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64) | `feat/task-log-retention` | `54f8cdb4` | Nothing. Switching it on needs an approval of its own. |
| [PERF-19](../FINDINGS_REGISTER.md#perf-19) | Uploads have no limit | **Built and tested**, switched off, has to wait for #38 | [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65) | `feat/upload-limits` | `3fd10646` | #38. Switching it on needs an approval of its own. |
| [PERF-21](../FINDINGS_REGISTER.md#perf-21) | Private pages jump while they load | **Done** | [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58) | `fix/session-bootstrap-layout-stability` | `6c051de4` | #46, #48 |
| [PERF-22](../FINDINGS_REGISTER.md#perf-22) | Each page builds its own header and footer | **Done** | [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61) | `refactor/persistent-page-frames` | `1cf3a2a9` | #46, #48, #58 |
| [PERF-23](../FINDINGS_REGISTER.md#perf-23) | An HTML error page is shown letter by letter | **Done** | [#54](https://github.com/sinamoghtaderfar/mallbyte/pull/54) | `fix/readable-api-error-messages` | `60ba668f` | Nothing |
| [PERF-24](../FINDINGS_REGISTER.md#perf-24) | A product leaves search engines while the API is busy | **Done** | [#56](https://github.com/sinamoghtaderfar/mallbyte/pull/56) | `fix/product-metadata-during-api-failures` | `943f1d52` | Nothing |

No finding turned out to be unnecessary: every original problem was reproduced at `4cd0cfdc` before the change.

### What was built

| Finding | Change |
| --- | --- |
| PERF-12 | Exports read 1,000 rows at a time and write each line to a file at once, instead of collecting the whole table in memory. The Excel export uses the write-only mode of its library. A download announces its length, so an incomplete one is noticed. |
| PERF-13 | A generated report counts its starts. After the third start that lost its worker, it is marked as failed and written to the log. |
| PERF-14 | The gateway compresses JSON and CSV above 1,000 bytes below `/api`, and nothing below `/api/auth`. The gateway workflow checks both rules. |
| PERF-15 | Each summary of the dashboard reads its table with one statement that counts all states at once |
| PERF-16 | Nine migrations remove 19 indexes without blocking reads or writes. A new test fails when a table holds the same index twice. |
| PERF-17 | The daily cleanup can also delete finished tasks from the task log: successful ones 30 days after their end, failed ones after 90 days, at most 5,000 rows in one transaction. A command previews a run. |
| PERF-19 | One throttle counts the uploaded files of an account on every route that takes files, and a product can have a limited number of images. The texts exist in four languages. |
| PERF-21 | The address alone decides a waiting frame with the size of the later page. Shared placeholders replace the single text line of the route guards, and they stand still while the session is checked. |
| PERF-22 | The layouts of the account area, the seller area and the catalog hold header, menus and footer, so these stay in place between pages. Fixed rules say when menus, cart and counters are read again. |
| PERF-23 | The web client takes an error message only from a JSON object or list. Everything else leads to the general message in the language of the page. |
| PERF-24 | Only status 404 leads to `noindex`. Any other failure gives the general title, the canonical address and the language alternates. |

### Results against the acceptance criteria

| Finding | Accept when | Measured | Result |
| --- | --- | --- | --- |
| PERF-12 | The all-time orders export on L stays under 250 MiB with identical content | 656 to 167 MiB, identical byte for byte. The largest export needed 1,266 MiB and needs 171. Through the gateway the web service peaked at its limit of 1,024 MiB with four killed workers, and peaks at 437 MiB with none. | Met for the orders export. The payments export still collects its rows. |
| PERF-13 | Beside a full set of scheduled reports on L, a short task starts within 5 seconds. Reports stay correct and are not produced twice. | A short task waits up to 19 seconds behind two orders reports. A report that always kills its worker ends after three attempts instead of never. | The time is **not met**, the correctness is |
| PERF-14 | JSON over 1 kB is compressed, authentication answers are not, bodies stay equal | 20 products 11,972 to 950 bytes, 100 products 59,666 to 2,847, catalog CSV 8.0 to 1.1 MB. 19 answers identical after decompression. | Met |
| PERF-15 | 40 statements or fewer with an identical body | 135 to 34 statements, and 38 together with the time limit of #49. 13 bodies on M and on L are the same. | Met |
| PERF-16 | The copies are gone, no constraint is lost, the migration check is clean, no request gets slower | 22 to 3 pairs, 14.0 MB less on L, 518 constraints identical, 82 requests with the same statements, answers and, where the time was in doubt, the same plans and pages | Partly met |
| PERF-17 | Rows older than the retention are gone after one cleanup, whose memory does not grow with the table | 1,148,827 rows in 230 batches and 55 seconds, 1.8 MiB more memory, every other row kept | Met |
| PERF-19 | The request over the limit answers 429 or 400, and ordinary seller work never reaches a limit | Real requests in four languages get 429 with `Retry-After` or 400. Twelve products with five images each in an hour, and thirty photos in two minutes, were all accepted. | Met on the branch. The merge waits for #38. |
| PERF-21 | Layout shift of 0.1 or less on the named pages, on 390 and 1440 pixels | Largest value 0.012 instead of 0.808, usually 0.004 or less. All 40 private pages: 34 desktop and 29 phone pages above 0.1 became 0 and 1. | Met |
| PERF-22 | A click between two account pages sends no header or menu request | Orders to profile sends 2 requests instead of 7. Each of seven steps inside an area sends exactly five requests less. | Met |
| PERF-23 | An HTML answer shows the general message in four languages, structured errors keep their text | 41 unit tests and a browser test in four languages | Met |
| PERF-24 | Metadata after 200, `noindex` only after 404, never after 503 or a timeout | Same result on a real stack with three running dashboards, gateway errors and a stopped API | Met |

### Not met, or slower than before

| Where | State |
| --- | --- |
| A short task beside long reports (PERF-13) | **Not met:** up to 19 seconds on L instead of 5. It needs PERF-02, PERF-03 and a new measurement. |
| Payments export (PERF-12) | **Not changed.** It still collects its rows in memory, and the one for all years on L does not finish. It needs PERF-03. |
| Duplicate indexes (PERF-16) | **Partly met:** 3 of 22 remain, 10.8 MB on L. They need #36 and #51. |
| First visit of a seller page (PERF-22) | **Slower:** the content appears about 0.1 seconds later on the desktop, and 0.3 seconds later on the dashboard with the phone profile. In return the header appears 0.4 seconds earlier on the desktop. |
| First visit of a customer's order list (PERF-21) | **Slightly slower:** 0.02 to 0.11 seconds in every round of the comparison of #58 with its base. The comparison of the complete versions does not confirm it: two rounds slower, two faster. |
| Gateway (PERF-14) | **More work:** 0.58 instead of 0.26 ms of CPU time for a list of 20 products, 13.8 instead of 6.6 ms for a CSV file of a month |
| Uploads (PERF-19), only when the limits are on | **More work:** 3 ms for one upload. **New dependency:** an upload fails while Redis is not reachable. |
| Catalog export (PERF-12) | **New refusal:** a third report or export at the same moment gets a readable 503, as every other report since #49. The web client does not use this export. |

### Tests and CI

Every implemented finding started with a test that failed for the expected reason on the unchanged code.

| Finding | Failing before | After | Further local checks |
| --- | --- | --- | --- |
| PERF-12 | 9 of 20 tests | All 21 passed | 459 tests of the affected apps, OpenAPI, migrations, translation catalogs |
| PERF-13 | 4 of 7 tests | All passed | 305 tests of the analytics and monitoring apps. A real worker with a time limit of three seconds: 8 starts and no end before, 3 after. |
| PERF-14 | 5 checks of the gateway script | All passed | A deliberate mistake in the configuration makes 6 checks fail. The recovery test of PERF-09 passed. |
| PERF-15 | 137 statements against a limit of 40, and 43 together with #49 | All 212 analytics tests passed | 228 tests passed in a trial merge with #36 |
| PERF-16 | 19 pairs listed | 61 tests passed | Forward, backward and forward again on a copy of L beside other sessions |
| PERF-17 | The file with the tests could not be loaded, because the code did not exist. For the correction 1 of 2 new tests. | All 27 passed | 1,436 backend tests at the first commit, 120 of the app at the second. Each of 17 rules was removed once, and a test noticed it every time. |
| PERF-19 | 34 of 40 tests against an empty implementation. The other six describe behavior that stays. | All 43 passed | 1,493 backend tests, 1,076 unit tests of the frontend, 17 tests of the host script. Each of 32 rules was removed once, and a test noticed it every time. |
| PERF-21 | 14 of 42 unit tests, 37 of 44 browser tests. For the correction 10 of 10 unit tests and 4 of 4 browser tests. | All passed | 1,113 unit tests and 127 browser tests at the final commit, each in one run |
| PERF-22 | 40 of 93 unit tests, 4 of 8 browser tests | All passed | 1,186 unit tests and 135 browser tests at the final commit. 47 pages on two screen sizes show the same text, structure and places as before. |
| PERF-23 | 20 of 41 unit tests, 1 browser test | All passed | 1,104 unit tests |
| PERF-24 | 15 of 30 unit tests, 2 of 4 browser tests | All passed | 1,096 of 1,100 unit tests. Four in other files ran out of time and passed when repeated. |

### Exact commits and CI

| Pull request | Finding | Commit | GitHub Actions |
| --- | --- | --- | --- |
| [#54](https://github.com/sinamoghtaderfar/mallbyte/pull/54) | PERF-23 | `60ba668f1955455b9e79dd41687b3fc19d80b81c` | [10 passed, 2 failed](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51992045568) |
| [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55) | PERF-14 | `1dad2118a179acb9e3506739720f950ca644d959` | [10 passed, 2 failed](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51994091256) |
| [#56](https://github.com/sinamoghtaderfar/mallbyte/pull/56) | PERF-24 | `943f1d5222d029643a7af795d029d7704ab18516` | [10 passed, 2 failed](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51997380718) |
| [#57](https://github.com/sinamoghtaderfar/mallbyte/pull/57) | PERF-15 | `b3413c77e2f098a4792cb8e85102b8631577d5a3` | [10 passed, 2 failed](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52046859466) |
| [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58) | PERF-21 | `6c051de4e11d708b2e6fd718419ef0e6d3e473ef` | [10 passed, 2 failed](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52081705924) |
| [#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59) | PERF-16 | `978e5bcd298c9ef5e64f97f20f181bae17bc08ba` | [10 passed, 2 failed](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52025039716) |
| [#60](https://github.com/sinamoghtaderfar/mallbyte/pull/60) | PERF-12 | `fdb138f1cbb1aa299fd4798a58334cdc10432ee4` | [10 passed, 2 failed](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52032644966) |
| [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61) | PERF-22 | `1cf3a2a9f7bd1c1a0f38a8d67153f411cb4150ce` | [10 passed, 2 failed](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52084237745) |
| [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62) | PERF-13 | `d9fd4581eaa3152948ef9fef728bd4fd514e4540` | [10 passed, 2 failed](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52072238085) |
| [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64) | PERF-17 | `54f8cdb4341804032dc6bbcb7d66715773b87b17` | [10 passed, 2 failed](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52178641037) |
| [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65) | PERF-19 | `3fd106468c2ffa6197c412dd1c7d3c6ba87b76e6` | [10 passed, 2 failed](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52182598399) |
| [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) | Remediation, corrected | `466dde3c45911177f7fe636a79f3498ae70cee0f` | [10 passed, 2 failed](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52166051310) |

In every run the two failed jobs are the same: `dependency-security`, and because of it the Mallbyte CI Gate. The audit names the same two advisories each time, see the [release plan](#what-blocks-every-merge). All of them are open drafts, and each one merges into `main` without a conflict. #65 contains the commits of #38. For the other open pull requests see [conflicts](#conflicts).

### Remaining risks

| Finding | Risk or limit |
| --- | --- |
| PERF-12 | Two exports at the same time still occupy two of the three web workers for up to 45 seconds. The payments export waits for PERF-03. For a scheduled report PostgreSQL writes the result to its own temporary files, up to 262 MiB in the benchmark data. |
| PERF-13 | A report may still occupy a worker process three times for up to 30 minutes. A shorter limit needs PERF-03 first, because the payments report of all years is that slow today. |
| PERF-14 | Whether an outer proxy already compresses was not verifiable. The runbook has the commands for the real host. Real lists will save less than the synthetic ones, which repeat many texts. |
| PERF-15 | No noticeable gain with the server's default JIT setting. That needs #44 and PERF-02. The platform breakdown still sends 81 statements. |
| PERF-16 | Three copies remain until #36 and #51 are merged. A migration step waits for long reports on the same table. |
| PERF-17 | The files of the table do not shrink. The first run writes about 0.5 GB of write-ahead log for a year of rows. The cleanup of the request log still deletes in one transaction. |
| PERF-19 | One account can still occupy all web workers for most of a minute, and several accounts can do so together. See the [plan](PLAN_UPLOAD_LIMITS.md#risks-that-remain-with-the-limits-on). |
| PERF-21 | A published global banner still moves cart and checkout by 0.16 on the phone. The staff's stock page (`/admin/inventory`) stays at 0.102 on the phone. |
| PERF-22 | A withdrawn permission disappears from the header within five minutes and one step, not with the next step. The API still refuses at once. A step between two areas builds a new frame, and the search in the header loads the page completely. The first visit of a seller page shows its content later, see the table above. |
| PERF-23 | A text that the API itself puts into `detail` is shown as it is |
| PERF-24 | The sitemap still leaves out products for up to an hour when the API fails while it is built. A missing product still answers with status 200 and `noindex`. |

## Performance comparison

Three versions were compared under the conditions of the audit: `main`, `main` with P0 and P1, and the candidate with P0, P1 and P2.

| | Version | Content |
| --- | --- | --- |
| Main | `4cd0cfdc` | The baseline of the audit |
| P0 and P1 | Local merge, never pushed | #44 to #53 |
| Candidate | Local merge, never pushed | The same, with #54 to #62 |

Two changes came after most of the measurements: #62, which changes only what happens after a worker was killed, and the [correction of #58](#layout-shift-and-loading), which stops an animation. The layout shift and the first visits were measured again with both. Everything else ran on the candidate before them.

Computer: two cores with four threads, 15 GB of memory, in normal use beside the measurements. The application has three CPU threads, the API 1 GiB of memory, the database 1.5 GiB. The data is synthetic: S, M and L have about 1,000, 10,000 and 100,000 orders. The audit measured differences of up to 1.9 times between two runs of the same request under one second, so smaller differences are not results.

Tables show every round, separated by a slash. The versions ran in alternating order. [`results/`](results/README.md) holds the numbers behind every table.

### Answers of the API and SQL statements

One request at a time on L, through the complete Django stack. This is a selection. All 82 requests are in the [request table](results/README.md#all-requests-on-l).

| Request | Statements | Main | P0 and P1 | Candidate |
| --- | ---: | ---: | ---: | ---: |
| platform dashboard, month | 135 / 139 / 38 | 44.4 s | 3.4 / 3.0 s | 2.9 / 3.3 s |
| platform dashboard, all time | 127 / 131 / 35 | 61.6 s | 6.0 / 5.2 s | 6.2 / 5.1 s |
| platform dashboard, delegated role | 136 / 140 / 39 | 47.6 s | 4.1 / 3.6 s | 2.6 / 2.9 s |
| platform series, month | 25 / 29 / 29 | 53.9 s | 2.4 / 2.3 s | 2.8 / 2.7 s |
| platform breakdown, month | 81 / 85 / 85 | 57.8 s | 3.3 / 3.0 s | 3.2 / 3.5 s |
| platform breakdown, year | 81 / 85 / 85 | 99.1 s | 8.7 / 8.9 s | 9.2 / 9.7 s |
| financial cash flow, month | 18 / 22 / 22 | 43.2 s | 2.0 / 2.0 s | 2.5 / 2.1 s |
| settlement alerts | 17 / 21 / 21 | 43.0 s | 3.8 / 3.5 s | 4.3 / 3.5 s |
| reconciliation report | 39 / 40 / 39 | 96.2 s | 503 after 12.1 / 12.0 s | 503 after 12.0 / 12.0 s |
| all orders, first page | 8 / 9 / 9 | 397 ms | 38 / 42 ms | 42 / 38 ms |
| analytics year, large | 12 / 16 / 16 | 5.4 / 5.4 s | 4.0 / 4.7 s | 4.6 / 4.4 s |
| catalog, first page | 7 | 658 / 627 ms | 98 / 72 ms | 80 / 65 ms |
| search, common word | 7 | 10.1 / 10.6 s | 340 / 312 ms | 315 / 338 ms |
| search, one product | 7 | 2.9 / 2.5 s | 65 / 72 ms | 60 / 82 ms |
| product detail | 14 | 50 / 59 ms | 36 / 38 ms | 41 / 42 ms |

P0 and P1 make the reports of the platform 11 to 23 times faster, mostly because JIT is off (#44), and the lists and searches of the storefront 2 to 40 times (#50, #51). P2 does not shorten them further. Its dashboard sends 38 statements instead of 139, but the time goes into the refund evidence (PERF-02).

Times above 60 seconds exist only in this measurement. In operation the web server stops its worker after 60 seconds, and the visitor gets an error.

P2 made no request measurably slower. 12 of the 82 requests were slower in both rounds than in both rounds of P0 and P1, and 13 were faster. Chance alone gives about 14 of each. The twelve were measured again in alternating order, three to eleven times: six were slower and six were faster. For two of them, the returns of a customer and the breakdown of a year, the plans of all 92 statements were compared as well, and they are the same.

### Exports

The two largest files of the administrator on L, through gateway and web workers. The worker processes share 1,024 MiB.

| | Main | P0 and P1 | Candidate |
| --- | ---: | ---: | ---: |
| Orders, all time, three times | 18.0 / 14.8 / **502** s | 18.9 / 15.1 / 16.1 s | 14.9 / 16.1 / 12.6 s |
| Catalog, three times | 19.2 / 19.8 / **502** s | 19.9 / **502** / 20.4 s | 11.2 / 11.1 / 9.1 s |
| Both at once: orders | **502** s | **502** s | 21.8 s |
| Both at once: catalog | 23.1 s | **502** s | 16.0 s |
| Failed downloads | 3 of 8 | 3 of 8 | 0 of 8 |
| Stopped web workers | 5 | 4 | 0 |
| Highest memory of the web service, limit 1,024 | 1,024 MiB | 1,024 MiB | 459 MiB |

The files are byte for byte the same in all three versions. On `main` and with P0 and P1 the web workers together reach the memory limit, the system stops one of them, and the visitor gets a gateway error (502). With the candidate every download arrives, no worker is stopped, and the service stays below half of its limit (PERF-12).

### Compression

Bytes on the wire for a browser, on L.

| Answer | Main | P0 and P1 | Candidate |
| --- | ---: | ---: | ---: |
| product list, 20 | 11,978 | 11,978 | 954 |
| product list, 100 | 59,672 | 59,672 | 2,853 |
| category tree | 23,623 | 23,623 | 2,580 |
| orders of a customer | 4,661 | 4,713 | 454 |
| orders CSV, one month | 1,678,843 | 1,678,843 | 161,116 |
| catalog CSV | 8,008,746 | 8,008,746 | 1,084,830 |
| profile | 321 | 321 | 321 |
| sellers, staff | 19,021 | 19,021 | 19,021 |

Answers under 1 kB and everything below `/api/auth/` stay uncompressed on purpose, because the size of a compressed answer can reveal secrets inside it (PERF-14). The synthetic lists repeat many texts, so real ones will shrink less.

### Layout shift and loading

Production builds in Chromium on M, first visits, the largest value of all rounds: at least two for each version, and two more of the candidate after the last change. The audit's limit is 0.1.

| Page | Desktop, main | P0 and P1 | Candidate | Phone, main | P0 and P1 | Candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 0.234 | 0.123 | 0.117 | 0.130 | 0.132 | 0.130 |
| Product list | 0.001 | 0.008 | 0.009 | 0.017 | 0.018 | 0.017 |
| Product detail | 0.223 | 0.254 | 0.223 | 0.624 | 0.313 | 0.312 |
| Cart | 0.339 | 0.404 | 0.003 | 0.547 | 0.539 | 0.001 |
| Checkout | 0.454 | 0.454 | 0.003 | 0.819 | 0.808 | 0.001 |
| Profile | 0.379 | 0.379 | 0.003 | 0.665 | 0.653 | 0.001 |
| Orders | 0.420 | 0.462 | 0.003 | 0.515 | 0.510 | 0.001 |
| Seller dashboard | 0.079 | 0.079 | 0.003 | 0.362 | 0.362 | 0.001 |
| Seller analytics | 0.137 | 0.146 | 0.003 | 0.127 | 0.115 | 0.001 |
| Admin home | 0.458 | 0.458 | 0.004 | 0.127 | 0.115 | 0.001 |

All private pages now stay in place (PERF-21). The home page and the product page still move while they load. No finding covers them.

For cart, checkout, orders and, on the phone, the profile the browser reports the largest element later with the candidate, for example the cart on the phone after 4.0 to 4.8 seconds instead of about 1.1. This is mostly a change in what it counts. Before, it counted a line of the footer, which was visible only because the page was still empty. Now it counts the content of the page. When that content appears was therefore measured on its own, with 24 first visits of each version on the desktop:

| First visit | Visits | Header visible, P0 and P1 | Candidate | Heading visible, P0 and P1 | Candidate | Last answer, P0 and P1 | Candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Orders of a customer | 24 | 0.18 s | 0.17 s | 0.98 s | 1.10 s | 1.10 s | 1.22 s |
| Profile of a customer | 24 | 0.17 s | 0.17 s | 0.72 s | 0.69 s | 0.85 s | 0.85 s |
| Seller dashboard | 24 | 0.60 s | 0.19 s | 0.81 s | 0.90 s | 0.74 s | 0.83 s |
| Seller orders | 24 | 0.58 s | 0.18 s | 0.92 s | 1.02 s | 0.84 s | 0.95 s |

- **Seller pages show their header 0.4 seconds earlier and their content about 0.1 seconds later.** The header came earlier and the last answer later in each of the four rounds. The frame of these pages no longer waits for the role check (PERF-22), so the browser prepares it before it asks for the session. This is a small regression for the first page of a visit. Every further step inside the seller area sends five requests less, as the next section shows.
- **Customer pages show no clear difference.** The order list was later in two of four rounds and earlier in the other two.
- **The first version of #58 was slower.** Its placeholders had the moving shine of the loading state, which the browser paints on the thread that starts the page. The heading of a private page came up to 0.2 seconds later on the desktop. The comparison of the complete versions showed it, not the tests of the single pull request. #58 now holds a correction: placeholders that wait for the session stand still.

With the phone profile, which has a slower processor and a slower network, the medians are:

| First visit on the phone, heading visible | P0 and P1 | Candidate | Base of #58 | #58 |
| --- | ---: | ---: | ---: | ---: |
| Cart | 4.16 s | 4.00 s | 4.57 s | 4.17 s |
| Checkout | 4.33 s | 4.13 s | 4.15 s | 4.15 s |
| Profile of a customer | 3.95 s | 4.06 s | 3.99 s | 4.08 s |
| Orders of a customer | 4.36 s | 4.33 s | 4.37 s | 4.33 s |
| Seller dashboard | 4.36 s | 4.65 s | 4.24 s | 4.34 s |
| Visits of each version | 10 | 10 | 16 | 16 |

- **The seller's dashboard shows its content 0.3 seconds later with the candidate,** in both rounds. The reason is the same as on the desktop.
- **The cart shows its content earlier:** by 0.2 seconds with the candidate and by 0.4 seconds with #58 alone, in every round.
- The other medians differ by 0.2 seconds or less, in both directions.

### Steps between pages

One click for each step on the desktop, on M. The table counts the requests that the browser sends to the API, equal in both rounds.

| Step | Main | P0 and P1 | Candidate |
| --- | ---: | ---: | ---: |
| Home to product list | 6 | 6 | 6 |
| Product list to cart | 6 | 6 | 6 |
| Orders to profile | 7 | 7 | 2 |
| Seller dashboard to analytics | 8 | 8 | 3 |
| Header search | 11 | 11 | 11 |
| Profile to orders | 7 | 7 | 2 |
| Orders to wishlist | 6 | 6 | 1 |
| Orders to support | 8 | 8 | 3 |
| Seller dashboard to orders | 6 | 6 | 1 |
| Seller dashboard to products | 6 | 6 | 1 |
| **All steps** | 71 | 71 | 36 |

The seven steps inside the account and seller areas each send five requests less: the two menus, the permissions, the cart and the number of unread notifications (PERF-22). A step in the storefront or into another area builds a new frame as before, and the search in the header loads the page completely.

### Background tasks

Two scheduled reports start at the same moment in a worker with two processes, and one short task follows every second.

| Two reports at once | Version | Reports | Short tasks wait, median | Longest wait | Memory of the worker, limit 1,024 |
| --- | --- | --- | ---: | ---: | ---: |
| Orders, L | Main | 0 of 2 after three minutes | 0.0 s | 10.4 s | 1,024 MiB |
| Orders, L | P0 and P1 | 0 of 2 after three minutes / 0 of 2 after three minutes | 0.0 / 0.0 s | 8.5 / 7.8 s | 1,024 / 1,024 MiB |
| Orders, L | Candidate | 18.8 s / 19.1 s | 10.1 / 10.5 s | 18.5 / 18.9 s | 380 / 378 MiB |
| Payments, M | Main | 25.9 s | 14.2 s | 25.5 s | 457 MiB |
| Payments, M | P0 and P1 | 5.9 s / 7.3 s | 3.5 / 5.3 s | 5.8 / 7.3 s | 457 / 459 MiB |
| Payments, M | Candidate | 7.0 s / 6.4 s | 4.1 / 5.1 s | 6.9 / 6.1 s | 456 / 460 MiB |

**Reports.** On `main`, and with P0 and P1 alone, two orders reports on L need more than the 1,024 MiB of the worker. The system stopped both worker processes, and no report was done after three minutes. The dispatcher would start them again 35 minutes later. With the candidate both are done after 19 seconds, and the worker needs 380 MiB (PERF-12).

**Short tasks.** They wait as long as both processes run a report. That is up to 19 seconds on L with the candidate, and PERF-13 allows five. On L they wait less in the other versions, but only because the reports died and left the processes free.

PERF-13 asks about more than these times:

| Question | State with the candidate and #62 |
| --- | --- |
| Reports of a killed worker | Three starts at most. Before, a start every 35 minutes without end. A real worker with a limit of three seconds showed both. |
| Retries after an error | Storage and database errors: three, after 1, 2 and 4 minutes. Any other error ends the report at once. Unchanged. |
| Time limit | 30 minutes for every task. A shorter one for reports needs PERF-03 first, because the payments report of all years on L is not done after more than nine minutes. |
| Double messages | A row lock and a claim of 35 minutes. A second message ends at once, and a worker that lost its claim cannot publish. Covered by tests. |
| Routing | One queue. A schedule with several report types can occupy every process of the worker. |
| Memory | 380 MiB at the peak of the measurement. A second worker needs about 240 MB more while it is idle, as the audit measured. |
| Monitoring | The task log has start, end and result of a task. It does not record how long a task waited, and a killed task stays "started". The next measurement of the queue in operation needs the waiting time. |

A second queue was not added. The reports have to get shorter first (PERF-02, PERF-03), and then the audit asks for a new measurement.

### Storage

| Dataset | Version | Indexes | Size of the indexes | Database |
| --- | --- | ---: | ---: | ---: |
| M | Main | 735 | 138.0 MB | 235 MB |
| M | P0 and P1 | 739 | 134.2 MB | 236 MB |
| M | Candidate | 720 | 132.2 MB | 234 MB |
| L | Main | 735 | 797.4 MB | 1,391 MB |
| L | P0 and P1 | 739 | 782.7 MB | 1,392 MB |
| L | Candidate | 720 | 768.5 MB | 1,378 MB |

PERF-16 removes 19 indexes and 14 MB on L. The database with P0 and P1 has four indexes more than `main` and still needs less space for them, because the migration of #51 rewrites the product table and packs its indexes again.

### Behavior after an error

| Situation | Main | P0 and P1 | Candidate |
| --- | --- | --- | --- |
| The API answers with an HTML error page | The page shows it letter by letter | The same | A general message in the language of the page (#54) |
| A search engine reads a product page while the API is overloaded or down | "Page not found", `noindex` | The same | General title, canonical address, no `noindex` (#56) |
| The API container is replaced | The gateway may answer 502 until it is restarted | It finds the new container by itself (#47) | The same |
| A report needs longer than a worker may take | The worker is stopped after 60 seconds, and the visitor gets a gateway error | A readable answer 503 after 12 seconds (#49) | The same |
| A person loads 21 pages within an hour | Appears signed out, and cannot sign in with a password from that address | Stays signed in (#46) | The same |

### Load

Runs of 30 seconds after 8 seconds of warm-up, medians with the range of all runs. "Mixed" is the audit's mix of 55 % browsing, 20 % searching, 15 % account, 7 % seller and 3 % staff pages.

| Mix, dataset, users | Version | Requests per second | p95 | Failed | Stopped early |
| --- | --- | ---: | ---: | ---: | --- |
| Browse, L, 10 | P0 and P1 | 30.3 (29.6 to 30.3) | 691 ms (530 to 977) | 0 | no |
| Browse, L, 10 | Candidate | 28.9 (27.7 to 31.3) | 743 ms (637 to 1,369) | 0 | no |
| Browse, L, 5 | P0 and P1 | 16.9 (16.7 to 17.7) | 404 ms (353 to 631) | 0 | no |
| Browse, L, 5 | Candidate | 16.8 (16.0 to 17.1) | 373 ms (353 to 378) | 0 | no |
| Commerce, M, 25 | P0 and P1 | 23.3 (20.8 to 24.3) | 1,365 ms (1,185 to 1,882) | 0 | no |
| Commerce, M, 25 | Candidate | 21.3 (20.0 to 24.5) | 1,502 ms (1,173 to 1,580) | 0 | no |
| Mixed in a fixed order, M, 25 | P0 and P1 | 34.9 (32.3 to 36.5) | 3,627 ms (3,611 to 3,894) | 12 | no |
| Mixed in a fixed order, M, 25 | Candidate | 34.9 (32.8 to 37.2) | 2,952 ms (2,511 to 3,318) | 16 | no |
| Mixed, M, 10 | P0 and P1 | 27.7 (22.2 to 29.7) | 789 ms (781 to 2,206) | 4 | no |
| Mixed, M, 10 | Candidate | 25.4 (23.3 to 28.6) | 1,102 ms (946 to 2,582) | 3 | no |
| Mixed, M, 25 | P0 and P1 | 39.9 (38.7 to 41.2) | 2,499 ms (2,457 to 2,939) | 0 | no |
| Mixed, M, 25 | Candidate | 36.8 (36.0 to 36.8) | 2,724 ms (2,622 to 3,853) | 8 | no |

P2 does not change how many requests the platform answers. In four of the six rows each version was faster in at least one of the three pairs of runs. In the mixed runs with 25 users the candidate was slower in all three, by 8 %. The script of the audit draws its visits at random, and the candidate had drawn eight staff visits with their long reports, the other version three. Both versions then ran with the same fixed order of visits. They answered the same number of requests, and the means of the single requests differ by up to 16 % in both directions.

The failed requests are reports. The time limit of #49 lets two of them run at the same moment and refuses a third one with a readable 503.

## Integrated validation

All ten pull requests of P0 and P1 and all nine of P2 were merged on a local copy of `main`, in the order of the [release plan](#order). This candidate was never pushed. It does not contain #36 to #40, so it proves nothing about the changes to seller ownership, uploads and packages. A [second candidate](#second-candidate) also contains #38, #64 and #65.

### Conflicts

| Where | What happened | State |
| --- | --- | --- |
| #45 and #53, both P1 | Both change an import line in `apps/orders/views.py` and one class in `config/openapi_commerce.py` | Whoever merges the second one keeps both sides |
| #49 (P1) and #57 (P2) | The text merges, but a test failed. The time limit of #49 adds four statements to every report, and the dashboard then passed its limit of 40. | Corrected in #57 with a second commit |
| #58 (P2) with the rest of P2 | Every check passed, but the comparison of the complete versions showed that private pages started up to 0.2 seconds later on the desktop. The new placeholders had the moving shine of the loading state, and the browser paints it on the thread that starts the page. | Corrected in #58 with a second commit, and merged into #61. [Measured again](#layout-shift-and-loading). |
| #51 and #52, both P1, with the remediation | #51 and #38 change the same import lines in `apps/products/models.py`. #52 and #36 do so in `apps/returns/views.py`, and both add a test at the same place in `apps/shipping/tests/test_multiseller_shipping.py`. | Found by trial merges. The second one to be merged keeps both sides. |
| #44 and #49, both P1 | On L the reconciliation report needs 15 to 16 seconds without JIT, and the time limit ends it after 12. The staff member sees a readable error (503) instead of the report. On `main` it takes 96 seconds. | As the runbook of #49 describes. PERF-02 is the correction. On M the report takes 2.6 to 2.8 seconds, the first time 5.1. |

#54 to #62 and #64 conflict in text with no other open pull request, #36 to #40 included. #65 conflicts only with #51, in the import lines of `products/models.py`, as #38 does, and of `products/views.py`. Both sides stay, except `SearchFold` in `products/views.py`, which #51 no longer uses there.

### Checks on the candidate

| Check | Result |
| --- | --- |
| Complete backend suite on PostgreSQL 16 and Redis 7 | All 1,476 tests passed, none skipped. The test settings used a fast password hash to save time. |
| `check`, `makemigrations --check`, OpenAPI with `--fail-on-warn`, translation catalogs, Ruff | Passed |
| Unit tests of the frontend | All 1,253 in 136 files passed |
| ESLint, TypeScript for the application and for the browser tests | No error, the same ten warnings as before |
| Production build | Passed. Every route is prerendered or rendered on request as before P2. |
| Browser tests in Chromium with one worker | All 142 passed |
| Gateway in a real nginx: configuration, compression, recovery after a restart of the API, private files | Passed |
| Compose files, entrypoint, server script and operations scripts | Passed |
| Development stack from its own images, as in the workflow `monorepo-ci`: worker, one scheduler, protected API, server-rendered page in two languages | Passed |
| One purchase in that stack over the real API, from the application of two sellers to the refund | All [46 checks](results/full-stack.json) passed, and no service logged an error |
| 82 requests of the audit on L, with a fixed clock | The candidate answers exactly like P0 with P1, except for the order of products with equal sales, which `main` leaves open too, and for the monitoring figures that count these requests themselves |

The purchase used the mock payment of the development stack. The confirmation of a refund, which only a payment provider can send, was recorded with the same services that a signed confirmation calls. Before that, the API refused the refund, as it should.

The scripts for gateway, Compose files and operations, and the comparison of the 82 requests, ran before #62 and the correction of #58 were added. These two change no file that the scripts read and no answer of the API. All other checks ran on the final candidate.

GitHub Actions ran for each pull request alone. It did not run for the candidate.

### What covers each area

| Area | Backend tests | Browser tests with a simulated API | With the real API and database |
| --- | --- | --- | --- |
| Storefront, search, SEO | Products, content, reviews | Catalog, banners, metadata, languages | Purchase scenario, page loads on M, requests on L |
| Cart, checkout, payment | Orders, payments, discounts, among them parallel checkouts | Cart, payment page | Purchase scenario, and 297 checkouts on M by up to three buyers at once, among them two sellers who buy from each other: no error, no deadlock |
| Seller workspace | Analytics, products, orders | Seller screens, offboarding | Purchase scenario, page loads and steps on M, requests on L |
| Inventory, shipments, returns | Inventory, shipping, returns | Staff lists, detail pages | Purchase scenario, requests on L |
| Administration, roles, sign-in, sessions | Accounts, roles | Sign-in with a second factor, session expiry, sign-out in another tab | Purchase scenario (approval, refused access, a recovered session, sign-out), page loads on M |
| Financial reports and exports | Analytics, settlements | None | Purchase scenario (sale, refund, five files), requests and exports on L |
| Uploads | Media, support and return files | Forms only | Purchase scenario with product pictures and private evidence, without the checks of #38. The second candidate contains them, see [approved follow-up](#second-candidate). |
| Background tasks | Tasks of every app | None | Purchase scenario (picture versions, two reports), reports beside short tasks in a real worker |
| Layout on 390 and 1440 pixels, right to left | None | 40 private pages, Persian storefront | Layout shift on M |

## Integration and release plan

### What blocks every merge

The release gate is red on every open pull request, for one reason: the audit of the Python packages finds known vulnerabilities.

| Package | Advisory | State on 27 December 2026 |
| --- | --- | --- |
| sqlparse 0.6.0 | GHSA-xmww-55xg-h3vc | Fixed in 0.6.1, [#37](https://github.com/sinamoghtaderfar/mallbyte/pull/37) is ready for it |
| Pillow 13.0.0 | GHSA-rr9w-vmjp-9cg9 | No fixed release exists. This stays a separate security blocker. |

No P2 change touches the audit, the workflow or the gate. Passing tests of a pull request do not make it ready for release.

**The memory problem of #38 is corrected.** With the old code every large WebP picture kept about 125 MiB of memory until the request ended, and one request with twelve of them ended a process with 1,536 MiB. The same request now needs 449 MiB. The [issue](ISSUE_WEBP_UPLOAD_MEMORY.md) has the evidence, the cause and the correction. This has nothing to do with the advisory of Pillow, which still blocks #38 and every other merge.

### Order

```mermaid
flowchart TD
  S[Security first<br/>#37 and a fixed Pillow] --> R[Remediation<br/>#40, #36, #39, #38]
  R --> A44[#44 JIT off] --> A49[#49 report limits] --> P12["#60 PERF-12 exports"]
  R --> A46[#46 session limit] --> A48[#48 one load] --> P21[#58 PERF-21 layout] --> P22["#61 PERF-22 frames"]
  R --> A47[#47 gateway address] --> P14[#55 PERF-14 compression]
  R --> A45[#45 order list] --> A52[#52 staff screens]
  R --> A50[#50 catalog] --> A51[#51 search]
  R --> A53[#53 checkout locks]
  R --> P23[#54 PERF-23]
  R --> P24[#56 PERF-24]
  R --> P15[#57 PERF-15]
  R --> P17[#64 PERF-17]
  R --> P19["#65 PERF-19 upload limits, contains #38"]
  R --> P16["#59 PERF-16 indexes"] --> P13["#62 PERF-13 restart limit"]
```

An arrow between two pull requests means that the second one contains the commits of the first. Merge them in this direction. For the later one, review only the commits that its description names. The branches without an arrow between them are independent.

After every merge the next pull request needs a new CI run on the new `main`, because the results in this report belong to the listed commits.

### Migrations

| Pull request | Migration | Effect while it runs |
| --- | --- | --- |
| #36 | `orders.0006` | See that pull request |
| #51 | `products.0015` | 21 seconds on L with an exclusive lock on the product tables. It needs a quiet hour. |
| #59 | One migration in each of nine apps | No lock that blocks readers or writers. Each step waits for transactions that already use the table. |
| #62 | `analytics.0005` | One new column with a constant default. A short exclusive lock on the table of generated reports. |

#64 and #65 have no migration. Except for #59 before #62, the migrations change different apps, so their order is free. The three duplicate indexes that remain in `orders` and `products` can go only after #36 and #51.

### Before a release

1. The security step and the remediation come first. #36 also decides the order of the financial work: PERF-02, PERF-03 and PERF-06 build on its ownership rules.
2. Build a new candidate from the merged `main` and repeat the [integrated validation](#integrated-validation), because no candidate of this report contained #36, #37, #39 or #40. The financial reports need the closest look, since #36 changes who owns a sold line.
3. Run the migrations on a copy of the production database. The times in the table above come from synthetic data on a laptop.
4. Check the compression on the real host with the commands of the gateway runbook in #55. An outer proxy may compress as well.
5. Give the web service at least 1.5 GiB for three workers, because #38 decodes every picture there.
6. Leave both new switches off during the release. Task logs: read the preview, take a verified backup, then follow the [runbook](https://github.com/sinamoghtaderfar/mallbyte/blob/54f8cdb4341804032dc6bbcb7d66715773b87b17/backend/docs/observability/RUNBOOK_TASK_LOG_RETENTION.md). Upload limits: follow the [plan](PLAN_UPLOAD_LIMITS.md#way-to-activation).
7. Merging, marking a draft as ready, deploying and each of the two switches need the owner's approval.

### Rollback

Every P2 pull request can be reverted alone, in the opposite order of its stack. Two of them change the database. The rollback of PERF-16 builds the indexes again without blocking writes (35 seconds on L). The new column of PERF-13 can stay, because older code creates reports without knowing it. PERF-17 and PERF-19 can be switched off again without a release of code. No P2 change deletes or rewrites data by itself. When PERF-17 is switched on, it deletes old task logs, and these return only from a backup.

## Approved follow-up

The owner decided the three open questions of this report on 27 December 2026.

| Task | Approved | State |
| --- | --- | --- |
| #38 | A new commit that releases the memory of a checked WebP picture | Done in #38. The advisory of Pillow is a separate matter and stays open. |
| PERF-17 | Successful tasks 30 days, failed tasks 90 days, unfinished ones always, daily, at most 5,000 rows in a batch, off by default | Done in #64, switched off |
| PERF-19 | 20 images a minute and 200 an hour for each account, 12 for each product, 30 attachments and 6 imports an hour, return evidence and file sizes as before, the same for staff | Built in #65, switched off, waits for #38. See the [plan](PLAN_UPLOAD_LIMITS.md). |

### Correction of #38

`e93fb135` holds the correction and its tests. `466dde3c` repairs one of the new tests, which depended on the environment, as CI showed. It changes no application code.

The checked upload now keeps only its encoded bytes and the name of its format. The opened picture stays inside the check, and no name inside Pillow is used. The measurements also found a second path: a refused picture stayed in memory through the chain of its error message. That is corrected too.

One request that creates one product, alone in a process with 162 MiB before it and a limit of 1,536 MiB:

| Pictures | Before, `cab23825` | After, `e93fb135` |
| --- | ---: | ---: |
| 1 WebP, 16 megapixels | 440 MiB | 413 MiB |
| 4 | 854 MiB | 424 MiB |
| 8 | 1,357 MiB | 433 MiB |
| **12** | **Killed at the limit** | **449 MiB**, 23 s, twelve stored |
| 12 damaged WebP | 895 MiB, 400 | 223 MiB, 400 |
| 12 JPEG, 6 megapixels | 249 MiB | 249 MiB |
| 12 PNG cutouts, 16 megapixels | 298 MiB | 298 MiB |

Requests from several sellers at the same moment, in the production image with three workers:

| Requests | Memory limit of the service | Before | After |
| --- | ---: | --- | --- |
| 1 with 12 WebP | 1 GiB | 502, a worker was killed | not measured alone |
| 3 with 4 WebP each | 1 GiB | One 201, two 502 | not measured |
| 3 with 12 WebP each | 1 GiB | not measured | Two 201, one 502 |
| 3 with 12 WebP each | 1.5 GiB | not measured | Three 201 in 42 to 47 s, 1,088 MiB together |
| 3 with 12 WebP each | 2 GiB | not measured | Three 201 in 42 to 44 s, 1,111 MiB together |
| 3 with 12 damaged WebP each | 1 GiB | One 400, two 502 | Three 400, 546 MiB together |

Decoding one such picture still needs about 250 MiB in its worker at that moment. Three workers therefore need 1.5 GiB. All values are in [`results/webp-memory.json`](results/webp-memory.json).

### Retention of task logs (PERF-17)

- Unfinished tasks stay, whatever their age. Revoked tasks stay too, because the approval does not name them, and so do rows without an end.
- The rows of the two financial audit tasks stay always. Orders, payments, settlements, security notices and the audit log are other tables and are not touched.
- A batch locks its rows and checks the complete condition again in the statement that deletes them. A task that started again in the meantime keeps its row.
- Only one cleanup runs at a time. An interrupted one keeps what it finished, and the next one continues.
- #64 has a second commit. With the first one, a cleanup that started directly after another could be refused, because PostgreSQL frees the lock of a closed session a moment later. Now each run frees its lock itself.

Measured at the first commit, with 1,261,440 synthetic rows (804 MB), while another process wrote task logs:

| | Result |
| --- | --- |
| Preview | 1.5 s |
| First cleanup | 1,148,827 rows, 230 batches, 55 s, 1.8 MiB more memory, 472 MB write-ahead log |
| Batch | Median 215 ms, slowest 591 ms |
| Writes of the other process | Median 10 ms, slowest 47 ms. 4,647 old tasks were delivered again, and all of them kept a row. |
| Ordinary day | 3,450 rows in 0.3 s |
| Killed after 205,000 rows | 41 complete batches, no lock left. The next run deleted the other 946,791 rows. |

The files keep their size: 804 MB before, 808 MB after the cleanup and `VACUUM`. New rows use the space. `VACUUM FULL` was not run and needs an approval of its own. All values are in [`results/task-log-retention.json`](results/task-log-retention.json).

### Upload limits (PERF-19)

The [plan](PLAN_UPLOAD_LIMITS.md) has the routes, the way to activation, the regression tests and the remaining risks. All values are in [`results/upload-limits.json`](results/upload-limits.json).

| | Limits off | Limits on |
| --- | ---: | ---: |
| One request with twelve WebP pictures of 16 megapixels | 201, 449 MiB | 201, 450 MiB |
| The same when the limit is used up | | 429 after 0.2 s, 182 MiB |
| One small picture | 36.0 ms | 39.3 ms |
| A customer's wait while one account uploads ordinary photos without a pause, median | 383 and 381 ms | 189 and 168 ms |
| The same with the most expensive pictures, first minute | 3.6 s | 3.3 s |

The last line is the limit of this change: it bounds the work of one account in an hour, not in a moment. The twenty most expensive pictures that a minute allows keep the web service busy for 41 to 44 seconds.

#65 has a second commit too. It corrects this number in the documentation, which was calculated before it was measured.

### Second candidate

The first candidate was merged locally with the corrected #38, #64 and #65 (`da2fdd01`, never pushed). It still has none of #36, #37, #39 and #40. The second commit of #65 is younger and changes one sentence of the documentation.

| Check | Result |
| --- | --- |
| Merge | Conflicts only in the import lines of `products/models.py` and `products/views.py`, both with #51, as [expected](#conflicts) |
| Complete backend suite on PostgreSQL 16 and Redis 7, in four parts with a database each | All 1,585 tests passed. The test settings used a fast password hash to save time. |
| `check`, `makemigrations --check`, OpenAPI with `--fail-on-warn`, translation catalogs, Ruff | Passed |
| Unit tests of the frontend | All 1,259 in 136 files passed. In an earlier run beside other work, three of them ran into their time limits. |
| ESLint, TypeScript for the application and for the browser tests | No error, the same ten warnings as before |
| Production build | Passed |
| Browser tests in Chromium with one worker | All 142 passed |
| Compose file and server script | Passed |
| Development stack from its own images, with the upload limits and the retention of task logs switched on: the steps of `monorepo-ci`, then one purchase from the application of two sellers to the refund, with product pictures and private evidence | All [46 checks](results/full-stack-2.json) of the purchase passed, and no service logged an error |
| Both policies in that stack: images over HTTP as a seller and as staff, with answers in four languages, and the daily cleanup through the task worker | All [18 checks](results/full-stack-2.json) passed |

Not repeated for this candidate: the measurements of the [performance comparison](#performance-comparison) and the checks of the gateway and the operations scripts, whose files are the same. Compared with the first one it changes eight texts and one test of the frontend.

## Decisions for the owner

No question of P2 is open. These steps still need an approval of their own:

| Step | Why |
| --- | --- |
| Merging any pull request, and marking one as ready | The gate is red until Pillow has a fixed release |
| Switching on the retention of task logs | The first run deletes old rows for good. It needs the preview and a verified backup. |
| `VACUUM FULL` on the task log | It blocks the table |
| Switching on the upload limits | The numbers have to be compared with the real catalog first |

These follow-ups were found on the way and are not approved:

| Follow-up | Effect |
| --- | --- |
| Delete the request log in batches, like the task log | 422 MiB less memory in the daily cleanup |
| Limit simultaneous uploads in the gateway, or decode one large picture at a time | Bounds the first minute of one account, or the memory of all workers. See the [plan](PLAN_UPLOAD_LIMITS.md#risks-that-remain-with-the-limits-on). |
| Run product imports in the task worker | An import of 1,000 rows no longer occupies a web worker for 37 seconds |
| Free the lock of `initialize_platform` with a statement, as #64 does | A test on `main` no longer depends on the load of the computer, see [found on the way](#found-on-the-way) |

## What remains

**Of P1.** PERF-02 and PERF-03 (refund evidence and payments export) wait for #36. PERF-04 and PERF-25 are only partly resolved: two catalog requests and the first display after a restart still miss their limits.

**Of P2.** See the matrix above. After a fixed Pillow release and #38: the merge of PERF-19. After #36: PERF-06, the payments part of PERF-12 and two of the three indexes of PERF-16. After PERF-02 and PERF-03: the open part of PERF-13, starting with a new measurement and not with a second queue.

**Of P3.** Unchanged from the [roadmap](../OPTIMIZATION_ROADMAP.md#p3-optional). No criterion of P2 needed any of it. One item gained weight during this work: the start page of the administrator loads 467 kB of JavaScript on a desktop, twice as much as an account page with 219 kB. These pages are prerendered, and the browser fetches every linked one with its scripts in advance. Loading the chart library after the page, the first item of P3, removes about 109 kB of it.

**Correctness.** Financial snapshot consistency is a separate task after #36. P2 did not touch it.

**Power BI.** The [exit criteria](../OPTIMIZATION_ROADMAP.md#when-the-phase-is-complete) of the audit still apply: P0, the report items of P1, #36, the financial snapshot task, an extraction test and a new request table. P2 is not among them, and finishing P2 does not open Power BI.

### Is more optimization justified?

Yes. The three places with the largest effect all wait for #36:

1. **Refund evidence (PERF-02).** It decides the time of every platform report. On L the dashboard still needs about 3 seconds and all years 5 to 6. The reconciliation report does not finish within 12 seconds.
2. **Payments export (PERF-03).** For all years on L it does not finish.
3. **Seller analytics (PERF-06).** A year of the largest seller takes 4 to 5 seconds.

A small one can come at any time and has no finding yet: the moving shine of the loading placeholders, see the next section.

After the first three, short background tasks need a new measurement (PERF-13). They still wait behind two reports for longer than the 5 seconds that the audit allows.

Nothing measured here asks for a cache, a read replica, another index or a new service. The storefront answers its lists and searches on L in less than half a second, and the exports fit into the memory of the web service.

### Found on the way

These observations belong to no finding of the audit. None was changed.

| Observation | Seen on `main` too |
| --- | --- |
| The home page and the product page still move while they load, by up to 0.13 and 0.31 | Yes |
| A control character in a product name makes the Excel export fail with status 500 | Yes |
| Top products with equal sales change places between two equal requests | Yes |
| A test of the command `initialize_platform` can fail on a busy computer. It expects that the lock of a closed database session is free at once, and PostgreSQL frees it a moment later: in 63 of 653 attempts it was still held, for up to 9 ms. It failed once in this work, when three parts of the backend suite ran at the same time, and passed alone. | Yes, the same test and command |
| When a worker process is killed, its SQL statement goes on in PostgreSQL. After one killed report on M that took another 12 seconds. The server can look for lost clients during a statement (`client_connection_check_interval`), which is off by default. | Yes |
| The moving shine of the loading placeholders delays the storefront. With the shine switched off, the first products of a first visit on the desktop were visible after 0.81 instead of 1.01 seconds on the home page and after 0.85 instead of 1.13 seconds on the product list (10 visits each, earlier in both rounds). A shine that moves a layer instead of a background would not need the thread that starts the page. | The same style. Measured only with the candidate. |
| A private page asks for the session only after the browser has loaded and prepared all scripts: after 0.3 to 0.8 seconds on the desktop and 3 to 4 seconds on the phone with a slow network. Everything private waits for that answer. | Yes |
