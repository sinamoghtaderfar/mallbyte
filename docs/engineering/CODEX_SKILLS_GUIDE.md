# Using Codex in Mallbyte

Open this checkout at the repository root or inside either application. Read [AGENTS.md](../../AGENTS.md) for shared boundaries. Pick a workflow by the outcome you need. The [evaluation matrix](CODEX_SKILLS_REPORT.md#evaluation-matrix) gives one task and its expected evidence for every skill.

## Start a task

In the Codex CLI or IDE, use `/skills` or the `$` picker. A direct mention such as `$mallbyte-api-engineering` makes the selection explicit. Without one, Codex may select a matching skill automatically. Describe the affected surface, intended behavior, scope and constraints. For example, try one of these prompts.

- `$mallbyte-code-review Review my unstaged seller-order changes. Read only. Trace the access checks and report any untested cases.`
- `$mallbyte-debugging Investigate a delayed report in this isolated test project. Do not retry jobs or send logs externally.`
- `$mallbyte-feature-development Plan a localized order field for customers. Show the API and UI acceptance tests. Do not edit files.`

A skill does not grant authorization. Keep a review or plan read-only even when a skill describes implementation. For a change that crosses boundaries, start with the primary outcome and add a specialist only for a material second question.

## Choose a workflow

| For this outcome | Start here | Use the adjacent workflow when |
| --- | --- | --- |
| Decide which module may own or import a capability | [architecture](../../.agents/skills/mallbyte-architecture/SKILL.md) | [feature-development](../../.agents/skills/mallbyte-feature-development/SKILL.md) coordinates an agreed change across API and UI. |
| Change a service, task, or signal | [backend](../../.agents/skills/mallbyte-backend/SKILL.md) | [api-engineering](../../.agents/skills/mallbyte-api-engineering/SKILL.md) owns observable contracts and client compatibility. |
| Prove persistence, migration or locking safety | [database](../../.agents/skills/mallbyte-database/SKILL.md) | [business-logic](../../.agents/skills/mallbyte-business-logic/SKILL.md) owns permitted commerce transitions and effects. |
| Check identities, delegated grants and protected data | [security](../../.agents/skills/mallbyte-security/SKILL.md) | [code-review](../../.agents/skills/mallbyte-code-review/SKILL.md) evaluates a bounded patch for regressions. |
| Implement client behavior, session or routing | [frontend](../../.agents/skills/mallbyte-frontend/SKILL.md) | [ui-ux](../../.agents/skills/mallbyte-ui-ux/SKILL.md) examines layout, themes, RTL and interaction. |
| Locate the first point of failure | [debugging](../../.agents/skills/mallbyte-debugging/SKILL.md) | [testing](../../.agents/skills/mallbyte-testing/SKILL.md) designs a reproducible check. [performance](../../.agents/skills/mallbyte-performance/SKILL.md) measures cost or growth. |
| Define report semantics or assess future integration | [business-intelligence](../../.agents/skills/mallbyte-business-intelligence/SKILL.md) | Use [business-logic](../../.agents/skills/mallbyte-business-logic/SKILL.md) for writes that create those facts. |
| Change runtime topology or CI wiring | [devops](../../.agents/skills/mallbyte-devops/SKILL.md) | [release-validation](../../.agents/skills/mallbyte-release-validation/SKILL.md) assesses one candidate without releasing it. |
| Maintain a guide, diagram, runbook or decision record | [documentation](../../.agents/skills/mallbyte-documentation/SKILL.md) | Ask [architecture](../../.agents/skills/mallbyte-architecture/SKILL.md) to decide an unresolved boundary first. |

## Validation environments

Examples in the skills use Bash, Python 3 as `python` and paths relative to the repository unless a directory is specified. Enter the indicated directory before each block. Choose checks for the changed behavior. A command in a skill is an example, never permission to run it against a shared system.

### Django and workers

Use a disposable copy with its own PostgreSQL 16, Redis 7, cache, Celery broker and result backend, media roots and test mail. No other worker should consume its queues. A separate Django test database alone leaves cache clears and task publication dangerous. Check the effective settings without printing credentials. Beware of `backend/.env` loading in [base settings](../../backend/config/settings/base.py).

Use the [Linux verification guide](../../docs/linux-verification.md) for isolation and [backend CI](../../.github/workflows/backend-ci.yml) for the actual Compose files and runner. A copy exported from a commit excludes uncommitted changes. Verify that the copy includes the intended patch. For a prepared virtual environment use [development requirements](../../backend/requirements/development.txt). For Compose run the Django commands inside the disposable web service. Some tests require real transactions. Process-local caches cannot demonstrate multi-worker behavior.

From `backend/` choose the relevant checks. For translations verify the server catalogs in addition to the frontend messages.

```sh
python manage.py check
python manage.py test config.tests.test_module_dependencies --noinput
python manage.py localization_catalogs --check
```

For migration and OpenAPI changes see the database and API skills. The [static quality workflow](../../.github/workflows/static-quality.yml) defines its Ruff scope. Use the affected paths when describing lint coverage. Keep service probes separate from unit tests. Worker and media probes can publish real jobs.

### Frontend and browser

[Frontend CI](../../.github/workflows/frontend-ci.yml) uses Node 22, the locked dependency tree and `NEXT_PUBLIC_API_BASE_URL` set to the browser API origin without an extra `/api`. In a prepared, isolated `frontend/` directory the verification order is as follows.

```sh
npm run test:run
npm run lint
npm run build
npm run typecheck
```

The build generates Next.js types. Builds, browser tests and some test runners write local output. Use a disposable copy for a protected checkout. Avoid sharing one Next.js output directory between a build and a running dev server.

For Chromium follow the [browser setup](../../frontend/docs/PLAYWRIGHT_E2E.md) and [browser CI](../../.github/workflows/browser-e2e.yml). The isolated `.playwright-runner` supplies Playwright and its module resolution. Keep it separate from application dependencies. With a prepared runner, choose an unused port so the [configuration](../../frontend/playwright.config.ts) cannot reuse another server. From `frontend/`, for example, list the matching tests before running a journey.

```sh
PLAYWRIGHT_PORT=3417 .playwright-runner/node_modules/.bin/playwright test e2e/i18n.spec.ts --list
```

In PowerShell set `$env:PLAYWRIGHT_PORT = '3417'` in a dedicated shell and use the runner's `playwright.cmd`. Listing a suite exercises discovery only. Mocked Chromium journeys exercise the UI against fixtures. Use a separately authorized isolated stack to verify a connected flow.

## Documentation baseline

Prefer the current checkout's implementation and maintained documents. This branch began at `a9bf7711`. The completed audit examined that implementation and was recorded separately at `de6bf757`. When the following documents are absent locally, these links identify the exact reviewed snapshot.

- [Current architecture](https://github.com/sinamoghtaderfar/mallbyte/blob/de6bf7573fb671aa632c3214c0766a145923d45c/docs/architecture/CURRENT.md) summarizes implemented behavior, boundaries and remaining debt.
- [Ports and environments](https://github.com/sinamoghtaderfar/mallbyte/blob/de6bf7573fb671aa632c3214c0766a145923d45c/docs/ports-and-environments.md) distinguishes host ports, internal listeners, redirects and public origins.
- [Documentation audit report](https://github.com/sinamoghtaderfar/mallbyte/blob/de6bf7573fb671aa632c3214c0766a145923d45c/DOCUMENTATION_AUDIT_REPORT.md) records verification and unresolved implementation findings.

If the commit is available locally, `git show de6bf757:docs/architecture/CURRENT.md` reads the snapshot without switching branches. Use newer local versions when present and recheck behavior against the target revision. Keep active domain facts in [architecture](../architecture/README.md), [backend topics](../../backend/docs), [frontend documentation](../../frontend/docs) and [localization conventions](../i18n/conventions.md). Link to them from agent instructions instead of maintaining parallel specifications.

## Discovery and maintenance

The [OpenAI skill guide](https://developers.openai.com/codex/skills/) describes repository discovery in `.agents/skills/` from the working directory up to the Git root. Each directory here has a `SKILL.md` with a matching name and description. Its `agents/openai.yaml` supplies the picker label, summary and a sample prompt. Automatic selection keeps the Codex default. Some CLI versions initially show the model only names and locations. Use an explicit selection when routing matters.

[OpenAI's instruction guide](https://developers.openai.com/codex/guides/agents-md/) describes the instruction chain from global guidance through the project root to the current directory. A same-directory `AGENTS.override.md` takes precedence. If guidance seems missing, check the working directory, trust and enabled skills, nested overrides, duplicate names and context limits. Restart the session if changes have not appeared. Do not automatically change trust or personal configuration.

When a workflow changes, update its trigger and example together, use `$skill-creator` to validate the folder and check the matching [report row](CODEX_SKILLS_REPORT.md#evaluation-matrix). In a fresh session check the picker from the root and a subdirectory. Try the explicit prompt and the same task without a skill mention. Record selection, actual steps and evidence separately. A natural-language routing miss calls for a clearer boundary or name. Never treat a successful load as proof of correct engineering behavior.
