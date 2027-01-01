# Mallbyte

@AGENTS.md

[AGENTS.md](AGENTS.md) is the shared engineering contract and loads through the line above: precedence, boundaries, the skill picker, authorization, worktrees, data protection, workflow and evidence. This file adds what is specific to Claude Code. GitHub Copilot can read it too and follows its own [instructions](.github/copilot-instructions.md) and skills instead.

## If the contract did not load

Claude Code can skip that import when a session starts below the repository root, for example in `backend/`. If the heading "Mallbyte engineering contract" is not in your context, read `AGENTS.md` at the repository root before any other step. These limits hold even before you have read it:

- Keep to the request. Commit, push, open or change a pull request, merge, deploy, delete data or rewrite history only when the owner asks for that action. Otherwise deliver a working-tree diff.
- Never write secrets, tokens, real credentials or personal data into code, tests, docs or logs. The repository is public.
- Do not change `business-intelligence/`, Power BI or ERP material unless the owner explicitly asks. Never touch another worktree.
- Run backend tests only on disposable services, never in a development Compose project. Never disable a security check to make something pass.
- Trust the code when a document disagrees with it. Report the checks you ran with their results, and list the ones you did not run.

## Skills

Claude Code discovers project skills in `.claude/skills/`. Load the matching skill with the Skill tool, or type `/mallbyte-<name>`, before you work in its area.

| Area | Skills |
| --- | --- |
| Design and delivery | `mallbyte-architecture`, `mallbyte-feature-development` |
| Commerce and reporting | `mallbyte-business-logic`, `mallbyte-business-intelligence` |
| Server | `mallbyte-backend`, `mallbyte-api-engineering`, `mallbyte-database`, `mallbyte-security` |
| Client | `mallbyte-frontend`, `mallbyte-ui-ux` |
| Quality | `mallbyte-testing`, `mallbyte-debugging`, `mallbyte-performance`, `mallbyte-code-review` |
| Operations and knowledge | `mallbyte-devops`, `mallbyte-release-validation`, `mallbyte-documentation` |

Codex has skills with the same names in `.agents/skills/`. They cover the same capabilities in Codex's own format, so use the Claude versions here. The [Claude skills guide](docs/engineering/CLAUDE_SKILLS_GUIDE.md) explains selection, maintenance and how to check what loaded.

## Claude Code specifics

- Personal, plugin and built-in skills can add method, such as test-first development or systematic debugging. Their instructions to commit, create a worktree, spawn agents or run a whole test suite still need the authorization and isolation in the contract.
- Do not add or change `.claude/settings.json`, hooks, permissions, MCP servers, plugins or user-level configuration without a separate request.
- Auto memory is personal working context. Record durable engineering facts in the canonical document, which the [documentation index](docs/README.md) names for each topic.
- When the owner asks for subagents, give each one its scope, its file ownership and the authorization limits that apply to you. Let them read this worktree. Give agents that write their own worktree.
