# Backend guide

Verified on 1 January 2027 against `main` ([`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13)) and the [candidate](../PROJECT_STATUS.md#revisions) ([`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55)). Counts come from loading the Django project of both revisions, not from older documents. Use this page to find the right code and the document that owns a topic.

**In short**

- One Django project with 18 applications and one shared helper package. It is a **modular monolith**: one database, one process type for the API, one Celery worker service, one Celery Beat scheduler.
- Python 3.13, Django 5.2, Django REST framework 3.18, PostgreSQL 16, Redis 7 and Celery 5. Exact versions: [`backend/requirements/`](../../backend/requirements/).
- Django owns every rule about access, money and stock. The frontend only presents.
- Each signed-in request is one database transaction that holds the account row.
- The candidate changes no endpoint address. It adds 9 columns, 12 migrations, filters on existing lists and a few new error answers.

## Applications

The [layer rules](../../backend/config/module_layers.py) say who may import whom: only downward, or inside the same layer. A [test](../../backend/config/tests/test_module_dependencies.py) allows 20 known exceptions, and that list may only shrink.

| Layer | Application | Responsibility | Tables | API operations | Rules live in |
| --- | --- | --- | ---: | ---: | --- |
| 0 Shared | `localization` | Languages, translations, search folding | - | - | [`search.py`](../../backend/apps/localization/search.py), [`translation_api.py`](../../backend/apps/localization/translation_api.py) |
| 0 Shared | `mediaopt` | Checks and WebP copies of public pictures, upload limits | 2 | - | [`policy.py`](../../backend/apps/mediaopt/policy.py), [`services.py`](../../backend/apps/mediaopt/services.py), [`limits.py`](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/mediaopt/limits.py) ([#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65)) |
| 0 Shared | `notifications` | Messages to an account, preferences | 2 | 16 | [`services.py`](../../backend/apps/notifications/services.py) |
| 1 Identity | `accounts` | Sign-in, MFA, profiles, addresses, stores, store closure | 13 | 49 under `/api/auth/` | [`mfa_authentication.py`](../../backend/apps/accounts/mfa_authentication.py), [`otp_security.py`](../../backend/apps/accounts/otp_security.py), [`lifecycle.py`](../../backend/apps/accounts/lifecycle.py), [`offboarding.py`](../../backend/apps/accounts/offboarding.py) |
| 1 Identity | `rbac` | Roles, permissions, grants, change log | 5 | 39 | [`privileges.py`](../../backend/apps/rbac/privileges.py), [`permissions.py`](../../backend/apps/rbac/permissions.py), [`commerce.py`](../../backend/apps/rbac/commerce.py) |
| 2 Catalog | `products` | Products, variants, categories, moderation, wishlist, search | 15 | 82 | [`views.py`](../../backend/apps/products/views.py), [`serializers.py`](../../backend/apps/products/serializers.py), [`services.py`](../../backend/apps/products/services.py) |
| 2 Catalog | `content` | Pages, FAQ, banners, menus, announcements | 13 | 74 | [`views.py`](../../backend/apps/content/views.py) |
| 3 Commerce | `inventory` | Warehouses, stock, movements, transfers, reservations | 5 | 23 | [`models.py`](../../backend/apps/inventory/models.py) |
| 3 Commerce | `orders` | Cart, checkout, orders, fulfilment per seller | 7 | 13 | [`serializers.py`](../../backend/apps/orders/serializers.py), [`fulfillment_workflows.py`](../../backend/apps/orders/fulfillment_workflows.py), [`checkout_policy.py`](../../backend/apps/orders/checkout_policy.py) |
| 3 Commerce | `discounts` | Codes and their use | 4 | 1 | [`services.py`](../../backend/apps/discounts/services.py) |
| 3 Commerce | `payments` | Payment attempts and their events | 2 | 6 | [`models.py`](../../backend/apps/payments/models.py) |
| 3 Commerce | `shipping` | Shipments and tracking events | 2 | 8 | [`models.py`](../../backend/apps/shipping/models.py) |
| 3 Commerce | `settlements` | Allocations, refunds, ledger, payouts, reconciliation, signed bridge | 7 | 20 | [`services.py`](../../backend/apps/settlements/services.py), [`settlement_policy.py`](../../backend/apps/settlements/settlement_policy.py), [`reconciliation.py`](../../backend/apps/settlements/reconciliation.py) |
| 4 After sales | `returns` | Return requests, evidence, restocking | 6 | 15 | [`services.py`](../../backend/apps/returns/services.py), [`customer_workflows.py`](../../backend/apps/returns/customer_workflows.py) |
| 4 After sales | `reviews` | Ratings and moderation | 2 | 12 | [`services.py`](../../backend/apps/reviews/services.py) |
| 4 After sales | `support` | Tickets and private attachments | 6 | 24 | [`views.py`](../../backend/apps/support/views.py), [`storage.py`](../../backend/apps/support/storage.py) |
| 5 Platform | `analytics` | Dashboards, exports, scheduled reports | 3 | 20 | [`seller_services.py`](../../backend/apps/analytics/seller_services.py), [`financial.py`](../../backend/apps/analytics/financial.py), [`services/`](../../backend/apps/analytics/services/) |
| 5 Platform | `observability` | Logs, health, alerts, incidents, operations | 10 | 32 | [`services.py`](../../backend/apps/observability/services.py), [`schedules.py`](../../backend/apps/observability/schedules.py) |

[`apps/common`](../../backend/apps/common/) is a helper package without tables: error mapping, state changes, safe exports and, in the candidate, [report deadlines](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/common/report_deadlines.py) ([#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49)).

**Be aware:** the layers are a direction, not a finished state. Checkout lives in a serializer, several rules live in models, and some views still hold transactions. Follow the existing place instead of moving code in an unrelated change. The plan for more structure is a [proposal](ARCHITECTURE_TO_BE.md), not the present design.

## One request

```mermaid
sequenceDiagram
    participant C as Client
    participant M as BearerTransactionMiddleware
    participant V as View
    participant S as Service, serializer or model
    participant D as PostgreSQL
    C->>M: Request with an access token
    M->>D: Begin
    M->>V: Call the view
    V->>D: Lock the account, check its version and MFA
    V->>D: Read the permissions
    V->>S: Validated input
    S->>D: Lock rows, check the state again, write
    alt answer below 500
        M->>D: Commit, then start queued jobs
        M-->>C: Answer
    else answer 500 or higher
        M->>D: Roll back everything
        M-->>C: Error
    end
```

- Reading requests take a shared lock on the account row, all others an exclusive one. Two writes of one account therefore run one after the other.
- A reading request must never write to its own account row. Two parallel requests would block each other.
- Routes that wait for an outside system manage their own short transactions. On `main` these are `otp_request`, `password_reset_request` and `email_verify_request`. In the candidate `settlement-capture-confirmed` is the fourth, so that the receipt survives a later refusal ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)).
- Jobs are queued after the commit, so a job never sees unfinished data. The manual financial audit is an exception: it is queued directly, because it changes nothing in the request itself.

Background: [ADR-0003](adr/0003-request-scoped-transaction.md) and [current architecture](CURRENT.md#identity-and-request-ordering).

## API

The generated schema at `/api/schema/` is the contract. Both revisions have 435 operations and 350 schemas. 47 operations answer without a sign-in, among them the catalog, content, sign-in steps and the three signed bridges. The schema and the Swagger page at `/swagger/` are public in **every** environment.

| Topic | Rule |
| --- | --- |
| Versions | None. Frontend and backend are released together |
| Pages | 20 rows by default, at most 100 with `page_size`. Answers hold `count`, `next`, `previous` and `results` |
| Support tickets | A ticket contains its latest 50 messages and attachments. Attachments, history and agents are arrays; the total and the next page are in the headers `X-Total-Count` and `Link` |
| Languages | `Accept-Language`, or `lang`. Error codes and field names are never translated |
| Money | Decimal text and a currency. Nothing is converted |
| Repeated requests | `Idempotency-Key` at checkout, unique references in signed messages. See [finance](../finance/README.md#repeated-requests) |

| Answer | Meaning |
| --- | --- |
| 400 | Invalid input, with the field names or `non_field_errors` |
| 401 | No valid session. `mfa_required` if the second factor is missing |
| 403 | The account may not use this function |
| 404 | The object does not exist or belongs to someone else |
| 409 | The state has changed or forbids the step. `code` names the reason, for example `protected`, `catalog_record_in_use` or, in the candidate, `statement_unavailable` |
| 429 | A limit was reached. `Retry-After` says when to try again |
| 503 | A dependency failed or is not configured. In the candidate also `report_busy` with `Retry-After` and `report_timeout` |

An unexpected Django validation error becomes 400 and a protected deletion becomes 409, both with a rollback: [`api_errors.py`](../../backend/apps/common/api_errors.py). The schema declares these errors for only a few operations, so a client must handle them everywhere.

**Changes in the candidate:** `GET /api/orders/orders/` accepts `status` ([#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45)). Stock, shipment and return lists accept more filters and optional summaries ([#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52)); the generated schema does not list these parameters yet, see [staff lists](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/STAFF_LIST_PAGINATION.md#api-behavior). Three seller settlement endpoints can answer 409 when a past sale has no proven seller ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)). Details: [API architecture](API_ARCHITECTURE.md), [contract checks](../../backend/docs/OPENAPI_CONTRACTS.md).

## Data model

| | On `main` | Candidate |
| --- | ---: | ---: |
| Models, plus implicit join tables | 98 + 6 | 98 + 6 |
| Columns | 1,141 | 1,150 |
| Named constraints | 76 | 76 |
| Declared indexes | 145 | 126 |
| Migrations | 103 | 115 |

- Relationships, diagrams and lifecycles: [database architecture](DATABASE_ARCHITECTURE.md) and [domain model](DOMAIN_MODEL.md). Every column with type and meaning: [data dictionary](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/architecture/DATA_DICTIONARY.md) ([#42](https://github.com/sinamoghtaderfar/mallbyte/pull/42)).
- Rules for one row or one key are constraints in PostgreSQL: one open code per address, one default address, positive amounts, one unfinished refund per payment, unique ledger keys. Rules over several rows, such as the quantity that can still be returned, rely on row locks and a second check in the service.
- **New columns:** the seller of each order line ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)), an attempt counter of generated reports ([#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62)) and seven stored search fields ([#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51)).
- **Fewer indexes:** [#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59) removes 19 indexes that repeat another one. Three more duplicates remain: two in `orders` and one in `products`.
- The order of the new migrations and what an operator must do: [operations](../operations/README.md#initialization-and-migrations).

## Transactions and locks

- A step that writes several rows, or a row and its history, is one `transaction.atomic()` block.
- Lock with `select_for_update()`, read the state again after the lock, and change counters with `F()` expressions.
- Order, payment, shipment and return states change through allowed transitions only. A saved copy that is out of date cannot turn a state back: [`state_machine.py`](../../backend/apps/common/state_machine.py).
- Each operation locks its rows in a fixed order. The orders for checkout, capture, refund and payout differ between `main` and the candidate ([#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53), [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83)). They are listed in [finance](../finance/README.md#locks-and-concurrency). On `main` two sellers who buy from each other at the same moment can still end in a deadlock, and one of the two checkouts then answers 500.
- PostgreSQL advisory locks protect the scheduler, the initialization and the conversion of pictures. The candidate also uses them for the seller ledgers ([#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83)), the reference of a signed capture ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)), the report capacity ([#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49), [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82)) and the cleanup of the task log ([#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64), [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77)).

## Lists, search and queries

| Topic | On `main` | Candidate |
| --- | --- | --- |
| Order list | Mixed order between pages | Newest first with a fixed second key, filter by status on the server ([#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45)) |
| Lists of stock, transfers, shipments and the customer's returns | The browser loads every page | One page at a time, filters and sums on the server ([#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52)) |
| Catalog page | Sums the stock of all matching products first | Chooses 20 products first, then reads their stock ([#50](https://github.com/sinamoghtaderfar/mallbyte/pull/50)) |
| Search | Folds names while it reads, supported by expression indexes | Reads stored, folded columns ([#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51)) |
| Dashboards | One count per status | One statement per table ([#57](https://github.com/sinamoghtaderfar/mallbyte/pull/57)) |
| Compilation of large statements (JIT) | Decided by the server | Off by default ([#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44)) |

Search treats Persian and Arabic letter variants, digits of both scripts, Turkish and German letters as equal. The rules are in [`search.py`](../../backend/apps/localization/search.py); a change there needs a migration. Records: [catalog queries](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/CATALOG_QUERIES.md), [list behavior](../../backend/docs/COMMERCE_PAGINATION_AND_QUERIES.md), [staff lists](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/STAFF_LIST_PAGINATION.md), [measurements](../performance/STATUS.md).

When you add a list: page it, give it a unique last sort key, load relations in one step, and compare the number of queries for one and for many rows in a test.

## Caching

The application caches very little, on purpose. Redis holds throttle counters, upload quotas (candidate), pending e-mail changes for one hour and the media figures of the operations console for 30 seconds. Permissions, prices, stock and reports are always read from PostgreSQL. Do not add a permission cache: it could keep a right after it was withdrawn.

## Limits

| Limit | Document |
| --- | --- |
| Sign-in, codes, MFA, password reset, session renewal | [Rate limits](../security/README.md#rate-limits) |
| Reports: one at a time per account and platform, 12 seconds, exports 45 seconds (candidate, [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49), [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74), [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78), [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79), [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82)) | [Finance](../finance/README.md#reports-and-exports), [runbook](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/PRODUCTION_RUNBOOK.md#synchronous-report-protection) |
| Pictures, attachments and imports (candidate, **off by default**, [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65), [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71)) | [File uploads](../security/FILE_UPLOADS.md#limits-per-account) |
| Body size and waiting time at the gateway | [Gateway](../operations/README.md#gateway) |

The default throttle class of the candidate is [`UploadThrottle`](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/mediaopt/limits.py). It counts only files and does nothing while its switch is off. A view that accepts files **and** has its own throttles must add an upload throttle itself.

## Background jobs

16 Celery tasks share one queue. They have fixed names, take identifiers instead of objects, and can run twice without harm. One worker service runs them, and Celery Beat starts the periodic ones. Schedules are rows in the database. Intervals, installers and time limits are in [operations](../operations/README.md#workers-and-schedules). The candidate stops restarting a report that kills its worker each time ([#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62), [#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68)).

## Errors, logs and audit

| Record | Use |
| --- | --- |
| Error log and alerts | Unexpected failures with the request number |
| Request log | Path, account, status and duration of each request |
| Audit log | Who created, changed, deleted, exported or approved something |
| Histories | Every state change of orders, fulfilments, shipments, returns, tickets and store closures |
| Role change log | Every grant and its removal |
| Payment events | Creation, success, failure and cancellation of a payment. In the candidate also received signed captures ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) |

What is stored, masked and deleted: [audit trail](../security/README.md#audit-trail) and [retention](../operations/README.md#data-retention).

## Topics with their own page

| Topic | Page |
| --- | --- |
| Money, settlement, ownership of a sale, reconciliation | [Financial system](../finance/README.md) |
| Sign-in, sessions, permissions, private files | [Security](../security/README.md) |
| Pictures and files | [File uploads](../security/FILE_UPLOADS.md) |
| Response times, load and open targets | [Performance status](../performance/STATUS.md) |
| Translations | [Internationalization](../i18n/README.md#backend) |
| Older decisions with evidence | [Backend records](../../backend/docs/) |

## Where to change what

| Task | Start here |
| --- | --- |
| New endpoint | `views.py` and `urls.py` of the owning application, then the OpenAPI helpers in [`backend/config`](../../backend/config/), then [`endpoints.ts`](../../frontend/src/lib/api/endpoints.ts) |
| New permission | [`privileges.py`](../../backend/apps/rbac/privileges.py), a migration and tests of the refused cases |
| New job | `tasks.py` with a fixed name. A periodic job also in [`schedules.py`](../../backend/apps/observability/schedules.py) |
| New text for users | `gettext`, then `python manage.py localization_catalogs` |
| New column | Model and migration in one change, with a plan for existing rows |
| New setting | The settings file, all templates and the [environment reference](../operations/ENVIRONMENT.md) |

The detailed rules are in the backend skills for [Claude](../../.claude/skills/mallbyte-backend/SKILL.md), [Codex](../../.agents/skills/mallbyte-backend/SKILL.md) and [Copilot](../../.github/skills/api-backend/SKILL.md). Tests: [testing](../testing/README.md).
