# Mallbyte Codex skills report

15 December 2026 · [Usage guide](CODEX_SKILLS_GUIDE.md) · [Shared instructions](../../AGENTS.md)

> **Note, 24 December 2026.** This is the record of the first 17 Codex skills, and its results describe 15 December. The skills have been revised since, Claude Code now covers the same capabilities, and the guide links to local documents instead of the audited snapshot. See the [capability matrix](CODEX_SKILLS_GUIDE.md#capability-matrix) for the current set.

## Result

The system adds 17 repository skills, 17 picker definitions, one shared instruction file and two engineering documents. All 37 paths are new. No existing file was edited. The skills cover the current marketplace and its engineering workflows, including how to assess future BI work without implementing it.

The checkout on `docs/codex-engineering-skills` was already at `a9bf7711bdd7271a7535c5bf98b63fb864963ff3`. The documentation audit at `de6bf757`, present in the local `origin/main` history at `5594288a`, examined that same implementation. The [baseline links](CODEX_SKILLS_GUIDE.md#documentation-baseline) point to the audited revision because this branch lacks the current architecture summary, ports guide and audit report. No merge or branch change was made. Existing implementation findings remain in the audit.

## Inventory and activation criteria

Choose by the requested outcome. Each skill name links to its instructions and each picker link opens its Codex metadata.

| Skill | Activate for this work | Interface |
| --- | --- | --- |
| [`mallbyte-architecture`](../../.agents/skills/mallbyte-architecture/SKILL.md) | Decide module ownership and dependency direction | [Picker](../../.agents/skills/mallbyte-architecture/agents/openai.yaml) |
| [`mallbyte-backend`](../../.agents/skills/mallbyte-backend/SKILL.md) | Implement Django services, tasks and transaction hooks | [Picker](../../.agents/skills/mallbyte-backend/agents/openai.yaml) |
| [`mallbyte-frontend`](../../.agents/skills/mallbyte-frontend/SKILL.md) | Implement Next.js routes, client state and localization | [Picker](../../.agents/skills/mallbyte-frontend/agents/openai.yaml) |
| [`mallbyte-database`](../../.agents/skills/mallbyte-database/SKILL.md) | Plan constraints, migrations and concurrent writes | [Picker](../../.agents/skills/mallbyte-database/agents/openai.yaml) |
| [`mallbyte-api-engineering`](../../.agents/skills/mallbyte-api-engineering/SKILL.md) | Evolve DRF endpoints, schemas and client contracts | [Picker](../../.agents/skills/mallbyte-api-engineering/agents/openai.yaml) |
| [`mallbyte-security`](../../.agents/skills/mallbyte-security/SKILL.md) | Verify OTP, MFA, session and object authorization | [Picker](../../.agents/skills/mallbyte-security/agents/openai.yaml) |
| [`mallbyte-testing`](../../.agents/skills/mallbyte-testing/SKILL.md) | Design isolated regression tests and diagnose flaky tests | [Picker](../../.agents/skills/mallbyte-testing/agents/openai.yaml) |
| [`mallbyte-debugging`](../../.agents/skills/mallbyte-debugging/SKILL.md) | Trace incidents, request failures and missing tasks | [Picker](../../.agents/skills/mallbyte-debugging/agents/openai.yaml) |
| [`mallbyte-devops`](../../.agents/skills/mallbyte-devops/SKILL.md) | Configure Compose, Celery, images and CI infrastructure | [Picker](../../.agents/skills/mallbyte-devops/agents/openai.yaml) |
| [`mallbyte-code-review`](../../.agents/skills/mallbyte-code-review/SKILL.md) | Review a diff for concrete regressions and missing tests | [Picker](../../.agents/skills/mallbyte-code-review/agents/openai.yaml) |
| [`mallbyte-documentation`](../../.agents/skills/mallbyte-documentation/SKILL.md) | Synchronize runbooks, ADRs and diagrams with source | [Picker](../../.agents/skills/mallbyte-documentation/agents/openai.yaml) |
| [`mallbyte-performance`](../../.agents/skills/mallbyte-performance/SKILL.md) | Measure query growth, latency and rendering costs | [Picker](../../.agents/skills/mallbyte-performance/agents/openai.yaml) |
| [`mallbyte-ui-ux`](../../.agents/skills/mallbyte-ui-ux/SKILL.md) | Refine responsive layouts, themes, RTL and keyboard UX | [Picker](../../.agents/skills/mallbyte-ui-ux/agents/openai.yaml) |
| [`mallbyte-business-logic`](../../.agents/skills/mallbyte-business-logic/SKILL.md) | Protect checkout, capture, fulfilment and refund rules | [Picker](../../.agents/skills/mallbyte-business-logic/agents/openai.yaml) |
| [`mallbyte-business-intelligence`](../../.agents/skills/mallbyte-business-intelligence/SKILL.md) | Validate metrics, scoped exports and BI feasibility | [Picker](../../.agents/skills/mallbyte-business-intelligence/agents/openai.yaml) |
| [`mallbyte-feature-development`](../../.agents/skills/mallbyte-feature-development/SKILL.md) | Deliver a user story across Django and Next.js | [Picker](../../.agents/skills/mallbyte-feature-development/agents/openai.yaml) |
| [`mallbyte-release-validation`](../../.agents/skills/mallbyte-release-validation/SKILL.md) | Assess release evidence and rollback readiness | [Picker](../../.agents/skills/mallbyte-release-validation/agents/openai.yaml) |

## Design decisions

- Keep shared safety, ownership and handoff rules in [AGENTS.md](../../AGENTS.md). Use short, independently usable workflows for domain decisions. The guide explains environment prerequisites and the [routing comparison](CODEX_SKILLS_GUIDE.md#choose-a-workflow).
- Retain all 17 candidates. Each has a different decision or verification target. For example, a payment change may need a transition proof, a transaction implementation or a serialized response. The user's requested result determines which workflow leads. Cross-stack delivery coordinates acceptance cases without automatically loading every specialty.
- Use the repository layout and activation behavior in the [OpenAI skills guide](https://developers.openai.com/codex/skills/). Use [OpenAI's instruction hierarchy](https://developers.openai.com/codex/guides/agents-md/) for shared rules. The bundled skill creator initialized each folder and generated its interface. Each primary file has a name, trigger description, source references, workflow, pitfalls and evidence requirements.
- Leave implicit invocation at its default. Each picker has a distinct short description and a concrete explicit prompt. No plugin, dependency, custom runner, example asset, runtime configuration or duplicate reference manual is required.
- Prefer active code over old labels. For example, [import rules](../../backend/config/module_layers.py) and a [schedule registry](../../backend/apps/observability/schedules.py) exist even where earlier architecture text describes proposals. The [state transition mixin](../../backend/apps/common/state_machine.py) still has limits. The [BI area](../../business-intelligence/README.md) contains a foundation, while [Django analytics](../../backend/apps/analytics) implements reporting. Power BI, ERP and n8n remain prospective.

## Compatibility with Claude

[CLAUDE.md](../../CLAUDE.md) and [the nine Claude skills](../../.claude/skills) remain untouched. Their domain conventions and the completed audit informed the workflows. Codex loads its own instructions and picker metadata. There is no dependency on Claude tooling or an assumption that both clients discover files in the same way.

| Existing Claude skill | Corresponding Codex area | How responsibility is divided |
| --- | --- | --- |
| [Architecture](../../.claude/skills/mallbyte-architecture/SKILL.md) | Architecture and feature development | Import direction and ADRs stay separate from a user story's acceptance path. |
| [Backend](../../.claude/skills/mallbyte-backend/SKILL.md) | Backend, API engineering and business logic | Separate internal execution, external contract and commerce effects. |
| [Frontend](../../.claude/skills/mallbyte-frontend/SKILL.md) | Frontend and UI/UX | Client state and localized routes have different evidence from visual accessibility. |
| [Database](../../.claude/skills/mallbyte-database/SKILL.md) | Database and performance | Separate consistency and migration guarantees from measured query cost. |
| [Security](../../.claude/skills/mallbyte-security/SKILL.md) | Security | Check OTP, MFA, revocation, capabilities and ownership with real authentication paths. |
| [Testing](../../.claude/skills/mallbyte-testing/SKILL.md) | Testing and debugging | Separate isolated test design from tracing a symptom across services. |
| [DevOps](../../.claude/skills/mallbyte-devops/SKILL.md) | DevOps and release validation | Changing infrastructure and assessing candidate evidence have different authority. |
| [Code review](../../.claude/skills/mallbyte-code-review/SKILL.md) | Code review | Keep patch review bounded, evidence-based and read-only by default. |
| [Documentation](../../.claude/skills/mallbyte-documentation/SKILL.md) | Documentation | Reuse maintained references and keep historical evidence dated. |

The dedicated BI skill adds metric definitions, synthetic reconciliation and feasibility assessment across analytics and reporting. No matching Claude folder exists. For changing facts such as lock modes, scheduler coverage and release smoke behavior, update the canonical technical reference first. Consult the current source when this checkout's older instructions differ.

## Evaluation matrix

The activation column names the expected primary workflow for the task phrased without a skill mention. These are **behavioral expectations**. In the runtime test each picker prompt named its skill explicitly. The test confirmed the selected instructions reached the model request for every row. It did not ask a model to select a workflow, produce an answer or carry out these tasks.

| Representative task | Expected activation | Expected workflow | Required verification |
| --- | --- | --- | --- |
| Assess whether orders can import analytics to compute a dashboard total. | `$mallbyte-architecture` | Check the upward import and place the query in analytics. | Layer test and a dated decision with dependency direction. |
| Keep QR generation outside the product write transaction. | `$mallbyte-backend` | Trace the product signal, synchronous callback and failure handling. | QR routing tests plus rollback and commit observations. |
| Preserve filters and a fragment when switching language. | `$mallbyte-frontend` | Trace the locale router, persisted preference and session state. | Locale and client tests plus a route round trip. |
| Assess an upgrade across accounts migration 0026. | `$mallbyte-database` | Inspect the data conversion, mixed writers, keys and reverse path. | Migration plan and disposable forward and reversal evidence or explicit gaps. |
| Check the response contract for a protected deletion. | `$mallbyte-api-engineering` | Trace local handling, DRF mapping, rollback and the client error branch. | Status, protected code, unchanged data and schema check. |
| Verify access after revoking a delegated operator role. | `$mallbyte-security` | Trace live grants, JWT checks, version changes and object scope. | Allowed and denied cases including a stale credential and no side effects. |
| Stabilize a report test that sometimes fails at midnight. | `$mallbyte-testing` | Control the clock at the read site and isolate dependencies. | Repeatable boundary cases with the real runner and stated limits. |
| Diagnose a missing observability snapshot without restarting services. | `$mallbyte-debugging` | Correlate sanitized timestamps, schedule, worker and persisted results. | First failing boundary, disconfirming check and safe next step. |
| Check an API port change in the local Compose stack. | `$mallbyte-devops` | Trace host mapping, internal URL, browser build input and origins. | Resolved services and focused bootstrap tests. |
| Review the seller order list diff without editing it. | `$mallbyte-code-review` | Compare the base and head, trace scopes and check counterexamples. | Changed-line evidence, severity, confidence and coverage gaps. |
| Correct the scheduling runbook after a registry change. | `$mallbyte-documentation` | Compare registration, installation and the runtime probe with the guide. | Resolved references, accurate command and scoped whitespace checks. |
| Measure whether seller order queries grow per row. | `$mallbyte-performance` | Compare small and large cases with equivalent authorized results. | Query counts, pagination assertions and a repeat measurement. |
| Check the header preference controls in Persian on mobile. | `$mallbyte-ui-ux` | Inspect semantic tokens, focus, native controls and actual overflow. | Header tests and recorded viewport, direction, theme and keyboard evidence. |
| Check a repeated mock capture after a reservation expires. | `$mallbyte-business-logic` | Trace locked order, payment and warehouse effects on both attempts. | No duplicate movement or notification and no capture after expiry. |
| Define seller sales for last month and assess Power BI readiness. | `$mallbyte-business-intelligence` | Specify grain, calendar, permissions, refund rules and current sources. | Reconciled synthetic totals and explicit future integration gaps. |
| Plan an order detail field from API to localized UI. | `$mallbyte-feature-development` | Map seller visibility, contract, type, screen and fallback before implementation. | Acceptance trace linking denial, API, component and journey checks. |
| Assess this candidate for release without deploying it. | `$mallbyte-release-validation` | Match checks and images to the revision, inspect recovery and smoke evidence. | Go, hold or unknown with missing proof and no operational changes. |

## Validation results

### Actual Codex loading

Tested with `codex-cli 0.178.0-alpha.5` in a temporary Codex home. The [app-server protocol](https://developers.openai.com/codex/app-server/) provided discovery and explicit skill input. A [process-local provider](https://developers.openai.com/codex/config-reference/) pointed to a loopback test receiver. The fixture compared the outgoing input with the on-disk instructions in memory, then returned a fixed response. No remote model or application service was used for this test.

| Check | Observed result |
| --- | --- |
| Discovery | Forced `skills/list` reloads for the repository root, `backend/` and `frontend/` each returned all 17 expected Mallbyte names, correct paths, enabled repository scope and zero discovery errors. |
| Explicit activation | 51 of 51 passed. Tested every skill in each of the three directories using a fresh ephemeral read-only thread, the picker prompt and a structured skill item in `turn/start`. Each outgoing request contained exactly the selected Mallbyte instruction body. |
| Negative controls | Three of three passed. One unselected request in each directory contained no Mallbyte skill body. |
| Shared instructions | The full root `AGENTS.md` appeared in all 54 requests, including the controls. No same-directory override or intervening instruction file affected these paths. |

### Static and command checks

| Check | Result and boundary |
| --- | --- |
| Structure and YAML | The official `quick_validate.py` passed for all 17. Separate checks parsed all 34 YAML sections or files, matched folder names, validated unique descriptions, checked picker lengths and explicit default prompts, and excluded scaffold placeholders. |
| References and inventory | Resolved 205 local links to 148 distinct paths, including eight heading references. Matched all 37 inventory entries to the working tree. Consulted the linked OpenAI guidance. Pinned GitHub links were checked from Git objects without testing remote permissions. |
| Command review | Parsed 23 shell blocks with Git Bash. Matched 30 Django test modules, four npm scripts, seven Vitest filters and three browser spec paths to source. Django parsed 21 distinct management command examples from the skills. Inspected Compose and CI examples against the corresponding configuration. |
| Consistency and overlap | Compared all 17 task boundaries, the shared instructions, both generations of domain guidance and the source. Reviewed the OTP and MFA split, live grants, lock scope, error rollback, mock guards, RTL, schedule verification, private reporting and manual release conditions. This was a targeted source review. |
| Git and scope | Normalized generated picker files to LF after the first whitespace pass. Working and staged Git diff checks passed. All 37 new files passed individual Git comparisons against an empty file and direct whitespace checks. Compared a SHA-256 manifest of all 1,657 tracked files and the one pre-existing non-ignored untracked file before and after. Their contents were unchanged. |

### Exercised command examples

| Exercise | Actual result |
| --- | --- |
| Django | In a temporary copy of the checked-out revision with isolated settings, system checks, localization catalog checks and OpenAPI validation with warnings treated as failures passed. Ten database-free tests passed across module dependencies, product QR routing and AI redaction. |
| Vitest | Combined the seven example filters in an isolated frontend copy using installed dependencies. All 315 tests in 11 files passed. The local runtime was Node 26.13.1. CI uses Node 22. Vite reported a future configuration loader warning and Node emitted local storage warnings. |
| Playwright | Playwright 1.58.2 listed 20 Chromium checks across appearance, localization and keyboard dialogs. Discovery succeeded. No browser journey ran. Node emitted a module registration deprecation warning. |
| Release portability | All three [offline tests](../../scripts/test_deployment_and_backup_portability.py) passed, including relocation with synthetic bytes and Git Bash checksum tools. This exercise used no actual backup or deployment. |

## Limitations and maintenance

- Implicit selection, routing accuracy under a live model, response quality and desktop rendering remain unmeasured. User preferences, trust, instruction overrides and context limits can change discovery. To evaluate semantics, run each matrix prompt without a mention, record the selected skill and grade the outcome against the last two columns. Repeat with an explicit mention to distinguish a routing problem from an instruction problem.
- The focused checks cover examples. The full application suites, PostgreSQL and Redis integration, SMTP, live Celery delivery, Docker, hosted CI, lint, production build and deployment were outside this validation. There is no release-readiness verdict.
- Recheck source links and update example commands when routes, permissions, workflow names, deployment probes or package scripts change. Keep scope decisions in the guide and current engineering facts in the canonical domain docs. Keep audit history separate.
- After changing a skill, check the picker prompt, rerun the official validator, verify discovery and explicit loading in a fresh session and exercise a representative task safely. Revisit overlap if two skills repeatedly compete for the same output.

## Exact file inventory

All paths below were added in the working tree. There are no modified or deleted pre-existing paths. Nothing was staged, committed, pushed, merged or deployed.

```text
AGENTS.md
docs/engineering/CODEX_SKILLS_GUIDE.md
docs/engineering/CODEX_SKILLS_REPORT.md
.agents/skills/mallbyte-api-engineering/SKILL.md
.agents/skills/mallbyte-api-engineering/agents/openai.yaml
.agents/skills/mallbyte-architecture/SKILL.md
.agents/skills/mallbyte-architecture/agents/openai.yaml
.agents/skills/mallbyte-backend/SKILL.md
.agents/skills/mallbyte-backend/agents/openai.yaml
.agents/skills/mallbyte-business-intelligence/SKILL.md
.agents/skills/mallbyte-business-intelligence/agents/openai.yaml
.agents/skills/mallbyte-business-logic/SKILL.md
.agents/skills/mallbyte-business-logic/agents/openai.yaml
.agents/skills/mallbyte-code-review/SKILL.md
.agents/skills/mallbyte-code-review/agents/openai.yaml
.agents/skills/mallbyte-database/SKILL.md
.agents/skills/mallbyte-database/agents/openai.yaml
.agents/skills/mallbyte-debugging/SKILL.md
.agents/skills/mallbyte-debugging/agents/openai.yaml
.agents/skills/mallbyte-devops/SKILL.md
.agents/skills/mallbyte-devops/agents/openai.yaml
.agents/skills/mallbyte-documentation/SKILL.md
.agents/skills/mallbyte-documentation/agents/openai.yaml
.agents/skills/mallbyte-feature-development/SKILL.md
.agents/skills/mallbyte-feature-development/agents/openai.yaml
.agents/skills/mallbyte-frontend/SKILL.md
.agents/skills/mallbyte-frontend/agents/openai.yaml
.agents/skills/mallbyte-performance/SKILL.md
.agents/skills/mallbyte-performance/agents/openai.yaml
.agents/skills/mallbyte-release-validation/SKILL.md
.agents/skills/mallbyte-release-validation/agents/openai.yaml
.agents/skills/mallbyte-security/SKILL.md
.agents/skills/mallbyte-security/agents/openai.yaml
.agents/skills/mallbyte-testing/SKILL.md
.agents/skills/mallbyte-testing/agents/openai.yaml
.agents/skills/mallbyte-ui-ux/SKILL.md
.agents/skills/mallbyte-ui-ux/agents/openai.yaml
```
