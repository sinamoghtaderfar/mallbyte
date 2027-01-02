# Documentation audit report

15 December 2026 · [Individual review checklist](DOCUMENTATION_REVIEW_CHECKLIST.md) · [Exact changed paths and line counts](DOCUMENTATION_CHANGELOG.md)

**Later work.** This report stays as written. The synchronization of 1 January 2027 covers `main` at [`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13) and all open pull requests: [report](docs/DOCUMENTATION_SYNC_REPORT.md) · [inventory](docs/DOCUMENTATION_INVENTORY.md).

## Result

The documentation is synchronized with the merged implementation at `a9bf7711bdd7271a7535c5bf98b63fb864963ff3`. The [implementation guide](docs/architecture/CURRENT.md) records current behavior, partial remediation and operational limits. The [environment guide](docs/ports-and-environments.md) distinguishes host ports, internal listeners, redirect origins and bindings. No documentation entry is pending. The implementation findings below remain open. A dated [follow-up](#follow-up-remediation-of-r1r6-15-december-2026) records their later disposition.

Before editing, GitHub main, local main, origin/main and the existing branch `docs/comprehensive-documentation-audit` agreed on that commit. The tree was clean. Two file hash snapshots were stable. The process and lock checks found no competing writer attached to this checkout. These are point-in-time observations.

| First-parent merge | Scope confirmed in source |
| --- | --- |
| [#26](https://github.com/sinamoghtaderfar/mallbyte/pull/26) · `0373e5b3` | Final security and architecture remediation, including OTP migration, host checks, egress filtering, application services, guard selection, task registry and translated errors |
| [#27](https://github.com/sinamoghtaderfar/mallbyte/pull/27) · `f63c3c5b` | Deployment redirects, numeric product QR links and portable checksum generation |
| [#28](https://github.com/sinamoghtaderfar/mallbyte/pull/28) · `a9bf7711` | Localized verification mail, route, client states and regression coverage |

The committed comparison from `454734c5` to HEAD spans 83 paths, 3,915 insertions and 1,922 deletions. The previous working-tree checkpoint was a different inventory. Its 1,633 files, 109 Markdown files, 568 sections, 31 Mermaid sources, 106 images, 260 standalone artifacts and 838 review entries were reused. The refresh compared file hashes, re-indexed changed sources and reconciled three superseded module paths. This preserves the earlier work without treating it as a clean Git baseline.

## Scope and counts

| Scope | At HEAD | Updated | Reviewed unchanged | Created | After edits |
| --- | ---: | ---: | ---: | ---: | ---: |
| Standalone documentation and evidence | 260 | 118 | 142 | 5 | 265 |
| Embedded notes, catalogs and supporting files | 595 | 10 | 585 | 0 | 595 |
| **Individual review entries** | **855** | **128** | **727** | **5** | **860** |

All 260 standalone inputs and all 595 embedded or supporting entries were reviewed at the stated level. The five new documents were included in final checks. The tree started with 1,657 tracked files and 569 Markdown headings outside fences. It now includes 114 Markdown documents with 615 headings, 31 architecture sources, 106 screenshots and 14 other standalone inputs. The separate checklist appendix accounts for 18 refreshed implementation inputs without counting them again as documentation. Generated build products, installed packages, ignored working material and pure implementation files without narrative content are outside the artifact count. Generated Django version headers alone do not constitute behavioral documentation.

**Working-tree summary.** Git reports 128 tracked files changed, 687 insertions and 440 deletions. These comprise 94 Markdown, 24 Mermaid and 10 Python files. The Python changes are limited to comments and docstrings. Five new untracked Markdown files bring the total to 133 paths. The [changelog](DOCUMENTATION_CHANGELOG.md) enumerates each path. The new documents are this report, the checklist, the changelog, [current architecture](docs/architecture/CURRENT.md) and [ports and environments](docs/ports-and-environments.md).

## Checkpoint findings

The 26 documentation findings were corrected or clarified. The four implementation findings were resolved by the merged changes. These identifiers are local to the documentation checkpoint. The architecture register uses separate ARCH identifiers. Selected evidence is linked below.

| ID | Verified disposition | Evidence |
| --- | --- | --- |
| D01 | Ordinary logins return session data and access. Privileged users get an MFA challenge first. The refresh credential travels in an HttpOnly cookie. | [views.py](backend/apps/accounts/views.py) · [cookies.py](backend/apps/accounts/cookies.py) |
| D02 | Base and root Compose expiry is 120 seconds. Backend-only Docker sets 300. Base and production throttle defaults differ. | [base.py](backend/config/settings/base.py) · [compose.yaml](compose.yaml) |
| D03 | Public liveness is separate from the permission-gated snapshot and its possible 503 or stale state. Addresses are under auth. | [views.py](backend/config/views.py) · [permissions.py](backend/apps/observability/permissions.py) |
| D04 | Require disposable database, cache, broker and result storage for tests. Warn before volume deletion and identify committed-only archives. | [Makefile](backend/Makefile) · [linux-verification.md](docs/linux-verification.md) |
| D05 | Localized auth and CMS content get direct checks. Verify legacy redirect behavior separately from the release runner’s final status. | [proxy.ts](frontend/src/proxy.ts) · [deploy.yml](.github/workflows/deploy.yml) |
| I01 | Merged in #27. The release probe follows English auth redirects, checks a relative English Location and requires final 200. No deployment run inferred. | [deploy.yml](.github/workflows/deploy.yml) · [test_deployment_and_backup_portability.py](scripts/test_deployment_and_backup_portability.py) |
| I02 | Merged in #28. The localized verification page posts the token as the signed-in user and handles missing, rejected and retryable states. | [views.py](backend/apps/accounts/views.py) · [page.tsx](frontend/src/app/%5Blocale%5D/verify-email/page.tsx) · [email-verification.tsx](frontend/src/features/auth/components/email-verification.tsx) · [test_email_verification_flow.py](backend/apps/accounts/tests/test_email_verification_flow.py) |
| I03 | Merged in #27. New product QR URLs carry the numeric ID. Slugs still name files. Existing images are outside the missing-only backfill. | [utils.py](backend/apps/products/utils.py) · [test_qr_routing.py](backend/apps/products/tests/test_qr_routing.py) |
| D06 | Separate the public API build setting, internal fetch override, backend link origin and SEO site origin. Remote operators must set FRONTEND_URL. | [compose.remote.yaml](deploy/compose.remote.yaml) · [seo.ts](frontend/src/i18n/seo.ts) |
| D07 | Separate explicit host mappings, container listeners and possible Next.js retries. The earlier 3001 observation remains unexplained. | [compose.yaml](compose.yaml) · [.env.example](frontend/.env.example) |
| D08 | Select or build the release before remote initialization and start web, worker, one Beat, gateway and a separate frontend. | [compose.production.yaml](backend/compose.production.yaml) · [initialize_platform.py](backend/apps/observability/management/commands/initialize_platform.py) |
| D09 | Pair a relocated dump with its trusted sidecar. Verify host identity independently, then test MFA decryption and fresh OTP issuance separately. | [postgres-backup.sh](backend/ops/postgres-backup.sh) · [0026_otp_code_hash.py](backend/apps/accounts/migrations/0026_otp_code_hash.py) |
| I04 | Merged in #27. New manifests use a basename when sha256sum exists. The restore check remains conditional on a sidecar. | [postgres-backup.sh](backend/ops/postgres-backup.sh) · [test_deployment_and_backup_portability.py](scripts/test_deployment_and_backup_portability.py) |
| D10 | Use project or environment unit suffixes. Distinguish preview, approval revalidation, host validation and actual service health. | [install_timer.py](backend/deploy/observability_ops/install_timer.py) · [mallbyte-server.py](scripts/mallbyte-server.py) |
| D11 | Separate mock tests from billable consented calls. A title alone fails the evidence threshold. Document best-effort filtering and provider-specific storage flags. | [workflow_views.py](backend/apps/observability/workflow_views.py) · [sanitization.py](backend/apps/observability/sanitization.py) |
| D12 | Initialization installs the analytics dispatcher. Preserve observability settings, apply media policy and distinguish optional finance schedules from Beat settings. | [initialize_platform.py](backend/apps/observability/management/commands/initialize_platform.py) · [schedules.py](backend/apps/observability/schedules.py) |
| D13 | English locale names, translated controls, compact header and menu placement, Persian typography and best-effort account synchronization are documented. | [language-selector.tsx](frontend/src/features/language/language-selector.tsx) · [appearance-selector.tsx](frontend/src/features/appearance/appearance-selector.tsx) |
| D14 | Treat the old rollback as historical. Review downstream inventory protection, OTP retirement and serialized language choices. | [languages.py](backend/apps/localization/languages.py) · [0006_protect_product_history.py](backend/apps/inventory/migrations/0006_protect_product_history.py) |
| D15 | Correct localized route layout, isolated browser runner, opt-in live prerequisites, temporary CI fixtures and historical test scope. | [package.json](frontend/package.json) · [pr-ci-gate.yml](.github/workflows/pr-ci-gate.yml) |
| D16 | Correct ten optional parent markers, two product history deletion rules and three workflow-only child minima. Check movement directions. | [0006_protect_product_history.py](backend/apps/inventory/migrations/0006_protect_product_history.py) · [models.py](backend/apps/inventory/models.py) |
| D17 | Payment success event and notification belong to the shared transition. Distinguish settlement precision from whole-IRR ordering. | [models.py](backend/apps/payments/models.py) · [production.py](backend/config/settings/production.py) |
| D18 | Reconcile accepted ADR-0003, safe-method shared locks, write locks, SMTP exceptions, reauthentication and rollback. | [mfa_authentication.py](backend/apps/accounts/mfa_authentication.py) · [views.py](backend/apps/accounts/views.py) · [0003-request-scoped-transaction.md](docs/architecture/adr/0003-request-scoped-transaction.md) |
| D19 | Record keyed digests, effective key and rollback behavior, approval checks, redaction limits and verified remediation scope. | [otp_security.py](backend/apps/accounts/otp_security.py) · [0026_otp_code_hash.py](backend/apps/accounts/migrations/0026_otp_code_hash.py) |
| D20 | Include server-rendered CMS bodies alongside metadata and distinguish authenticated client workspaces. | [page.tsx](frontend/src/app/%5Blocale%5D/pages/%5Bslug%5D/page.tsx) · [monorepo-ci.yml](.github/workflows/monorepo-ci.yml) |
| D21 | Replace invalid shell placeholders and correct order, warehouse and legacy permission-key documentation. | [utils.py](backend/apps/rbac/utils.py) · [serializers.py](backend/apps/orders/serializers.py) |
| D22 | Remove personal checkout paths from seeding and incident procedures. | [seed_marketplace_demo.py](backend/apps/analytics/management/commands/seed_marketplace_demo.py) · [compose.dev.yaml](backend/compose.dev.yaml) |
| D23 | Separate authentication and observability proxy settings. Cross-reference the gateway and private media boundary. | [client_ip.py](backend/apps/accounts/client_ip.py) · [mallbyte-api.conf](backend/deploy/nginx/mallbyte-api.conf) |
| D24 | Separate historical package and benchmark results from current pins, static CI and actual load or deployment evidence. | [base.txt](backend/requirements/base.txt) · [deploy.yml](.github/workflows/deploy.yml) |
| D25 | Global DRF mapping covers Django validation and protected or restricted deletion with rollback. Existing handled response shapes remain. | [api_errors.py](backend/apps/common/api_errors.py) · [test_exception_handler.py](backend/config/tests/test_exception_handler.py) |
| D26 | Diagram the three model tables, additional exits from reserved states, workflow-driven order changes and the loaded-value limitation. | [state_machine.py](backend/apps/common/state_machine.py) · [models.py](backend/apps/orders/models.py) |

## Architecture and remaining debt

Mallbyte remains a personal computer science and software engineering laboratory built as a modular monolith. See the [register](docs/architecture/FINDINGS_REGISTER.md#final-remediation-status), [decision index](docs/architecture/adr/README.md) and [roadmap](docs/architecture/ARCHITECTURE_ROADMAP.md). ARCH-001 is intentionally deferred and the mock architecture remains deliberate. ARCH-012 is an accepted decision to store expiring verification state in Redis.

- **Delivered within scope.** Shared capture side effects, inventory history protection, three shorter SMTP paths with retained commit ordering, explicit task names, scheduler inventory and probe, general error mapping and centralized admin guards. Production authorization remains in Django. The dashboard guard map is a presentation control.
- **Partial or retained.** Service extraction covers two order status operations. Transition tables cover three models. Twenty import exceptions remain. The analytics package preserves six modules and 41 exports. Demo tooling, feature-level dependencies, mixed error shapes and one Celery queue remain. The registry checks a subset of schedule properties. No workload measurement here justifies a queue split.
- **Evidence boundaries.** The two import graphs retain their measured revision. Three proposal diagrams show intended work. Original probes and decision contexts remain historical. The Persian remediation report retains its two original analytics file and line citations with a link to the replacement package. The original deployed state of any external host cannot be inferred from these files.

## Additional implementation findings

These are separate from the resolved checkpoint items. No application fix was applied.

| ID | Evidence and impact | Recommended regression |
| --- | --- | --- |
| R1 · confirmed mixin behavior | [StatusTransitionMixin](backend/apps/common/state_machine.py) lines 25–32 and 54–59 skip the stored lookup when the in-memory status equals the loaded value. A stale full save restored pending after a second instance advanced to success in an isolated model probe. | Load two instances, advance one, change an unrelated field on the stale one and save. Assert the stored transition cannot be reversed. Repeat on PostgreSQL for each adopting model. |
| R2 · confirmed mixin behavior | The same save method refreshes the loaded marker even when `update_fields` omits status. In a separate probe an invalid in-memory status survived an unrelated partial save and was then persisted by a status-only save. | Change status to a disallowed target, save only an unrelated field, then try saving status. Expect a validation error and the prior database value. |
| R3 · latent model inconsistency | [ReturnRequest](backend/apps/returns/models.py) lines 52–61 and 194–196 declare no inbound edge to closed, although `mark_closed()` assigns it in memory. No normal API caller was identified. | Exercise the helper and subsequent save from each intended source. Assert the documented rejection or an explicitly approved transition. |
| R4 · concurrency risk | [EmailVerifyRequestView](backend/apps/accounts/views.py) lines 725–755 records a proof before SMTP. If an earlier delivery fails after a newer request saves a proof, [unconditional cleanup](backend/apps/accounts/utils.py) can delete the newer value for that user. | Interleave two deliveries for the same account. Fail the older delivery last and verify the newer proof remains usable exactly once. |
| R5 · compatibility risk | [The installer](backend/apps/observability/management/commands/setup_observability_scheduler.py) lines 23–29 preserves an existing task by task path. [The probe](backend/apps/observability/schedules.py) lines 49–54 also requires its canonical name. An operator-renamed row can be preserved yet reported missing. | Initialize a database with one renamed snapshot row, then check the probe and operator guidance. Also cover an intentionally disabled canonical row. |
| R6 · client navigation risk | [EmailVerification](frontend/src/features/auth/components/email-verification.tsx) lines 27–54 uses a shared pending flag. If the component stays mounted while the query changes, a second token can be skipped while a previous confirmation is pending. An absent token after a previous result can retain that result. | Rerender with a different token before resolving the first request, then remove the token. Assert the displayed state corresponds to the latest URL and each intended request is sent once. |

The two confirmed cases used Django with the real mixin and a disposable SQLite in-memory model, with no repository schema changes. The observations concern model behavior. API reachability and production impact were not demonstrated. R3–R6 are source observations without end-to-end reproduction.

### Follow-up remediation of R1–R6 (15 December 2026)

The rows above are kept as recorded. A later pass on branch `fix/post-audit-regressions` reproduced each finding with a regression test that failed before its fix, on a disposable PostgreSQL 17 cluster (locmem cache, in-memory broker) or in Vitest. The changes are uncommitted working-tree edits.

| ID | Disposition | Fix | Regression |
| --- | --- | --- | --- |
| R1 | Confirmed on PostgreSQL for payment, shipment and return request | Every save that writes status compares it with the stored row | [persistence tests](backend/apps/returns/tests/test_status_transition_persistence.py) |
| R2 | Confirmed for all three models | Only a status write refreshes `_loaded_status`. The R1 check also refuses the later status-only save | Same file |
| R3 | Confirmed as a partial write. A save with status was already refused from every source, but `update_fields=["closed_at"]` recorded `closed_at` on an open request. Combined with R2, a later status-only save could persist `closed` | No transition was added because no business rule defines one. `mark_closed()` refuses sources without a declared edge before changing fields | Same file |
| R4 | Confirmed through the API with an interleaved request | Delivery-failure cleanup deletes the entry only while it holds this request's proof, comparing under the user-row lock that proof creation takes | [race tests](backend/apps/accounts/tests/test_email_verification_delivery_race.py) |
| R5 | Confirmed: a renamed snapshot row was preserved and reported missing. A disabled canonical row was already reported present | The probe matches observability jobs by task, as their installer does. Name-matched installers keep the name and task check | [registry tests](backend/apps/observability/tests_hardening/test_schedule_registry.py) |
| R6 | Confirmed: a second token was not sent while the first was pending | Results are keyed by token and attempt. Only the current key may set state. A missing token always shows the missing-link state. The development double effect still sends once | [component tests](frontend/src/features/auth/components/email-verification.test.tsx) |

Limits: transition validation is still not concurrency control. Two unlocked writers can both pass the check, so workflows must lock and refresh rows. Each status-writing save now runs one extra primary-key query. The R4 comparison relies on proof creation holding the user-row lock, which only the request view does. Revisiting an earlier verification URL submits that token again. Current documentation, ADR amendments and the return state diagram were updated. The Mermaid change was not rendered.

## Validation

Checks below were local on Windows on 15 December 2026 unless otherwise indicated.

| Check | Result and boundary |
| --- | --- |
| Inventory and links | 761 local links including 112 anchor references, local literal paths, command names and fenced block structure checked. No unresolved active local link or anchor. Two old line citations in the Persian report remain historical. External URLs were not availability-tested. |
| Diagrams | Mermaid 11.17.2 in isolated headless Chrome rendered 68 inputs to SVG in memory, including 31 sources, their 31 matching embedded copies and six other inline diagrams. All source and embed pairs match. Rendering establishes syntax and SVG generation. |
| Database | Compared all 66 selected relationships with Django model metadata and the migration graph loaded without a database. Checked parent nullability, reverse uniqueness, many-to-many direction and deletion labels. No remaining conflict. This did not apply migrations. |
| API and translations | From `backend/`, `python manage.py spectacular --validate --fail-on-warn` succeeded, generating 296 paths and 435 operations in temporary storage. 82 concrete API occurrences were checked against generated paths and applicable methods, with router prefixes and placeholders reviewed separately. `python manage.py localization_catalogs --check` passed. |
| Runtime tests | Ten tests passed locally via `python manage.py test apps.products.tests.test_qr_routing config.tests.test_module_dependencies apps.observability.tests_hardening.test_ai_egress_redaction --noinput`. These used no live data services or provider. The two isolated model probes above exposed issues. |
| Browser-facing code | From `frontend/`, `vitest run --no-cache` on email verification, verification routing and admin guard declarations passed 11 tests across three files. Vite emitted a future configuration-loader compatibility warning. No browser journey was executed for these results. |
| Release and recovery | `python -B scripts/test_deployment_and_backup_portability.py -v` passed three tests using Git Bash and sha256sum. The relocation exercise used synthetic bytes. The smoke checks inspected workflow text. |
| Syntax and configuration | Git Bash syntax checks covered 97 fenced shell blocks and five tracked shell scripts. Three JSON examples and 23 YAML files parsed. Port, environment and proxy claims were compared with settings, examples, workflow definitions, Compose and frontend consumers. No shell procedure was run against a host. |
| Versions | Backend pins include Django 5.2.20 and DRF 3.18.3. The frontend lock resolves Next 16.4.5, React 19.2.8, TypeScript 5.9.3 and Vitest 4.1.12. The nested TypeScript ESLint minimatch version is 11.0.13. No new advisory scan was run. |
| Evidence and privacy | Decoded all 106 screenshots, inspected contact sheets and checked the four foundation hashes. No images changed. Pattern scanning found synthetic redaction-test fixtures and no new credential in the changes. This is not exhaustive OCR or a guarantee about every possible secret format. |
| Scope | Reviewed the complete tracked diff and untracked document list, compared actual text with the intended changes and checked Python executable syntax trees against HEAD after removing docstrings. No executable differences. `git diff --check` passed. No staged files, configuration values, workflow logic, dependency changes, migrations, UI implementation or BI implementation changes. |

## Historical results and limits

The remediation baseline reported 1,271 backend tests, 1,046 Vitest tests and 72 of 72 Edge Playwright tests passing, successful TypeScript, lint, build, migration and OpenAPI checks and zero findings in its npm audit. These figures are historical and belong to that environment. No newer full-suite or GitHub Actions result is asserted here. Merged pull requests establish integration history only.

This pass did not launch the storefront, run the full backend or browser suites, deploy Docker, exercise PostgreSQL or Redis services, execute a real worker or Beat job, send email, contact an AI provider, restore PostgreSQL, conduct load testing, or verify staging or production. The historical microbenchmarks and screenshot captures retain their original scope. The 3001 observation remains unattributed. The audit covers documentation consistency and recorded evidence. It does not certify operational readiness, all translations or runtime behavior.
