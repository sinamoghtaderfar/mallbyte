# Copilot engineering skills

GitHub Copilot reads [.github/copilot-instructions.md](../../.github/copilot-instructions.md) for every request in this repository. Focused workflows are in `.github/skills/<skill-name>/SKILL.md`. The full engineering contract is [AGENTS.md](../../AGENTS.md).

The [shared guide](CODEX_SKILLS_GUIDE.md) covers what all agents have in common: the [capability matrix](CODEX_SKILLS_GUIDE.md#capability-matrix), [the process each kind of change needs](CODEX_SKILLS_GUIDE.md#workflow-by-change-type) and [what is implemented](CODEX_SKILLS_GUIDE.md#implemented-proposed-and-planned).

## Skill inventory

| Skill | Activate for | Often combined with |
| --- | --- | --- |
| [Architecture boundaries](../../.github/skills/architecture-boundaries/SKILL.md) | Module placement, app imports, new services or queues, request and task flow, ADRs | Documentation |
| [Backend and API](../../.github/skills/api-backend/SKILL.md) | Django and DRF endpoints, services, tasks, errors, idempotency, OpenAPI contracts, backend translations | Frontend experience, when a response changes |
| [Frontend experience](../../.github/skills/frontend-experience/SKILL.md) | Next.js routes, components, state, forms, design system, accessibility, themes, RTL and localization | Backend and API |
| [Database and cache integrity](../../.github/skills/data-integrity/SKILL.md) | Models, migrations, constraints, locks, stock and money, history, query plans, recovery and Redis | Business logic and feature workflows |
| [Security and authorization](../../.github/skills/security-authorization/SKILL.md) | OTP, MFA, JWT, RBAC, seller isolation, uploads, private data, throttling and vulnerable dependencies | Testing and debugging |
| [Testing and debugging](../../.github/skills/testing-debugging/SKILL.md) | Root causes, regression tests, flaky checks, isolation and CI failures | The skill that owns the rule under test |
| [Delivery and operations](../../.github/skills/delivery-operations/SKILL.md) | Compose, Docker, workflows, dependency audits, release readiness, backup and recovery | Security and authorization |
| [Code review and performance](../../.github/skills/code-review-performance/SKILL.md) | Diff review, regression risk, query and runtime cost, load-test plans | The skill of each area the diff touches |
| [Business logic and feature workflows](../../.github/skills/feature-workflows/SKILL.md) | Commerce and money rules, and features that span UI, API and persistence | Database and cache integrity |
| [Documentation](../../.github/skills/documentation/SKILL.md) | READMEs, guides, ADRs, diagrams, runbooks, agent skills and validation records | Architecture boundaries |
| [Business intelligence](../../.github/skills/business-intelligence/SKILL.md) | Django analytics, metrics and exports, and requested BI plans | Business logic and feature workflows |

Descriptions provide the activation cues. Ask for the capability in ordinary words, for example:

- “Add a paginated endpoint for seller returns and keep the OpenAPI contract current.”
- “Review this diff for authorization and query regressions.”
- “Trace where this order workflow belongs and define the denied/concurrent paths.”
- “Document this release procedure without claiming that it has been run.”
- “Explain which reporting features are implemented and which Power BI work is still planned.”

## What each surface loads

GitHub documented this support on 24 December 2026 in its [instruction reference](https://docs.github.com/en/copilot/reference/custom-instructions-support) and [skills overview](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills):

| Surface | Repository instructions | `AGENTS.md` | Project skills |
| --- | --- | --- | --- |
| Cloud agent, Copilot CLI, code review on GitHub.com | Yes | Yes, and `CLAUDE.md` | Yes |
| Chat in Visual Studio Code | Yes | Yes | In agent mode |
| Chat in Visual Studio and JetBrains IDEs | Yes | Not listed | In agent mode, depending on the version |
| Chat on GitHub.com, in Xcode and in Eclipse | Yes | Not listed | Not listed |

- Several surfaces read only the repository instructions, so that file repeats the rules every task needs. It stays short and defers to AGENTS.md.
- Where `CLAUDE.md` is read, its `@AGENTS.md` line can be expanded, so the contract may appear twice. The text is the same, and `CLAUDE.md` sends Copilot back to its own instructions and skills.
- Code review on GitHub.com takes instructions and skills from the head branch of the pull request. A change to these files is therefore reviewed under its own new rules, and a person should read it.

## Skills from the other agents

Copilot finds project skills in `.github/skills/`, `.agents/skills/` and `.claude/skills/`. It therefore also offers the `mallbyte-*` skills written for Codex and Claude. They state the same rules for narrower topics. The [validation record](CODEX_SKILLS_GUIDE.md#validation-record) shows what one runtime listed.

Prefer the `.github/skills/` entry and load one skill per capability. The names differ on purpose: GitHub does not document what happens when two skills share a name, so a new Copilot skill must not reuse a `mallbyte-*` name.

## Design and maintenance

Follow [Add or update a skill](CODEX_SKILLS_GUIDE.md#add-or-update-a-skill). For the Copilot files:

- Keep stable rules that most tasks need in the repository instructions, and conditional workflows in skills.
- Reference the canonical project documents instead of copying them, and update the references when a document moves.
- Keep activation descriptions specific and separate from each other.
- Do not turn audit findings or dated command results into timeless instructions.
- Update the skill map in the repository instructions and the table above when you add, rename or remove a skill.

## Validation

GitHub’s documentation for [repository custom instructions](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions) and [Agent Skills](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills) defines the format: a lowercase hyphenated skill directory with a `SKILL.md`, whose YAML frontmatter contains a unique `name` and a `description`.

Validate files and links from the repository root:

```sh
git diff --check
```

For every Markdown link in this guide and the skills, resolve the relative target from the containing file. Check frontmatter YAML syntax and compare each skill name with its directory. Where the active Copilot surface exposes skill discovery, confirm that a skill appears and that its description activates for a matching request. Otherwise state that activation was not exercised. Do not run application-wide regression suites for documentation-only changes.
