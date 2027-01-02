---
name: mallbyte-database
description: "Use when designing or reviewing Mallbyte models, PostgreSQL constraints, indexes, migrations, backfills, isolation, row locks, query plans, backup or recovery needs, or Redis cache consistency. Use performance for measurement-only requests."
---

# Mallbyte Database Integrity

Identify the invariant, writer set and recovery requirement. Consult [ADR 0002](../../../docs/architecture/adr/0002-database-enforced-integrity.md) and the affected app's models, migration chain and tests.

1. Include API, admin, tasks, signals and bulk operations. Choose the appropriate database guarantee for uniqueness, valid values or references. Check existing violations and null behavior with synthetic data. Inspect index use and lock duration before rollout.
2. Map lock order across competing paths. No isolation level is configured, so READ COMMITTED applies: lock first, then read what the decision needs. Checkout locks cart, cart items, seller accounts (shared), products, seller profiles, stock and discount. Capture locks order, payment, provider reference and stock. Refund evidence takes the seller accounts (shared) and the ledger lock of each seller first, then order, payment, return, item allocations and return items. A payout starts with the same seller locks. [Bearer authentication](../../../backend/apps/accounts/mfa_authentication.py) may already hold an actor lock. Keep critical sections short. Model validation and cache entries cannot serialize competing transactions.
3. Preserve applied history. For a data migration use historical models, a bounded backfill, a safe retry strategy and an explicit reversal or recovery plan. Check whether old writers must drain before removing columns. Review generated SQL along with Python data steps.
4. Treat orders, payments, refunds, payouts, allocations, ledger entries, movements and status histories as history. Append events. When old rows violate a new rule, report the count and stop. Never recompute them from current data or delete them.
5. For a slow query, compare `EXPLAIN (ANALYZE, BUFFERS)` on disposable data with realistic row counts. Add an index only when the plan uses it.
6. Treat [OTP migration 0026](../../../backend/apps/accounts/migrations/0026_otp_code_hash.py) as a compatibility example. Migrator and issuers need the same effective key. Reversal invalidates outstanding codes and cannot restore plaintext. Never print keys or copy real codes. Check cache expiry, replacement and rollback independently of the SQL transaction.
7. A destructive migration needs a verified backup and a rehearsed restore. [Recovery instructions](../../../backend/docs/STAGING_AND_RECOVERY.md) explain what a dump leaves out: media, Redis data and the MFA encryption key.

## Evidence

Only on isolated `backend/` settings with disposable PostgreSQL and Redis, select relevant checks.

```sh
python manage.py makemigrations --check --dry-run
python manage.py migrate --plan
python manage.py sqlmigrate accounts 0026
python manage.py test apps.inventory.tests.test_stock_concurrency apps.accounts.tests.test_otp_hashing --noinput
```

Substitute the changed migration and tests. A plan alone proves no data conversion. Record clean install, upgrade, contention and reversal evidence or gaps. Never run destructive rehearsals on a shared database.
