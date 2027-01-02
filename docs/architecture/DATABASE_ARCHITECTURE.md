# Database architecture

> Counts, probes and numbered source references belong to the original architecture audit. The [diagram index](diagrams/README.md) identifies current and historical figures. Use [current architecture](CURRENT.md) for the merged behavior at `a9bf7711`.

PostgreSQL and Redis usage at baseline `9f5f2cf`. Integrity rules for contributors are in `.claude/skills/mallbyte-database/SKILL.md`; this document describes the schema as built.

## Operational schema at 4cd0cfdc

The [dictionary](DATA_DICTIONARY.md) reconciles 98 explicit models and six implicit through tables to the offline state of 103 first-party migrations. The original 101-file count below predates [inventory history protection](../../backend/apps/inventory/migrations/0006_protect_product_history.py) and [OTP digest storage](../../backend/apps/accounts/migrations/0026_otp_code_hash.py). Named constraints and declared indexes retain their own counts. Six conditional search indexes depend on `pg_trgm`. Neither the migration graph nor ORM inspection establishes their presence on a deployed database.

Read the ER diagrams as relationship summaries. Review [seller evidence](DOMAIN_MODEL.md#ownership-and-evidence) before deriving historical ownership from a product reference. Use [the recovery contract](TRD.md#trd-recovery-001) for rehearsal requirements.

## Operational schema of the combined pull requests

Loaded offline from [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55) on 1 January 2027 and compared with `main`. None of this is on `main` yet.

| | `main` | Combined drafts |
| --- | ---: | ---: |
| Explicit models and implicit join tables | 98 + 6 | 98 + 6 |
| Columns | 1,141 | 1,150 |
| Named constraints | 76 | 76 |
| Declared indexes | 145 | 126 |
| First-party migrations | 103 | 115 |

- `orders.0006` ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) adds `OrderItem.checkout_seller` and the trigger `orders_checkout_seller_immutable`, which refuses every later change of a recorded seller. Apply it before the new code starts, and keep column and trigger after a rollback of the code.
- `products.0015` ([#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51)) adds seven stored search columns in one rewrite per table. Each table is locked while it is rewritten. With `pg_trgm` it also creates four trigram indexes. The expression indexes of `products.0014` stay for a rollback.
- `analytics.0005` ([#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62)) adds the attempt counter of a generated report.
- Nine migrations ([#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59)) remove 19 indexes that repeat another index, one by one and without a long lock. Three duplicates remain: two in `orders` and one in `products`.

Order, duration and operator steps are in [operations](../operations/README.md#initialization-and-migrations).

## Schema organisation

- One PostgreSQL 16 database, default `public` schema, Django-managed tables named `<app>_<model>`. `DEFAULT_AUTO_FIELD` is `BigAutoField`; `AUTH_USER_MODEL` is `accounts.User`.
- 98 models in local apps, 101 migration files (20 with `RunPython` data steps), 76 named constraints, 145 explicit indexes. `makemigrations --check --dry-run` reported no changes at the baseline.
- Third-party tables: Django auth, sessions, admin log, `django_celery_beat` schedules.

| App | Models | App | Models |
| --- | ---: | --- | ---: |
| `products` | 14 | `support` | 5 |
| `content` | 13 | `rbac` | 5 |
| `accounts` | 11 | `inventory` | 5 |
| `observability` | 10 | `analytics` | 3 |
| `orders` | 7 | `payments`, `shipping`, `discounts`, `reviews`, `notifications`, `mediaopt` | 2 each |
| `settlements` | 7 | | |
| `returns` | 6 | | |

## Entity relationships

Diagrams show keys, the fields that carry invariants, and each foreign key's `on_delete` rule.

### Identity and access

<!-- diagram: erd-identity-access.mmd -->
```mermaid
%% ERD: identity and access (implemented). On-delete rule in the relationship label.
erDiagram
    USER ||--o| PROFILE : "CASCADE"
    USER ||--o{ ADDRESS : "CASCADE"
    USER ||--o| SELLER : "CASCADE"
    USER ||--o| ADMIN_MFA_DEVICE : "CASCADE"
    USER ||--o{ ADMIN_MFA_CHALLENGE : "CASCADE"
    SELLER ||--o{ SELLER_EXIT_CASE : "PROTECT"
    SELLER_EXIT_CASE ||--o{ SELLER_EXIT_EVENT : "PROTECT"
    SELLER ||--o{ SELLER_TRANSLATION : "CASCADE"
    USER ||--o{ USER_ROLE : "CASCADE"
    ROLE ||--o{ USER_ROLE : "CASCADE"
    ROLE ||--o{ ROLE_PERMISSION : "CASCADE"
    PERMISSION ||--o{ ROLE_PERMISSION : "CASCADE"
    USER }o--o{ ROLE : "User.roles M2M"
    USER |o--o{ ADMIN_LOG : "admin and target_user SET_NULL"

    USER {
        bigint id PK
        string email
        string phone
        int auth_version "bumped to revoke tokens"
        bool is_staff
        bool is_superuser
        bool is_deleted
        bool email_verified
    }
    SELLER {
        bigint id PK
        bigint user_id FK
        string status "approval state"
    }
    OTP {
        bigint id PK
        string email
        string code_hash "keyed digest"
        datetime expires_at
    }
    SECURITY_NOTICE {
        uuid id PK
        string recipient
        string event "delivery retried by Beat task"
    }
    USER_ROLE {
        bigint user_id FK
        bigint role_id FK
        bool is_active
        datetime expires_at
    }
```

_Source: [diagrams/erd-identity-access.mmd](diagrams/erd-identity-access.mmd)_

### Catalog and inventory

<!-- diagram: erd-catalog-inventory.mmd -->
```mermaid
%% ERD: catalog and inventory (implemented). On-delete rule in the relationship label.
erDiagram
    CATEGORY |o--o{ CATEGORY : "parent CASCADE"
    CATEGORY ||--o{ PRODUCT : "CASCADE"
    BRAND |o--o{ PRODUCT : "SET_NULL"
    USER ||--o{ PRODUCT : "seller CASCADE"
    PRODUCT ||--o{ PRODUCT_IMAGE : "CASCADE"
    PRODUCT ||--o{ PRODUCT_VARIANT : "CASCADE"
    PRODUCT ||--o{ PRODUCT_TRANSLATION : "CASCADE"
    PRODUCT ||--o{ STOCK : "CASCADE"
    WAREHOUSE ||--o{ STOCK : "PROTECT"
    PRODUCT ||--o{ STOCK_MOVEMENT : "PROTECT"
    WAREHOUSE ||--o{ STOCK_MOVEMENT : "PROTECT"
    PRODUCT ||--o{ STOCK_TRANSFER : "PROTECT"
    WAREHOUSE ||--o{ STOCK_TRANSFER : "from/to PROTECT"
    WAREHOUSE ||--o{ WAREHOUSE_MEMBERSHIP : "CASCADE"
    PRODUCT |o--o{ BANNER : "PROTECT"
    CATEGORY |o--o{ BANNER : "PROTECT"

    PRODUCT {
        bigint id PK
        bigint seller_id FK
        bigint category_id FK
        string sku
        decimal price "IRR, 0 decimals"
        string status "moderation"
        bool is_active
    }
    STOCK {
        bigint product_id FK
        bigint warehouse_id FK
        int quantity "CHECK >= 0"
        int reserved_quantity "CHECK 0..quantity"
    }
    STOCK_MOVEMENT {
        bigint id PK
        string movement_type "purchase, sale, return, transfer_in, transfer_out, adjustment, damaged"
        int quantity "signed, CHECK != 0"
        int before_quantity
        int after_quantity
        string reference_id
    }
```

_Source: [diagrams/erd-catalog-inventory.mmd](diagrams/erd-catalog-inventory.mmd)_

### Ordering and payments

<!-- diagram: erd-ordering-payments.mmd -->
```mermaid
%% ERD: cart, orders, discounts, payments (implemented). On-delete rule in the label.
erDiagram
    USER ||--o| CART : "CASCADE"
    CART ||--o{ CART_ITEM : "CASCADE"
    PRODUCT ||--o{ CART_ITEM : "CASCADE"
    USER ||--o{ ORDER : "PROTECT"
    ORDER ||--o{ ORDER_ITEM : "CASCADE"
    PRODUCT ||--o{ ORDER_ITEM : "PROTECT"
    USER |o--o{ ORDER_ITEM : "checkout_seller PROTECT"
    WAREHOUSE |o--o{ ORDER_ITEM : "PROTECT"
    ORDER ||--o{ SELLER_ORDER_FULFILLMENT : "CASCADE"
    USER ||--o{ SELLER_ORDER_FULFILLMENT : "seller PROTECT"
    SELLER_ORDER_FULFILLMENT ||--o{ SELLER_ORDER_FULFILLMENT_HISTORY : "CASCADE"
    ORDER ||--o{ ORDER_STATUS_HISTORY : "CASCADE"
    DISCOUNT ||--o{ DISCOUNT_USAGE : "PROTECT"
    ORDER |o--o| DISCOUNT_USAGE : "PROTECT"
    ORDER ||--o{ PAYMENT : "PROTECT"
    PAYMENT ||--o{ PAYMENT_EVENT : "CASCADE"

    ORDER {
        bigint id PK
        string order_number "unique"
        string status "order lifecycle"
        string payment_status "unpaid, paid, failed, refunded"
        decimal total_amount "CHECK >= 0"
        string checkout_key "unique per user when set"
        string checkout_fingerprint
        datetime reservation_expires_at
    }
    ORDER_ITEM {
        bigint checkout_seller_id FK "immutable, nullable for legacy rows"
        string product_name "snapshot"
        string product_sku "snapshot"
        int quantity
        decimal unit_price
    }
    SELLER_ORDER_FULFILLMENT {
        string status "uses Order.StatusChoices"
    }
    PAYMENT {
        bigint id PK
        string provider "mock, cash_on_delivery, zarinpal, stripe"
        string status "pending, success, failed, cancelled, refunded"
        decimal amount "CHECK > 0"
        string gateway_reference "unique per provider when verified"
    }
```

_Source: [diagrams/erd-ordering-payments.mmd](diagrams/erd-ordering-payments.mmd)_

### Fulfilment, returns and settlements

<!-- diagram: erd-fulfilment-returns-settlements.mmd -->
```mermaid
%% ERD: shipping, returns and settlements (implemented). On-delete rule in the label.
erDiagram
    ORDER ||--o{ SHIPMENT : "PROTECT"
    SELLER_ORDER_FULFILLMENT |o--o{ SHIPMENT : "PROTECT"
    SHIPMENT ||--o{ SHIPMENT_EVENT : "CASCADE"
    ORDER ||--o{ RETURN_REQUEST : "PROTECT"
    RETURN_REQUEST ||--o{ RETURN_ITEM : "CASCADE"
    ORDER_ITEM ||--o{ RETURN_ITEM : "PROTECT"
    RETURN_REQUEST ||--o{ RETURN_ATTACHMENT : "CASCADE"
    RETURN_REQUEST ||--o| RETURN_SHIPMENT : "CASCADE"
    RETURN_REQUEST ||--o{ RETURN_STATUS_HISTORY : "CASCADE"
    RETURN_ITEM ||--o{ RETURN_STOCK_RESTORATION : "PROTECT"
    STOCK_MOVEMENT ||--o| RETURN_STOCK_RESTORATION : "PROTECT"
    ORDER_ITEM ||--o| ITEM_ALLOCATION : "PROTECT"
    PAYMENT ||--o{ CONFIRMED_REFUND : "PROTECT"
    RETURN_REQUEST ||--o{ CONFIRMED_REFUND : "PROTECT"
    CONFIRMED_REFUND ||--o{ REFUND_ALLOCATION : "PROTECT"
    ITEM_ALLOCATION ||--o{ REFUND_ALLOCATION : "PROTECT"
    ITEM_ALLOCATION |o--o{ SELLER_LEDGER_ENTRY : "PROTECT"
    CONFIRMED_REFUND |o--o{ SELLER_LEDGER_ENTRY : "PROTECT"
    USER ||--o{ SELLER_LEDGER_ENTRY : "seller PROTECT"
    USER ||--o{ CONFIRMED_PAYOUT : "seller PROTECT"
    FINANCIAL_AUDIT_RUN ||--o{ FINANCIAL_AUDIT_ALERT : "PROTECT"

    SELLER_LEDGER_ENTRY {
        string kind "sale, refund, payout"
        decimal amount "signed"
        string source_key "idempotency"
    }
    CONFIRMED_REFUND {
        decimal amount
        string gateway_reference
        string idempotency_key
    }
    RETURN_REQUEST {
        string status "13 declared states"
        decimal total_approved_amount "CHECK 0..total_requested_amount"
    }
```

_Source: [diagrams/erd-fulfilment-returns-settlements.mmd](diagrams/erd-fulfilment-returns-settlements.mmd)_

## Delete semantics

Baseline counts were 68 CASCADE, 75 SET_NULL and 41 PROTECT. The table reflects current Django deletion rules. Cascades can be blocked by any protected dependent.

| Relation | Rule | Consequence |
| --- | --- | --- |
| `Product.category` | `CASCADE` (`backend/apps/products/models.py:91`) | Deleting a category deletes its products and, through `Category.parent`, child categories |
| `Product.seller` | `CASCADE` (`backend/apps/products/models.py:84`) | Hard-deleting a user would delete their products; accounts use soft delete (`backend/apps/accounts/lifecycle.py:24-28`), so this is not reachable through the API |
| `Stock.product` | `CASCADE` | A deletion that is otherwise permitted removes the stock row. |
| `StockMovement.product`, `StockTransfer.product` | `PROTECT` since `inventory.0006` | Movement and transfer history block deletion. Catalog views report a conflict (409). |
| `OrderItem.product` | `PROTECT` | Deleting an ordered product raises `ProtectedError` |

Executed probe at baseline (isolated test database): deleting through the API a category whose product had one purchase movement returned 204 and removed the product and the movement; deleting a category whose product had an order item returned 500. ARCH-003.

### Reading the current relationships

The 66 lines describe selected schema relationships. The left marker `|o` means a child may omit that parent. It applies to category parent, product brand, both banner targets, shipment fulfilment, both ledger sources, both user references summarized for admin logs, order-item warehouse and discount-usage order. Business rules can further constrain combinations. An order can have zero items or fulfilments at the schema level and a return can have zero lines. Normal creation workflows require lines. The user-to-role line summarizes the many-to-many relation separately from its association model.

## Consistency and transaction boundaries

| Mechanism | Use | Evidence |
| --- | --- | --- |
| Row locks | `select_for_update` in 173 non-test call sites; `no_key=True` variants where only the row must not change | `grep -rn select_for_update backend/apps` (non-test) |
| Lock order | Order before payment before stock; order before return; documented in code comments. In the combined drafts a refund or payout first takes the seller accounts shared and one ledger lock per seller ([#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83)). [Complete order](../finance/README.md#locks-and-concurrency) | `backend/apps/payments/models.py:172-175`, `backend/apps/returns/services.py:440-442` |
| Counters | `F()` updates for discount usage and stock-related counters | `backend/apps/discounts/services.py:48` |
| Request transaction | Ordinary guarded Bearer requests hold the user lock through commit. See the [exceptions](CURRENT.md#identity-and-request-ordering) | ARCH-004 |
| Idempotency in the database | Unique checkout key per user, unique ledger `source_key`, unique refund and payout idempotency keys and references | [DOMAIN_MODEL.md](DOMAIN_MODEL.md#aggregates-and-their-invariants) |
| Singletons | PostgreSQL advisory locks for Beat dispatch and platform initialization | `backend/apps/observability/beat_scheduler.py:7-23`, `backend/apps/observability/management/commands/initialize_platform.py:20-27` |
| Short advisory locks in the combined drafts | Ledger of a seller ([#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83)), reference of a capture ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)), report slots per account and system ([#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49), [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82)), one batch of the log cleanup ([#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77)) | `backend/apps/settlements/services.py`, `backend/apps/payments/models.py`, `backend/apps/common/report_deadlines.py`, `backend/apps/observability/task_log_retention.py` |

Data ownership is per app by convention; orchestrating code writes across apps inside one transaction (see [DOMAIN_MODEL.md](DOMAIN_MODEL.md#cross-domain-dependencies)).

## Redis

| Use | Location | Invalidation or lifetime |
| --- | --- | --- |
| Celery broker | `CELERY_BROKER_URL` (local db 0) | Messages |
| Celery results | `CELERY_RESULT_BACKEND` (local db 2) | Celery default expiry; production does not store task results in observability rows |
| Django cache | `CACHES["default"]`, Redis whenever configured or `DEBUG` is false (`backend/config/settings/cache.py`) | See below |
| DRF throttles | Default cache | Rate window |
| Upload limits | `upload_limit:<kind>:<user id>:<period>:<slice>` in the default cache, only when the limits are on (`backend/apps/mediaopt/limits.py`) | 65 s for the minute, 65 min for the hour |
| Observability metrics | `cache.get_or_set(key, collect, 30)` (`backend/apps/observability/metrics.py:35`) | 30 s TTL, no invalidation needed |
| Pending email verification | `email_verify_<user id>` holds the token hash, target email and `auth_version` (`backend/apps/accounts/utils.py:8-54`) | 1 h TTL, deleted on use, or on delivery failure while still that request's proof; the only copy (ARCH-012) |

There is no catalog, CMS or permission cache. `clear_user_permissions_cache` deletes a key that nothing writes (`backend/apps/rbac/utils.py:6-7,48-58`); see ARCH-011.

## Data lifecycle and retention

| Data | Lifecycle | Evidence |
| --- | --- | --- |
| Users | Soft delete (`is_deleted`, `deleted_at`); default manager hides deleted users; financial records are kept | `backend/apps/accounts/lifecycle.py`, `backend/apps/accounts/models.py:25` |
| Sellers | Offboarding cases with stages; products deactivated, roles revoked, return hold days configurable | `backend/apps/accounts/offboarding.py`, [docs/seller-offboarding.md](../seller-offboarding.md) |
| Request logs, health snapshots, resolved error logs | Deleted after `OBSERVABILITY_LOG_RETENTION_DAYS` (default 30) by the cleanup task; unresolved error logs are kept | `backend/apps/observability/services.py:728-748` |
| Audit log | Deleted after `OBSERVABILITY_AUDIT_RETENTION_DAYS` (default 365) | same function |
| Celery task log | Kept, unless `OBSERVABILITY_TASK_LOG_RETENTION_ENABLED` is on: then successful tasks go 30 days and failed ones 90 days after their end. Other statuses and financial audit runs stay | `backend/apps/observability/task_log_retention.py`, [runbook](../../backend/docs/observability/RUNBOOK_TASK_LOG_RETENTION.md) |
| Orders, payments, ledger, returns, stock movements | Kept indefinitely; no archival job exists | no cleanup code found |
| OTP rows, cart rows | No cleanup job found | `grep -rn "cleanup\|purge\|retention" backend/apps` |
| Notifications | No scheduled cleanup. An operator can delete old read messages with `python manage.py cleanup_notifications` | `backend/apps/notifications/management/commands/cleanup_notifications.py` |
| Backups | `pg_dump --format=custom` scripts and staging restore | `backend/ops/postgres-backup.sh:34`, [backend/docs/STAGING_AND_RECOVERY.md](../../backend/docs/STAGING_AND_RECOVERY.md) |
