---
name: mallbyte-documentation
description: "Use when updating Mallbyte guides, README files, diagrams, ADRs, runbooks or agent skills after a change, or when prose and code disagree. Use architecture when the main output is a design decision."
---

# Mallbyte Engineering Documentation

Identify the reader, source revision and changed claim. Use the [completed documentation baseline](../../../docs/engineering/CODEX_SKILLS_GUIDE.md#documentation-baseline) to focus on affected instructions. Avoid restarting a project-wide audit.

1. Find the canonical owner via the [documentation index](../../../docs/README.md), the [root guide](../../../README.md), [backend topics](../../../backend/docs), [frontend guides](../../../frontend/docs) or [architecture index](../../../docs/architecture/README.md). Business rules belong to the [domain model](../../../docs/architecture/DOMAIN_MODEL.md) and the backend topic records. Each topic has one home. Link to it instead of copying its rules. Check source, default settings, overrides, tests and actual workflow commands at the same revision.
2. Distinguish current behavior, a dated measurement, an accepted limitation, an open pull request and a plan. Keep dated audits reproducible: never change their findings, dates or results, and add a dated note when facts move. Cross-reference the [findings register](../../../docs/architecture/FINDINGS_REGISTER.md) without declaring closure from prose. A proposed ADR may already have a partial implementation.
3. Edit the smallest maintained source and update affected links, examples and [Mermaid diagrams](../../../docs/architecture/diagrams/README.md). Use relative links, escape bracketed routes and keep examples synthetic. For a skill, follow [Add or update a skill](../../../docs/engineering/CODEX_SKILLS_GUIDE.md#add-or-update-a-skill) and keep each agent's native format.
4. Name the shell, directory, required environment, expected effect and safety conditions for commands. Check routes against URL includes and redirects, ports against the actual Compose variant, and commands against manifests. Never execute a destructive example to validate prose.
5. Marketplace requirements are in [docs/product](../../../docs/product/PRD.md), the technical requirements and the data dictionary in [docs/architecture](../../../docs/architecture/TRD.md). Documents with the same names in the [BI area](../../../business-intelligence/README.md) cover BI only, and changing them needs an explicit request. There is no product changelog. After a merge the [project status](../../../docs/PROJECT_STATUS.md), the [pull request register](../../../docs/PR_INTEGRATION_REGISTER.md) and the [roadmap](../../../docs/ROADMAP.md) change together.

## Evidence

From the repository root inspect relevant changes. Include new files manually.

```sh
git status --short --branch
git diff --check
git diff --cached --check
git ls-files -- docs backend/docs frontend/docs
```

Resolve changed paths and anchors with exact case. Check diagram syntax with the available renderer or state it was not rendered. Report updated claims and supporting files, checks run, revision discrepancies and unresolved implementation findings separately.
