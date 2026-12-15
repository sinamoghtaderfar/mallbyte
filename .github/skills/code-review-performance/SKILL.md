---
name: code-review-performance
description: Reviews Mallbyte diffs and investigates performance regressions. Use when asked to review a patch/PR, assess regression risk, trace a reported slowdown or measure query/runtime impact.
---

# Code review and performance

Review only the changed scope against the stated intent. Do not turn a focused review into a repository-wide audit.

## Review workflow

1. Read the complete diff, classify changes and state the intended behavior.
2. Trace changed paths through callers, persistence, API contracts and tests. Check authorization, concurrency, error/empty states, compatibility and translated routes.
3. Report only actionable findings with file/line evidence, trigger, impact and correction. Separate confirmed behavior from assumptions and unexecuted checks.
4. For performance claims, identify the measured hot path and representative data. Check query count/N+1, pagination, indexes, aggregations and serialization; do not claim improvement based on code shape alone.
5. Run relevant tests and linters. Do not post GitHub comments unless asked.

## References and checks

Use `.github/skills/security-authorization/SKILL.md`, `.github/skills/data-integrity/SKILL.md`, and `.github/skills/testing-debugging/SKILL.md` as relevant. Review `docs/architecture/FINDINGS_REGISTER.md` and `backend/config/tests/test_module_dependencies.py` for known boundaries.

Run `git diff --check`, focused tests, `npm run lint`/`npm run typecheck` for frontend, and `ruff check` for backend code as applicable. Report commands and actual outcomes.
