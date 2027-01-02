# Register of open pull requests

**2 January 2027 amendment.** The 66-head snapshot below predates the two synchronization drafts and the targeted work. The [engineering record](TARGETED_REMEDIATION.md#controlled-integration) gives exact heads, replay evidence and the continuation. Keep #102 between steps 2 and 3. After #101 and step 16 including #87, integrate #103, then #104 → #105 → #106 → #107 → #108 and the final documentation increment. The candidate carries the already approved #86 line for validation. Apply that change once before #36. Never replay a stacked branch wholesale.

Verified on 1 January 2027 against GitHub, `main` at [`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13) and every head listed below. The meaning of the state words is defined in the [project status](PROJECT_STATUS.md#status-terms).

**The 1 January inventory covers 66 drafts, #36 to #101, all targeting `main`.** All failed the [CI gate](ci-gate.md). The [maintainer advisory](https://github.com/python-pillow/Pillow/security/advisories/GHSA-rr9w-vmjp-9cg9) now lists [Pillow 13.1.0](https://pypi.org/project/pillow/13.1.0/) as patched. Every reviewed head still carries the affected pin. A green implementation job is not a release decision.

| Group | Pull requests | State |
| --- | --- | --- |
| Backend, gateway and shared changes | #36 to #40, #44 to #62, #64 to #74, #76 to #84, #86 | Implemented. Combined and tested locally as `740563d7`, except #86 |
| Frontend | #88 to #100 | Implemented. Final combined frontend revision `3466d480` (#100) |
| Documents and evidence | #41 to #43, #63, #75, #85, #87, #97, #101 | Written. #97 belongs to the frontend stack |
| Documentation synchronization of January 2027 | [#102](https://github.com/sinamoghtaderfar/mallbyte/pull/102), [#103](https://github.com/sinamoghtaderfar/mallbyte/pull/103) | Drafts with documents only, opened after the 66 above. See [integration of the documentation drafts](#integration-of-the-documentation-drafts) |

## Dependency order and merge plan

These are two different things.

- The **dependency order** below says which change needs which other change. It is the sequence approved in [#87](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/integration.md), continued for the frontend in [#101](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-independent-review-2026-12.md#integration-order). It stays in force.
- A **merge plan** that can be executed does not exist yet. It needs approval of the new Pillow pin, a fresh rehearsal including that pin, review of the six conflict resolutions and a green gate on every new head.

Rules for the controlled integration, from #87:

1. Every step needs a green gate on the new head and the owner's approval.
2. Rehearse all steps on an isolated branch before `main` changes.
3. Keep a change and its correction in one reviewed release. The register names these pairs.
4. Stop at a red required check, an unexplained financial difference or a breach of seller isolation, and roll back the whole affected unit.
5. Deployment stays blocked throughout.

### Amendment to step 2

Step 2 of the approved order stages the Pillow pin with #37 and #40 "to get a green starting revision". That was correct on 29 December 2026 and is no longer sufficient. #40 brings the complete npm audit into the gate, and three minimatch advisories and one js-yaml advisory were published on 30 and 31 December.

| Lockfile, audited on 1 January 2027 with `npm audit --package-lock-only --include=dev --audit-level=low` | Findings |
| --- | ---: |
| #40 alone (`da1e73c2`) | 3 (js-yaml high, minimatch and @isaacs/nonrecursive-glob-match moderate) |
| #40 with #95 and #98 | 0 |

Therefore #95 and #98 belong to step 2. #101 already allows this case: their copies inside #96 and #99 then become empty changes and must not be applied again. Everything else in the approved order is unchanged.

The rehearsal in memory of 1 January 2027 proves that both patches are applied once:

| After | `frontend/package-lock.json` (Git blob) | minimatch (development) | js-yaml |
| --- | --- | --- | --- |
| `main` | `294293c0` | 11.0.13 | 4.3.2 |
| Step 2 with #40, #95 and #98 | `ef4c81bc` | 11.0.25 | 4.3.3 |
| Steps 3 to 16 and the whole frontend stack | `ef4c81bc`, unchanged | 11.0.25 | 4.3.3 |
| Head of #101 for comparison | `ef4c81bc` | 11.0.25 | 4.3.3 |

No merge after step 2 changes the file. Applying either copy a second time on top of step 2 changes nothing.

## Pull requests in dependency order

"CI at its head" counts the successful jobs of the last run. Two jobs are red everywhere and are not repeated: the Python audit (Pillow, and sqlparse where #37 is missing) and the gate that depends on it. Branches without #40 do not run the npm audits, so their result says nothing about npm findings. The runs of #40 and #88 to #91 are older than the npm advisories of 30 December.

Letters name the independent review behind a verdict. "Accepted" and "approved" mean that the increment may enter the controlled integration, not that it may be released.

| Review | Scope | Where |
| --- | --- | --- |
| A | #38, #54 to #62, #64 and #65, by Codex, 29 December 2026 | [client](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/client.md), [server](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/server.md) and [uploads](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/uploads.md) in #75 |
| B | #44 to #53 and #66 to #75, by Claude, 29 December 2026 | Findings R-01 to R-09 and their corrections in [#85](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/README.md) |
| C | #76 to #86, by Codex, 29 December 2026 | [Final review](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/final-review.md) in #87 |
| D | #88 to #97, by Claude, 31 December 2026. #98 to #100 are corrections by the same reviewer | [Frontend review](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-independent-review-2026-12.md) in #101 |
| E | #37 to #40, 24 December 2026 | Read-only review delivered to the owner, not published |


### Step 2: dependency corrections

Together with the Pillow pin, which needs its own authorization and has no pull request yet.

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#37](https://github.com/sinamoghtaderfar/mallbyte/pull/37) | sqlparse 0.6.0 to 0.6.1. | Implemented | Approved on 24 December 2026 (E) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51263027557) | Stage together with the Pillow pin, [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40), [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) and [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98). Alone it does not make the gate green. |
| [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) | Updates vulnerable npm packages and adds two npm audits (runtime, complete) to the gate. | Implemented | Approved on 24 December 2026 (E) | [12 of 14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51465996919) | Since 30 December 2026 its complete audit also needs [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) and [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98). See [the amendment to step 2](#amendment-to-step-2). |
| [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) | minimatch 11.0.13 to 11.0.25 in the lockfile. | Implemented | Accepted (D) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52818758199) | Apply once. [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96) carries the same patch as `d5e7b5a0`. |
| [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98) | js-yaml 4.3.2 to 4.3.3 in the lockfile. | Implemented | Written by the frontend reviewer; not reviewed by a second party (D) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52877065386) | Apply once. [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99) carries the same patch as `815931a0`. |

### Step 3: JIT, backend job limit, historical ownership

[#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44), [#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86), [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) in this order.

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44) | PERF-01. Sets PostgreSQL JIT per connection, off by default (`DB_JIT`). | Implemented | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51815936815) | First application change. Before [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49). |
| [#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86) | Raises the limit of the backend job from 20 to 30 minutes. | Implemented. Approved by the owner | Approved (C) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52575005298) | Before [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36). Without it larger backend suites are cancelled. |
| [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) | Records the seller of every order line at checkout, makes it immutable and uses it for seller views, statements, shipments, returns and store closure. Signed captures get a durable receipt. | Implemented | Approved by the owner at this head; combinations with [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49) and [#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53) led to [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78), [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79), [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) and [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) (B, C) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51251719104) | After [#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86). Rehearse migration `orders.0006` on an isolated restore and apply it before new code reads or writes lines. Same release as [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) and [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83). |
| [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) | R-07. Store closure is checked without reading the whole platform. | Implemented. Slow on large stores until PERF-02 | Approved for its scope (C) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52550833806) | After [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), same release. |

### Step 4: checkout and settlement locks

[#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53) and [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) in one release.

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53) | PERF-11. Checkout takes shared seller locks in a fixed order. | Implemented. Target partly met | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51985456419) | Release only with [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) once [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) is in. |
| [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) | R-01, R-06. Refunds and payouts share account locks and lock sellers first. | Implemented | Approved (C) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52467050407) | After [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) and [#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53), same release. |

### Step 5: report deadlines

[#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49) and [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79).

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49) | PERF-10. Deadlines and admission for synchronous reports (`REPORT_*`). | Implemented. Limits remain | Changes requested, delivered in [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78), [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79) and [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51881087109) | After [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44). Release only with [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79), [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78) and [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82). |
| [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79) | R-03. Payout eligibility and readiness get a slot and a deadline. | Implemented. Slow on large stores until PERF-02 | Approved as a limit (C) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465130684) | After [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) and [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49). |

### Step 6: exports

[#60](https://github.com/sinamoghtaderfar/mallbyte/pull/60), [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70) and [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78).

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#60](https://github.com/sinamoghtaderfar/mallbyte/pull/60) | PERF-12. Exports are read and staged row by row. | Implemented. Payments export open | Accepted (A) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52032644966) | After [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49), before [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70), [#73](https://github.com/sinamoghtaderfar/mallbyte/pull/73) and [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74). |
| [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70) | The report deadline also covers writing catalog spreadsheets. | Implemented | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52308554807) | Same release as [#60](https://github.com/sinamoghtaderfar/mallbyte/pull/60). |
| [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78) | R-02. The statement export obeys one deadline for every row. | Implemented | Approved (C) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465119254) | After [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) and [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70). |

### Step 7: seller reports and admission

[#73](https://github.com/sinamoghtaderfar/mallbyte/pull/73), [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74) and [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82). Release frontend and backend together.

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#73](https://github.com/sinamoghtaderfar/mallbyte/pull/73) | PERF-25. Loads spreadsheet libraries only when needed. | Implemented | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52310745649) | After [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70), before [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74) and [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82). |
| [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74) | PERF-10. One time budget for all row loops of the seller reports. | Implemented | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52433785613) | After [#73](https://github.com/sinamoghtaderfar/mallbyte/pull/73). Conflicts with [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) in `seller_services.py`; keep the checked iteration and `limited = True`. Same release as [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82). |
| [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) | R-04. One report at a time so that public pages and purchases keep their workers. | Implemented. Limits remain | Approved (C) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52550823492) | After [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74). Release frontend and backend together. |

### Step 8: lists

[#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45), [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52) and [#81](https://github.com/sinamoghtaderfar/mallbyte/pull/81).

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45) | PERF-07. Stable newest-first order list, server-side status filter and paged staff search. | Implemented | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51850164841) | Before [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52). Conflicts with [#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53) in `orders/views.py` and `openapi_commerce.py`; keep both sides. |
| [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52) | PERF-25. Pages shipment, return and stock lists for staff. Shipments and stock are filtered on the server; the returns status filter still covers the loaded page only. | Implemented. Target partly met | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51953370882) | After [#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45). Conflicts with [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) in `returns/views.py` and one shipping test; keep both sides. |
| [#81](https://github.com/sinamoghtaderfar/mallbyte/pull/81) | Resolves the last ten Ruff findings of the whole tree. | Implemented | Approved (C) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465154605) | After [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52). |

### Step 9: session and page frame

[#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46), [#48](https://github.com/sinamoghtaderfar/mallbyte/pull/48), [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58), [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61) and [#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66).

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46) | PERF-08. Session renewal gets its own limits; `Retry-After` is readable across origins. | Implemented | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51819111612) | Before [#48](https://github.com/sinamoghtaderfar/mallbyte/pull/48). |
| [#48](https://github.com/sinamoghtaderfar/mallbyte/pull/48) | PERF-18. Keeps running storefront requests when a guest session is confirmed. | Implemented | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51880294653) | After [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46), before [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58). |
| [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58) | PERF-21. Private pages keep their place while the session is checked. | Implemented. Remaining shifts documented | Accepted (A) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52081705924) | After [#48](https://github.com/sinamoghtaderfar/mallbyte/pull/48), before [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61). |
| [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61) | PERF-22. Header and footer stay mounted inside a workspace. | Implemented | Accepted, with the correction [#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66) (A) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52084237745) | After [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58). Release only with [#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66). |
| [#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66) | A late background refresh no longer overwrites a newer cart. | Implemented | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52210908832) | Same release as [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61). |

### Step 10: gateway

[#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47), [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55) and [#69](https://github.com/sinamoghtaderfar/mallbyte/pull/69).

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47) | PERF-09. The gateway finds a replaced API container again through DNS. | Implemented | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51850295555) | Before [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55). Needs nginx 1.27.3 or newer; the image tag is not pinned to a version. |
| [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55) | PERF-14. Gzip for JSON and CSV under `/api`, not under `/api/auth`. | Implemented | Accepted (A) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51994091256) | After [#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47), before [#69](https://github.com/sinamoghtaderfar/mallbyte/pull/69). |
| [#69](https://github.com/sinamoghtaderfar/mallbyte/pull/69) | Tests and describes which responses are compressed. | Implemented | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52211141079) | Same release as [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55). |

### Step 11: catalog, search and uploads

[#50](https://github.com/sinamoghtaderfar/mallbyte/pull/50), [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51), then [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38), [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65) and [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71). Upload limits stay off.

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#50](https://github.com/sinamoghtaderfar/mallbyte/pull/50) | PERF-04. Applies filters, order and page before stock is summed. | Implemented. Target partly met | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51881800856) | Before [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51). |
| [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51) | PERF-05. Stored folded names and search vectors (migration `products.0015`). | Implemented | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51950246411) | After [#50](https://github.com/sinamoghtaderfar/mallbyte/pull/50). Migration rewrites three tables under an exclusive lock: rehearse it and plan a maintenance window. Conflicts in `products/views.py`. |
| [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) | Validates and re-encodes public pictures, limits JPEG structure and decoder memory, keeps private evidence unchanged behind authorized downloads. | Implemented. Limits remain | Accepted after the WebP memory correction `466dde3c` (A) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52166051310) | After the Pillow pin, whose version it must be tested with. Conflicts with [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51) in `products/models.py`; keep both sides. Needs 1.5 GiB for three web workers. |
| [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65) | PERF-19. Upload limits per account and pictures per product. | Implemented. Off by default | Accepted, with the correction [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) (A) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52182598399) | After [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38). Release only with [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71). Conflicts with [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51) in the imports of `products/views.py`. Switching it on needs its own approval. |
| [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) | Checks both upload windows in one Redis transaction. | Implemented. Off by default | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52309602016) | Same release as [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65). |

### Step 12: indexes and report restarts

[#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59), [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62) and [#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68).

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59) | PERF-16. Removes 19 indexes that repeat another index, in ten apps. | Implemented. Three indexes wait | Accepted (A) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52025039716) | Before [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62). Two order indexes wait for [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), one product index for [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51). |
| [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62) | PERF-13. A report that always ends its worker is started three times at most. | Implemented. Queue decision open | Accepted, with the correction [#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68) (A) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52072238085) | After [#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59). Release only with [#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68). |
| [#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68) | An expired report claim is no longer restarted after a failed read. | Implemented | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52211114312) | Same release as [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62). |

### Step 13: independent frontend and dashboard changes

[#54](https://github.com/sinamoghtaderfar/mallbyte/pull/54), [#56](https://github.com/sinamoghtaderfar/mallbyte/pull/56), [#57](https://github.com/sinamoghtaderfar/mallbyte/pull/57), [#72](https://github.com/sinamoghtaderfar/mallbyte/pull/72) and [#80](https://github.com/sinamoghtaderfar/mallbyte/pull/80).

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#54](https://github.com/sinamoghtaderfar/mallbyte/pull/54) | PERF-23. Readable message when an API error is not JSON. | Implemented | Accepted (A) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51992045568) | Independent. |
| [#56](https://github.com/sinamoghtaderfar/mallbyte/pull/56) | PERF-24. Products stay indexable while the API fails. | Implemented | Accepted (A) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51997380718) | Independent. |
| [#57](https://github.com/sinamoghtaderfar/mallbyte/pull/57) | PERF-15. One statement per table for the dashboard counts. | Implemented | Accepted (A) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52046859466) | Independent. |
| [#72](https://github.com/sinamoghtaderfar/mallbyte/pull/72) | Loads chart code only when there is data. | Implemented | Changes requested, delivered in [#80](https://github.com/sinamoghtaderfar/mallbyte/pull/80) (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52310307030) | Release only with [#80](https://github.com/sinamoghtaderfar/mallbyte/pull/80). |
| [#80](https://github.com/sinamoghtaderfar/mallbyte/pull/80) | R-05. A chart that fails to load no longer removes the page. | Implemented | Approved (C) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465144348) | Same release as [#72](https://github.com/sinamoghtaderfar/mallbyte/pull/72). |

### Step 14: task log retention

[#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64) and [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77). Retention stays off.

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64) | PERF-17. Deletes finished task log rows after 30 or 90 days. | Implemented. Off by default | Accepted, with the correction [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77) (A) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52178641037) | Release only with [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77). Switching it on needs a preview, a verified backup and its own approval. |
| [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77) | R-09. Retention holds its lock inside each batch. | Implemented. Off by default | Approved (C) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465104422) | Same release as [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64). |

### Step 15: platform initialization

[#76](https://github.com/sinamoghtaderfar/mallbyte/pull/76), any time after step 2.

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#76](https://github.com/sinamoghtaderfar/mallbyte/pull/76) | R-08. `initialize_platform` releases its lock before closing the session. | Implemented | Approved (C) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52465093868) | Independent, any time after step 2. |

### Frontend stack

After step 15, in the order [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) to [#94](https://github.com/sinamoghtaderfar/mallbyte/pull/94), [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96), [#97](https://github.com/sinamoghtaderfar/mallbyte/pull/97), [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99), [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100), [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101).

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) | Workspace navigation, wide tables and paging on phones. | Implemented | Accepted together with [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) (D) | [12 of 14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52638725161) | Release only with [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100). |
| [#89](https://github.com/sinamoghtaderfar/mallbyte/pull/89) | Recovery of catalog, gallery, cart and checkout after errors. | Implemented | Accepted (D) | [11 of 14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52639083548). Also red: backend cancelled at 20 min | After [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88). |
| [#90](https://github.com/sinamoghtaderfar/mallbyte/pull/90) | Public discovery, missing pages and featured products. | Implemented | Accepted together with [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99) (D) | [12 of 14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52639134469) | After [#89](https://github.com/sinamoghtaderfar/mallbyte/pull/89). Release only with [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99). |
| [#91](https://github.com/sinamoghtaderfar/mallbyte/pull/91) | Fewer prefetched routes and a separate translation bundle for customers. | Implemented | Accepted (D) | [12 of 14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52640304462) | After [#90](https://github.com/sinamoghtaderfar/mallbyte/pull/90). |
| [#92](https://github.com/sinamoghtaderfar/mallbyte/pull/92) | Keyboard access to wide tables and customer workflows. | Implemented | Accepted (D) | [10 of 14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52669457057). Also red: backend cancelled at 20 min, npm audit | After [#91](https://github.com/sinamoghtaderfar/mallbyte/pull/91). |
| [#93](https://github.com/sinamoghtaderfar/mallbyte/pull/93) | Storefront content first, obsolete catalog reads are cancelled. | Implemented | Accepted (D) | [11 of 14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52672879309). Also red: npm audit | After [#92](https://github.com/sinamoghtaderfar/mallbyte/pull/92). |
| [#94](https://github.com/sinamoghtaderfar/mallbyte/pull/94) | Translated controls and recovery actions on phones. | Implemented | Accepted (D) | [10 of 14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52673579174). Also red: backend cancelled at 20 min, npm audit | After [#93](https://github.com/sinamoghtaderfar/mallbyte/pull/93). |
| [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96) | Waiting placeholders no longer repaint on phones. | Implemented | Accepted (D) | [11 of 14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52819865500). Also red: npm audit | After [#94](https://github.com/sinamoghtaderfar/mallbyte/pull/94). Contains the patch of [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95). |
| [#97](https://github.com/sinamoghtaderfar/mallbyte/pull/97) | Frontend comparison pictures, validation record and review handoff. | Evidence | Accepted (D) | [11 of 14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52824699105). Also red: npm audit | After [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96). |
| [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99) | The homepage hero keeps its picture space between two answers. | Implemented | Written by the frontend reviewer; not reviewed by a second party (D) | [12 of 14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52878418803) | After [#97](https://github.com/sinamoghtaderfar/mallbyte/pull/97). Contains the patch of [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98). |
| [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) | Words stay whole inside shared buttons. | Implemented. Final combined frontend revision | Written by the frontend reviewer; not reviewed by a second party (D) | [12 of 14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52883343946) | After [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99). |
| [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) | Independent review of the frontend drafts. | Evidence | Is itself a review | [11 of 14](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52890485796). Also red: backend cancelled at 20 min | After [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100). |

### Step 16: documents and evidence

[#39](https://github.com/sinamoghtaderfar/mallbyte/pull/39) is a small frontend correction that [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) lists with this step.

| PR | Scope | State | Independent review | CI at its head | Integration requirement |
| --- | --- | --- | --- | --- | --- |
| [#39](https://github.com/sinamoghtaderfar/mallbyte/pull/39) | Keeps a theme or language choice made while the page hydrates, plus the browser test for it. | Implemented | Approved on 24 December 2026 (E) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51431159787) | Independent. Already part of the frontend stack. |
| [#41](https://github.com/sinamoghtaderfar/mallbyte/pull/41) | One shared contract in `AGENTS.md`, aligned skills for Codex, Claude and Copilot, eight new Claude skills. | Documents | No independent review recorded | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51608778907) | Independent. Its skills describe the state before [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) and [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40); the candidate documentation draft updates them. |
| [#42](https://github.com/sinamoghtaderfar/mallbyte/pull/42) | Product requirements, technical requirements, app flow, design brief, data dictionary and traceability. | Documents | No independent review recorded | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51627126596) | Describes `4cd0cfdc`. The candidate documentation draft adds the later state. |
| [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43) | Performance audit of 25 December 2026: 25 findings, roadmap, measurement scripts. | Evidence, frozen | No separate review; its figures were used and partly repeated in [#63](https://github.com/sinamoghtaderfar/mallbyte/pull/63) and [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/51811209618) | Before [#63](https://github.com/sinamoghtaderfar/mallbyte/pull/63) and [#67](https://github.com/sinamoghtaderfar/mallbyte/pull/67). Never rewrite its results. |
| [#63](https://github.com/sinamoghtaderfar/mallbyte/pull/63) | Report of P2, owner decisions, measurements, two implementation plans. | Evidence | Figures rechecked in [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75) (A) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52185575766) | After [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43). |
| [#67](https://github.com/sinamoghtaderfar/mallbyte/pull/67) | Checks the k6 smoke script offline in CI. | Implemented | Accepted (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52210937245) | After [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43). |
| [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75) | Engineering report before the Pillow release, review handoff. | Evidence | Accepted with additions, delivered in [#85](https://github.com/sinamoghtaderfar/mallbyte/pull/85) (B) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52435444628) | Before [#85](https://github.com/sinamoghtaderfar/mallbyte/pull/85). |
| [#85](https://github.com/sinamoghtaderfar/mallbyte/pull/85) | Record of the corrections R-01 to R-09. | Evidence | Accepted with updates, delivered in [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) (C) | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52568621449) | After [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75). |
| [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) | Final backend review and the approved integration order. | Evidence | Is itself a review | [10 of 12](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52582452869) | After [#85](https://github.com/sinamoghtaderfar/mallbyte/pull/85). |

### Steps without a pull request

| Step | Work | State |
| --- | --- | --- |
| 1 | Pillow pin in `backend/requirements/base.txt`, following the [upgrade checklist](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/final-review.md#upgrade-checklist) | 13.1.0 available on 2 January. Await separate approval |
| 17 | PERF-02, then PERF-03 | Planned, blocked until #36 is on `main` |
| 18 | PERF-06, payments part of PERF-12, queue decision of PERF-13 | Planned, after step 17 |
| 19 | Historical ownership decision, Financial Snapshot Consistency, reconciliation sign-off | Planned, separate deliverables |
| 20 | Final audits, extraction test, owner sign-off | Planned, on the final revision |

## Patches that exist twice

| Patch | Own draft | Copy in the frontend stack | Rule |
| --- | --- | --- | --- |
| minimatch 11.0.25 | [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) `29f7fdb7` | `d5e7b5a03a30f3eb8ecc91467444812b26fc387e` in #96 | Apply once. Both have the patch ID `abb16586e55897355093c8903f9b81de4718f513` |
| js-yaml 4.3.3 | [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98) `0935451f` | `815931a022645b7593269ada533c9cf33c716846` in #99 | Apply once. Both have the patch ID `f6e19741d4739bf40563228a1117f96ad89ce227` |

All other drafts are contained in later stacks through Git ancestry. Merging a later branch brings them in, it does not apply them a second time.

**Merging any draft from #88 to #101 brings in #36 to #74 and #76 to #84 at once**, because the frontend stack stands on the combined candidate. None of these drafts is an independent frontend change.

## Known conflicts

A rehearsal in memory (`git merge-tree`, no branch changed) merged all 66 heads in the order above on 1 January 2027, continuing with the incoming side after each conflict. These are the only textual conflicts of steps 2 to 15, and they match the record in #87.

| Merge | Files | Resolution recorded in [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75) and [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) |
| --- | --- | --- |
| #74 | `analytics/seller_services.py` and its API test | Keep the checked iteration and `limited = True` |
| #45 | `orders/views.py`, `config/openapi_commerce.py` | Keep both sides |
| #52 | `returns/views.py`, one multi-seller shipping test | Keep the order filter, the ownership helpers and both tests |
| #51, #38, #65 | `products/models.py`, `products/views.py` | Keep generated search fields, public image fields and upload limits. Drop only the unused `SearchFold` import in the views |

The frontend stack already contains one resolution of each conflict. Reuse it, otherwise #88 conflicts in the same eight files again. With that resolution the combination of all 66 heads is exactly the tree of #101 plus the one-line change of #86 and the 23 files of #87. Clean merging proves nothing about behavior: the findings R-01 to R-03 came from combinations that merged without a conflict.

## Changes that need more than a merge

| Change | Separate action | State |
| --- | --- | --- |
| Task log retention, #64 with #77 | `OBSERVABILITY_TASK_LOG_RETENTION_ENABLED`, after a preview, a verified backup and the owner's approval | Off by default |
| Upload limits, #65 with #71 | `UPLOAD_LIMITS_ENABLED`, after the [activation plan](https://github.com/sinamoghtaderfar/mallbyte/blob/4562daddb17a60235ec8a08a05cbd69f5afe7891/docs/performance/p2/PLAN_UPLOAD_LIMITS.md) and the owner's approval | Off by default |
| Historical ownership, #36 | `orders.0006` before new code runs, rehearsal on an isolated restore. Old lines stay unresolved and are never filled in | Needs a maintenance step |
| Stored catalog search, #51 | `products.0015` rewrites three tables under an exclusive lock (21 s on the largest synthetic data set) | Needs a maintenance window |
| Duplicate indexes, #59 | Nine migrations that build and drop indexes concurrently. Check index validity after an interruption | Needs a quiet period |
| Report restarts, #62 | Migrate before new workers start, drain old workers | Needs a rollout order |
| Report admission, #82 | Frontend and backend in one release | Needs a joint release |
| Gateway, #47 and #55 | Requires nginx 1.27.3 or newer. Check the operator's TLS proxy separately | #108 pins 1.30.9-alpine with the approved index digest |
| Image processing, #38 | 1.5 GiB for an API service with three workers | Needs a memory setting |

## Integration of the documentation drafts

| Draft | Base | Contents | Integration point |
| --- | --- | --- | --- |
| [#102](https://github.com/sinamoghtaderfar/mallbyte/pull/102), `docs/project-documentation-sync` | `main` at `4cd0cfdc` | This register, the project status, the topic guides, the inventory and corrections of documents that are wrong on `main` | After step 2, before step 3, so that the register is on `main` while the integration runs. Update the register after every merge |
| [#103](https://github.com/sinamoghtaderfar/mallbyte/pull/103), `docs/candidate-documentation-sync` | #101 at `f5994ce7`, with #87 and #102 merged in | Corrections of documents that exist only in open drafts or describe their behavior | After #101 and #87, before #104 |

Both synchronization increments contain documents only. They applied without a conflict in the rehearsal. Before #104 the resulting tree was that of [#103](https://github.com/sinamoghtaderfar/mallbyte/pull/103) plus the one-line change of #86. Their incremental ranges, heads and checks are in their descriptions, because a commit cannot name its own hash.

### Targeted increments after #103

Each draft inherits the complete previous stack. Review just the increment over its named parent. The [exact head inventory and runs](TARGETED_REMEDIATION.md#github-evidence) supersede earlier counts for current status. All five await review and a green gate.

| Draft | Incremental parent | Integration requirement |
| --- | --- | --- |
| #104 | #103 | Preserve #52 filters, bounded exports and cleanup |
| #105 | #104 | Keep #36 evidence, nullable consumers and payment notice handling together |
| #106 | #105 | Retain #66 cart ordering and session checks |
| #107 | #106 | Validate isolated Redis stores and consistent audit settings before rollout |
| #108 | #107 | Apply after #47, #55 and #69. Verify the approved digest and target UID mappings |
| Final engineering report | #108 | Documentation only. Retain the #86 timeout applied before #36 in the rehearsal |

## Closed and superseded

| Item | State |
| --- | --- |
| #1 to #15, #18 to #35 | Merged. #35 (`4cd0cfdc`, 22 December 2026) is the current `main` |
| #16, #17 | Closed without merging |
| Branches `chore/monorepo-integration`, `fix/copilot-targeted-bugs` | Merged earlier, no open work |
| Branches `claude/project-thread-gh21jf`, `fix/analytics-time-range-boundary` | Belong to #16 and #17, no open work |
| Local candidates `da2fdd01`, `4a0339eb`, `af176b2a`, `740563d7` | Never published. Each was replaced by the next one. `740563d7` is contained in #88 to #101 |

## Keeping this register current

After each merge, or whenever a head moves:

1. Read the real state: `gh pr list --state open --limit 200 --json number,title,headRefName,headRefOid,isDraft`.
2. Read the checks of the exact head: `gh pr checks <number>`.
3. Move the row to "Closed and superseded", change the affected requirements and the date at the top.
4. Update the [project status](PROJECT_STATUS.md) and the [roadmap](ROADMAP.md) in the same change.

## Exact revisions

Every draft targets `main`. The review range starts at the commit in the fourth column: compare that commit with the head to see only the increment. "Lines" counts added and removed lines in this range.

| PR | Head commit | Branch | Range starts at | Files | Lines | Also contained in |
| --- | --- | --- | --- | ---: | --- | --- |
| [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) | `2f2776c4ff61f47a80eac6f28de98f7af2ceeb6b` | `fix/historical-seller-ownership-security` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...2f2776c4ff61) | 113 | +2600 −372 | Backend candidate and the whole frontend stack |
| [#37](https://github.com/sinamoghtaderfar/mallbyte/pull/37) | `d5e02915dbe62c26b6166b478ddb12757bfb5c31` | `fix/sqlparse-security-advisory` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...d5e02915dbe6) | 2 | +3 −1 | Backend candidate and the whole frontend stack |
| [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) | `466dde3c45911177f7fe636a79f3498ae70cee0f` | `fix/image-upload-security-hardening` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...466dde3c4591) | 33 | +1057 −170 | Backend candidate and the whole frontend stack |
| [#39](https://github.com/sinamoghtaderfar/mallbyte/pull/39) | `cf24bd0592d26a3e048fc4ea6a958f12eff21079` | `fix/appearance-e2e-reliability` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...cf24bd0592d2) | 4 | +38 −7 | Backend candidate and the whole frontend stack |
| [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) | `da1e73c2d3614c0db921cf203596c8034c5900cf` | `fix/frontend-dependency-security` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...da1e73c2d361) | 4 | +136 −106 | Backend candidate and the whole frontend stack |
| [#41](https://github.com/sinamoghtaderfar/mallbyte/pull/41) | `432037f0ce9fd1e68f1986863a1ee2fe008303a4` | `docs/unified-ai-engineering-skills` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...432037f0ce9f) | 53 | +1683 −333 | Backend candidate and the whole frontend stack |
| [#42](https://github.com/sinamoghtaderfar/mallbyte/pull/42) | `8008a8ccd6d6c5c3f7c61ea3609f593a6c36377e` | `docs/platform-product-and-technical-specifications` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...8008a8ccd6d6) | 35 | +4407 −18 | Backend candidate and the whole frontend stack |
| [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43) | `d9cb9fa14080ddc1157f4c3f1928b8782f90e592` | `audit/performance-and-architecture-baseline` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...d9cb9fa14080) | 35 | +6013 −5 | Backend candidate and the whole frontend stack |
| [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44) | `4b94d7ed3317184db8ccb072b114810f04af55af` | `perf/postgresql-jit-configuration` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...4b94d7ed3317) | 10 | +109 −0 | Backend candidate and the whole frontend stack |
| [#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45) | `a5ccfbe947a33677bf92e7b5dd008aedd062314c` | `fix/order-ordering-and-admin-pagination` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...a5ccfbe947a3) | 16 | +246 −43 | Backend candidate and the whole frontend stack |
| [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46) | `271625c1b82b91499a30161ee2ea762c0197170c` | `fix/session-refresh-throttling` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...271625c1b82b) | 15 | +284 −20 | Backend candidate and the whole frontend stack |
| [#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47) | `40fb1d99de6934b96cf01bb415713b250a1afdd5` | `fix/gateway-upstream-recovery` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...40fb1d99de69) | 4 | +113 −1 | Backend candidate and the whole frontend stack |
| [#48](https://github.com/sinamoghtaderfar/mallbyte/pull/48) | `bf390dac4219161cbb45ce3901b77c525e84b465` | `perf/frontend-request-deduplication` | head of [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/271625c1b82b...bf390dac4219) | 4 | +32 −2 | Backend candidate and the whole frontend stack |
| [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49) | `40bc07a4f3cdbb07d331375b48518dac16d060b1` | `perf/request-timeout-and-worker-protection` | head of [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/4b94d7ed3317...40bc07a4f3cd) | 15 | +327 −0 | Backend candidate and the whole frontend stack |
| [#50](https://github.com/sinamoghtaderfar/mallbyte/pull/50) | `1ceeeb6ba5cc72443fc6574d86abba069ec01145` | `perf/catalog-query-optimization` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...1ceeeb6ba5cc) | 5 | +89 −9 | Backend candidate and the whole frontend stack |
| [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51) | `f46a5993095a72e3f4f29208538fb18c1297540f` | `perf/product-search-optimization` | head of [#50](https://github.com/sinamoghtaderfar/mallbyte/pull/50), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/1ceeeb6ba5cc...f46a5993095a) | 8 | +249 −39 | Backend candidate and the whole frontend stack |
| [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52) | `f13fbb502e2dac0c8b587ba679e2f1d416705456` | `perf/staff-list-pagination` | head of [#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/a5ccfbe947a3...f13fbb502e2d) | 40 | +695 −912 | Backend candidate and the whole frontend stack |
| [#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53) | `1586a241787c3a57dfe21fd2d0b8161b4e276ba2` | `fix/checkout-lock-order-and-concurrency` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...1586a241787c) | 8 | +334 −14 | Backend candidate and the whole frontend stack |
| [#54](https://github.com/sinamoghtaderfar/mallbyte/pull/54) | `60ba668f1955455b9e79dd41687b3fc19d80b81c` | `fix/readable-api-error-messages` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...60ba668f1955) | 4 | +128 −20 | Backend candidate and the whole frontend stack |
| [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55) | `1dad2118a179acb9e3506739720f950ca644d959` | `fix/gateway-response-compression` | head of [#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/40fb1d99de69...1dad2118a179) | 4 | +201 −11 | Backend candidate and the whole frontend stack |
| [#56](https://github.com/sinamoghtaderfar/mallbyte/pull/56) | `943f1d5222d029643a7af795d029d7704ab18516` | `fix/product-metadata-during-api-failures` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...943f1d5222d0) | 4 | +167 −15 | Backend candidate and the whole frontend stack |
| [#57](https://github.com/sinamoghtaderfar/mallbyte/pull/57) | `b3413c77e2f098a4792cb8e85102b8631577d5a3` | `refactor/grouped-dashboard-counts` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...b3413c77e2f0) | 4 | +437 −268 | Backend candidate and the whole frontend stack |
| [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58) | `6c051de4e11d708b2e6fd718419ef0e6d3e473ef` | `fix/session-bootstrap-layout-stability` | head of [#48](https://github.com/sinamoghtaderfar/mallbyte/pull/48), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/bf390dac4219...6c051de4e11d) | 25 | +538 −84 | Backend candidate and the whole frontend stack |
| [#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59) | `978e5bcd298c9ef5e64f97f20f181bae17bc08ba` | `refactor/remove-duplicate-indexes` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...978e5bcd298c) | 19 | +186 −19 | Backend candidate and the whole frontend stack |
| [#60](https://github.com/sinamoghtaderfar/mallbyte/pull/60) | `fdb138f1cbb1aa299fd4798a58334cdc10432ee4` | `refactor/bounded-memory-exports` | head of [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/40bc07a4f3cd...fdb138f1cbb1) | 11 | +468 −135 | Backend candidate and the whole frontend stack |
| [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61) | `1cf3a2a9f7bd1c1a0f38a8d67153f411cb4150ce` | `refactor/persistent-page-frames` | head of [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/6c051de4e11d...1cf3a2a9f7bd) | 56 | +763 −284 | Backend candidate and the whole frontend stack |
| [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62) | `d9fd4581eaa3152948ef9fef728bd4fd514e4540` | `fix/bounded-report-restarts` | head of [#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/978e5bcd298c...d9fd4581eaa3) | 5 | +138 −0 | Backend candidate and the whole frontend stack |
| [#63](https://github.com/sinamoghtaderfar/mallbyte/pull/63) | `4562daddb17a60235ec8a08a05cbd69f5afe7891` | `docs/performance-p2-results` | head of [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/d9cb9fa14080...4562daddb17a) | 21 | +2729 −0 | Backend candidate and the whole frontend stack |
| [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64) | `54f8cdb4341804032dc6bbcb7d66715773b87b17` | `feat/task-log-retention` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...54f8cdb43418) | 16 | +670 −2 | Backend candidate and the whole frontend stack |
| [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65) | `3fd106468c2ffa6197c412dd1c7d3c6ba87b76e6` | `feat/upload-limits` | head of [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/466dde3c4591...3fd106468c2f) | 32 | +1131 −13 | Backend candidate and the whole frontend stack |
| [#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66) | `442e419a48e20e8d2d1ab44bb00fcbd2fb7fb6d3` | `fix/cart-refresh-write-race` | head of [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/1cf3a2a9f7bd...442e419a48e2) | 3 | +76 −6 | Backend candidate and the whole frontend stack |
| [#67](https://github.com/sinamoghtaderfar/mallbyte/pull/67) | `08e03da71c1fce68eaf45f4d34708561440d3194` | `fix/loadtest-k6-inspect` | head of [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/d9cb9fa14080...08e03da71c1f) | 2 | +13 −0 | Backend candidate and the whole frontend stack |
| [#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68) | `60c2a57d199314d3b9b7b8429b80551f3133ce21` | `fix/report-retry-claim-limit` | head of [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/d9fd4581eaa3...60c2a57d1993) | 3 | +45 −7 | Backend candidate and the whole frontend stack |
| [#69](https://github.com/sinamoghtaderfar/mallbyte/pull/69) | `99e7382e938777d9b6619cbd4e12e609432f5575` | `docs/gzip-response-boundaries` | head of [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/1dad2118a179...99e7382e9387) | 2 | +27 −13 | Backend candidate and the whole frontend stack |
| [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70) | `a356a65051fa87531abec51bbb709b9c32dfed95` | `fix/catalog-xlsx-deadline` | head of [#60](https://github.com/sinamoghtaderfar/mallbyte/pull/60), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/fdb138f1cbb1...a356a65051fa) | 4 | +74 −22 | Backend candidate and the whole frontend stack |
| [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) | `4244cda1b5f6cf5debda10cfe3cc4a15ca2b4bd7` | `fix/serialize-upload-quota` | head of [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/3fd106468c2f...4244cda1b5f6) | 3 | +154 −50 | Backend candidate and the whole frontend stack |
| [#72](https://github.com/sinamoghtaderfar/mallbyte/pull/72) | `0ceaf275bcdd1c57881bd5d85cb3d0891cf6cc3c` | `refactor/defer-dashboard-charts` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...0ceaf275bcdd) | 6 | +372 −47 | Backend candidate and the whole frontend stack |
| [#73](https://github.com/sinamoghtaderfar/mallbyte/pull/73) | `2a9f4eabbc0b88874bb3ae9f846c0df5c4ed7501` | `refactor/defer-spreadsheet-imports` | head of [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/a356a65051fa...2a9f4eabbc0b) | 3 | +44 −2 | Backend candidate and the whole frontend stack |
| [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74) | `58d6abb29ddb9c70807936455db37419a4db75f9` | `fix/seller-report-cursor-deadline` | head of [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/a356a65051fa...58d6abb29ddb) | 4 | +62 −6 | Backend candidate and the whole frontend stack |
| [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75) | `e17c748ab47dfd3be562f6ba1ba26fc339f1f6fe` | `docs/pre-pillow-engineering-report` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...e17c748ab47d) | 17 | +2742 −0 | [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) |
| [#76](https://github.com/sinamoghtaderfar/mallbyte/pull/76) | `12f7525605997cfd4fac7f367adaf2ab6ba9777a` | `fix/initialize-platform-lock` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...12f752560599) | 3 | +31 −4 | Backend candidate and the whole frontend stack |
| [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77) | `677b68dffb2f46dd75a2bcf5a55a944a491009f6` | `fix/task-log-retention-lock` | head of [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/54f8cdb43418...677b68dffb2f) | 4 | +98 −68 | Backend candidate and the whole frontend stack |
| [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78) | `1edb1d266c584c0d009a09b7e9e87de2607d1100` | `fix/statement-export-deadline` | [`ac1aa80c`](https://github.com/sinamoghtaderfar/mallbyte/compare/ac1aa80cae92...1edb1d266c58) | 3 | +133 −6 | Backend candidate and the whole frontend stack |
| [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79) | `b3674f479c5d8385ca95a2b24a5b0e4ceb02ab74` | `fix/payout-eligibility-limits` | [`e51e3913`](https://github.com/sinamoghtaderfar/mallbyte/compare/e51e3913400c...b3674f479c5d) | 3 | +125 −0 | Backend candidate and the whole frontend stack |
| [#80](https://github.com/sinamoghtaderfar/mallbyte/pull/80) | `1801dce62233323cff6d1f3fcbc06d41289753de` | `fix/chart-load-failure` | head of [#72](https://github.com/sinamoghtaderfar/mallbyte/pull/72), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/0ceaf275bcdd...1801dce62233) | 11 | +258 −17 | Backend candidate and the whole frontend stack |
| [#81](https://github.com/sinamoghtaderfar/mallbyte/pull/81) | `da0a3d1bd9579a53ee009ddbdbdb543a99b4d188` | `refactor/ruff-full-tree` | head of [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/f13fbb502e2d...da0a3d1bd957) | 6 | +10 −11 | Backend candidate and the whole frontend stack |
| [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) | `64b945c7299ef2591e63cb5aa7546ae997887853` | `fix/storefront-report-admission` | head of [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/58d6abb29ddb...64b945c7299e) | 25 | +597 −62 | Backend candidate and the whole frontend stack |
| [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) | `7104f4efff317d34492b970613deb06018ba515d` | `fix/settlement-lock-contention` | [`5c43b9f3`](https://github.com/sinamoghtaderfar/mallbyte/compare/5c43b9f35ca1...7104f4efff31) | 4 | +406 −13 | Backend candidate and the whole frontend stack |
| [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) | `17fa17952986caa638398f8a691fe6b363a3ca71` | `fix/store-closing-check-time` | head of [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/2f2776c4ff61...17fa17952986) | 6 | +233 −26 | Backend candidate and the whole frontend stack |
| [#85](https://github.com/sinamoghtaderfar/mallbyte/pull/85) | `454dac1b2abcc8efe7af6284ecdc6e79b14202c3` | `docs/pre-pillow-remediation` | head of [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/e17c748ab47d...454dac1b2abc) | 6 | +476 −0 | [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) |
| [#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86) | `e0f4e2bb20d10889bb25ee4eda08d9b58d7df927` | `fix/backend-ci-timeout` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...e0f4e2bb20d1) | 1 | +1 −1 | No other branch |
| [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) | `23656968cfffd9a1b81b01ef56384bd4937eb043` | `docs/final-remediation-readiness` | head of [#85](https://github.com/sinamoghtaderfar/mallbyte/pull/85), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/454dac1b2abc...23656968cfff) | 4 | +79 −17 | No other branch |
| [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) | `ad18ff5d1257b5d58ba22f462b86553482c7cb18` | `fix/frontend-accessible-layouts` | [`740563d7`](https://github.com/sinamoghtaderfar/mallbyte/compare/740563d7cdb0...ad18ff5d1257) | 8 | +77 −8 | Final frontend revision [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) and [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) |
| [#89](https://github.com/sinamoghtaderfar/mallbyte/pull/89) | `7cfbe1c399a6452b0eaa92b6aa7999d95fb66ff0` | `fix/frontend-commerce-recovery` | head of [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/ad18ff5d1257...7cfbe1c399a6) | 22 | +201 −64 | Final frontend revision [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) and [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) |
| [#90](https://github.com/sinamoghtaderfar/mallbyte/pull/90) | `b1248baf38a18f260bb626832845299955d3c476` | `fix/frontend-public-discovery` | head of [#89](https://github.com/sinamoghtaderfar/mallbyte/pull/89), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/7cfbe1c399a6...b1248baf38a1) | 5 | +74 −19 | Final frontend revision [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) and [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) |
| [#91](https://github.com/sinamoghtaderfar/mallbyte/pull/91) | `289b1f4a0e20ab5b1952f60901d7d6f0d25a9527` | `refactor/frontend-route-payloads` | head of [#90](https://github.com/sinamoghtaderfar/mallbyte/pull/90), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/b1248baf38a1...289b1f4a0e20) | 7 | +44 −23 | Final frontend revision [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) and [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) |
| [#92](https://github.com/sinamoghtaderfar/mallbyte/pull/92) | `263c62cf4198c94ac537aed450d4221d010e58d6` | `fix/frontend-workspace-usability` | head of [#91](https://github.com/sinamoghtaderfar/mallbyte/pull/91), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/289b1f4a0e20...263c62cf4198) | 36 | +200 −70 | Final frontend revision [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) and [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) |
| [#93](https://github.com/sinamoghtaderfar/mallbyte/pull/93) | `eaaaec20cd135f3d11259fcb9afd3e385ad59116` | `refactor/frontend-storefront-demand` | head of [#92](https://github.com/sinamoghtaderfar/mallbyte/pull/92), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/263c62cf4198...eaaaec20cd13) | 11 | +258 −53 | Final frontend revision [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) and [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) |
| [#94](https://github.com/sinamoghtaderfar/mallbyte/pull/94) | `e869eda3fc5540453d276cd3ab7f9a9a866aebf5` | `fix/frontend-translated-layouts` | head of [#93](https://github.com/sinamoghtaderfar/mallbyte/pull/93), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/eaaaec20cd13...e869eda3fc55) | 13 | +102 −22 | Final frontend revision [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) and [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) |
| [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) | `29f7fdb7d2295135342a95db1ad26b5a29417da8` | `fix/minimatch-security-11-0-25` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...29f7fdb7d229) | 1 | +11 −11 | Copy in [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96) and later |
| [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96) | `d566360766c62ac8f4aeb5447c0761edd80bdebb` | `fix/frontend-mobile-loading` | head of [#94](https://github.com/sinamoghtaderfar/mallbyte/pull/94), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/e869eda3fc55...d566360766c6) | 4 | +34 −23 | Final frontend revision [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) and [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) |
| [#97](https://github.com/sinamoghtaderfar/mallbyte/pull/97) | `23edc8047c18d5d4ca87e453dcf520a583788153` | `docs/frontend-review-handoff` | head of [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/d566360766c6...23edc8047c18) | 24 | +290 −4 | Final frontend revision [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) and [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) |
| [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98) | `0935451fcd019856cfa755680f99e40bc6eb8541` | `fix/js-yaml-security-4-3-3` | [`main`](https://github.com/sinamoghtaderfar/mallbyte/compare/4cd0cfdc0ad2...0935451fcd01) | 1 | +3 −3 | Copy in [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99) and later |
| [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99) | `0615f59f8b2bb1787b19b093852dc87b9f46fb44` | `fix/frontend-home-hero-stability` | head of [#97](https://github.com/sinamoghtaderfar/mallbyte/pull/97), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/23edc8047c18...0615f59f8b2b) | 3 | +22 −5 | Final frontend revision [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) and [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) |
| [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) | `3466d480ceb710c3b555cdb97ec8fe065c61d35d` | `fix/frontend-button-labels` | head of [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/0615f59f8b2b...3466d480ceb7) | 3 | +49 −3 | [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) |
| [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) | `f5994ce7fb83383e61c39940e284111ade819e55` | `docs/frontend-independent-review` | head of [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100), [compare](https://github.com/sinamoghtaderfar/mallbyte/compare/3466d480ceb7...f5994ce7fb83) | 2 | +168 −0 | No other branch |
