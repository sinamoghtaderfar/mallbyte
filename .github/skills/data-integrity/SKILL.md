---
name: data-integrity
description: Preserves Mallbyte PostgreSQL, Redis, migration, query and concurrency guarantees. Use when changing models, migrations, constraints, indexes, money, stock, row locks, query performance or cache keys.
---

# Database and cache integrity

PostgreSQL 16 stores business data. Redis backs broker/cache/results; see `backend/config/settings/cache.py`. The accepted ARCH-012 exception stores expiring pending email-verification state in Redis; do not move it to the database.

## Workflow

1. Inspect the owning model, migration history, query paths, related tests and current constraints before choosing a pattern.
2. Express invariants in named database constraints, not only serializer checks. Add a migration for every model change and account for existing data.
3. For concurrent changes to stock, balances, order/return/payment/shipment state or defaults, lock in a consistent order, re-read under `transaction.atomic()`, and use `F()` updates where appropriate.
4. Preserve safe-method bearer lock rules in `backend/apps/accounts/mfa_authentication.py`; GET/HEAD/OPTIONS must not upgrade the actor’s shared row lock.
5. Namespace and invalidate caches on every source write path. Never make Redis the sole copy of durable data. Never use development/live stores for tests.

## References

Use `docs/architecture/CURRENT.md`, `docs/architecture/adr/0003-request-scoped-transaction.md`, the owning app’s tests, and relevant records such as `backend/docs/CATALOG_INTEGRITY_AND_UPGRADE.md`, `backend/docs/REFUND_CONSISTENCY.md`, and `backend/docs/STAGING_AND_RECOVERY.md`.

## Validation

From `backend/` in an isolated environment, run `python manage.py makemigrations --check --dry-run` and focused database tests. For query-sensitive changes, inspect plans on representative disposable data; never claim an optimization without evidence.
