# Integration order and Power BI checklist after the corrections

> **1 January 2027.** The order below remains the approved one. The [pull request register](../../../PR_INTEGRATION_REGISTER.md#dependency-order-and-merge-plan) continues it with the frontend drafts [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) to [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101). It also adds one condition to step 2: [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) brings the complete npm audit into the gate, so that step now needs [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) and [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98) as well. The [readiness checklist](../../../../business-intelligence/docs/READINESS_CHECKLIST.md) continues the Power BI part.

This replaces the order in [post-pillow.md](../post-pillow.md) and section 11 of the independent review where they differ. Every step needs a green gate on the new head and the owner's approval. Stop at a red required check, an unexplained financial difference or a breach of seller isolation.

## Order

This is a dependency order for a controlled candidate. Rehearse all steps on an isolated branch before updating main. Keep each parent and its correction in one reviewed release. Where a parent would expose the defect on main, integrate the corrected stack as a unit with all required checks. Keep deployment blocked throughout. Stop and roll back the whole affected unit if the correction fails.

| Step | Merge | Condition and check |
| ---: | --- | --- |
| 1 | Prepare a dedicated Pillow pin after authorization | Follow the [upgrade checklist](final-review.md#upgrade-checklist). Test #38 on the combined candidate, including the memory test. |
| 2 | Validate the pin with #37 and #40 | #37 supplies sqlparse 0.6.1. Stage the dependency fixes together to get a green starting revision. Neither Python fix clears the other advisory. Never merge a red head. |
| 3 | #44, **[#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86)**, #36, then **#84** (R-07) | Verify the 30-minute backend job before #36. Rehearse `orders.0006` on an isolated approved restore and check new line ownership. Include #84 for closure and demo statistics. |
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
| 16 | #39, #41, #42, #43, #67 | Documentation follows #43 → #63 and #75 → #85 → the final review. |
| 17 | PERF-02, then PERF-03 | Classify refund evidence once per report. Measure payouts, eligibility, statements and closing with it. |
| 18 | PERF-06, payment part of PERF-12, decision on PERF-13 | One combined seller report can replace three requests. The admission of #82 stays valid. |
| 19 | [Ownership plan](ownership-plan.md), Financial Snapshot Consistency, reconciliation sign-off | Separate deliverables. |
| 20 | Final audits, extraction test, owner sign-off | On the final revision. |

Drafts target `main`. Check ancestry before bringing a child up to date from main without rewriting history. Some dependencies are operational. For example, #86 must precede #36 and #73 must precede the combined delivery of #74 and #82 even though these are separate branches. Recheck every resulting head and the combined tree.

## Backend job before #36

The owner authorized 30 minutes. [#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86) at `e0f4e2bb20d10889bb25ee4eda08d9b58d7df927` changes only `timeout-minutes` from 20 to 30 in `.github/workflows/backend-ci.yml`. The [backend job](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52575005298/job/162676767301) passed 1,411 tests in a 15 min 31 s job. Tests, failure handling, audits and required checks are unchanged. Dependency security and the aggregate gate failed. The local 1,704-test candidate predates this workflow change. Verify the combined job again after updating dependencies.

## Conflicts seen in the local candidate

None of the nine drafts conflicts with `af176b2a` or with another one. The conflicts of steps 7, 8 and 11 existed before and are recorded in [validation.md](../validation.md).

## Power BI readiness

**Answer today: not ready.** Implementation has not started and nothing in `business-intelligence/` was changed.

| Required | State on 29 December 2026 |
| --- | --- |
| Fixed Pillow release, validated, gate completely green | Open. No patched stable distribution verified. |
| #86 before #36, then #36 with #84, #83, #78 and #79 in the controlled release | Drafts are ready for review, nothing is merged |
| Roadmap steps 1–4 and 6–8 (PERF-01, 07, 08, 09, 02, 03, 10) | PERF-02 and PERF-03 have not started, they wait for #36 |
| Large financial reports answer within their limit on L | Open. They are refused after 12 s, which is safe but no report |
| Financial Snapshot Consistency delivered and tested | Open, separate deliverable |
| Unresolved lines measured on the real system, decided or in quarantine | Open, [plan](ownership-plan.md) prepared |
| Reconciliation signed off, no unexplained finding | Open |
| Comparison of all requests on the final revision | Open. Part of step 20 |
| Extraction of L beside normal traffic within the approved limits | Open. #82 is recommended before it |
| Final security, architecture and owner review | Open |

Optional for Power BI: R-05, R-07, R-08, R-09, PERF-04, 05, 06, 11, 13 and 25 beyond their present state, and both policy switches.
