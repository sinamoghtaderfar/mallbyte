# AI engineering skills and agent workflows

Mallbyte is maintained with OpenAI Codex, Claude Code and GitHub Copilot. This guide holds what the three share: which skill covers which capability, how much process a change needs, what is implemented and how to maintain the skills. The rules themselves are in [AGENTS.md](../../AGENTS.md).

[Use Codex](#use-codex) is the last section. Claude Code and Copilot have their own pages: [Claude skills guide](CLAUDE_SKILLS_GUIDE.md) and [Copilot skills guide](COPILOT_SKILLS_GUIDE.md). This file keeps its original name because skills and dated records link to it.

## Capability matrix

Codex and Claude use the same skill names with the `mallbyte-` prefix. Skills with the same name state the same rules, each in the format that suits its agent. Copilot groups related capabilities into fewer skills.

| Engineering capability | Codex skill | Claude skill | Copilot skill | Shared source of truth |
| --- | --- | --- | --- | --- |
| Architecture and module boundaries | [architecture](../../.agents/skills/mallbyte-architecture/SKILL.md) | [architecture](../../.claude/skills/mallbyte-architecture/SKILL.md) | [architecture-boundaries](../../.github/skills/architecture-boundaries/SKILL.md) | [Current architecture](../architecture/CURRENT.md), [ADRs](../architecture/adr/README.md), [module layers](../../backend/config/module_layers.py) |
| Backend services and tasks | [backend](../../.agents/skills/mallbyte-backend/SKILL.md) | [backend](../../.claude/skills/mallbyte-backend/SKILL.md) | [api-backend](../../.github/skills/api-backend/SKILL.md) | [Request transaction](../architecture/adr/0003-request-scoped-transaction.md), [action transactions](../../backend/docs/COMMERCE_ACTION_TRANSACTIONS.md) |
| API contracts | [api-engineering](../../.agents/skills/mallbyte-api-engineering/SKILL.md) | [api-engineering](../../.claude/skills/mallbyte-api-engineering/SKILL.md) | [api-backend](../../.github/skills/api-backend/SKILL.md) | [OpenAPI contracts](../../backend/docs/OPENAPI_CONTRACTS.md), [error mapping](../../backend/apps/common/api_errors.py), [client endpoints](../../frontend/src/lib/api/endpoints.ts) |
| Database and data integrity | [database](../../.agents/skills/mallbyte-database/SKILL.md) | [database](../../.claude/skills/mallbyte-database/SKILL.md) | [data-integrity](../../.github/skills/data-integrity/SKILL.md) | [Database-enforced integrity](../architecture/adr/0002-database-enforced-integrity.md), [backup and recovery](../../backend/docs/STAGING_AND_RECOVERY.md) |
| Marketplace business logic | [business-logic](../../.agents/skills/mallbyte-business-logic/SKILL.md) | [business-logic](../../.claude/skills/mallbyte-business-logic/SKILL.md) | [feature-workflows](../../.github/skills/feature-workflows/SKILL.md) | [Domain model](../architecture/DOMAIN_MODEL.md), [checkout integrity](../../backend/docs/CHECKOUT_INTEGRITY.md), [seller offboarding](../seller-offboarding.md) |
| Financial integrity | [business-logic](../../.agents/skills/mallbyte-business-logic/SKILL.md) for writes, [business-intelligence](../../.agents/skills/mallbyte-business-intelligence/SKILL.md) for reports, [database](../../.agents/skills/mallbyte-database/SKILL.md) for history | [business-logic](../../.claude/skills/mallbyte-business-logic/SKILL.md) for writes, [business-intelligence](../../.claude/skills/mallbyte-business-intelligence/SKILL.md) for reports, [database](../../.claude/skills/mallbyte-database/SKILL.md) for history | [feature-workflows](../../.github/skills/feature-workflows/SKILL.md), [business-intelligence](../../.github/skills/business-intelligence/SKILL.md), [data-integrity](../../.github/skills/data-integrity/SKILL.md) | [Ledger and signed bridge](../architecture/adr/0005-ledger-flag-and-signed-bridge.md), [settlement services](../../backend/apps/settlements/services.py), [refund evidence](../../backend/docs/REFUND_EVIDENCE_REPORTING.md) |
| Business intelligence and data engineering | [business-intelligence](../../.agents/skills/mallbyte-business-intelligence/SKILL.md) | [business-intelligence](../../.claude/skills/mallbyte-business-intelligence/SKILL.md) | [business-intelligence](../../.github/skills/business-intelligence/SKILL.md) | [Django analytics](../../backend/apps/analytics), [BI specifications](../../business-intelligence/README.md) |
| Security and access | [security](../../.agents/skills/mallbyte-security/SKILL.md) | [security](../../.claude/skills/mallbyte-security/SKILL.md) | [security-authorization](../../.github/skills/security-authorization/SKILL.md) | [Commerce authorization](../../backend/docs/COMMERCE_AUTHORIZATION.md), [privileged MFA](../../backend/docs/PRIVILEGED_MFA_RUNBOOK.md), [private media](../../backend/docs/PRIVATE_FINANCIAL_AND_RETURN_MEDIA.md) |
| Feature development | [feature-development](../../.agents/skills/mallbyte-feature-development/SKILL.md) | [feature-development](../../.claude/skills/mallbyte-feature-development/SKILL.md) | [feature-workflows](../../.github/skills/feature-workflows/SKILL.md) | [Lifecycle](../../AGENTS.md#work-in-proportion-to-risk), [change types](#workflow-by-change-type) |
| Frontend | [frontend](../../.agents/skills/mallbyte-frontend/SKILL.md) | [frontend](../../.claude/skills/mallbyte-frontend/SKILL.md) | [frontend-experience](../../.github/skills/frontend-experience/SKILL.md) | [Frontend guide](../../frontend/README.md), [localization conventions](../i18n/conventions.md) |
| UI/UX | [ui-ux](../../.agents/skills/mallbyte-ui-ux/SKILL.md) | [ui-ux](../../.claude/skills/mallbyte-ui-ux/SKILL.md) | [frontend-experience](../../.github/skills/frontend-experience/SKILL.md) | [Design system](../../frontend/docs/design-system.md), [tokens](../../frontend/src/app/globals.css) |
| Performance | [performance](../../.agents/skills/mallbyte-performance/SKILL.md) | [performance](../../.claude/skills/mallbyte-performance/SKILL.md) | [code-review-performance](../../.github/skills/code-review-performance/SKILL.md) | [Query baseline](../../backend/apps/orders/tests/test_commerce_query_performance.py), [load and launch](../../backend/docs/LOAD_AND_LAUNCH.md) |
| Testing | [testing](../../.agents/skills/mallbyte-testing/SKILL.md) | [testing](../../.claude/skills/mallbyte-testing/SKILL.md) | [testing-debugging](../../.github/skills/testing-debugging/SKILL.md) | [Validation environments](#validation-environments), [Linux verification](../linux-verification.md) |
| Debugging | [debugging](../../.agents/skills/mallbyte-debugging/SKILL.md) | [debugging](../../.claude/skills/mallbyte-debugging/SKILL.md) | [testing-debugging](../../.github/skills/testing-debugging/SKILL.md) | [Incident runbook](../../backend/docs/observability/RUNBOOK_INCIDENTS.md), [schedule registry](../../backend/apps/observability/schedules.py) |
| Code review | [code-review](../../.agents/skills/mallbyte-code-review/SKILL.md) | [code-review](../../.claude/skills/mallbyte-code-review/SKILL.md) | [code-review-performance](../../.github/skills/code-review-performance/SKILL.md) | [Evidence rules](../../AGENTS.md#evidence-and-handoff), [CI gate](../ci-gate.md) |
| DevOps | [devops](../../.agents/skills/mallbyte-devops/SKILL.md) | [devops](../../.claude/skills/mallbyte-devops/SKILL.md) | [delivery-operations](../../.github/skills/delivery-operations/SKILL.md) | [Compose](../../compose.yaml), [workflows](../../.github/workflows), [server bootstrap](../server-bootstrap.md), [ports](../ports-and-environments.md) |
| Release validation | [release-validation](../../.agents/skills/mallbyte-release-validation/SKILL.md) | [release-validation](../../.claude/skills/mallbyte-release-validation/SKILL.md) | [delivery-operations](../../.github/skills/delivery-operations/SKILL.md) | [CI gate](../ci-gate.md), [deployment](../deployment.md) |
| Documentation | [documentation](../../.agents/skills/mallbyte-documentation/SKILL.md) | [documentation](../../.claude/skills/mallbyte-documentation/SKILL.md) | [documentation](../../.github/skills/documentation/SKILL.md) | [Architecture index](../architecture/README.md), [documentation audit](../../DOCUMENTATION_AUDIT_REPORT.md) |

## Choose a workflow

Start with the skill that owns the result you must deliver. Names below are the Codex and Claude names without their prefix. Copilot users find theirs in the matrix.

| For this outcome | Start with | Add when needed |
| --- | --- | --- |
| Decide which module may own or import a capability | `architecture` | `documentation` to record the decision |
| Deliver one user story across API and UI | `feature-development` | The skill of each layer when you reach it |
| Change or check a commerce or money rule | `business-logic` | `database` for locks and migrations, `security` for a new actor |
| Define or reconcile a metric, report or export | `business-intelligence` | `business-logic` for the writes that create the facts |
| Change a service, signal, admin action or task | `backend` | `api-engineering` when the response changes |
| Change what a client sends or receives | `api-engineering` | `frontend` for the callers, `security` for access |
| Change persistence, a migration or a lock | `database` | `business-logic` for the transition it protects |
| Check identities, grants, uploads, secrets or dependencies | `security` | `testing` for denied paths |
| Implement client behavior, session or routing | `frontend` | `ui-ux` for layout, themes, RTL and interaction |
| Improve appearance, accessibility or interaction | `ui-ux` | `frontend` when data or state changes |
| Find the first point of failure | `debugging` | `testing` for the regression check, `performance` when the result is correct but slow |
| Add or stabilize a test | `testing` | The skill that owns the rule under test |
| Measure or reduce cost | `performance` | `database` for indexes and plans |
| Change runtime topology, CI or backups | `devops` | `security` for exposure and secrets |
| Judge one release candidate | `release-validation` | `database` for migration risk |
| Review a patch | `code-review` | The skill of each risky area the patch touches |
| Maintain a guide, diagram, runbook or ADR | `documentation` | `architecture` to decide an open boundary first |

Add a second skill when it answers a material question the first one does not. A task that needs four or more at once is usually two tasks. When two skills disagree, AGENTS.md decides, and the disagreement is a defect to report.

## Workflow by change type

The lifecycle steps are in [AGENTS.md](../../AGENTS.md#work-in-proportion-to-risk). This table says what each kind of change must show and what it can leave out. When a change fits two rows, meet both sets of evidence: a small bug fix in refund code is a financial change.

| Change | Start with | Show at handoff | Leave out |
| --- | --- | --- | --- |
| Small bug fix | `debugging`, then the domain skill | Cause, failing and passing regression test, affected suite once | Design document, full local suites, independent review |
| Feature | `feature-development` | Cases including denied and failed, API and callers together, four languages, documents | New infrastructure, unrelated cleanup |
| Security remediation | `security` | Every affected entry point, denied-path tests, independent review, no working exploit in public text | Unrelated hardening |
| Financial change | `business-logic` | Transition table, worked example, replay and race tests, unchanged history, independent review | Enabling the ledger, backfilling evidence |
| Database migration | `database` | Clean install, upgrade and reversal on disposable data, lock estimate, recovery step, independent review when data can be lost | Rehearsals on shared data |
| UI/UX change | `ui-ux` | Widths, both appearances, English and Persian, keyboard, before and after screenshots | Backend suites |
| Performance work | `performance` | Baseline and result with the same data, unchanged rows and access, a regression guard | A load test without an agreed target |
| BI implementation | `business-intelligence` | Explicit authorization for the phase, synthetic data, both certification gates, access tests | Any part of a later phase |
| Documentation only | `documentation` | Paths, anchors and commands checked against source, dated records unchanged | Application test suites |

An independent review means that someone other than the author, a person or a separate agent session, reads the exact HEAD once. Confirmed findings are fixed and checked. Another round needs a new material finding.

## How instructions load

AGENTS.md defines [precedence](../../AGENTS.md#instruction-precedence). Loading order is a different question, and each agent answers it differently.

| | Codex | Claude Code | GitHub Copilot |
| --- | --- | --- | --- |
| Loaded for every task | Personal `AGENTS.md`, then each `AGENTS.md` from the Git root to the working directory | Personal and project `CLAUDE.md`. The project file imports `AGENTS.md`, which needs approval when the session starts below the root | `.github/copilot-instructions.md`. Several surfaces also read `AGENTS.md` and `CLAUDE.md` |
| Skill directories | `.agents/skills/` from the working directory up to the Git root | `.claude/skills/` in the start directory and its parents up to the Git root | `.github/skills/`, `.agents/skills/` and `.claude/skills/` |
| Seen before a skill opens | Names and locations. Recent versions omit descriptions by default | Every name, and descriptions as far as the listing budget allows | Names and descriptions |
| Same name twice | Both stay listed | Enterprise, then personal, then project | Not documented |
| Size guidance | 32 KiB of `AGENTS.md` text by default | Under 200 lines per `CLAUDE.md`, under 500 per `SKILL.md` | About 1,000 lines per instruction file |

Checked on 24 December 2026 in the vendors' documentation: Codex [skills](https://developers.openai.com/codex/skills/) and [AGENTS.md](https://developers.openai.com/codex/guides/agents-md/), Claude Code [skills](https://code.claude.com/docs/en/skills) and [memory](https://code.claude.com/docs/en/memory), Copilot [instructions](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions) and [skills](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills).

- Keep one `AGENTS.md`, at the root. Codex would concatenate a nested one, Copilot would prefer the nearest one, and Claude imports only the root file.
- Instructions are context for a model. Branch protection, the CI gate, API permissions and review are what enforce a rule.

## Work in parallel

One owner, several agents and many worktrees share this repository. [AGENTS.md](../../AGENTS.md#share-the-repository) sets the rules, and this is the routine:

1. Look first: `git worktree list`, `gh pr list --state open` and `docker compose ls`.
2. Create the branch and its worktree together from the current main, when the task authorizes it: `git fetch origin && git worktree add ../mallbyte-<topic> -b <prefix>/<topic> origin/main`.
3. Compare your planned files with `gh pr diff <number> --name-only` for each open pull request. Report an overlap to the owner, who decides the order. The later branch adapts after the first one merges, by merging `origin/main`, not by rewriting published history.
4. Keep one writer per branch. Hand work to another agent through commits or a pull request, never by editing its worktree.
5. Give every test stack a unique `COMPOSE_PROJECT_NAME`, free ports and its own volumes.
6. Put what the next agent needs into the pull request or the canonical document. An agent's personal memory is invisible to the others.
7. At handoff, list the worktrees, Compose projects and volumes you created and leave them in place.

## Implemented, proposed and planned

Status on 24 December 2026, with `main` at `4cd0cfdc`. `gh pr list --state open` shows the current proposals. After a listed pull request merges, trust the code, move its row and update the skills that name it:

```sh
grep -rnE "PR #[0-9]+" .agents .claude .github/skills
```

| Topic | Implemented on `main` | Proposed in an open pull request | Planned or deferred |
| --- | --- | --- | --- |
| Seller attribution | Allocation snapshot for orders placed with the ledger flag on, otherwise the current product owner | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36): seller snapshot on every order line, signed capture receipts | |
| Refund reporting | Evidence-based, [metric contract 2](../../backend/docs/REFUND_EVIDENCE_REPORTING.md) | | Independent certification for BI |
| Python dependency audit | Strict audit of the locked runtime packages for pull requests to `main` and weekly | [#37](https://github.com/sinamoghtaderfar/mallbyte/pull/37): sqlparse 0.6.1 | |
| npm dependency audit | None | [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40): two lockfile audits in CI | |
| Image uploads | Type, extension, size and dimension limits | [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38): static-image validation, preserved private evidence | |
| Appearance control | Light, dark and system | [#39](https://github.com/sinamoghtaderfar/mallbyte/pull/39): keeps a choice made before hydration finishes | |
| Payments | Mock gateway, signed confirmation bridge | | Real provider, [ADR 0103](../architecture/adr/0103-payment-gateway-port.md) |
| Seller ledger | Implemented and off by default | | Rollout decision |
| Deployment | Manual, protected workflow without a recorded run on this date | | First production release |
| Load testing | One k6 smoke script, no recorded staging result | | Load, stress, spike and soak tests |
| Business intelligence | Django analytics and exports | | Reporting views, extraction, semantic model and Power BI, [phase by phase](../../business-intelligence/README.md#proposed-architecture-and-phases) |
| ERP and n8n | | | Ideas without a specification |

## Add or update a skill

1. **Decide whether it is a skill.** A repeated Mallbyte procedure that needs judgment is a skill. A fact belongs in its canonical document, and a rule every task needs belongs in AGENTS.md. Extend an existing skill before you add one.
2. **Change the canonical source first**, then the skills that point to it.
3. **Update every agent that covers the capability.** Use the matrix to find them. Keep the meaning equal and the format native:

   | Agent | Format |
   | --- | --- |
   | Codex | Numbered steps with relative links, an Evidence section, and `agents/openai.yaml` for the picker |
   | Claude | Headed sections with facts, rules, failure patterns and validation, and paths from the repository root in backticks |
   | Copilot | Workflow, guardrails, references and validation, short enough for every surface |

4. **Name and describe it.** The name uses lowercase letters, digits and hyphens, equals its directory and is unique within its agent. A new Codex or Claude skill has a counterpart with the same name. The description says what the skill covers, when to use it in words a user would type, and which neighbour to use instead. Codex, and Claude in a session with many skills, may see only the name, so the name must work alone.
5. **Include** scope, repository-specific instructions, sources of truth, safety limits and the evidence to return. Leave out counts and status claims, or give the command that checks them.
6. **Update the lists:** the matrix, the picker in AGENTS.md, the table in CLAUDE.md, the map in the Copilot instructions and the agent's guide.
7. **Check in three separate steps**, and report them separately:
   - Static: valid frontmatter, matching names, existing paths and anchors, commands and test modules that exist, `git diff --check`.
   - Discovery: a fresh session of each agent lists the skill.
   - Behavior: a realistic task selects the skill and follows it. A listed skill has not proved this.

## Validation environments

Examples in the skills use Bash, Python 3 as `python` and paths relative to the repository unless a directory is specified. Enter the indicated directory before each block. Choose checks for the changed behavior. A command in a skill is an example, never permission to run it against a shared system.

### Django and workers

Use a disposable copy with its own PostgreSQL 16, Redis 7, cache, Celery broker and result backend, media roots and test mail. No other worker should consume its queues. A separate Django test database alone leaves cache clears and task publication dangerous. Check the effective settings without printing credentials. Beware of `backend/.env` loading in [base settings](../../backend/config/settings/base.py).

Use the [Linux verification guide](../../docs/linux-verification.md) for isolation and [backend CI](../../.github/workflows/backend-ci.yml) for the actual Compose files and runner. A copy exported from a commit excludes uncommitted changes. Verify that the copy includes the intended patch. For a prepared virtual environment use [development requirements](../../backend/requirements/development.txt). For Compose run the Django commands inside the disposable web service. Some tests require real transactions. Process-local caches cannot demonstrate multi-worker behavior.

From `backend/` choose the relevant checks. For translations verify the server catalogs in addition to the frontend messages.

```sh
python manage.py check
python manage.py test config.tests.test_module_dependencies --noinput
python manage.py localization_catalogs --check
```

For migration and OpenAPI changes see the database and API skills. The [static quality workflow](../../.github/workflows/static-quality.yml) defines its Ruff scope. Use the affected paths when describing lint coverage. Keep service probes separate from unit tests. Worker and media probes can publish real jobs.

### Frontend and browser

[Frontend CI](../../.github/workflows/frontend-ci.yml) uses Node 22, the locked dependency tree and `NEXT_PUBLIC_API_BASE_URL` set to the browser API origin without an extra `/api`. In a prepared, isolated `frontend/` directory the verification order is as follows.

```sh
npm run test:run
npm run lint
npm run build
npm run typecheck
```

The build generates Next.js types. Builds, browser tests and some test runners write local output. Use a disposable copy for a protected checkout. Avoid sharing one Next.js output directory between a build and a running dev server.

For Chromium follow the [browser setup](../../frontend/docs/PLAYWRIGHT_E2E.md) and [browser CI](../../.github/workflows/browser-e2e.yml). The isolated `.playwright-runner` supplies Playwright and its module resolution. Keep it separate from application dependencies. With a prepared runner, choose an unused port so the [configuration](../../frontend/playwright.config.ts) cannot reuse another server. From `frontend/`, for example, list the matching tests before running a journey.

```sh
PLAYWRIGHT_PORT=3417 .playwright-runner/node_modules/.bin/playwright test e2e/i18n.spec.ts --list
```

In PowerShell set `$env:PLAYWRIGHT_PORT = '3417'` in a dedicated shell and use the runner's `playwright.cmd`. Listing a suite exercises discovery only. Mocked Chromium journeys exercise the UI against fixtures. Use a separately authorized isolated stack to verify a connected flow.

## Documentation baseline

The [documentation audit](../../DOCUMENTATION_AUDIT_REPORT.md), its [changelog](../../DOCUMENTATION_CHANGELOG.md) and its [checklist](../../DOCUMENTATION_REVIEW_CHECKLIST.md) are dated records of December 2026. They examined the implementation at `a9bf7711`. Do not repeat that audit for an ordinary change.

For current behavior start with [current architecture](../architecture/CURRENT.md), [ports and environments](../ports-and-environments.md), [backend topics](../../backend/docs), [frontend documentation](../../frontend/docs) and [localization conventions](../i18n/conventions.md), then confirm the point you need in source. Link to these documents from agent instructions instead of keeping parallel specifications.

## Validation record

24 December 2026, for the skills and instructions that arrived together with this section. The checks used empty configuration directories and a receiver on the local machine. No model answered. They show what each agent loads, not how well it chooses or follows a skill.

| Check | Codex 0.180.0-alpha.5.1 | Claude Code 2.1.357 | Copilot runtime 1.0.125-1 |
| --- | --- | --- | --- |
| Skills listed | All 17 from the root, `backend/` and `frontend/` | All 17 from the same three directories | 28 from the root: 11 from `.github/skills/` and 17 from `.agents/skills/`. The Claude skills with the same names stayed hidden |
| Shared contract | Complete from all three directories | Complete from the root. Not loaded in non-interactive sessions from `backend/` and `frontend/`, where the limits in CLAUDE.md did load | Found, next to the Copilot instructions and `CLAUDE.md` |
| Explicit activation | 51 of 51 requests held exactly the chosen skill | 17 of 17 from the root | Not tested |
| Listing the model receives | Names and locations | Names and complete descriptions | Not tested |

Not tested: automatic selection, the quality of the answers, and Copilot on GitHub.com or in an IDE.

## Use Codex

Open the checkout at the repository root or inside either application. In the CLI or IDE use `/skills` or the `$` picker. A direct mention such as `$mallbyte-api-engineering` makes the selection explicit. Without one, Codex may choose a matching skill itself. Describe the affected surface, the intended behavior, the scope and the limits. For example:

- `$mallbyte-code-review Review my unstaged seller-order changes. Read only. Trace the access checks and report any untested cases.`
- `$mallbyte-debugging Investigate a delayed report in this isolated test project. Do not retry jobs or send logs externally.`
- `$mallbyte-feature-development Plan a localized order field for customers. Show the API and UI acceptance tests. Do not edit files.`

A skill does not grant authorization. A review or plan stays read-only even when the skill describes implementation.

Each directory in `.agents/skills/` holds a `SKILL.md` and an `agents/openai.yaml` with the picker label, a summary and a sample prompt. Automatic selection keeps the Codex default. Because recent versions show the model only names and locations, the skill table in AGENTS.md does most of the routing. Mention the skill explicitly when the choice matters.

If guidance seems missing, check the working directory, project trust, enabled skills, an `AGENTS.override.md`, duplicate names and the size limit. Restart the session after a change. Do not change trust or personal configuration without a request.

The [Codex skills report](CODEX_SKILLS_REPORT.md) records the original validation of 15 December 2026. Its [evaluation matrix](CODEX_SKILLS_REPORT.md#evaluation-matrix) still gives one task and the expected evidence for every skill.
