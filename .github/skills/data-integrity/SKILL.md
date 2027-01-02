---
name: data-integrity
description: Preserves Mallbyte PostgreSQL, Redis, migration, query and concurrency guarantees. Use when changing models, migrations, constraints, indexes, money, stock, historical records, isolation, row locks, query plans, backup or recovery needs, or cache keys.
---

# Database and cache integrity

PostgreSQL 16 stores business data. Redis backs broker/cache/results; see `backend/config/settings/cache.py`. The accepted ARCH-012 exception stores expiring pending email-verification state in Redis; do not move it to the database.

## Workflow

1. Inspect the owning model, migration history, query paths, related tests and current constraints before choosing a pattern.
2. Express invariants in named database constraints, not only serializer checks. Add a migration for every model change and account for existing data. Never edit an applied migration.
3. No isolation level is configured, so READ COMMITTED applies. For concurrent changes to stock, balances, order/return/payment/shipment state or defaults, lock first, re-read under `transaction.atomic()`, and use `F()` updates where appropriate.
4. Keep the existing lock order. Checkout: cart, items, seller accounts (shared), products, seller profiles, stock, discount. Capture: order, payment, provider reference, stock. Refund evidence: seller accounts (shared), ledger of each seller, order, payment, return, item allocations, return items. Payout: the same seller locks.
5. Preserve safe-method bearer lock rules in `backend/apps/accounts/mfa_authentication.py`; GET/HEAD/OPTIONS must not upgrade the actor's shared row lock.
6. Treat orders, payments, refunds, payouts, allocations, ledger entries, movements and status histories as history. Append events. If old rows break a new rule, report the count and stop. Never recompute, backfill or delete them from current data.
7. Namespace and invalidate caches on every source write path. Never make Redis the sole copy of durable data. Never use development/live stores for tests.

## References

Use `docs/architecture/CURRENT.md`, `docs/architecture/adr/0002-database-enforced-integrity.md`, `docs/architecture/adr/0003-request-scoped-transaction.md`, the owning app's tests, and relevant records such as `backend/docs/CATALOG_INTEGRITY_AND_UPGRADE.md`, `backend/docs/REFUND_CONSISTENCY.md`, and `backend/docs/STAGING_AND_RECOVERY.md`.

## Validation

From `backend/` in an isolated environment, run `python manage.py makemigrations --check --dry-run`, read `python manage.py sqlmigrate <app> <number>`, and run focused database tests. Use separate PostgreSQL connections for a concurrency claim. For query-sensitive changes, compare `EXPLAIN (ANALYZE, BUFFERS)` on representative disposable data; never claim an optimization without evidence. A migration that drops or rewrites data needs a verified backup and a rehearsed restore. A dump contains no media, Redis data or MFA encryption key.
