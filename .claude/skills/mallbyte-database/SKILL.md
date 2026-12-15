---
name: mallbyte-database
description: PostgreSQL and Redis data rules for Mallbyte. Use when adding or changing a model, field, column, migration, constraint, index or data backfill, row locking, stock or money integrity, slow queries (N+1, aggregates), or Redis cache keys and invalidation.
---

# Mallbyte database and cache

Scope: `backend/apps/*/models.py`, `backend/apps/*/migrations/`, query code, and cache usage. Transaction boundaries for business actions are in `mallbyte-backend`.

## Verified facts

- PostgreSQL 16 (`compose.yaml`); engine and credentials from `DB_ENGINE`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` in `backend/config/settings/base.py`. `DEFAULT_AUTO_FIELD` is `BigAutoField`. `AUTH_USER_MODEL = "accounts.User"`.
- Integrity is enforced in the database through `Meta.constraints`, `Meta.indexes` and row locks. Before adding a pattern, read how the target app already does it: `grep -rn "select_for_update\|CheckConstraint\|UniqueConstraint\|models.Index" backend/apps/<app>`.
- Redis via `backend/config/settings/cache.py`: Redis when `CACHE_REDIS_URL`/`REDIS_URL` is set or `DEBUG` is false; `locmem` is allowed only with `DEBUG`. Local databases: 0 broker, 1 cache, 2 task results.
- RBAC permissions are read from the database on every check (`get_user_permissions` in `apps/rbac/utils.py`); do not add a permission cache, because a shared cache can keep grants after a rollback or a concurrent revocation.
- Stock: `available_stock` counts only unreserved stock in active warehouses; physical totals stay unchanged (`backend/docs/SALEABLE_STOCK_AVAILABILITY.md`).

## Mandatory rules

- Express invariants as constraints (unique, conditional unique, check) in `Meta.constraints`, not only in serializers. Name them explicitly.
- Concurrent mutation of stock, balances, order/return/payment/shipment state or "default" flags: lock rows with `select_for_update()` inside `transaction.atomic()`, re-read state after locking, and update counters with `F()` expressions.
- Lock rows in a consistent order when an operation touches several (for example parent before children) to avoid deadlocks.
- For ordinary Bearer `/api/` requests using guarded JWT authentication, the caller's user row stays locked through commit (ADR-0003): `FOR SHARE` for GET, HEAD and OPTIONS, `FOR NO KEY UPDATE` for other methods (`apps/accounts/mfa_authentication.py`). Safe-method handlers must not update or `select_for_update` the caller's own user row, because two parallel reads would then deadlock upgrading their shared locks; put such writes behind an unsafe method.
- `otp_request`, `password_reset_request` and `email_verify_request` own short transactions. Email change revalidates the actor under lock. See `docs/architecture/CURRENT.md` for `accounts.0026` rollback and effective key semantics.
- Every model change ships a migration in the same change, and `python manage.py makemigrations --check --dry-run` must report no changes.
- Data migrations use `RunPython(forward, reverse)`; use `migrations.RunPython.noop` as reverse only when the forward step is safe to leave applied. Use historical models (`apps.get_model`), never direct model imports.
- When adding a constraint to existing data, first migrate or reject offending rows in a preceding `RunPython`, as existing migrations do (for example `prepare_identity_constraints`).
- Index columns used in filters, ordering and joins of list endpoints; check with `EXPLAIN` on realistic data for hot paths.
- Cache keys are namespaced and invalidated on every write path that changes the source rows. The cache can be cleared at any time; never store the only copy of data in Redis. Accepted exception (ARCH-012): pending email verifications (`email_verify_<user id>`) live only in Redis with a TTL, because losing one loses no account data and the user restarts verification safely; do not migrate them to PostgreSQL.
- API language varies responses (`Vary: Accept-Language`); include the language in any cache key for translated output.

## Common failure patterns

- Read-modify-write on a quantity without a lock or `F()`, producing lost updates under parallel checkout.
- Uniqueness checked in Python only, racing with a concurrent insert.
- Migration that adds a non-null column or constraint without handling existing rows.
- N+1 queries from serializer fields that traverse relations without `select_related`/`prefetch_related`.
- Counting physical stock as purchasable, or releasing reservations implicitly on warehouse deactivation.
- Permission or catalog cache left stale after a write.

## Prohibited

- Editing an already-applied migration file on `main`; add a new migration instead.
- `--fake` migrations, raw SQL that bypasses constraints, or disabling constraints to make data fit.
- Deleting financial, audit or order history rows to resolve integrity problems.
- `flush`, `down -v` or other destructive operations against a non-disposable database.

## Deeper references

`backend/docs/CATALOG_INTEGRITY_AND_UPGRADE.md`, `COMMERCE_PAGINATION_AND_QUERIES.md`, `DEFAULT_ADDRESS_INTEGRITY.md`, `REFUND_CONSISTENCY.md`, `STAGING_AND_RECOVERY.md` (backup and restore), `backend/docs/observability/RUNBOOK_REDIS.md`.
