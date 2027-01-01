# Operational data dictionary

**Combined drafts at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55), compared with `main` on 1 January 2027.** Each page names the columns and indexes in which `main` (`4cd0cfdc`) still differs. Everything else is **IMPLEMENTED**. This is the field reference for the [operational domain model](DOMAIN_MODEL.md). Start with an owner and follow foreign keys to target tables. For proposed reporting grains see the separate [BI dictionary](../../business-intelligence/docs/data-engineering/DATA_DICTIONARY.md). A table here grants no reporting access.

## Inventory

The 98 first-party models and six implicit join tables account for 104 tables and 1,150 physical columns. On `main` these are 1,141 columns, 145 declared indexes and 103 migrations. The seven many-to-many declarations do not add scalar columns to their parent tables. Six use generated intermediaries and `accounts.User.roles` uses `rbac.UserRole`. Abstract fields count once per concrete table. User includes inherited authentication and permission fields. Localization and common utilities own no persisted tables.

| App and owner | Explicit models | Implicit tables | Columns | M2M | Named constraints | Explicit indexes | Migrations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [accounts](data/accounts.md) · Identity and seller lifecycle | 11 | 2 | 146 | 3 | 5 | 4 | 27 |
| [analytics](data/analytics.md) · Operational reporting | 3 | 0 | 38 | 0 | 0 | 2 | 5 |
| [content](data/content.md) · Editorial content | 13 | 0 | 170 | 0 | 6 | 24 | 6 |
| [discounts](data/discounts.md) · Promotions | 2 | 2 | 30 | 2 | 4 | 7 | 2 |
| [inventory](data/inventory.md) · Warehouse operations | 5 | 0 | 63 | 0 | 8 | 11 | 7 |
| [mediaopt](data/mediaopt.md) · Public image processing | 2 | 0 | 25 | 0 | 1 | 0 | 2 |
| [notifications](data/notifications.md) · Inbox and preferences | 2 | 0 | 28 | 0 | 0 | 3 | 5 |
| [observability](data/observability.md) · Service operations | 10 | 0 | 135 | 0 | 1 | 20 | 3 |
| [orders](data/orders.md) · Ordering and fulfilment | 7 | 0 | 68 | 0 | 13 | 7 | 6 |
| [payments](data/payments.md) · Payment attempts | 2 | 0 | 27 | 0 | 3 | 8 | 4 |
| [products](data/products.md) · Catalog and discovery | 14 | 1 | 145 | 1 | 14 | 6 | 15 |
| [rbac](data/rbac.md) · Access administration | 5 | 0 | 33 | 0 | 0 | 0 | 15 |
| [returns](data/returns.md) · Returns and restoration | 6 | 0 | 67 | 0 | 11 | 3 | 5 |
| [reviews](data/reviews.md) · Customer feedback | 2 | 0 | 22 | 0 | 2 | 5 | 3 |
| [settlements](data/settlements.md) · Financial evidence | 7 | 0 | 73 | 0 | 6 | 4 | 3 |
| [shipping](data/shipping.md) · Outbound logistics | 2 | 0 | 31 | 0 | 2 | 10 | 3 |
| [support](data/support.md) · Customer support | 5 | 1 | 49 | 1 | 0 | 12 | 4 |
| **Total** | **98** | **6** | **1,150** | **7** | **76** | **126** | **115** |

## Reading a row

- The app owns the schema and write contract. Account, seller, warehouse and order links identify business scope. Use the [journeys](../product/APP_FLOW.md) for authorization and side effects.
- Field is the ORM name. Column is the PostgreSQL identifier. Null governs database storage and blank governs Django validation. Serializers may impose further rules. A dash means no explicit field default or no additional rule. Quoted empty strings are explicit defaults. Named callables run in Python. Insert and save timestamps follow ORM field hooks. Identity is database-generated. Bulk updates can bypass hooks.
- PK implies uniqueness. FK and 1:1 identify target columns and Django deletion behavior. CASCADE collects related rows, SET_NULL clears a nullable link and PROTECT or RESTRICT can block deletion. These describe the ORM collector. They cannot establish PostgreSQL cascade actions. Read reverse relations from the referencing table. M2M lines identify the through table.
- Numeric types include precision and scale. Choice lists show stored values, including reserved states. Index marks a field requesting an index. Counts refer to `Meta.constraints` and `Meta.indexes` only. Field checks, primary keys, implicit FK indexes, uniqueness and optional SQL indexes are separate. A minus sign denotes descending order. Conditions retain Django lookup names for comparison with source.
- [Catalog migration 0014](../../backend/apps/products/migrations/0014_catalog_search_indexes.py) stores two generated description fields and conditionally creates six GIN indexes when PostgreSQL can use `pg_trgm`. The [fold expression](../../backend/apps/localization/search.py) also applies to names and SKUs. [Migration 0015](../../backend/apps/products/migrations/0015_stored_catalog_search.py) adds stored names, SKUs and search vectors with four more conditional GIN indexes ([#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51)). Migration success cannot establish index availability.

## Handling and retention

These conservative handling labels guide readers. **Internal** includes drafts, operations and records with selected public fields. Expose only published projections. **Restricted** covers personal data, private files, assignments and diagnostic content. **Financial** covers money, allocations and supporting commerce records. Restrict by account, seller, currency and purpose. **Secret** covers credential material, digests and transient authority. Exclude these from exports, logs and examples. A field marked “row” inherits the table label. Explicit field labels add controls and never relax row policy. Free text and JSON may carry sensitive data. File columns store references. Retention periods need owner approval.

Preserve order lines, payment events, inventory movements, return history, allocations, confirmations and ledger source keys. Mutable status, aggregate counters and a present-day product owner cannot reconstruct that history. See [refund evidence v2](../../backend/docs/REFUND_EVIDENCE_REPORTING.md) and [ownership limits](DOMAIN_MODEL.md#ownership-and-evidence).

## Verification and maintenance

This inventory describes expected PostgreSQL storage. No database connection, customer record, applied-migration ledger or live catalog was used. Framework auth tables, content types, admin log, sessions, migration recorder and third-party Beat schedules are outside the first-party count. Custom user links to Django groups and permissions remain in scope.

For schema changes repeat these checks in an isolated Python environment using the backend requirements. Disable network access, database connections and external task delivery.

1. Initialize the Django registry with the PostgreSQL backend. Enumerate `apps.get_models(include_auto_created=True)`. Select concrete tables by installed application labels from the `apps.` namespace. Inspect the owning class for an implicit model.
2. Compare `_meta.local_fields` by name against `MigrationLoader(None).project_state().apps`, including column, PostgreSQL type, nullability, key flags and deletion action. Compare the ORM state with the migration graph using `MigrationAutodetector`. Neither `4cd0cfdc` nor `f5994ce7` showed drift. Column display order is not a storage guarantee.
3. Refresh the domain page with defaults, choices, lengths, generation, checks, relations, through tables, unique groups and indexes. Inspect custom SQL and data operations separately. Review purpose and sensitivity with the domain owner. Reconcile page counts and source links with this index.
4. Environment-specific proof requires separate verification of a disposable migrated PostgreSQL instance and its extension and index catalogs. See [database architecture](DATABASE_ARCHITECTURE.md).
