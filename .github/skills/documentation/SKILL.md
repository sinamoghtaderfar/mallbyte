---
name: documentation
description: Writes and maintains Mallbyte project documentation. Use when editing READMEs, architecture records, guides, runbooks, API guidance or validation reports.
---

# Documentation

Classify documentation as active behavior, operator procedure or historical evidence before editing. Trust current source/configuration/tests over stale prose; preserve historical findings and label new evidence with its revision and actual validation.

## Workflow

1. Update the existing topic home rather than duplicating content. Prefer a concise link to authoritative implementation or runbook.
2. Verify each command, path, setting, port, endpoint, version, relative link and anchor against this checkout.
3. Mark destructive steps and prerequisites. Never write credential values or personal data.
4. Distinguish implemented features from plans, mock flows from real providers, and static checks from runtime/deployment evidence.
5. Keep prose direct, headings sentence case, commands copy-pasteable, and validation claims precise.

## References

`README.md`, `docs/architecture/CURRENT.md`, `docs/architecture/README.md`, `docs/i18n/README.md`, `docs/ci-gate.md`, `docs/deployment.md`, `docs/linux-verification.md`, `backend/docs/STAGING_AND_RECOVERY.md`, and `DOCUMENTATION_AUDIT_REPORT.md`.

## Validation

Run `git diff --check`. Resolve relative Markdown links in the context of each file. Validate documented commands from their stated working directory when safe; mark commands not executed as unverified. Do not run destructive operator procedures for documentation validation.
