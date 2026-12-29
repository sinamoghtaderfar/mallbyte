# Integration order and Power BI checklist after the corrections

This replaces the order in [post-pillow.md](../post-pillow.md) and section 11 of the independent review where they differ. Every step needs a green gate on the new head and the owner's approval. Stop at a red required check, an unexplained financial difference or a breach of seller isolation.

## Order

A correction follows directly after the last of its parents. Until then the parent alone brings the defect to main.

| Step | Merge | Condition and check |
| ---: | --- | --- |
| 1 | Fixed Pillow release, pinned in a PR of its own | A published version outside [GHSA-rr9w-vmjp-9cg9](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9). Repeat the image tests of #38, including the memory test. |
| 2 | #37, #40 | sqlparse 0.6.1 comes with #37. Then a complete CI run on every head that follows. |
| 3 | #44, #36, then **#84** (R-07) | Rehearse `orders.0006` on a restored backup. #36 records the seller of every new line. #84 directly after it: on #36 the backend job is one dead row away from the slow demo test. |
| 4 | #53, then **#83** (R-01, R-06) | Same release. #53 and #36 without it let a payout check hold up purchases. |
| 5 | #49, then **#79** (R-03) | |
| 6 | #60, #70, then **#78** (R-02) | |
| 7 | #73, #74, then **#82** (R-04) | #74 conflicts with #36 in `seller_services.py`: keep the checked iteration and `limited = True`. Release frontend and backend together. |
| 8 | #45, #52, then **#81** | #45 conflicts with #53 in `orders/views.py` and `openapi_commerce.py`, #52 with #36 in `returns/views.py`. Keep both sides. |
| 9 | #46, #48, #58, #61, #66 | #46 also lets a browser on another origin read `Retry-After`. |
| 10 | #47, #55, #69 | |
| 11 | #50, #51, then #38, #65, #71 | Conflicts in the product models and views. Keep both sides. Upload limits stay off. |
| 12 | #59, #62, #68 | |
| 13 | #54, #56, #57, #72, then **#80** (R-05) | Do not release #72 without it. |
| 14 | #64, then **#77** (R-09) | Retention stays off. |
| 15 | **#76** (R-08) | Independent, any time after step 2. |
| 16 | #39, #41, #42, #43, #67 | #63, #75 and this report are records. |
| 17 | PERF-02, then PERF-03 | Classify refund evidence once per report. Measure payouts, eligibility, statements and closing with it. |
| 18 | PERF-06, payment part of PERF-12, decision on PERF-13 | One combined seller report can replace three requests. The admission of #82 stays valid. |
| 19 | [Ownership plan](ownership-plan.md), Financial Snapshot Consistency, reconciliation sign-off | Separate deliverables. |
| 20 | Final audits, extraction test, owner sign-off | On the final revision. |

Every draft targets `main` and contains its parents, so GitHub shows their commits too. After a parent is merged, bring the child up to date with a merge from `main`. Do not rewrite it.

## Decide before step 3: the time limit of the backend job

GitHub stops the job `backend-ci` after 20 minutes. Main has 1,411 tests, the combination has 1,704. The 67 successful jobs from 20 to 29 December needed 0.62 s per test in the median and 0.77 s at most, including the image build. If that stays the same, the combination needs about 18 minutes, and 19 of those 67 machines would have exceeded the limit. The last two jobs of this work show the spread: #84 ran 1,479 tests in 13 minutes, #82 1,449 tests in 17. A stopped job looks like a cancelled one and blocks the gate.

Recommended: raise `timeout-minutes` in `backend-ci.yml` to 30 in a PR of its own, or split the job. Nothing was changed here, because the gate belongs to the owner.

## Conflicts seen in the local candidate

None of the nine drafts conflicts with `af176b2a` or with another one. The conflicts of steps 7, 8 and 11 existed before and are recorded in [validation.md](../validation.md).

## Power BI readiness

**Answer today: not ready.** Implementation has not started and nothing in `business-intelligence/` was changed.

| Required | State on 29 December 2026 |
| --- | --- |
| Fixed Pillow release, validated, gate completely green | Open. No fixed version exists. |
| #36 on main together with #83, #78 and #79 | Drafts are ready for review, nothing is merged |
| Roadmap steps 1–4 and 6–8 (PERF-01, 07, 08, 09, 02, 03, 10) | PERF-02 and PERF-03 have not started, they wait for #36 |
| Large financial reports answer within their limit on L | Open. They are refused after 12 s, which is safe but no report |
| Financial Snapshot Consistency delivered and tested | Open, separate deliverable |
| Unresolved lines measured on the real system, decided or in quarantine | Open, [plan](ownership-plan.md) prepared |
| Reconciliation signed off, no unexplained finding | Open |
| Comparison of all requests on the final revision | Open. Part of step 20 |
| Extraction of L beside normal traffic within the approved limits | Open. #82 is recommended before it |
| Final security, architecture and owner review | Open |

Optional for Power BI: R-05, R-07, R-08, R-09, PERF-04, 05, 06, 11, 13 and 25 beyond their present state, and both policy switches.
