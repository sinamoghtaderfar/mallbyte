# Copilot instructions

Mallbyte is a multi-seller marketplace laboratory built as a modular monolith: Next.js 16 and React 19 in `frontend/`, Django 5.2 and DRF in `backend/`, PostgreSQL, Redis and Celery. [AGENTS.md](../AGENTS.md) is the full engineering contract. Some Copilot surfaces load only this file, so it repeats the rules every task needs. If the two differ, follow AGENTS.md.

- **Evidence.** Begin with `README.md` and `docs/architecture/CURRENT.md`. `docs/README.md` lists every guide, and `docs/PROJECT_STATUS.md` says what is merged, pending or blocked. Trust current source, settings and tests over prose and report mismatches. Describe only what is on `origin/main` as implemented. Open pull requests are proposals. Power BI, ERP, n8n and a real payment gateway are plans.
- **Boundaries.** Keep changes inside the owning Django app or frontend feature. Do not add services, queues or dependencies incidentally. An API change updates its schema annotations, contract tests and frontend callers together.
- **Access.** Django is authoritative for permissions, business state and API contracts. Preserve OTP hashing, MFA, session revocation, RBAC, throttles and object ownership checks. The repository is public: never add secrets, tokens or personal data to source, tests, docs or logs.
- **Money and data.** Use `Decimal`, keep currencies apart, and preserve transactions, row locks, constraints and mock payment guards. Take business policy from code, and ask when it is not defined. Never infer, backfill or rewrite financial history.
- **Interface.** Use the Ink & Ember kit in `frontend/src/components/ui/`. Add every translation to `en`, `de`, `tr` and `fa` (RTL).
- **Tests.** Backend tests can clear Redis and enqueue Celery work. Run them only against disposable databases, cache, broker and result storage, following `docs/linux-verification.md`. Do not raise timeouts, skip tests or relax a security check to get green.
- **Authorization.** Keep to the requested scope. Do not edit `business-intelligence/`, change dependencies, delete data, commit, push, merge, deploy or rewrite history unless the owner explicitly authorizes that action. Never touch another worktree.
- **Handoff.** Report the checks you ran with their results, and list the checks you did not run.

## Skills

Load the matching skill from `.github/skills/`:

| Task | Skill |
| --- | --- |
| Module placement, dependencies, ADRs | `architecture-boundaries` |
| Django services, tasks and API contracts | `api-backend` |
| Commerce rules, money and end-to-end features | `feature-workflows` |
| Models, migrations, locks, queries and cache | `data-integrity` |
| Identity, permissions, uploads, private data and dependency security | `security-authorization` |
| Next.js, UI, accessibility and localization | `frontend-experience` |
| Tests, failures and flaky checks | `testing-debugging` |
| Diff review and performance | `code-review-performance` |
| Compose, CI, release readiness and recovery | `delivery-operations` |
| Analytics, metrics and BI plans | `business-intelligence` |
| Guides, ADRs and runbooks | `documentation` |

Copilot also discovers the `mallbyte-*` skills in `.agents/skills/` and `.claude/skills/`, which are written for Codex and Claude. Prefer the `.github/skills/` entry and load one skill per capability. The [Copilot skills guide](../docs/engineering/COPILOT_SKILLS_GUIDE.md) has the details.
