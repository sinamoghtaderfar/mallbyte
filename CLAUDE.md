# Mallbyte

Multi-seller marketplace monorepo: Next.js frontend in `frontend/`, Django REST API in `backend/`, local stack in `compose.yaml`. Domain guidance is in `.claude/skills/`.

## Global rules

- Derive behavior from source, configuration and tests. When documentation and code disagree, trust the code and report the mismatch.
- Never write secrets, tokens, real credentials or personal data into code, tests, docs or logs.
- Do not modify `business-intelligence/`, Power BI or ERP material unless the owner explicitly asks.
- Do not commit, push, open pull requests, merge, deploy or rewrite Git history unless the owner explicitly asks. Deliver changes as a working-tree diff or a plain patch.
- Commit messages and PR descriptions are strictly technical. Omit optional promotional footers and session links; keep accurate authorship and any attribution, disclosure or sign-off the repository or owner requires. Branch prefixes: `fix/`, `feat/`, `docs/`, `refactor/`.
- Keep changes scoped to the request. Report the checks you actually ran with their results, separately from checks you did not run.

## Implementation references

Use [current architecture](docs/architecture/CURRENT.md) for merged decisions and remaining work, [ports and environments](docs/ports-and-environments.md) for local and remote origins, and [the documentation audit](DOCUMENTATION_AUDIT_REPORT.md) for dated validation. Treat screenshots and measurements as evidence from their recorded revision.
