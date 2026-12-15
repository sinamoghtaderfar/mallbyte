# Copilot engineering skills

This repository uses GitHub Copilot repository instructions plus task-specific Agent Skills. The always-on file is `.github/copilot-instructions.md`; focused workflows are discovered from `.github/skills/<skill-name>/SKILL.md`.

## Skill inventory

| Skill | Activate for |
| --- | --- |
| [Architecture boundaries](../../.github/skills/architecture-boundaries/SKILL.md) | Module placement, system shape, request/task flow and architectural impact |
| [Backend and API](../../.github/skills/api-backend/SKILL.md) | Django/DRF endpoints, services, API contracts and backend translations |
| [Frontend experience](../../.github/skills/frontend-experience/SKILL.md) | Next.js routes, features, UI, accessibility, RTL and localization |
| [Database and cache integrity](../../.github/skills/data-integrity/SKILL.md) | Models, migrations, constraints, queries, concurrency, stock/money and Redis |
| [Security and authorization](../../.github/skills/security-authorization/SKILL.md) | OTP/MFA/JWT, RBAC, permissions, private data and security settings |
| [Testing and debugging](../../.github/skills/testing-debugging/SKILL.md) | Regression tests, CI/debugging, isolation and validation selection |
| [Delivery and operations](../../.github/skills/delivery-operations/SKILL.md) | Compose, Docker, workflows, release, recovery and operational changes |
| [Code review and performance](../../.github/skills/code-review-performance/SKILL.md) | Diff review, regression risk, query/runtime performance analysis |
| [Business logic and feature workflows](../../.github/skills/feature-workflows/SKILL.md) | End-to-end user journeys, stateful business processes and cross-layer features |
| [Documentation](../../.github/skills/documentation/SKILL.md) | READMEs, guides, architecture, runbooks and validation records |
| [Business intelligence](../../.github/skills/business-intelligence/SKILL.md) | Existing Django analytics or explicitly requested BI plans/integrations |

Descriptions provide activation cues; request the relevant capability naturally, for example:

- “Add a paginated endpoint for seller returns and keep the OpenAPI contract current.”
- “Review this diff for authorization and query regressions.”
- “Trace where this order workflow belongs and define the denied/concurrent paths.”
- “Document this release procedure without claiming that it has been run.”
- “Explain which reporting features are implemented and which Power BI work is still planned.”

Skills are intentionally named differently from the existing `.claude/skills/mallbyte-*` identifiers. The Claude files remain unchanged and retain their detailed domain guidance. No `.agents/skills` or Codex-specific skill directory was present when this Copilot set was prepared. Copilot Skills share the open Agent Skills format; do not assume every client supports every discovery path.

## Design and maintenance

Repository-wide instructions contain only stable rules needed on most tasks. Skills hold conditional workflows and reference the authoritative project docs instead of copying entire topic guides. Keep activation descriptions specific and non-overlapping; update relevant skill references when source documentation moves. Do not turn audit findings or dated command results into timeless instructions.

Current project boundaries worth preserving:

- The backend is the source of truth for authorization and business state; the frontend is a localized presentation/client.
- The architecture is a modular monolith. Payments intentionally use a mock gateway; no real payment provider is integrated.
- Locales are `en`, `fa`, `de`, `tr`. Keep all message catalogs synchronized.
- Django analytics are implemented. The `business-intelligence/` Power BI/ERP/n8n material is a planning scaffold, not delivered integration.
- Backend tests require isolated database/cache/broker/result services; follow `docs/linux-verification.md`.

## Validation

This set was checked against GitHub’s current documentation for [repository custom instructions](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions) and [Agent Skills](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills). Copilot’s documented skill file convention is a lowercase hyphenated skill directory with `SKILL.md` and YAML frontmatter containing unique `name` and `description`.

Validate files and links from the repository root:

```sh
git diff --check
```

For every Markdown link in this guide and the skills, resolve the relative target from the containing file. Check frontmatter YAML syntax and uniqueness of skill names against directory names. Where the active Copilot surface exposes skill discovery, confirm that a skill appears and its description activates for a matching request; otherwise document that activation could not be exercised in-session. Do not run application-wide regression suites for documentation-only changes.
