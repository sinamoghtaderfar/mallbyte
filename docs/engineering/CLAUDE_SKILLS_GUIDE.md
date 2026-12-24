# Claude skills guide

Claude Code reads [CLAUDE.md](../../CLAUDE.md) when a session starts. That file imports the shared contract, [AGENTS.md](../../AGENTS.md), and adds what is specific to Claude. The procedures are in `.claude/skills/`.

The [shared guide](CODEX_SKILLS_GUIDE.md) covers what all agents have in common: the [capability matrix](CODEX_SKILLS_GUIDE.md#capability-matrix), [how to choose and combine skills](CODEX_SKILLS_GUIDE.md#choose-a-workflow), [the process each kind of change needs](CODEX_SKILLS_GUIDE.md#workflow-by-change-type) and [what is implemented](CODEX_SKILLS_GUIDE.md#implemented-proposed-and-planned).

## Skill inventory

| Skill | What it gives you | Often combined with |
| --- | --- | --- |
| [mallbyte-architecture](../../.claude/skills/mallbyte-architecture/SKILL.md) | Current and target shape, module boundaries, decisions to preserve, impact questions | `mallbyte-documentation` for the record |
| [mallbyte-feature-development](../../.claude/skills/mallbyte-feature-development/SKILL.md) | Acceptance cases, the closest working slice, build order, a test for every case | The skill of each layer |
| [mallbyte-business-logic](../../.claude/skills/mallbyte-business-logic/SKILL.md) | Actors, where each commerce rule lives, money rules, policies nobody has decided | `mallbyte-database`, `mallbyte-testing` |
| [mallbyte-business-intelligence](../../.claude/skills/mallbyte-business-intelligence/SKILL.md) | Metric definitions, rules for the live reports, limits of the BI specifications | `mallbyte-business-logic` |
| [mallbyte-backend](../../.claude/skills/mallbyte-backend/SKILL.md) | Where code goes, the request transaction, task and error rules | `mallbyte-api-engineering` |
| [mallbyte-api-engineering](../../.claude/skills/mallbyte-api-engineering/SKILL.md) | Contract sheet, status and error table, compatibility and pagination rules | `mallbyte-backend`, `mallbyte-frontend` |
| [mallbyte-database](../../.claude/skills/mallbyte-database/SKILL.md) | Isolation and lock order, migrations, historical data, query plans, recovery | `mallbyte-business-logic` |
| [mallbyte-security](../../.claude/skills/mallbyte-security/SKILL.md) | Authentication and authorization model, denied-path checks, uploads, dependencies | `mallbyte-testing` |
| [mallbyte-frontend](../../.claude/skills/mallbyte-frontend/SKILL.md) | App structure, server and client components, hydration, state, localization | `mallbyte-ui-ux` |
| [mallbyte-ui-ux](../../.claude/skills/mallbyte-ui-ux/SKILL.md) | Sources of design truth, states, accessibility, RTL, appearance and widths | `mallbyte-frontend` |
| [mallbyte-testing](../../.claude/skills/mallbyte-testing/SKILL.md) | Isolation, choice of test layer, RED and GREEN evidence, commands per suite | The skill that owns the rule |
| [mallbyte-debugging](../../.claude/skills/mallbyte-debugging/SKILL.md) | Reproduction, boundary table, one falsifiable cause, classes of CI failure | `mallbyte-testing` |
| [mallbyte-performance](../../.claude/skills/mallbyte-performance/SKILL.md) | Baseline record, choice of tool, known costs, load-test types | `mallbyte-database` |
| [mallbyte-code-review](../../.claude/skills/mallbyte-code-review/SKILL.md) | Review procedure, evidence rules, output format | The skill of each area the diff touches |
| [mallbyte-devops](../../.claude/skills/mallbyte-devops/SKILL.md) | Local stack, images, CI conventions, delivery, backup, observability | `mallbyte-security` |
| [mallbyte-release-validation](../../.claude/skills/mallbyte-release-validation/SKILL.md) | A passive go, hold or unknown decision for one commit | `mallbyte-devops` |
| [mallbyte-documentation](../../.claude/skills/mallbyte-documentation/SKILL.md) | Kinds of document, one home per topic, checks before handover | `mallbyte-architecture` |

## Start a task

Start Claude Code at the root of the checkout or worktree you will work on. Skills also load in a session that starts in `backend/` or `frontend/`, but [the shared contract may not](#how-the-guidance-loads). Claude selects a skill from its description and the table in AGENTS.md. To choose it yourself, type its name and then the task:

- `/mallbyte-business-logic Explain which statuses allow a refund and where each check lives. Read only.`
- `/mallbyte-debugging A customer received the same shipping notification twice. Find the cause in an isolated project. Do not fix it yet.`
- `/mallbyte-code-review Review this branch against origin/main. Do not post comments.`

State the outcome, the scope and what you authorize. A loaded skill adds procedure and authorizes nothing.

## How the guidance loads

- **The import.** Claude does not read `AGENTS.md` by itself while a `CLAUDE.md` exists, so the `@AGENTS.md` line has to stay. An `@` path outside backticks imports that file as well, so write any other one in backticks.
- **Sessions below the root.** There, `AGENTS.md` lies outside the start directory. An interactive terminal asks once whether to allow the import, and a non-interactive run skips it. CLAUDE.md therefore repeats the most important limits and tells Claude to read the contract. Keep that section when you edit the file.
- **The location.** Project skills load from the start directory and its parents, up to the root of the checkout. A linked worktree uses the skills of its own branch. An older branch keeps the older set until it merges main.
- **The listing.** Claude always sees every skill name. Each description is cut at 1,536 characters, and a session with many skills loses the descriptions of the ones it uses least. The table in AGENTS.md still leads from the task to the name.
- **The content.** A skill stays in the conversation once it has loaded. Compaction restores recent skills within a token budget. If Claude stops following one in a long session, load it again.
- **Edits.** Claude Code notices a changed `SKILL.md` during the session. Run `/reload-skills` if a new skill does not appear.

Use `/context all` to see which instruction files loaded and `/skills` to see the skills. The [validation record](CODEX_SKILLS_GUIDE.md#validation-record) lists what was checked last and what was not.

## Other skills and commands

- A personal skill replaces a project skill with the same name. Do not use the `mallbyte-` prefix in `~/.claude/skills/`.
- Plugin skills run beside these as `/plugin:skill`. They can supply method, for example for test-first work or debugging. When one tells Claude to commit, create a worktree, spawn agents or run a whole suite, the authorization and isolation rules in AGENTS.md still apply.
- `/init`, `/doctor`, `/verify` and `/run-skill-generator` can write to `CLAUDE.md` or `.claude/skills/`. Those are changes to this repository and need a request.

## Maintain these skills

Follow [Add or update a skill](CODEX_SKILLS_GUIDE.md#add-or-update-a-skill). For the Claude files:

- Use `name` and `description` in the frontmatter. Put the main use first in the description, because the end is what gets cut.
- Write paths from the repository root in backticks. Where a section names a base directory, the shorter paths after it start there.
- Give verified facts, rules, failure patterns and validation commands. Leave general engineering advice out.
- When you change a rule, change the Codex skill with the same name too, then the Copilot skill the matrix names.
- Update the tables in [CLAUDE.md](../../CLAUDE.md) and in this guide when you add, rename or remove a skill.
