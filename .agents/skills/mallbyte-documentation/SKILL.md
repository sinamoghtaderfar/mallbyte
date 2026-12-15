---
name: mallbyte-documentation
description: "Update Mallbyte guides, README files, diagrams, ADRs or runbooks after a change. Use architecture when the main output is a design decision."
---

# Mallbyte Engineering Documentation

Identify the reader, source revision and changed claim. Use the [completed documentation baseline](../../../docs/engineering/CODEX_SKILLS_GUIDE.md#documentation-baseline) to focus on affected instructions. Avoid restarting a project-wide audit.

1. Find the canonical owner via the [root guide](../../../README.md), [backend topics](../../../backend/docs), [frontend guides](../../../frontend/docs) or [architecture index](../../../docs/architecture/README.md). Check source, default settings, overrides, tests and actual workflow commands at the same revision.
2. Distinguish current behavior, a dated measurement, an accepted limitation and a proposal. Keep dated audits reproducible. Cross-reference the [findings register](../../../docs/architecture/FINDINGS_REGISTER.md) without declaring closure from prose. A proposed ADR may already have a partial implementation.
3. Edit the smallest maintained source and update affected links, examples and [Mermaid diagrams](../../../docs/architecture/diagrams/README.md). Use relative links, escape bracketed routes and keep examples synthetic. Link both assistants to common domain documentation where authorized. Keep tool-specific formats separate.
4. Name the shell, directory, required environment, expected effect and safety conditions for commands. Check routes against URL includes and redirects, ports against the actual Compose variant, and commands against manifests. Never execute a destructive example to validate prose.

## Evidence

From the repository root inspect relevant changes. Include new files manually.

```sh
git status --short --branch
git diff --check
git diff --cached --check
git ls-files -- docs backend/docs frontend/docs
```

Resolve changed paths and anchors with exact case. Check diagram syntax with the available renderer or state it was not rendered. Report updated claims and supporting files, checks run, revision discrepancies and unresolved implementation findings separately.
