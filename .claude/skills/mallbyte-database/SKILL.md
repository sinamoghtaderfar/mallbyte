---
name: mallbyte-database
description: PostgreSQL and Redis data rules for Mallbyte. Use when adding or changing a model, field, column, migration, constraint, index or data backfill, choosing transaction isolation or lock order, protecting stock, money or historical rows under concurrency, reading a query plan, planning backup or recovery for a schema change, or changing Redis cache keys and invalidation.
---

# Mallbyte database and cache

Scope: `backend/apps/*/models.py`, `backend/apps/*/migrations/`, query code, and cache usage. Transaction boundaries for business actions are in `mallbyte-backend`, commerce rules in `mallbyte-business-logic`, and cost measurement in `mallbyte-performance`.

## Verified facts

- PostgreSQL 16 (`compose.yaml`); engine and credentials from `DB_ENGINE`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` in `backend/config/settings/base.py`. `DEFAULT_AUTO_FIELD` is `BigAutoField`. `AUTH_USER_MODEL = "accounts.User"`.
- Integrity is enforced in the database through `Meta.constraints`, `Meta.indexes` and row locks (ADR-0002). Before adding a pattern, read how the target app already does it: `grep -rn "select_for_update\|CheckConstraint\|UniqueConstraint\|models.Index" backend/apps/<app>`.
- Redis via `backend/config/settings/cache.py`: Redis when `CACHE_REDIS_URL`/`REDIS_URL` is set or `DEBUG` is false; `locmem` is allowed only with `DEBUG`. Local databases: 0 broker, 1 cache, 2 task results.
- RBAC permissions are read from the database on every check (`get_user_permissions` in `apps/rbac/utils.py`); do not add a permission cache, because a shared cache can keep grants after a rollback or a concurrent revocation.
- Stock: `available_stock` counts only unreserved stock in active warehouses; physical totals stay unchanged (`backend/docs/SALEABLE_STOCK_AVAILABILITY.md`).

## Isolation and lock order

The settings do not choose an isolation level, so PostgreSQL's READ COMMITTED applies: two statements in one transaction can see different committed data. Take the lock first, then read the values the decision depends on.

| Operation | Existing lock order |
| --- | --- |
| Checkout | cart, cart items, seller accounts (shared), products, seller profiles, stock, discount |
| Capture | order, payment, provider reference (advisory), stock by product and warehouse |
| Refund evidence | seller accounts (shared), ledger of each seller (advisory), order, payment, return, item allocations, return items |
| Payout | seller account (shared), ledger of the seller (advisory) |
| Shipment | order, then shipment or seller fulfilment |
| Restock of a return | order, return, return item, warehouse, stock |

For ordinary Bearer `/api/` requests using guarded JWT authentication, the caller's user row also stays locked through commit (ADR-0003): `FOR SHARE` for GET, HEAD and OPTIONS, `FOR NO KEY UPDATE` for other methods (`apps/accounts/mfa_authentication.py`). Safe-method handlers must not update or `select_for_update` the caller's own user row, because two parallel reads would then deadlock upgrading their shared locks; put such writes behind an unsafe method. `otp_request`, `password_reset_request`, `email_verify_request` and the signed capture confirmation own short transactions instead.

## Mandatory rules

- Express invariants as constraints (unique, conditional unique, check) in `Meta.constraints`, not only in serializers. Name them explicitly.
- Concurrent mutation of stock, balances, order/return/payment/shipment state or "default" flags: lock rows with `select_for_update()` inside `transaction.atomic()`, re-read state after locking, and update counters with `F()` expressions.
- A new operation that touches several rows follows the order above. A different order needs a concurrency test on PostgreSQL.
- Index columns used in filters, ordering and joins of list endpoints; confirm on realistic data that the planner uses the index.
- Cache keys are namespaced and invalidated on every write path that changes the source rows. The cache can be cleared at any time; never store the only copy of data in Redis. Accepted exception (ARCH-012): pending email verifications (`email_verify_<user id>`) live only in Redis with a TTL, because losing one loses no account data and the user restarts verification safely; do not migrate them to PostgreSQL.
- API language varies responses (`Vary: Accept-Language`); include the language in any cache key for translated output.

## Migrations

- Every model change ships a migration in the same change, and `python manage.py makemigrations --check --dry-run` must report no changes.
- Data migrations use `RunPython(forward, reverse)`; use `migrations.RunPython.noop` as reverse only when the forward step is safe to leave applied. Use historical models (`apps.get_model`), never direct model imports.
- When adding a constraint to existing data, first migrate or reject offending rows in a preceding `RunPython`, as existing migrations do (for example `prepare_identity_constraints`).
- Before handover, read `python manage.py sqlmigrate <app> <number>`, estimate lock duration on large tables, and rehearse a clean install and an upgrade on disposable data. State whether old application code can run against the new schema, and what reversal can and cannot restore. `accounts.0026` in `docs/architecture/CURRENT.md` is the worked example.

## Historical data

- Orders, order items, payments, refunds, payouts, allocations, ledger entries, stock movements, status histories and audit runs are history. Append a new event. Never update, delete or recompute an old one to make a report or a constraint fit.
- Read past prices, names, quantities, commission rates and sellers from the stored snapshot, not from the current product or profile.
- When historical rows violate a new rule, report how many and stop. Repairing them is an owner decision with its own evidence.

## Query analysis

Count queries with `assertNumQueries` or `CaptureQueriesContext`, then run `EXPLAIN (ANALYZE, BUFFERS)` on disposable data with realistic row counts. `ANALYZE` executes the statement, so wrap a write in a transaction that you roll back.

## Backup and recovery

- `backend/ops/postgres-backup.sh` and `backend/ops/postgres-restore-staging.sh` follow `backend/docs/STAGING_AND_RECOVERY.md`. A PostgreSQL dump contains no media, no Redis data and no MFA encryption key.
- A checksum or a readable archive listing does not prove recovery. A restore rehearsed on disposable staging does.
- A migration that drops or rewrites data needs a verified backup and a written recovery step before release.

## Common failure patterns

- Read-modify-write on a quantity without a lock or `F()`, producing lost updates under parallel checkout.
- Uniqueness checked in Python only, racing with a concurrent insert.
- Migration that adds a non-null column or constraint without handling existing rows.
- N+1 queries from serializer fields that traverse relations without `select_related`/`prefetch_related`.
- Counting physical stock as purchasable, or releasing reservations implicitly on warehouse deactivation.
- Permission or catalog cache left stale after a write.
- A concurrency claim proven only with SQLite, a mock or a single connection.

## Prohibited

- Editing an already-applied migration file on `main`; add a new migration instead.
- `--fake` migrations, raw SQL that bypasses constraints, or disabling constraints to make data fit.
- Deleting financial, audit or order history rows to resolve integrity problems.
- `flush`, `down -v`, restore or other destructive operations against a non-disposable database.

## Deeper references

`docs/architecture/adr/0002-database-enforced-integrity.md`, `docs/architecture/adr/0003-request-scoped-transaction.md`, `backend/docs/CATALOG_INTEGRITY_AND_UPGRADE.md`, `backend/docs/COMMERCE_PAGINATION_AND_QUERIES.md`, `backend/docs/DEFAULT_ADDRESS_INTEGRITY.md`, `backend/docs/REFUND_CONSISTENCY.md`, `backend/docs/observability/RUNBOOK_REDIS.md`.
