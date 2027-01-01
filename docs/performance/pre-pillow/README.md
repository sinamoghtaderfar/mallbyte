# Pre-Pillow engineering report · 29 December 2026

**Release and Power BI work remain blocked.** The application changes remain in draft PRs. The combined candidate is local and unpublished. No merge to main, release, shared configuration change, retention run, upload enforcement or BI development was performed.

**Later on 29 December 2026:** an independent review reported nine findings for this state. Their corrections, evidence and the updated integration order are in [remediation/](remediation/README.md). The pages below stay as they were written.

**1 January 2027:** the state of all pull requests, including the later frontend drafts, is in the [register](../../PR_INTEGRATION_REGISTER.md) and the [project status](../../PROJECT_STATUS.md). The corrected candidate `740563d7` replaced the one described here. It is published as an ancestor of [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) to [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101).

## Start here

- [Exact GitHub revisions, branches and CI](revisions.md) and [local integration results](validation.md)
- [Measured S/M/L and four-revision comparison](performance.md), [selected samples](samples.json) and [earlier P0/P1 baselines](p01.md)
- [P2 acceptance matrix](p2.md), independent reviews of [web and gateway](client.md), [backend](server.md), [WebP, retention and uploads](uploads.md)
- [All seven P3 decisions](p3.md), [database and image evidence](p3-server.md), [same-origin requirements](origin.md)
- [Independent review handoff for Claude](handoff.md), [P0/P1 file inventory](handoff-files.txt) and [correction inventory](followup-files.txt)
- [Eleven-step integration plan and Power BI checklist](post-pillow.md)

