# Documentation synchronization report

**2 January 2027 amendment.** The [targeted engineering report](TARGETED_REMEDIATION.md) updates findings 1–4, 6, 8–12 and 14–16. The original 332-document record and findings below are preserved as of the inspection date.

1 January 2027. This report records what was checked and corrected. For the state of the project, read the [project status](PROJECT_STATUS.md). For a document, use the [index](README.md).

**In short**

- All 332 documents in `main`, in the 66 open pull requests and in the combined candidate were read. 92 were corrected or received a dated note, 240 stay as they are. The [inventory](DOCUMENTATION_INVENTORY.md) gives the reason for each.
- The main problem was not single errors. Most finished work exists only in open drafts, and the documents on `main` did not say so. The new pages show `main` and the candidate side by side.
- 16 [possible defects](#possible-defects) in code, configuration and repository settings were noticed: 13 are confirmed, 3 are conclusions without a test. 14 [operational risks](#operational-risks) are listed beside them. Nothing was corrected, because this work changes documents only.
- Two draft pull requests carry the result: [#102](https://github.com/sinamoghtaderfar/mallbyte/pull/102) for `main` and [#103](https://github.com/sinamoghtaderfar/mallbyte/pull/103) for the combined candidate.

## Scope

| Revision | Commit | Used for |
| --- | --- | --- |
| `main` | [`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13) | What is merged |
| 66 open heads, [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) to [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) | [Register](PR_INTEGRATION_REGISTER.md#pull-requests-in-dependency-order) | What is finished and waits |
| Backend candidate | [`740563d7`](https://github.com/sinamoghtaderfar/mallbyte/commit/740563d7cdb0395be669f1f973c6682b7e7ca48b) | Basis of the frontend stack |
| Final revision of the frontend stack | [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55) | Called "candidate" below. All statements about it were checked in its source |
| Backend review and integration order | [`23656968`](https://github.com/sinamoghtaderfar/mallbyte/commit/23656968cfffd9a1b81b01ef56384bd4937eb043) | Documents that are not in the frontend stack |

No newer pull request and no newer head existed when this report was written. The order of trust was: code, settings and tests first, then decision records and reviews, then older documents.

## Result by area

| Area | New pages | Corrected | Which documents |
| --- | --- | ---: | --- |
| Overview | [Status](PROJECT_STATUS.md), [register](PR_INTEGRATION_REGISTER.md), [roadmap](ROADMAP.md), [index](README.md), [inventory](DOCUMENTATION_INVENTORY.md) with its table file, this report | 2 | Root README, audit report of December |
| Architecture and backend | [Backend guide](architecture/BACKEND_GUIDE.md) | 31 | 9 architecture texts with decision 0003, 7 diagrams, data dictionary with 11 table pages, architecture index, findings register, backend README |
| Product | - | 2 | PRD, application flow |
| Frontend and design | [Frontend guide](architecture/FRONTEND_GUIDE.md) | 6 | Frontend README, language rules, design brief, design archive index, 2 test records |
| Security | [Security](security/README.md), [file uploads](security/FILE_UPLOADS.md) | 3 | Dependency record, API contract record, picture optimization |
| Finance | [Financial system](finance/README.md) | 1 | Recovery of financial audits |
| Performance | [Performance status](performance/STATUS.md) | 7 | Records of the audit, of P2 and of the backend review, each with a dated note |
| Testing | [Testing guide](testing/README.md) | 2 | Linux verification, CI gate |
| Operations | [Operations](operations/README.md), [environment variables](operations/ENVIRONMENT.md) | 1 | Production runbook |
| Power BI | [Readiness checklist](../business-intelligence/docs/READINESS_CHECKLIST.md) | 2 | BI README, BI data dictionary |
| Agent rules | - | 35 | `AGENTS.md`, `CLAUDE.md`, Copilot instructions, Codex guide, 31 skills |

Permission limits, owner approvals and mandatory checks for agents were not changed.

## Corrected statements

### Wrong on main

Corrected in [#102](https://github.com/sinamoghtaderfar/mallbyte/pull/102).

| Document | It said | Correct |
| --- | --- | --- |
| [README](../README.md) | Open work is tracked in the architecture documents | Architecture findings are there. Everything else is in the roadmap and the register, and more work is finished than `main` contains |
| [CI gate](ci-gate.md) | Set up a branch rule that requires the gate | The rule exists, but it does not require the gate |
| [Backend README](../backend/README.md) | An outside case study is a more detailed description | Nobody checks it against the code |
| [Frontend README](../frontend/README.md) | Filters of orders, returns and seller returns work on the loaded page only | It is the orders of a customer, the returns lists of staff and sellers, and the content lists |
| [Frontend README](../frontend/README.md) | A few old confirmations use the native dialog | Cancelling an order, support tags, stock transfers and resolving errors do so too |
| [Linux verification](linux-verification.md) | Run Ruff on `apps` and `config` | CI checks `apps/content`, `apps/observability` and `config`. The wider range passes only with [#81](https://github.com/sinamoghtaderfar/mallbyte/pull/81) |
| [Audit recovery](../backend/docs/FINANCIAL_AUDIT_RECOVERY.md) | Names two settings for attempts and lease | The names work in Django settings, but nothing defines them and no environment variable sets them |
| [Findings register](architecture/FINDINGS_REGISTER.md) | SEC-003 is fixed, no wait in the job queue was seen | Both were true at the time. New minimatch advisories followed, and a wait of up to 18.9 s was measured |

### Out of date in the combined drafts

Corrected in [#103](https://github.com/sinamoghtaderfar/mallbyte/pull/103). Each statement was true for `main` and becomes wrong when the named pull request is merged.

| Documents | They said | In the candidate |
| --- | --- | --- |
| Agent rules, data flow, TRD | Three routes run outside the request transaction | Four, with the signed capture confirmation ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) |
| Agent rules, application flow, domain model | Seller views use a snapshot when the ledger is on, otherwise the present product owner | Every new order line records its seller. Old lines without a record stay hidden ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) |
| Agent rules, database, data flow | Checkout locks seller accounts exclusively, refunds lock the order first | Checkout locks sellers shared, refunds lock all sellers first ([#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53), [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83)) |
| Agent rules, security rules | No throttle applies by default | `UploadThrottle` is the default class, its switch is off ([#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65)) |
| Agent rules, [API contract record](../backend/docs/OPENAPI_CONTRACTS.md) | Browsers cannot read `Retry-After` | They can ([#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46)) |
| Agent rules for operations | CI runs no npm audit | It runs two, for the runtime and for the complete tree ([#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40)) |
| Agent rules for documents | No PRD, TRD or data dictionary exists | All three exist ([#42](https://github.com/sinamoghtaderfar/mallbyte/pull/42)) |
| Agent rules for performance | Only the smoke script exists, no queue delay was measured | `marketplace.js` exists ([#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43)), and the delay was measured ([#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62)) |
| [Language rules](i18n/conventions.md), frontend rules | Two message bundles | Three: public, customer, workspace ([#91](https://github.com/sinamoghtaderfar/mallbyte/pull/91)) |
| Database, data dictionary | 1,141 columns, 145 indexes, 103 migrations | 1,150 columns, 126 indexes, 115 migrations |
| Domain model | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) is pending | The tree contains it |
| PRD, architecture roadmap | Pending changes end at [#41](https://github.com/sinamoghtaderfar/mallbyte/pull/41), a measured assessment is planned | The drafts go on to [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101), and the assessment is done ([#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43)) |
| Codex guide | A status table of 24 December 2026 | Links to the status and the register |
| Diagrams | Seven diagrams show `main` | They show the candidate. Source and embedded copy are identical |

Measurements, reviews and other dated evidence were not rewritten. Where later work continues a record, it received one dated note that points to the present state.

### Left on purpose

- Older documents write both "MallByte" and "Mallbyte". New pages use "Mallbyte".
- One code comment is out of date: the description of `UploadLimitReached` in [`limits.py`](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/mediaopt/limits.py#L26) says that browsers cannot read `Retry-After`. Comments belong to the code.

## Possible defects

Noticed while comparing documents with the code. **Nothing was changed**, and each point needs a decision of the owner. All exist on `main` and in the candidate, unless the row says otherwise. Links show the candidate.

### Confirmed findings

The code or a setting shows the fact and its effect directly, or a run has shown it.

| No. | Finding | Effect | Evidence |
| ---: | --- | --- | --- |
| 1 | `total_sales`, `total_orders` and `balance` of a store are written only by the demo data generator | Real stores show zero sales and orders on the seller dashboard and in the staff store pages. The closing check of a store also reads the old balance | [Model](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/accounts/models.py#L502-L504), [seller card](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/src/features/seller/components/seller-dashboard-card.tsx#L164-L165), [staff page](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/src/features/admin-sellers/components/admin-seller-detail.tsx#L236), [closing check](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/accounts/offboarding_readiness.py#L88-L94) |
| 2 | A control character in a product name is not removed from Excel exports | The export answers 500 | Seen in the [P2 work](https://github.com/sinamoghtaderfar/mallbyte/blob/4562daddb17a60235ec8a08a05cbd69f5afe7891/docs/performance/p2/README.md#found-on-the-way). Repeated offline on 1 January 2027: the field check of the API accepts a vertical tab, and `openpyxl` refuses the cell that [`safe_spreadsheet_value`](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/common/exports.py#L9-L17) returns |
| 3 | The list of best products has no final sort field | Products with equal sales change places between two equal calls | Seen in the [P2 work](https://github.com/sinamoghtaderfar/mallbyte/blob/4562daddb17a60235ec8a08a05cbd69f5afe7891/docs/performance/p2/README.md#found-on-the-way), [query](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/analytics/services/summaries.py#L143) |
| 4 | A signed capture that needs a review notifies nobody ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) only) | The payment waits until someone looks at its events | [`gateway_bridge.py`](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/settlements/gateway_bridge.py#L200), [finance](finance/README.md#signed-messages) |
| 5 | The commission rate of a store has no screen and no API | It can be changed only in the database, without an audit entry | [Model](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/accounts/models.py#L500), [serializer](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/accounts/serializers.py#L349-L354) |
| 6 | The branch rule of `main` does not require the CI gate | GitHub would allow a merge with a red gate | Rule "Protect Main Branch", read on 1 January 2027. [CI gate](ci-gate.md) |
| 7 | GitHub has no environment named `production` | The release workflow relies on the approval rules of this environment. They must exist before the first run | Repository settings, read on 1 January 2027. [`deploy.yml`](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/.github/workflows/deploy.yml#L71) |
| 8 | The staging and production templates put the cache and the job results into the same Redis database | Clearing the cache empties the whole database and deletes the job results too. The application itself never clears it | [Production](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/.env.production.example#L23-L25), [staging](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/.env.staging.example#L21-L23) |
| 9 | Only the frontend container drops its Linux capabilities and forbids new privileges | API, worker, Beat and gateway run with the Docker defaults | [`compose.remote.yaml`](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/deploy/compose.remote.yaml#L27-L28), [backend](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/compose.production.yaml) |
| 10 | Attempts and lease of the financial audit cannot be set from outside | A change needs a code change | [`monitoring.py`](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/settlements/monitoring.py#L19-L20) |
| 11 | The API schema and the Swagger page are open to everyone in every environment, also through the gateway | Outsiders can read all routes. Data stays protected | [`urls.py`](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/config/urls.py#L26-L30) |
| 12 | The new list parameters of [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52) are missing in the generated API schema ([#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52) only) | Clients that are generated from the schema do not know them | [Record](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/STAFF_LIST_PAGINATION.md#api-behavior) |
| 13 | Eleven confirmations use the native browser dialog | Its buttons follow the browser, not the design and the chosen language | [Frontend README](../frontend/README.md) |

### Unverified observations

The cause can be read in the source. The effect is a conclusion that no run has shown. Reproduce it before you plan a correction.

| No. | Observation | Possible effect | What would settle it |
| ---: | --- | --- | --- |
| 14 | The browser sends no replay key at checkout, although the API accepts one: [call](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/frontend/src/features/orders/api.ts#L8-L15), [rule](finance/README.md#repeated-requests) | If the answer gets lost, a retry counts as a new checkout and finds an empty cart. The customer does not learn from it that the order exists | A browser test that drops the answer of the first checkout |
| 15 | Two more report lists have no final sort field: [products by quantity](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/analytics/services/breakdowns.py#L118), [categories by revenue](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/analytics/services/breakdowns.py#L79) | Rows with equal figures could change places as in finding 3 | Two equal calls on data with equal figures |
| 16 | The gateway image is `nginx:stable-alpine` without a version: [`compose.production.yaml`](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/compose.production.yaml#L69) | [#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47) needs nginx 1.27.3 or newer. A host that keeps an older image would not start the gateway with its configuration | `nginx -t` with the image that the host really has |

Missing functions are not in these lists, for example a malware scanner or a Content Security Policy for pages. They are in [security](security/README.md) and in the [roadmap](ROADMAP.md).

## Operational risks

Conditions that can hurt the operation without being an error in the code. "Measured" means a run with synthetic data on the [test computer](performance/STATUS.md#how-to-read-the-figures), "read" means code, configuration or settings. Nothing was ever tried in production, because it does not exist.

| Risk | What is known | Certainty | What reduces it |
| --- | --- | --- | --- |
| A release path that never ran | The release workflow has never run. The repository only [specifies](deployment.md#host-command) the command that it calls on the host, so the operator must write it. A server reboot, TLS, mail to real addresses and the outer proxy have no recorded trial. The local deploy and boot commands were rehearsed once ([record](verification/media-initialization/README.md)) | **Unverified** | Rehearsal on a staging host before the first release ([operations](operations/README.md#not-verified)) |
| Loss of data | The backup script covers PostgreSQL only and has no schedule. Nobody has decided how much data and time may be lost | Read. A database restore was measured. Database and files were restored together once, with eight pictures ([record](verification/media-initialization/README.md)). A restore from off-site storage or of a whole host has **no recorded rehearsal** | Schedule, off-site copy and a full rehearsal ([backup](operations/README.md#backup-and-restore)) |
| Restart of the API | One instance. Each replacement interrupts requests for 7.3 to 10.7 seconds. On `main` the gateway then answers 502 until someone reloads it | Measured | [#47](https://github.com/sinamoghtaderfar/mallbyte/pull/47) for the gateway, a quiet hour for releases |
| Outage of Redis | Nobody can sign in, and the renewal of a session answers 500. On `main` the browser also shows signed-in users as signed out | Measured | [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46) for the browser, a provider with failover |
| Outage of PostgreSQL | Metrics, alerts and incidents live in the same database and fail with it. Nothing outside reports the outage | Read | An external probe of an address that reads the database, for example the product list. `/healthz/` does not read it |
| One queue for all jobs | Long reports delayed a short job by up to 18.9 seconds | Measured | [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62) and [#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68), then PERF-02 and PERF-03, then a decision on a second queue |
| Statements of a killed worker | They go on in PostgreSQL. After a killed report it took 12 more seconds | Measured | The deadlines of [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49). For jobs a decision is open |
| Memory | No Compose file limits it. One request with twelve large WebP pictures needs 449 MiB, three at the same time 1,088 MiB | Measured with the final state of [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) | At least 1.5 GiB for an API service with three workers |
| Load from uploads | No limit for simultaneous uploads over several accounts, no storage quota, no request rate at the gateway. The new limits are off by default | Read | The owner's approval of `UPLOAD_LIMITS_ENABLED`, then a limit at the gateway ([uploads](security/FILE_UPLOADS.md#remaining-limits)) |
| Migrations of the integration | `products.0015` blocks three tables for 21 seconds, `orders.0006` must run before the new code, nine index migrations run outside a transaction | Measured on test databases only. Duration on real data is **unverified** | A rehearsal on a restored copy ([migrations](operations/README.md#initialization-and-migrations)) |
| A merge in the wrong order | Any draft from [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) on brings in the whole backend candidate at once | Read from the Git history | The order of the [register](PR_INTEGRATION_REGISTER.md#dependency-order-and-merge-plan) |
| A gate that turns red overnight | A new advisory blocks every draft that runs the audit. Minimatch and js-yaml did so on 30 and 31 December 2026 | Observed | Run the audits again right before each merge |
| Cancelled backend runs | The backend job needs 14 to 20 minutes and was cancelled at 20 minutes on four drafts | Observed | [#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86) early in the integration |
| Key for the second factor | Without `MFA_FERNET_KEY` no privileged account can use its authenticator. The database backup does not contain it | Read | A separate copy in the secret manager |

## Checks

Run in the night from 1 to 2 January 2027 on the final text of both drafts. Every check is a small script or a tool that reads files and Git objects. Models, API schema and the Excel finding were read in a throwaway container without network and database.

| Check | [#102](https://github.com/sinamoghtaderfar/mallbyte/pull/102) | [#103](https://github.com/sinamoghtaderfar/mallbyte/pull/103) |
| --- | --- | --- |
| Files in the change | 29 Markdown files and one CSV file | Documents only: the files of #102, the 23 files of [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) and 80 corrected documents |
| Relative links and headings | 181 Markdown files, none broken | 260 Markdown files, none broken |
| Links to GitHub in the changed files: pull request, commit, file, line and heading | 1,668 links, none broken | 2,124 links, none broken |
| Every document can be reached from the [index](README.md) | 181 of 181 in two steps | 260 of 260 in three steps |
| Tables, code blocks and headings | 29 files, no problem | No problem in the edited files. Three records of [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75) have no title and stay as they are |
| Mermaid diagrams, read with Mermaid 11.17.2 | 119, no error | 124, no error. All 31 embedded copies equal their source files |
| Commands in the new pages | 39, every script, service, option of `manage.py` and path exists. They were not executed | The same |
| Names of settings and commits in the text | No unexplained name | No unexplained name |
| Spaces at line ends (`git diff --check`) | Clean | Clean |
| Merge with the 66 open heads, in memory | No conflict with any of them | No conflict at its place, the end |

| Check against the project | Result |
| --- | --- |
| Open pull requests | 66 heads, all drafts, equal to the commits in the register. The last CI run of each was read twice with the same result |
| Integration order | Rehearsed in memory with all 66 heads and both drafts. Only the [known conflicts](PR_INTEGRATION_REGISTER.md#known-conflicts) appear. The patches of [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) and [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98) change the lockfile once, in step 2, and a second application changes nothing |
| Operational data dictionary in #103 | 1,150 columns, 197 relations and 98 choice fields equal the models. Three search columns were compared by name only |
| BI field dictionary | 260 of 260 fields equal the models of `main`, 261 of 261 those of the candidate |
| [Environment variables](operations/ENVIRONMENT.md) | Names and defaults compared with the settings of both revisions |
| Advisories and releases | 11 advisories and the newest Pillow release read again |
| Repository settings | Branch rule, environments and runs of the release workflow read again |
| Three readings of all new pages: against the source, against each other and against older records | 43 lines in eleven pages made exact. Examples: who can confirm a payment, which targets are missed, that a restore with files was rehearsed once, and that the operator must write the host command of the release |
| Topics that were requested for the guides | 187 topics looked up one by one. A section on [screen sizes](architecture/FRONTEND_GUIDE.md#screen-sizes) and some usual terms were added, so that a search finds them |
| [Inventory](DOCUMENTATION_INVENTORY.md) | 1,362 files from 68 sources. Each has a source, a verdict and a reason, and each announced change was compared with the real one |

### Not run

- Application tests, builds, the running application and browsers. No application file changed.
- Commands that deploy, restore, migrate or delete. They were compared with the scripts and settings, not executed.
- A new search for vulnerabilities in the code. The advisories of the dependencies were read again.
- New screenshots and new measurements.

## Limits

- The pages describe one day. Every merge changes them, see [keeping the status current](PROJECT_STATUS.md#keeping-this-page-current).
- Production could not be checked, because it does not exist. Statements about servers, TLS, mail and external databases come from files of the repository.
- Persian, German and Turkish texts of the application were not judged by a native reader.
- The repository has no `SECURITY.md`, no `CONTRIBUTING.md` and no licence at its root. Only the backend has a licence file. Whether and how to add them is a decision of the owner.

## The two drafts

| Draft | Start | Contents | When to merge |
| --- | --- | --- | --- |
| [#102](https://github.com/sinamoghtaderfar/mallbyte/pull/102), `docs/project-documentation-sync` | `main` | 17 new files, 13 corrected documents | After step 2 of the [integration order](PR_INTEGRATION_REGISTER.md#integration-of-the-documentation-drafts) |
| [#103](https://github.com/sinamoghtaderfar/mallbyte/pull/103), `docs/candidate-documentation-sync` | Head of [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101), with the documents of [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) and with #102 | 80 corrected documents | Last, after [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) and [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) |

Nothing was merged or deployed, and no existing branch or pull request was changed.
