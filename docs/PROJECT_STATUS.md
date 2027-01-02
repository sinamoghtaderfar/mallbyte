# Project status

**2 January 2027 update.** The 66 application and review drafts below were followed by #102 and #103 for documentation. [Targeted remediation](TARGETED_REMEDIATION.md) adds #104–#108 and the combined review candidate. None is merged. Main remains at 4cd0cfdc. The gate is now required. Release remains blocked.

Verified on 1 January 2027 against GitHub and the source of the revisions named below. This page is an overview. Details live in the linked documents, and every statement about an open pull request is listed in the [register](PR_INTEGRATION_REGISTER.md).

**In short**

- `main` holds a working marketplace that has never been deployed. It carries known dependency advisories.
- The first 66 draft pull requests (#36 to #101) correct security, financial, performance and frontend findings. They are implemented, tested in combination and almost all independently reviewed. **Nothing of this is on `main`.**
- **Release and merge are blocked.** The candidate still pins affected Pillow 13.0.0. The [maintainer advisory](https://github.com/python-pillow/Pillow/security/advisories/GHSA-rr9w-vmjp-9cg9) now lists [Pillow 13.1.0](https://pypi.org/project/pillow/13.1.0/) as patched. The pin requires separate approval.
- The backend and frontend engineering phases are closed. The next step is the authorized Pillow upgrade with the controlled integration, followed by the financial prerequisites for Power BI.

## Status terms

All central documents use these words in this sense.

| Term | Meaning |
| --- | --- |
| **On main** | Merged into `main`. This is not a release: no production deployment has been run |
| **Awaiting merge** | Implemented in a draft pull request, not available on `main` |
| **Reviewed** | Checked at the named commit by someone other than the author |
| **Limited** | Implemented, with a named remaining limit or a target that is only partly met |
| **Off by default** | The code is present, its switch is off and needs a separate approval |
| **Blocked** | Waits for a security release or another change |
| **Planned** | Specified, not implemented |
| **Optional** | Possible improvement without an approval or a date |
| **Superseded** | Replaced by something newer, kept as a record |

"Candidate" means the combined state of the open drafts. It is described separately because its behavior differs from `main`.

## Revisions

| Revision | Commit | What it is |
| --- | --- | --- |
| `main` | [`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13) | Merge of #35 on 22 December 2026 |
| Backend integration candidate | [`740563d7`](https://github.com/sinamoghtaderfar/mallbyte/commit/740563d7cdb0395be669f1f973c6682b7e7ca48b) | #36 to #74 and #76 to #84 combined. Tested locally, published only as an ancestor of #88 to #101 |
| Final combined frontend revision | [`3466d480`](https://github.com/sinamoghtaderfar/mallbyte/commit/3466d480ceb710c3b555cdb97ec8fe065c61d35d) | Head of #100: the backend candidate plus #88 to #100. Application review baseline before the targeted corrections |
| Latest reviewed stack | [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55) | Head of #101: `3466d480` plus the frontend review document |
| Outside #101 | [`e0f4e2bb`](https://github.com/sinamoghtaderfar/mallbyte/commit/e0f4e2bb20d10889bb25ee4eda08d9b58d7df927), [`23656968`](https://github.com/sinamoghtaderfar/mallbyte/commit/23656968cfffd9a1b81b01ef56384bd4937eb043) | #86 (30-minute backend job) and #87 (backend review and integration order) |
| Documentation and targeted increments | [#103 through #108](TARGETED_REMEDIATION.md#revisions-and-scope) | #103 brings in #87 and #102. #104–#108 await independent review |
| Combined validation | `a4e8b481f52f67b56b918948b457a3c93ce2b04a` | Local #108 plus #86. [Reproduction and checks](TARGETED_REMEDIATION.md#validation) |

## Capabilities

| Area | On main | Candidate, awaiting merge | Open |
| --- | --- | --- | --- |
| Accounts and access | Email code sign-in, MFA for privileged roles, role permissions, session revocation | Own limits for session renewal (#46) | - |
| Catalog and search | Products, variants, moderation, translations, trigram search | Faster pages and stored search fields (#50, #51) | Deep pages, long pages, stock filter and newest-first order stay slightly above the 100 ms target |
| Cart and checkout | Server-side prices, reservations, discounts, optional replay key in the API | Shared seller locks without deadlock (#53, #83), recovery after errors (#89), replay of the same purchase (#106) | Closing or reloading checkout loses the in-memory attempt |
| Payments | Mock gateway and a signed bridge for an external adapter | Durable receipt for signed captures (#36) and an authorized review notice after commit (#105) | No payment provider is connected. This is a deliberate decision (ARCH-001) |
| Orders, shipping, returns | Fulfilment per seller, return workflow, private evidence | Seller of each line fixed at checkout (#36), paged staff lists (#45, #52), documented filters (#104) | Lines from before #36 stay unresolved until they are decided |
| Settlements | Allocations, seller ledger, refunds, payouts, reconciliation. The ledger is switched off by default | Common lock order, limits for eligibility and statements (#78, #79, #83), bounded audit settings (#107) | Financial Snapshot Consistency, large sellers (PERF-02, PERF-03) |
| Reporting | Dashboards, scheduled reports, exports | Deadlines and admission (#49, #82), exports with bounded memory (#60), safe cells and stable ties (#104), corrected seller identity figures (#105) | Payments export, one combined seller report (PERF-06) |
| Uploads | Checks of type, size and dimensions | Validation, re-encoding, memory protection (#38), limits that are off (#65, #71) | No malware scan, no total storage quota |
| Frontend | Storefront, seller and staff workspaces in English, Persian, German and Turkish | Fewer requests, stable layouts, keyboard access, smaller bundles (#48, #58, #61, #72, #88 to #100) | Mobile laboratory targets missed: blocking time and score, and the largest paint of the product list |
| Operations | Local stack, staging, production files, manual deployment workflow, backup scripts | API rediscovery and compression at the gateway (#47, #55), task log retention that is off (#64, #77), isolated Redis stores (#107), restricted remote roles and pinned gateway (#108) | First deployment, operator prerequisites |
| Power BI | Nothing. Specifications only | Updated definitions (#36) | See [readiness](#power-bi) |

Guides with the details of both states: [backend](architecture/BACKEND_GUIDE.md), [frontend](architecture/FRONTEND_GUIDE.md), [security](security/README.md), [uploads](security/FILE_UPLOADS.md), [finance](finance/README.md), [performance](performance/STATUS.md), [testing](testing/README.md), [operations](operations/README.md).

## Release readiness

**Not ready.** Every item must be closed before a first release.

| Blocker | State with 2 January amendments | Closed by |
| --- | --- | --- |
| Pillow 13.0.0, [GHSA-rr9w-vmjp-9cg9](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9) | 13.1.0 published on 2 January 2027, current pin still affected | Separate approval, validation with #38 and green audits |
| sqlparse 0.6.0, [GHSA-xmww-55xg-h3vc](https://github.com/advisories/GHSA-xmww-55xg-h3vc) | Fixed in draft #37, present on `main` | Merge of #37 |
| npm advisories on `main` | 3 in the runtime tree, 8 in the complete tree. Fixed in drafts #40, #95 and #98. CI on `main` does not run an npm audit | Merge of the three drafts in one step |
| CI gate | Red on all 73 heads through #108 | The rows above, then a green run on every new head |
| Controlled integration | Approved order. Merging was rehearsed in memory only, nothing was integrated | [Register](PR_INTEGRATION_REGISTER.md#dependency-order-and-merge-plan) |
| Branch rule | Rechecked 2 January 2027. PR, resolved discussions, strict gate, no force push or deletion, no bypass actors | Configured. [Verify before integration](ci-gate.md#enable-branch-protection) |
| Production environment | GitHub has no `production` environment yet, `deploy.yml` has never run, and the repository only specifies the host command that it calls | Operator steps in [deployment](deployment.md) |

## Work packages

| State | Work |
| --- | --- |
| Completed on `main` | Monorepo migration, [December documentation audit](../DOCUMENTATION_AUDIT_REPORT.md), refund evidence reporting (#35), design archive (#33), BI specifications (#34) |
| Completed, awaiting merge | Historical seller ownership, upload validation, the performance work that met its target, corrections R-01, R-02, R-05, R-06, R-08 and R-09, the frontend stack, platform documents, shared agent rules, and this documentation ([#102](https://github.com/sinamoghtaderfar/mallbyte/pull/102), [#103](https://github.com/sinamoghtaderfar/mallbyte/pull/103)) |
| Completed with limits, awaiting merge | PERF-04, PERF-10 to PERF-13, PERF-16, PERF-21, PERF-25, R-03, R-04 and R-07, and PERF-17 and PERF-19, which are switched off. The [performance status](performance/STATUS.md) names each limit |
| Not started, blocked by #36 | PERF-02, PERF-03, PERF-06 |
| Not started, separate deliverables | Financial Snapshot Consistency, decision on old order lines, reconciliation sign-off |

The [roadmap](ROADMAP.md) classifies every open item.

## Switched off by default

| Switch | Effect when on | Where | Needed before switching on |
| --- | --- | --- | --- |
| `SETTLEMENTS_LEDGER_ENABLED` | Writes allocations, ledger entries and payouts | On main | Operator decision, bridge secrets, reconciliation. History before the switch stays without a ledger |
| `UPLOAD_LIMITS_ENABLED` | Enforces upload limits per account and product | #65, #71 | Activation plan and the owner's approval |
| `OBSERVABILITY_TASK_LOG_RETENTION_ENABLED` | Deletes finished task log rows | #64, #77 | Preview, verified backup and the owner's approval |
| `DB_JIT` | PostgreSQL JIT for the application's sessions | #44 | Off is the measured recommendation |
| `DJANGO_ADMIN_ENABLED` | Mounts the Django admin | On main | Follows `DEBUG` locally, off in production |

## Known limitations

- Financial reports of very large sellers are refused after 12 seconds in the candidate. On `main` they run until the gateway or the worker gives up.
- Old order lines without a recorded seller stay unresolved and hidden from sellers. Their owner must never be guessed from the current product.
- Separate queries of one financial report can see different states of the database (Financial Snapshot Consistency).
- Session sign-in and renewal answer 500 while Redis is unavailable. Browsing, cart and checkout continue.
- One API instance: replacing it interrupts requests for about 7 to 11 seconds, also with #47.
- Pages have no Content Security Policy, uploads are not scanned for malware, and the gateway limits neither request rate nor simultaneous uploads.
- Laboratory measurements use synthetic data on one laptop. Field data, real devices and screen readers have not been tested, and no WCAG conformance is claimed.
- [Possible defects](DOCUMENTATION_SYNC_REPORT.md#possible-defects) and [operational risks](DOCUMENTATION_SYNC_REPORT.md#operational-risks) that were noticed while this documentation was written. The [decision record](TARGETED_REMEDIATION.md#finding-decisions) distinguishes corrections, outstanding decisions and deferred work.

## Mandatory remaining work

1. Pillow upgrade with #37, #40, #95 and #98 after authorization.
2. Independent review of #104–#108 and [controlled integration](TARGETED_REMEDIATION.md#controlled-integration), with #86 before #36.
3. PERF-02 and PERF-03, then PERF-06 as far as the remaining report times need it.
4. Financial Snapshot Consistency, decision or quarantine for old order lines, signed reconciliation.
5. Final audits and the operator prerequisites before the first deployment.

Optional improvements are listed in the [roadmap](ROADMAP.md#optional-after-release). They do not reopen a closed phase.

## Power BI

**Implementation and production extraction are not approved.** There are specifications, no view, role, extraction job, dataset or report. The [readiness checklist](../business-intelligence/docs/READINESS_CHECKLIST.md) lists what has to be true first.

## Keeping this page current

Change this page, the [register](PR_INTEGRATION_REGISTER.md) and the [roadmap](ROADMAP.md) together after every merge, and set the date at the top only after reading the real state again. The complete list of documents is in the [documentation index](README.md).