The assessment uses the [original findings](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/FINDINGS_REGISTER.md), [roadmap](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/OPTIMIZATION_ROADMAP.md) and [P2 evidence](https://github.com/sinamoghtaderfar/mallbyte/tree/4562daddb17a60235ec8a08a05cbd69f5afe7891/docs/performance/p2) at the reviewed revisions. Independent source review covers the earlier P2 and image work. P0, P1 and the new corrections have implementation and compatibility checks. Independent review of those changes remains open.

## Release blockers

1. **Dependency security.** At the opening and closing checks on 28–29 December, [GitHub's advisory](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9) for CVE-2026-137940 covered Pillow through 13.0.0, with no first patched version. [PyPI](https://pypi.org/project/pillow/) listed 13.0.0 with no fixed version for this advisory. The affected ImageMath arithmetic can terminate a worker. No direct ImageMath call was found under `backend/apps`. This limits the demonstrated exposure of the reviewed upload paths. It does not exclude indirect use or clear the package gate. The WebP lifetime change addresses separate memory pressure. #37 includes sqlparse 0.6.1 for [GHSA-xmww-55xg-h3vc](https://github.com/advisories/GHSA-xmww-55xg-h3vc). Standalone drafts without that correction can still fail on both dependencies. Leave the security gate enforced.
2. **Financial evidence.** #36 remains unmerged. Full reconciliation failed on all three older synthetic copies because of unresolved historical lines. No current owner was substituted. The L HTTP reconciliation and large-seller monthly dashboard returned 503. Successful cancellation, mock purchase and refund checks and matched export values do not certify financial completeness. Financial Snapshot Consistency, reconciliation approval and controlled extraction are outstanding.
3. **Operational limits.** Strict catalog, staff first-row, queue-delay and mixed-load targets remain open. Large simultaneous image uploads can still exhaust workers. The two policy switches must stay off. Full-tree Ruff remains red outside the passing scoped check. See the [validation record](validation.md) for precise limitations.

## New drafts and corrective evidence

Existing #66–73 were recovered at their published heads. No earlier implementation PR was rewritten. #74 addresses the additional integration failure. This documentation is submitted separately. For exact hashes and file names use the [delta inventory](followup-files.txt). The separate CI results are recorded against each PR's own HEAD.

| Draft | Origin | Reproduction and result |
| --- | --- | --- |
| [#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66) | Medium, #61 | Late refresh resurrected the cart or cleared the recovery flag. Four failing cases became 23/23 passing. |
| [#67](https://github.com/sinamoghtaderfar/mallbyte/pull/67) | PERF-20 | Syntax missed an invalid import. Pinned offline k6 inspection caught the broken fixture with exit 107 and passed the corrected #43 script and GitHub job. |
| [#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68) | Medium, #62 | A recovery read error could restart an expired claim. Three failures became 9/9 passing. Ordinary retry behavior remains covered. |
| [#69](https://github.com/sinamoghtaderfar/mallbyte/pull/69) | Low, #55 | API HTML disproved the blanket exclusion. A failing gateway fixture now passes with accurate HTML and authentication boundaries documented. No gzip expansion. |
| [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70) | Medium, #60 | XLSX finished all ten simulated rows despite a five-second budget. Now stops at the third, like CSV. PostgreSQL test failed before correction and 31 cases passed afterwards. |
| [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) | Medium, conditional, #65 | Two concurrent requests could both lose the last slot. One now succeeds. Redis validation passed 46 cases including a conflict and uncertain EXEC reply. Enforcement remains off. |
| [#72](https://github.com/sinamoghtaderfar/mallbyte/pull/72) | P3 charts | Empty amounts loaded the chart code. New test and dashboard suite passed 17 cases. Six initial route bundles decreased by about 106–118 kB each. |
| [#73](https://github.com/sinamoghtaderfar/mallbyte/pull/73) | PERF-25 | Resolving inventory imported both spreadsheet libraries. Startup regression passed with deferred imports. Median first inventory request fell 34% in two groups of three of fresh processes. |
| [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74) | Medium, PERF-10 integration | Repeated native cursor fetches kept the full budget. PostgreSQL regression failed, then 23 tests passed. The instrumented L error returned in 12.709 s instead of 32.030 s. |

The #64 lock-session caveat is **Low**. A lost advisory session permits overlap under the existing tested policy. Row locks and the repeated predicate still protect eligibility. Treat exclusive execution after connection loss as an operational decision before activation. The private WebP header dependency is **Informational**. No confirmed new Critical or High implementation defect emerged from this review. Confidence is limited to the inspected changes and executed fixtures.

## P0–P3 disposition

| Phase | Meets measured scope | Partial, gated or deferred |
| --- | --- | --- |
| P0 | PERF-01 #44, PERF-07 #45, PERF-08 #46, PERF-09 #47 | Historical criteria met on their stated workloads. Keep the 32.16 s seller baseline and single-instance replacement interruptions visible. Release and integration gates remain. |
| P1 | PERF-18 #48. PERF-05 #51 meets its primary warm search target on the final sample. | PERF-04 #50 exceeds 100 ms on deep, stock and newest. PERF-25 #52/#73 misses 2 s cold. PERF-10 #49/#74 bounds work but leaves cold queueing and report availability open. PERF-11 #53 passed 20 mutual rounds, with the strict mixed lock-wait target unproven. PERF-02 and PERF-03 wait for merged #36. |
| P2 | PERF-14 #55/#69, PERF-15 #57, PERF-21 #58 on the specified fixtures, PERF-22 #61/#66, PERF-23 #54 and PERF-24 #56. | PERF-06 waits for #36. PERF-12 #60/#70 leaves payments. PERF-13 #62/#68 leaves the queue decision. PERF-16 #59 leaves three indexes. PERF-17 #64 and PERF-19 #65/#71 are implemented and disabled. |
| P3 | Deferred plots #72 and static load validation #43/#67. | Request indexes require real access statistics. View batching lacks a demonstrated need. Image URLs can change bytes. Same-origin routing needs operator approval. Repeated private checks wait for merged #38. |

All pass statements describe particular evidence. No unpublished integration result is a GitHub status. No local or CI result authorizes a merge or deployment.
