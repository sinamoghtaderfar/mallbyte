# Roadmap

**2 January 2027 update.** The [targeted corrections](TARGETED_REMEDIATION.md) await independent review and controlled integration after #103. Keep the approved dependencies below. No new optimization or BI phase has started.

Verified on 1 January 2027. This page classifies the open and the finished work of all earlier plans. It replaces none of their evidence, and it sets no dates: the owner decides what starts and when.

**The next mission is the authorized Pillow upgrade with the controlled integration. After that come the financial prerequisites for Power BI.** The backend and frontend engineering phases are closed. An optional improvement is no reason to reopen them, only a documented material blocker is.

## Classes

| Class | Meaning |
| --- | --- |
| [Completed](#completed) | On `main` |
| [Completed with limitations](#completed-with-limitations) | On `main`, with a named rest |
| [Awaiting integration](#awaiting-integration) | Implemented in a draft pull request. The register names its review |
| [Awaiting security resolution](#awaiting-security-resolution) | Cannot continue without a published fix |
| [Awaiting owner approval](#awaiting-owner-approval) | Technically ready, or a pure decision |
| [Mandatory before release](#mandatory-before-release) | Must be true before a first deployment |
| [Mandatory before Power BI](#mandatory-before-power-bi) | Must be true before any implementation or extraction |
| [Optional after release](#optional-after-release) | Possible improvement without an approval |
| [Deferred](#deferred) | Deliberately not done, with a reason |
| [Superseded](#superseded) | Replaced, kept as a record |

## Order of the mandatory work

```mermaid
flowchart TD
    P["Pillow 13.1.0 available"] --> A["Step 1 requires separate approval"]
    A --> B["Step 2: #37, #40, #95, #98<br/>first green gate"]
    B --> S["#102 documentation"]
    S --> T["Steps 3 to 16 including #86 before #36"]
    T --> U["#103 combined documentation"]
    U --> C["#104 to #108 in sequence and final report"]
    C --> D["PERF-02, then PERF-03"]
    D --> E["PERF-06 as far as report times need it<br/>payments part of PERF-12<br/>decision on the queue (PERF-13)"]
    C --> F["Historical order lines:<br/>measure, decide or quarantine"]
    D --> G["Financial Snapshot Consistency"]
    E --> H["Financial reconciliation, signed"]
    F --> H
    G --> H
    H --> I["Final audits, extraction test,<br/>owner sign-off"]
    I --> J["First release"]
    I --> K["Power BI P1-lite"]
```

The steps are those of the [approved integration order](PR_INTEGRATION_REGISTER.md#dependency-order-and-merge-plan). Deployment stays blocked until the end of it.

## Completed

On `main` at [`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13).

| Work | Record |
| --- | --- |
| One repository for frontend and backend (#1) | [Migration report](migration-report.md) |
| Documentation audit of December 2026 ([#29](https://github.com/sinamoghtaderfar/mallbyte/pull/29)) | [Audit report](../DOCUMENTATION_AUDIT_REPORT.md) |
| Agent guidance for Claude, Codex and Copilot ([#30](https://github.com/sinamoghtaderfar/mallbyte/pull/30), [#31](https://github.com/sinamoghtaderfar/mallbyte/pull/31)) | [Codex guide](engineering/CODEX_SKILLS_GUIDE.md), [Copilot guide](engineering/COPILOT_SKILLS_GUIDE.md) |
| Architecture packages A2, A5, B1, B5, B6, C1, C3, C5 and C6 | [Delivery status](architecture/ARCHITECTURE_ROADMAP.md#delivery-status-after-the-final-remediation) |
| Design archive ([#33](https://github.com/sinamoghtaderfar/mallbyte/pull/33)) | [Archive](../design/README.md) |
| Power BI specifications ([#34](https://github.com/sinamoghtaderfar/mallbyte/pull/34)) | [Index](../business-intelligence/README.md) |
| Refund evidence in financial reports ([#35](https://github.com/sinamoghtaderfar/mallbyte/pull/35)) | [Contract](../backend/docs/REFUND_EVIDENCE_REPORTING.md) |

## Completed with limitations

| Work on `main` | What is missing |
| --- | --- |
| A4: a protected delete answers 409 and changes nothing | Products and categories cannot be retired instead of deleted |
| B2: seller preparation and staff processing are services | Checkout, cancellation and payment start still live in views and serializers |
| B3: transitions are checked for payment, shipment and return | Orders and seller fulfilments have no transition table |
| C4: analytics is split by report family | The demo tooling is still part of the application |
| D1, D2: measure before scaling | The [performance audit](performance/STATUS.md) measured a local stack. A staging load test was never run |
| CI gate | Verified on 2 January 2027. Strictly [required](ci-gate.md) on main. The Pillow failure still blocks integration |

## Awaiting integration

Nothing here is on `main`. The [register](PR_INTEGRATION_REGISTER.md) has the exact commits, dependencies and conflicts.

| Work | Pull requests | Result |
| --- | --- | --- |
| Seller of every order line, signed capture receipts | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) | Completed. Lines from before the change stay unresolved |
| Security of public uploads | [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) | Completed with limits |
| Purchases, refunds and payouts without blocking each other | [#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53), [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) | Completed with limits |
| Report deadlines, admission and exports | [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44), [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49), [#60](https://github.com/sinamoghtaderfar/mallbyte/pull/60), [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70), [#73](https://github.com/sinamoghtaderfar/mallbyte/pull/73), [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74), [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78), [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79), [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) | Completed with limits until PERF-02 and PERF-03 |
| Lists, catalog and search | [#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45), [#50](https://github.com/sinamoghtaderfar/mallbyte/pull/50), [#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51), [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52), [#81](https://github.com/sinamoghtaderfar/mallbyte/pull/81) | Completed with limits |
| Sessions and page frame | [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46), [#48](https://github.com/sinamoghtaderfar/mallbyte/pull/48), [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58), [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61), [#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66) | Completed with limits |
| Gateway | [#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47), [#55](https://github.com/sinamoghtaderfar/mallbyte/pull/55), [#69](https://github.com/sinamoghtaderfar/mallbyte/pull/69) | Completed |
| Indexes, report restarts, dashboards | [#57](https://github.com/sinamoghtaderfar/mallbyte/pull/57), [#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59), [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62), [#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68), [#72](https://github.com/sinamoghtaderfar/mallbyte/pull/72), [#80](https://github.com/sinamoghtaderfar/mallbyte/pull/80) | Completed with limits |
| Error texts, search engines, initialization | [#54](https://github.com/sinamoghtaderfar/mallbyte/pull/54), [#56](https://github.com/sinamoghtaderfar/mallbyte/pull/56), [#76](https://github.com/sinamoghtaderfar/mallbyte/pull/76) | Completed |
| Upload limits | [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65), [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) | Completed, off by default |
| Task log retention | [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64), [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77) | Completed, off by default |
| Frontend: layouts, recovery, discovery, payload, loading | [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) to [#94](https://github.com/sinamoghtaderfar/mallbyte/pull/94), [#96](https://github.com/sinamoghtaderfar/mallbyte/pull/96), [#99](https://github.com/sinamoghtaderfar/mallbyte/pull/99), [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) | Completed with limits |
| 30 minutes for the backend job | [#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86) | Completed, approved by the owner |
| Documents and evidence | [#39](https://github.com/sinamoghtaderfar/mallbyte/pull/39), [#41](https://github.com/sinamoghtaderfar/mallbyte/pull/41), [#42](https://github.com/sinamoghtaderfar/mallbyte/pull/42), [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43), [#63](https://github.com/sinamoghtaderfar/mallbyte/pull/63), [#67](https://github.com/sinamoghtaderfar/mallbyte/pull/67), [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75), [#85](https://github.com/sinamoghtaderfar/mallbyte/pull/85), [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87), [#97](https://github.com/sinamoghtaderfar/mallbyte/pull/97), [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101), and this documentation in [#102](https://github.com/sinamoghtaderfar/mallbyte/pull/102) and [#103](https://github.com/sinamoghtaderfar/mallbyte/pull/103) | Completed |

## Awaiting security resolution

| Item | State | Next step |
| --- | --- | --- |
| Pillow, [GHSA-rr9w-vmjp-9cg9](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9) | [Pillow 13.1.0](https://pypi.org/project/pillow/13.1.0/) released on 2 January 2027. The [maintainer advisory](https://github.com/python-pillow/Pillow/security/advisories/GHSA-rr9w-vmjp-9cg9) lists it as patched | Obtain separate approval for a pin and follow the [upgrade checklist](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/final-review.md#upgrade-checklist) on an isolated revision |
| sqlparse | Fixed in [#37](https://github.com/sinamoghtaderfar/mallbyte/pull/37) | Integration step 2 |
| minimatch, js-yaml and the older npm findings | Fixed in [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95), [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98) and [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) | Integration step 2, [all three together](PR_INTEGRATION_REGISTER.md#amendment-to-step-2) |

Details: [dependency security](security/README.md#dependency-security).

## Awaiting owner approval

| Decision | What is prepared |
| --- | --- |
| Start of the Pillow upgrade and of every integration step | Order, conflicts and checks |
| Targeted changes #104–#108 | [Review](TARGETED_REMEDIATION.md#targeted-handoff-for-claude), nullable clients, legacy holds, receipt review coverage, Redis drain and host permissions |
| Access to schema and Swagger | [Keep public, restrict at the edge or require an authenticated grant](security/README.md#schema-access-decision) |
| GitHub environment `production` with reviewers | [Deployment](deployment.md#release-workflow) |
| Switching on upload limits | [Activation plan](https://github.com/sinamoghtaderfar/mallbyte/blob/4562daddb17a60235ec8a08a05cbd69f5afe7891/docs/performance/p2/PLAN_UPLOAD_LIMITS.md) |
| Switching on task log retention | [Runbook](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/observability/RUNBOOK_TASK_LOG_RETENTION.md) |
| Handling of order lines without a recorded seller | [Plan with quarantine as the default](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/ownership-plan.md) |
| Own queue for short tasks | New measurement after PERF-02 and PERF-03 |
| One origin for web and API | [Requirements](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/origin.md) |
| Recovery objectives (data loss, duration) | Backup scripts and two local rehearsals exist |
| Open policy questions of the BI specification | [Readiness checklist](../business-intelligence/docs/READINESS_CHECKLIST.md) |

## Mandatory before release

1. Fixed Pillow release, pinned and validated together with [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38).
2. Controlled integration in the approved order, each step with a green gate.
3. Migrations `orders.0006` and `products.0015` rehearsed on an isolated restore, maintenance windows planned.
4. PERF-02, PERF-03, Financial Snapshot Consistency, handling of old order lines and a signed reconciliation. The approved order places them before any deployment.
5. Final dependency, security and architecture review on the final revision.
6. Operator prerequisites: environment, secrets, the [host command](deployment.md#host-command) of the release, which the repository only specifies, TLS, mail, external PostgreSQL and Redis, monitoring, encrypted backups. See [deployment](deployment.md#runtime-prerequisites) and the [launch checklist](../backend/docs/LOAD_AND_LAUNCH.md#release-checklist).
7. Staging rehearsal with its own data: sign-in with MFA, checkout, private files, load smoke test, and a restore that includes the media files. So far a database was restored together with its files only once, with a small synthetic library ([record](verification/media-initialization/README.md)).

## Mandatory before Power BI

| Item | Why | State |
| --- | --- | --- |
| [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) with [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84), [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83), [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78) and [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79) on `main` | Reports need the recorded seller | Awaiting integration |
| PERF-01, PERF-07 to PERF-10 on `main` | Exit criteria of the performance roadmap | Awaiting integration |
| PERF-02, PERF-03 | Large reports answer instead of being refused | Not started, blocked by [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) |
| PERF-06 | Only as far as seller report times still need it | Not started, blocked by [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) |
| Financial Snapshot Consistency | One report must describe one state of the data | Not started |
| Historical ownership adjudication or quarantine | Reconciliation cannot be signed with unexplained lines | Plan only |
| Signed financial reconciliation | Independent evidence, not only agreement with Django | Not started |
| Extraction test on L beside normal traffic | Approved limits must hold | Not started |

The full list is the [readiness checklist](../business-intelligence/docs/READINESS_CHECKLIST.md).

## Optional after release

No approval, no date, not a condition for anything above. An operator can still decide to require one of them before public traffic.

| Area | Possible improvement |
| --- | --- |
| Security | Content Security Policy for pages, malware scan for uploads, storage quota per account, request and connection limits at the gateway |
| Checkout | Replay key from the web client, so that a repeated request after a lost answer returns the order. Today it finds an empty cart |
| Catalog | Remaining milliseconds of PERF-04, product imports in the worker, retiring products |
| Frontend | Mobile blocking time and score, largest paint of the product list, 404 status for unpublished products, field measurement, tests on real devices and with screen readers |
| Operations | A second API instance for replacements without interruption, ending statements of killed workers, database statistics from production |
| P3 items | See the [performance status](performance/STATUS.md#p3-optional-items) |

## Deferred

| Item | Reason |
| --- | --- |
| Real payment provider (ARCH-001, packages A1 and A3) | Commercial decision. The mock gateway is the intended architecture of this laboratory project |
| Unreachable return and shipment states (B4) | Needs a product decision and a check of the data |
| Moving orchestration out of `accounts` and `rbac` (C2) | Structural debt without a measured effect |
| Request log in the main database (ARCH-009) | Kept by decision |
| Request log indexes, longer picture caching, duplicate check of private pictures | See the [P3 record](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/p3.md) |
| ERP and n8n integration | Out of scope. No specification exists |

## Superseded

| Record | Replaced by |
| --- | --- |
| Table "Next assessment" in the [architecture roadmap](architecture/ARCHITECTURE_ROADMAP.md) as updated in [#42](https://github.com/sinamoghtaderfar/mallbyte/pull/42) | The [performance audit](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/README.md) and [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44) to [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) carried it out |
| Order of work in the [optimization roadmap](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/OPTIMIZATION_ROADMAP.md) | P0 to P3 are done except PERF-02, PERF-03 and PERF-06. Its exit criteria for Power BI stay valid |
| Order in [post-pillow.md](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/post-pillow.md) | [Integration order](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/integration.md) of [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) |
| Step 2 of that order | Extended by [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) and [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98), see the [register](PR_INTEGRATION_REGISTER.md#amendment-to-step-2) |
| "No JavaScript audit in CI" and other statements about `main` in dated records | Valid for their date. [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40) adds the audit |
| Pull requests [#16](https://github.com/sinamoghtaderfar/mallbyte/pull/16) and [#17](https://github.com/sinamoghtaderfar/mallbyte/pull/17) | Closed without merging |

## Where the plans came from

| Plan | Scope | Use today |
| --- | --- | --- |
| [Architecture roadmap](architecture/ARCHITECTURE_ROADMAP.md) | Packages A to D of the architecture audit | Status record |
| [Optimization roadmap](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/OPTIMIZATION_ROADMAP.md) | P0 to P3, exit criteria for Power BI | Frozen evidence |
| [Integration order](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/integration.md) and its [frontend part](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/docs/frontend-independent-review-2026-12.md#integration-order) | Steps 1 to 20 | **In force** |
| [BI requirements](../business-intelligence/docs/product/PRD.md) | Phases P0 to P3 of Power BI | Specification, not approved for implementation |
| [Migration report](migration-report.md#release-gates), [launch guide](../backend/docs/LOAD_AND_LAUNCH.md) | Operator prerequisites | In force |
