# ADR-0002: Integrity in the database: constraints, row locks, fixed lock order

- **Status:** Inferred, in effect
- **Date:** reconstructed 2026-12-14 from baseline `9f5f2cf`

## Context

Concurrent checkouts, captures, cancellations and refunds compete for the same stock, orders and balances.

## Decision (as implemented)

Invariants are named database constraints (76 at baseline). Mutations of stock, orders, payments, returns and ledgers lock rows with `select_for_update()` inside `transaction.atomic()` in a fixed order (Order → Payment → Stock; Order → Return), and counters use `F()` expressions. Financial and stock histories are append-only.

## Consequences

- Correctness under concurrency without application-level queues.
- Lock order must be preserved by every new code path; it is documented only in code comments (`backend/apps/payments/models.py:172-175`, `backend/apps/returns/services.py:440-442`).

## Evidence

[DATABASE_ARCHITECTURE.md](../DATABASE_ARCHITECTURE.md), `backend/docs/CHECKOUT_INTEGRITY.md`, `backend/docs/COMMERCE_ACTION_TRANSACTIONS.md`.
