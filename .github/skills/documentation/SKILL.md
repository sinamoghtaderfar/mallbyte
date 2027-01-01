---
name: documentation
description: Writes and maintains Mallbyte project documentation. Use when editing READMEs, architecture records, ADRs, diagrams, guides, runbooks, API guidance, agent skills or validation reports, or when prose and code disagree.
---

# Documentation

Classify documentation as active behavior, operator procedure or historical evidence before editing. Trust current source/configuration/tests over stale prose; preserve historical findings and label new evidence with its revision and actual validation.

## Workflow

1. Update the existing topic home rather than duplicating content. Prefer a concise link to authoritative implementation or runbook.
2. Verify each command, path, setting, port, endpoint, version, relative link and anchor against this checkout.
3. Never change the findings, dates or results of an audit, report or evidence folder. Add a dated note when facts move.
4. Mark destructive steps and prerequisites. Never write credential values or personal data.
5. Distinguish implemented features from open pull requests and plans, mock flows from real providers, and static checks from runtime/deployment evidence. Name the revision behind a status claim.
6. For a skill, follow "Add or update a skill" in `docs/engineering/CODEX_SKILLS_GUIDE.md` and keep each agent's native format.
7. Keep prose direct, headings sentence case, commands copy-pasteable, and validation claims precise.

`docs/README.md` lists every document. Marketplace requirements are in `docs/product/`, technical requirements and the data dictionary in `docs/architecture/`. Files with similar names under `business-intelligence/` cover BI only and need an explicit request to change. There is no product changelog. After a merge, change `docs/PROJECT_STATUS.md`, `docs/PR_INTEGRATION_REGISTER.md` and `docs/ROADMAP.md` together.

## References

`README.md`, `docs/README.md`, `docs/architecture/CURRENT.md`, `docs/architecture/README.md`, `docs/architecture/DOMAIN_MODEL.md` (business rules), `docs/i18n/README.md`, `docs/ci-gate.md`, `docs/deployment.md`, `docs/linux-verification.md`, `backend/docs/STAGING_AND_RECOVERY.md`, and `DOCUMENTATION_AUDIT_REPORT.md`.

## Validation

Run `git diff --check`. Resolve relative Markdown links in the context of each file. Validate documented commands from their stated working directory when safe; mark commands not executed as unverified. Do not run destructive operator procedures for documentation validation.
