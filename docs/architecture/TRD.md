# System technical requirements

**IMPLEMENTED baseline** · [4cd0cfdc](https://github.com/sinamoghtaderfar/mallbyte/tree/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13) · 24 December 2026

Use the [product requirements](../product/PRD.md) to identify an outcome. Follow its [trace](../engineering/TRACEABILITY.md) to the primary technical control, [flow](../product/APP_FLOW.md), source and representative verification. The system-wide controls below also apply across rows. The [status definitions](../product/PRD.md#reading-status) distinguish shipped code from open proposals. Configuration, static checks and deployment evidence answer different questions.

## Architecture map

| Need | Reference and scope |
| --- | --- |
| Understand execution | [Context](SYSTEM_CONTEXT.md), [components](COMPONENT_ARCHITECTURE.md), [merged behavior and revision notes](CURRENT.md), [sequences](DATA_FLOW.md) |
| Locate a contract | [API](API_ARCHITECTURE.md), [domain](DOMAIN_MODEL.md), [database](DATABASE_ARCHITECTURE.md), [operational fields](DATA_DICTIONARY.md) |
| Understand a decision | [Decisions and adoption status](adr/README.md), [patterns](DESIGN_PATTERNS.md), [dependencies](DEPENDENCY_MAP.md) |
| Interpret prior findings | [Dated audit](ARCHITECTURE_AUDIT.md), [original as-is view](ARCHITECTURE_AS_IS.md), [findings and later resolutions](FINDINGS_REGISTER.md) |
| Plan change | [Target](ARCHITECTURE_TO_BE.md), [roadmap](ARCHITECTURE_ROADMAP.md), [diagrams and revision notes](diagrams/README.md) |
| Operate a release | [Topology](DEPLOYMENT_ARCHITECTURE.md), [release procedure](../deployment.md), [staging and recovery](../../backend/docs/STAGING_AND_RECOVERY.md) |

Use executable code, settings and constraints first, then tests and runtime evidence, current contracts and decisions, historical records and finally proposals. For example, the original transaction decision describes exclusive read locking. Its later amendment and the current authenticator specify shared locks for safe methods.

## Runtime and ownership

### TRD-STACK-001

**Reproduce the checked-in stack.** These are selected runtime and CI versions or declared ranges. Compatibility beyond these inputs needs validation.

| Layer | Baseline | Authority |
| --- | --- | --- |
| Backend | Python 3.13, Django 5.2.20, DRF 3.18.3, Simple JWT 5.5.1, drf-spectacular 0.28.0, psycopg2-binary 2.9.12 | [Image](../../backend/Dockerfile), [pins](../../backend/requirements/base.txt) |
| Services | PostgreSQL 16, Redis 7, Celery ≥5.5 and <6.0, django-celery-beat 2.9.0, Gunicorn ≥23 and <26 | [Local services](../../compose.yaml), [runtime requirements](../../backend/requirements/production.txt) |
| Browser application | Node 22 in CI, Next.js 16.4.5, React 19.2.8, TypeScript 5.9.3, next-intl 4.16.3, Tailwind 4.3.3, Axios 1.21.0, Zustand 5.0.14 | [CI](../../.github/workflows/frontend-ci.yml), [resolved packages](../../frontend/package-lock.json) |

### TRD-ARCH-001

**Keep business writes inside the owning domain.** One Django modular monolith shares PostgreSQL across the API and workers. Next.js supplies the storefront and workspaces. Redis supports cache and task infrastructure. Services, views, serializers and model transitions share orchestration today. A universal service layer remains incomplete.

The [layer policy](../../backend/config/module_layers.py) allows same-layer and downward imports, plus shared to identity. [Boundary tests](../../backend/config/tests/test_module_dependencies.py) also track 20 existing exceptions by pair and scope. They reject new or obsolete entries. Cycles remain, including [catalog filtering](../../backend/apps/products/filters.py) reading stock and [inventory](../../backend/apps/inventory/models.py) referencing products.

| Layer, low to high | [Django owners](../../backend/apps) | Related [browser features](../../frontend/src/features) |
| --- | --- | --- |
| Shared | common, localization, notifications, mediaopt | appearance, language, translations, notifications, shared [components](../../frontend/src/components) |
| Identity | accounts, rbac | auth, addresses, seller, admin-sellers, admin, super-admin, rbac |
| Catalog | products, content | products, seller-products, wishlist, recently-viewed, content |
| Commerce | inventory, discounts, orders, payments, shipping, settlements | inventory, discounts, cart, orders, seller-orders, payments, shipments, settlements |
| After-sales | returns, reviews, support | returns, seller-returns, reviews, support |
| Platform | analytics, observability | insights, observability, observability-workflows |

Feature grouping describes ownership and collaboration. Frontend imports have their own dependencies. [Route segments](../../frontend/src/app/%5Blocale%5D) select layouts and features. Central [admin guards](../../frontend/src/features/auth/admin-area-guards.ts) guide navigation.

### TRD-API-001

**Maintain a checkable interface.** [URL wiring](../../backend/config/urls.py) leads to DRF views and serializers. Generate the OpenAPI contract using [the documented command](../../backend/docs/OPENAPI_CONTRACTS.md). The [extensions](../../backend/config/openapi.py) and [finance schema](../../backend/config/openapi_finance.py) describe custom bodies and security. Check method and path, then verify permission, queryset, object and serializer behavior separately. Preserve pagination, filters, decimal representation, cookie behavior and binary response types.

[Global error mapping](../../backend/apps/common/api_errors.py) converts otherwise uncaught Django validation failures to 400 and protected or restricted deletion to 409 with `code=protected`. These mappings mark open transactions for rollback. Existing DRF and local shapes vary. Never infer rollback from every 4xx. Cover [handler behavior](../../backend/config/tests/test_exception_handler.py) and the affected client.

## Identity and isolation

### TRD-AUTH-001

**Bind access to the current identity.** [OTP proof](../../backend/apps/accounts/otp_security.py) is stored as a versioned digest. Issuer and verifier must agree on the key. Send after commit and retire the affected proof on failure. Verify challenge freshness, current authority and MFA for staff, superusers and delegated privileged users. Bootstrap affects enrolment approval only. Keep the access credential in memory and refresh in an HttpOnly cookie. Recheck the security version and applicable MFA on protected requests. Verify [revocation](../../backend/apps/accounts/tests/test_mfa_challenge_revocation.py) and [enrolment recovery](../../backend/docs/PRIVILEGED_MFA_RUNBOOK.md).

### TRD-SEC-001

**Authorize the action at execution.** Check [live assignments](../../backend/apps/rbac/utils.py) for active, undeleted identities, role state, expiry and the required permission. Account for explicit role checks and superuser branches. Delegation, privileged administration, target protection and independent approvals require their own checks. Preserve actor and action evidence in [RBAC records](data/rbac.md) and domain histories. Native Django admin is disabled in production. Follow [admin boundaries](../../backend/docs/DJANGO_ADMIN_PRIVILEGE_BOUNDARIES.md).

### TRD-SCOPE-001

**Constrain the object and its relationships.** Buyer, store, warehouse and platform scopes are enforced in the application over shared tables. Scope lists, detail lookups, writes, nested IDs, exports and downloads independently. Preserve seller-specific fulfilment on split orders. Verify the [commerce contract](../../backend/docs/COMMERCE_AUTHORIZATION.md), [exit decisions](../seller-offboarding.md) and negative tests in the matrix. [Historical ownership](DOMAIN_MODEL.md#ownership-and-evidence) has gaps on this revision. Stronger guarantees are **PENDING PR** [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36).

### TRD-CACHE-001

**Keep temporary authority short-lived.** [Cache configuration](../../backend/config/settings/cache.py) selects the backend. Deployment uses shared Redis. Pending email verification binds a digest, destination and security version for one hour. Recheck under lock and clear only the matching failed request. Cache loss requires a new proof. Permission decisions read current grants even if legacy cache keys exist. Isolate cache, broker and result storage for tests. See [verification ordering](CURRENT.md#links-and-verification).

## Persistence and financial integrity

### TRD-DB-001

**Keep PostgreSQL authoritative.** Use [the dictionary](DATA_DICTIONARY.md) for storage, checks, conditional uniqueness, foreign keys and indexes. Validate model state against migrations, rehearse data changes with compatible writers and separately inspect installed extensions and constraints when authorized. Status validation on payment, return request and shipment saves has [documented limits](CURRENT.md#commerce-and-model-boundaries), including insert and bulk paths. Enforce workflow preconditions even where the model accepts a value.

### TRD-READ-001

**Scope and bound reads.** Apply [product visibility and filters](../../backend/apps/products/views.py) before pagination. Use eligible warehouse availability for storefront decisions and recheck at sale. Follow [pagination and query guidance](../../backend/docs/COMMERCE_PAGINATION_AND_QUERIES.md) for related objects. Compare representative query plans before adding indexes. Conditional trigram indexes depend on PostgreSQL support.

### TRD-TX-001

**Order concurrent decisions.** [Bearer middleware](../../backend/apps/accounts/mfa_authentication.py) wraps most authenticated Bearer API work in a transaction. The actor lock uses FOR SHARE for safe methods and FOR NO KEY UPDATE for writes. Three synchronous mail paths have explicit exceptions. The wrapper rolls back 5xx responses. See [ADR-0003](adr/0003-request-scoped-transaction.md) and [mail tests](../../backend/apps/accounts/tests/test_mail_outside_transaction.py).

[Checkout](../../backend/apps/orders/serializers.py) locks the cart, lines, seller users, products and seller profiles, then reserves a sufficient warehouse row per line. Revalidate under lock. Capture and cancellation order stock work consistently. Lock the order before seller fulfilment. Record status and movement effects atomically. PostgreSQL's default READ COMMITTED permits different statements to observe different committed states. A transaction around a request alone cannot certify a multi-query report.

### TRD-IDEM-001

**Replay one intent.** Checkout supports an optional 8–128 character `Idempotency-Key` or matching body key. Bind it to the buyer and request fingerprint. Return the existing order on a match and refuse conflicting details. The current storefront omits the key. [Restocking](../../backend/apps/returns/inventory_restoration.py) requires its own key and sellability confirmation. Financial integrations use stable external references and fact matching. After ambiguous delivery, inspect committed effects before resubmitting.

### TRD-MONEY-001

**Preserve grain, precision and currency.** Checkout stores whole IRR amounts. [Settlement calculations](../../backend/apps/settlements/services.py) use decimal amounts with two places, allocate discounts and charges deterministically, and calculate commission on discounted merchandise. Balance allocations back to the order per currency. A merchandise total, captured payment and amount owed to a seller answer different questions. [Seller analytics](../../backend/apps/analytics/seller_services.py) has its own attribution and refund rules. Never infer returned units from a monetary reversal.

### TRD-PAY-001

**Guard capture.** [Payment transitions](../../backend/apps/payments/models.py) apply stock, status, event, notification and applicable sale entries together. Recheck payment, order, reservation and amount. Direct mock success requires debug mode and the mock guard. Production disables it. The [signed bridge](../../backend/apps/settlements/gateway_bridge.py) depends on enabled settlement processing and event-specific verification. The upstream adapter must already have verified the outcome. A signed message moves no money. A provider port remains [proposed](adr/0103-payment-gateway-port.md).

### TRD-RETURN-001

**Separate claim, receipt, stock and cash.** [Return services](../../backend/apps/returns/services.py) constrain committed quantities and refundable consideration. Preserve approval history. Receiving a parcel creates no saleable stock. Use [the restoration workflow](../../backend/docs/RETURN_INVENTORY_RESTORATION.md) for a permitted warehouse. Marking refunded requires matching valid evidence even when new ledger generation is disabled. Reserved states may lack inbound transitions.

### TRD-REFUND-001

**Read recorded evidence under [contract v2](../../backend/docs/REFUND_EVIDENCE_REPORTING.md).** Count valid confirmations at `confirmed_at`. Only a refunded payment without any confirmation permits an unverified full reversal at `refunded_at`. Invalid records remain separate diagnostics and exclude header fallback. Subtract recognized refunds from captured cash within one currency. Flag incomplete coverage and reconcile before use. Events are additive across disjoint periods. Distinct payment counts can overlap.

[Validation](../../backend/apps/settlements/refund_evidence.py) checks linkage, amounts, allocation and reversal evidence and the return lifecycle at the write instant. Missing history can invalidate an accepted posting. Preserve the discrepancy. A full confirmed refund can change payment and order statuses independently of the return's own completion action. See the [decision flow](../product/APP_FLOW.md#from-refund-evidence-to-platform-cash).

### TRD-LEDGER-001

**Preserve obligations and evidence.** `SETTLEMENTS_LEDGER_ENABLED` defaults off and gates production of new settlement evidence through designated paths. Report recorded history regardless of the current flag. Treat allocations, confirmed events and ledger entries as append-only history through the domain workflows. This is a write contract without a claim of database-wide immutability. [Eligibility](../../backend/apps/settlements/settlement_policy.py) uses delivery, holds, claims and debits per seller and currency. A confirmed external payout reduces the obligation. [Reconciliation](../../backend/apps/settlements/reconciliation.py) checks independent facts. A balanced total alone cannot prove completeness.

## Delivery, user interface and operations

### TRD-REPORT-001

**Define a report before reading it.** State period, timezone, source, grain, currency, recognition date and diagnostic exclusions. The [payments CSV](../../backend/docs/REFUND_EVIDENCE_REPORTING.md#payments-csv-refund-columns) selects a payment creation cohort and includes cumulative valid confirmations strictly before a shared cutoff. Live and scheduled windows differ. Late or restored evidence can change a rerun. Keep generated files private, authorize each download and distinguish this cohort from period cash flow. A shared cutoff alone does not freeze source data.

### TRD-QUEUE-001

**Recover work by durable identity.** [Initialization and schedules](CURRENT.md#scheduling-and-operations) use distinct deployment and Beat advisory locks. Run one Beat per database. Installation, dispatch, claim and completion require separate evidence. Use commit callbacks for work depending on committed rows. Check claim ownership before publication and reconcile ambiguous side effects before retry. The [report dispatcher](../../backend/apps/analytics/tasks.py) runs each minute, revisits pending work after five minutes and stale processing after 35 minutes. Generation allows three retries for eligible failures. Financial scheduling is opt-in. Follow [audit recovery](../../backend/docs/FINANCIAL_AUDIT_RECOVERY.md) for stale claims.

### TRD-EVENT-001

**Separate business evidence from delivery.** [Notification services](../../backend/apps/notifications/services.py) resolve preference and language for an eligible recipient. In-app entries can share a business transaction. Security mail and retries have a separate delivery lifecycle. Keep message content, diagnostic payloads and private links out of unauthorized channels. Neither an inbox entry nor a broker acknowledgement proves receipt by a person.

### TRD-MEDIA-001

**Separate publication from evidence storage.** [Public raster policy](../../backend/apps/mediaopt/policy.py) covers selected product, brand, category, seller and banner fields. Check JPEG, PNG or WebP, extension, declared type, size and dimensions. Validation uses image verification. [Optimization](../../backend/apps/mediaopt/services.py) handles eligible stills and publishes smaller variants for the current source. These bounds alone cannot guarantee decode time or peak memory. See [media operations](../media-optimization.md) and **PENDING PR** [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38).

Keep [return and financial files](../../backend/docs/PRIVATE_FINANCIAL_AND_RETURN_MEDIA.md) and support attachments outside public optimization and direct public serving. Validate related records at upload. Authorize the current reader at download. Test storage isolation and denial across accounts separately from image correctness.

### TRD-LOCALE-001

**Preserve language and meaning.** Localized routes, next-intl messages, API language and published translations serve English, German, Turkish and Persian. Preserve URL parameters, identity and session through a switch. Check Persian layout direction and isolate mixed-direction codes. Follow [localization conventions](../i18n/conventions.md).

### TRD-UI-001

**Keep state perceivable and operable.** Use shared components and semantic tokens across the light, dark and system choices. Preserve visible focus, labels, keyboard paths, validation and recovery states. Pair chart and status colors with textual data. Use the [design review checklist](../product/DESIGN_BRIEF.md#browser-verification) with narrow and wide layouts. No accessibility certification is implied.

### TRD-OPS-001

**Separate observation from intervention.** [Request instrumentation](../../backend/apps/observability/middleware.py), metrics, alerts and workflow history support diagnosis. Protect diagnostic data. Optional external diagnosis needs authorization, consent and filtered input. Redaction has limits. [Workflow permissions](../../backend/apps/observability/workflow_permissions.py) distinguish request and approval. Revalidate actors and targets before host execution. Inspect [operation recovery](../../backend/docs/observability/RUNBOOK_OPERATION_RECOVERY.md) and confirm service health independently.

### TRD-DEPLOY-001

**Bind configuration and release to the environment.** Use [local setup](../../README.md#start-locally), [origins](../ports-and-environments.md), [production settings](../../backend/config/settings/production.py) and [trusted proxy rules](../../backend/docs/TRUSTED_PROXY_IP.md). Separate environment credentials, data, mail, media and queues. Restrict public ingress to intended routes. Align signing and OTP configuration across writers. Keep secrets out of client builds and logs. A production release requires [explicit dispatch and approval](../../.github/workflows/deploy.yml), paired image digests, compatible schema and post-release checks. The PR gate has no deployment authority.

### TRD-RECOVERY-001

**Prove restoration before relying on backups.** Follow the [production runbook](../../backend/docs/PRODUCTION_RUNBOOK.md) and [restore procedure](../../backend/docs/STAGING_AND_RECOVERY.md). Verify dump integrity, matching application and schema, protected storage and media consistency. Rehearse on isolated disposable services with external delivery disabled. Check access, orders, stock, ledger evidence and scheduler ownership before resumption. A checksum or image rollback alone cannot establish recoverability.

### TRD-CI-001

**Verify the revision and keep security failures visible.** Start with a focused success and refusal. [Development checks](../../README.md#test-and-verify) require isolated PostgreSQL, cache, tasks, storage and mail for backend tests. Check migration state and schema changes. For frontend paths verify unit tests, types, lint, production build and [browser journeys](../../frontend/docs/PLAYWRIGHT_E2E.md).

[PR CI](../ci-gate.md) runs eleven reusable checks including docs-only changes. Record the PR head, run and job conclusions. The [security workflow](../../.github/workflows/dependency-security.yml) checks Python compatibility and audits production requirements. The baseline pins Pillow 13.0.0 and sqlparse 0.6.0. Consult the current run for advisories. Track [pending dependency and upload changes](../product/PRD.md#pending-changes) separately. A documentation change cannot clear a dependency failure.

### TRD-PERF-001

**Measure before scaling.** Distinguish application time from query, lock, queue and storage time. Reproduce the workload, data distribution, environment and cache state. Compare results with identical correctness checks. Include queue age and recovery, error rates and write overhead. See [the next assessment](ARCHITECTURE_ROADMAP.md#next-assessment).

| Evidence class | Interpretation |
| --- | --- |
| IMPLEMENTED invariants | Guarded state changes, constrained uniqueness, replay checks and actor locks have specific scopes above. Their tests do not establish throughput. |
| IMPLEMENTED configuration | [Base defaults](../../backend/config/settings/base.py) include OTP 120 seconds, access one day, refresh seven days, reservation 1,800 seconds, payout hold 14 days and Celery task limit 30 minutes. Public raster limits are 8 MiB, 8,192 pixels per side and 16 million pixels. Check overrides per deployment. |
| Historical measurement | [Phase 5 in ADR-0003](adr/0003-request-scoped-transaction.md) reports about three times the duration for four parallel reads with one token versus four tokens under the old lock behavior. The lock mode has since changed. |
| PLANNED validation | Run representative load profiles and restoration rehearsals with approved resources. The [public catalog smoke test](../../backend/docs/LOAD_AND_LAUNCH.md) checks a narrow scenario. Its thresholds apply only there. |
| UNDECIDED targets | Capacity, peak concurrency, latency objectives, availability, error budgets, recovery time and acceptable data loss require business and operating evidence. No SLA, SLO, RTO or RPO is set here. |

### TRD-BI-001

**Keep operational and analytical authority separate.** Current reporting lives in [Django analytics](../../backend/apps/analytics). The **PLANNED** BI design defines its own [product scope](../../business-intelligence/docs/product/PRD.md), [journeys](../../business-intelligence/docs/product/APP_FLOW.md), [visual guidance](../../business-intelligence/docs/product/DESIGN_BRIEF.md) and [technical requirements](../../business-intelligence/docs/architecture/TRD.md). Refer to its [data model](../../business-intelligence/docs/architecture/DATA_MODEL.md), [dictionary](../../business-intelligence/docs/data-engineering/DATA_DICTIONARY.md), [lineage](../../business-intelligence/docs/architecture/DATA_LINEAGE.md) and [KPI definitions](../../business-intelligence/docs/power-bi/KPI_DEFINITIONS.md).

Validate compatibility with refund evidence v2 and historical attribution at an agreed source revision. Preserve a consistent read-only extraction cut and independently reconcile totals and exceptions. Operational evidence quality and BI certification are separate gates. Missing evidence remains unknown. No warehouse, ETL, reporting views or published Power BI service is implied.
