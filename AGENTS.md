# Mallbyte engineering instructions

Mallbyte is a personal computer science, software engineering and information systems laboratory built as a multi-seller marketplace. Preserve its modular monolith and the smallest change that satisfies the request.

## Orient before editing

- Check `git status --short --branch` and the requested base. Keep existing work intact. For read-only tasks, inspect without editing or running checks that write into the checkout.
- Start with the [repository guide](README.md) and [architecture index](docs/architecture/README.md). Check source, settings, tests and workflows at the requested revision. Flag conflicting prose. Separate shipped behavior, historical observations, accepted debt and proposals.
- `backend/apps/` owns Django 5.2 and DRF domains. `backend/config/` owns wiring and [module dependencies](backend/config/module_layers.py). PostgreSQL is authoritative. Redis supports caching and Celery. Run one Beat dispatcher per database.
- `frontend/` uses Next.js 16 App Router, React 19, TypeScript, next-intl, Tailwind 4, Axios and Zustand. [Root Compose](compose.yaml) connects both applications. [Business intelligence](business-intelligence/README.md) is a planning area. Live reports belong to Django analytics.

## Boundaries

- Check server permissions, queryset scope, related IDs and object ownership for every entry point. Preserve OTP, privileged MFA, session revocation and live RBAC checks. Client guards only guide navigation. Keep tokens, personal data and private files out of logs, fixtures and prompts.
- Use existing domain workflows. Validate against locked current rows, keep lock order consistent and define rollback, retry and post-commit effects. Preserve mock payment guards. Never treat a signed event as moving funds.
- Enforce shared invariants with database constraints where appropriate. Review migration plans, compatibility with old writers and recovery. Keep applied migrations intact. Rehearse on disposable data.
- Prefer shared UI, semantic tokens and accessible controls. Follow [localization conventions](docs/i18n/conventions.md) across English, German, Persian (RTL) and Turkish. Preserve locale routes, identifiers and session state.
- Respect the requested scope. Obtain specific authorization before touching BI material, changing dependencies, operating shared infrastructure, sending data externally, deleting data or changing repository settings. Never expose secrets or bypass a safety check.

## Select the workflow

Use the narrowest applicable repository skill. The names below take the `mallbyte-` prefix. See the [picker and command prerequisites](docs/engineering/CODEX_SKILLS_GUIDE.md).

- Choose `architecture` for ownership, `feature-development` for a cross-stack story, `business-logic` for commerce invariants or `business-intelligence` for reporting.
- Choose `backend` for Django internals, `api-engineering` for contracts, `database` for persistence or `security` for access decisions.
- Choose `frontend` for routing and state or `ui-ux` for presentation and interaction.
- Choose `testing` for regression coverage, `debugging` for a failing path or `performance` for measured cost.
- Choose `devops` for platform configuration, `release-validation` for readiness, `code-review` for a diff or `documentation` for maintained references.

## Verify and hand off

- Cover the change and a failure case. Run focused tests before wider checks. Use disposable, isolated PostgreSQL, cache, broker, results, storage and mail for backend tests. Tests can clear caches and dispatch work. Never use development or shared workers.
- From `backend/`, run relevant Django tests and `python manage.py check`. Check migration drift for model changes. From `frontend/`, use `npm run test:run`, lint, build and typecheck as applicable. Verify changed journeys in a browser. Report exact checks, skips and remaining uncertainty.
- Maintain affected canonical docs and diagrams with behavior changes. Review new files explicitly and run `git diff --check`. The [PR gate](docs/ci-gate.md) also covers docs. Never infer CI success from local checks.
- Use `fix/`, `feat/`, `docs/` or `refactor/` for requested branches. Keep handoffs technical. Leave changes unstaged unless directed. Branch creation, commits, pushes, PRs, history changes, merges, publication and deployment each require explicit authorization.
