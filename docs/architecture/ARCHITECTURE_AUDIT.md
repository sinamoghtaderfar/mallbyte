# Architecture audit, Phase 3

> Historical measurements and commands from the original audit. Use [current architecture](CURRENT.md) for the merged behavior at `a9bf7711`.

| Item | Value |
| --- | --- |
| Baseline | `main` at `9f5f2cf91873a8a3434715ada3626c2968d1e7ec`, 2026-12-14 |
| Type | Read-only architecture analysis and documentation; no application code, schema, dependency or workflow changes |
| Not covered | Phase 4 security audit; `business-intelligence/`, Power BI and ERP material; production infrastructure outside the repository |

> **Historical record.** This report describes `main` at the Phase 3 baseline and is kept as audited. Since then ARCH-001 was reclassified as an intentionally deferred commercial requirement (not a defect), ARCH-012 was accepted as an architectural decision, and several findings were fixed in Phases 4 to 6. Current status: [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md#phase-6-status-and-open-items).

## Executive summary

Mallbyte is a well-engineered **modular monolith**: one Django project with 18 capability apps on one PostgreSQL database, Celery with a single advisory-locked Beat, and a separately built Next.js client released from the same commit. Its strongest qualities are data integrity and concurrency control (76 named constraints, row locks in a documented order, idempotent checkout and ledger postings, append-only stock and financial histories) and a large automated test suite. The modular monolith remains the right architecture; no evidence supports splitting it.

The audit confirmed 15 findings, ARCH-001 to ARCH-015: 1 Critical, 2 High, 6 Medium, 6 Low. ARCH-001 is a production-readiness limitation; the other 14 describe the code as it behaves today.

1. **ARCH-001 (Critical, P0; production-readiness limitation):** no real payment-provider integration exists yet, so with the shipped production configuration no payment can be captured. Clients can only create `mock` payments, production disables mock capture, and the signed capture bridge is off unless the settlement-ledger flag is on. This is not a defect in the current development environment, where the mock flow works as designed, and not a live incident because production has never been deployed; it blocks a production launch.
2. **ARCH-002 (High):** the verified capture path skips the payment-success audit event and the customer notification (reproduced).
3. **ARCH-003 (High):** deleting a category erases products and their stock movement ledger; deleting one with order history returns HTTP 500 (both reproduced).
4. **Structural debt (Medium):** business operations live in four different layers (ARCH-005), the 17 business apps form a single import cycle with the identity core depending on commerce (ARCH-006), state machines are implicit with unreachable states (ARCH-007), periodic-task registration is fragmented so analytics schedules never run by default (ARCH-008), error mapping is per call site (ARCH-015), and every Bearer request holds a transaction and a user-row lock for its whole duration (ARCH-004, undocumented).

The proposed target keeps the monolith and adds an application-service layer, a payment-gateway port, explicit transition tables, enforced dependency rules and a schedule registry, sequenced in [ARCHITECTURE_ROADMAP.md](ARCHITECTURE_ROADMAP.md). Phase A (payment path and history protection) should precede any production release.

## Method

1. Established the baseline with `git fetch origin main` and `git rev-parse origin/main`. The Phase 2 engineering skills are merged on `main` (PR #20, commit `1e3ded3`) and were read before the analysis: `mallbyte-architecture`, `-backend`, `-frontend`, `-database`, `-security`, `-code-review`, `-devops`, `-documentation`. Where a skill disagreed with code, the code was trusted and the mismatch recorded (ARCH-011).
2. Built one inventory, reused for every document:
   - Python AST walk of `backend/apps` (excluding tests and migrations) for module-level and function-local cross-app imports, Tarjan strongly connected components, fan-in and fan-out.
   - `django.setup()` model introspection for models, fields, foreign keys with `on_delete`, constraints and indexes.
   - `python manage.py spectacular --validate --fail-on-warn` for the API surface.
   - Targeted `grep` and file reads for transactions, locks, tasks, schedules, settings and status writers.
   - Frontend import scan of `frontend/src/features` and file counts.
3. Reproduced the three behavioural claims (ARCH-002, ARCH-003, ARCH-015) with a throwaway probe script against an isolated test database created by Django's test runner on a local PostgreSQL 16; the script is not part of the repository.
4. Wrote the documents, then validated them (below).

Commands to regenerate the main numbers, from the repository root:

```sh
git rev-parse origin/main
grep -rh "^\s*def test_" backend/apps backend/config --include=*.py | wc -l
find backend/apps -path '*/migrations/*.py' ! -name '__init__.py' | wc -l
grep -rn "transaction.atomic" backend/apps --include='*view*.py' | grep -v tests | wc -l
cd backend && python manage.py spectacular --validate --fail-on-warn --file /tmp/schema.yaml
```

The dependency script is in [DEPENDENCY_MAP.md](DEPENDENCY_MAP.md#regenerating-these-numbers).

## Strengths

| Strength | Evidence |
| --- | --- |
| Integrity enforced in PostgreSQL, not only in serializers | 76 named constraints, for example `stock_reserved_lte_quantity`, `unique_successful_payment_per_order`, `return_approved_lte_requested` ([DOMAIN_MODEL.md](DOMAIN_MODEL.md#aggregates-and-their-invariants)) |
| Concurrency control with a fixed lock order | `backend/apps/payments/models.py:172-175`, `backend/apps/returns/services.py:440-442` |
| Idempotency at every external boundary | Checkout key plus fingerprint; unique ledger `source_key`; refund and payout idempotency keys |
| Append-only histories | `StockMovement` refuses edits; order, fulfilment, payment, shipment and return histories |
| Safe asynchronous dispatch | `on_commit` publishes; durable rows retried by Beat (security notices, report jobs) |
| Operational singletons | Advisory-locked Beat and initialization |
| Fail-closed configuration | No local-memory cache outside DEBUG; production forces secure cookies and disables mock payments |
| Revocable stateless tokens | `auth_version` and MFA claim checked on every request |
| Test and contract discipline | 1,211 backend test functions, 125 frontend test files, Playwright suite, OpenAPI validated with `--fail-on-warn`, fail-closed CI gate |
| Coherent frontend structure | Thin routes, 31 feature modules, in-house design kit, four locales with RTL, session-generation guard on stores |

## Top findings

| ID | Severity | Priority | Title |
| --- | --- | --- | --- |
| ARCH-001 | Critical | P0 | No real payment-provider integration: production capture not yet possible (production-readiness limitation) |
| ARCH-002 | High | P1 | Verified capture skips the payment-success event and customer notification |
| ARCH-003 | High | P1 | Catalog hard deletes erase the inventory ledger; protected deletes return 500 |
| ARCH-005 | Medium | P2 | Business operations are spread across models, serializers, views and services |
| ARCH-006 | Medium | P2 | All business apps form one import cycle; the identity core depends on commerce |
| ARCH-007 | Medium | P2 | State machines are implicit, scattered and declare unreachable states |
| ARCH-008 | Medium | P2 | Periodic tasks are registered in five places; analytics schedules and report recovery are off by default |
| ARCH-015 | Medium | P2 | API error mapping is per call site with three body shapes and uncaught 500s |
| ARCH-004 | Medium | P2 | Every Bearer request runs in one transaction holding the caller's user-row lock |

Full register with evidence, root cause, impact, recommendation, complexity, dependencies and acceptance criteria: [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md). Potential risks (not defects), unverified assumptions and Phase 4 candidates are listed at its end.

## Documentation mismatches found

| Document | Statement | Code | Finding |
| --- | --- | --- | --- |
| `.claude/skills/mallbyte-database/SKILL.md:15`, `.claude/skills/mallbyte-security/SKILL.md:30` | Role and grant writes must invalidate the RBAC permission cache | No permission cache exists; permissions are read from the database on every check | ARCH-011 |
| `backend/README.md:171-205` | Project structure lists 15 apps | 18 installed apps plus `apps/common` | ARCH-011 |
| `.claude/skills/mallbyte-database/SKILL.md` | Never store the only copy of data in Redis | Pending email verification is stored only in Redis | ARCH-012 |
| `backend/.env.production.example`, `docs/deployment.md` | Production configuration template | Omits `SETTLEMENTS_LEDGER_ENABLED` and the bridge secrets that capture requires | ARCH-001 |

## Validation report

### Executed checks

| Check | Command or method | Result |
| --- | --- | --- |
| Baseline identity | `git rev-parse origin/main` after `git fetch origin main` | `9f5f2cf91873a8a3434715ada3626c2968d1e7ec` |
| Skills present on `main` | `ls .claude/skills` | 9 `mallbyte-*` skills present (merged in PR #20) |
| Django system check | `python manage.py check` (settings `config.settings.base`, DEBUG, local-memory cache) | No issues |
| Migrations in sync | `python manage.py makemigrations --check --dry-run` | No changes detected |
| OpenAPI contract | `python manage.py spectacular --validate --fail-on-warn` | Passed; 296 paths, 435 operations |
| Probe P1 (ARCH-002) | `Payment.mark_success` on a pending mock payment, isolated test DB | status `success`, order `paid`, 0 `payment_success` events, 0 `payment_successful` notifications |
| Probe P2 (ARCH-003, ARCH-015) | `DELETE /api/products/categories/{id}/` as superuser, product with an order item | HTTP 500 (`ProtectedError`) |
| Probe P3 (ARCH-003) | Same, product with one purchase `StockMovement` and no orders | HTTP 204; movements 1 → 0; product deleted |
| Release workflow run history | `gh api repos/sinamoghtaderfar/mallbyte/actions/workflows/deploy.yml/runs` | `total_count` 0 |
| Source references | Script parsing every backticked repository path and `path:line` in the package | All paths exist; every cited line number is within its file; key citations spot-checked by reading the cited lines |
| Relative links and anchors | Same script, all Markdown links in the package | No broken links or anchors |
| Mermaid syntax | `@mermaid-js/mermaid-cli` 12.2.0 rendering every file in `diagrams/` with Chromium | 31 of 31 rendered |
| Embedded diagram copies | Script comparing each embedded block with its source file | All in sync; every source embedded at least once |
| Finding IDs | Script comparing referenced `ARCH-nnn` IDs with register headings | All 15 referenced IDs defined |
| Secrets and personal data | Pattern scan (passwords, keys, tokens, private keys, e-mail addresses) over the package | No matches except one false positive (an anchor containing `sk-processing`) |
| Whitespace | `git diff --check` on the package | Clean |
| Diagram accuracy | Each diagram re-read against the cited code during writing; state diagrams list only transitions with a code writer | Done manually; see limitations |

### Checks not executed

| Check | Reason |
| --- | --- |
| Backend and frontend test suites | Documentation-only change; no code changed. Last results are in CI |
| Load, latency or failover measurements | Out of scope; no performance claims are made |
| Production or staging deployment checks | No environment exists; `.github/workflows/deploy.yml` has never run |
| Docker Compose stack | Not needed for static analysis |
| Rendering on GitHub | Mermaid validated with the CLI only; GitHub's renderer version may differ |
| Review by a second person | Requested from the owner |

### Limitations

- Diagram-to-code accuracy was checked by reading, not by automated tracing; simplifications are stated in each diagram's comment header.
- Import measurements count import statements, not runtime calls; reflection or string-based references (Celery task names, Django app labels) are not included.
- Counts are valid for the baseline commit only.
