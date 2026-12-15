# ADR-0104: Retire catalog entities that carry history

- **Status:** Proposed
- **Date:** 2026-12-14
- **Addresses:** ARCH-003

## Implementation at a9bf7711

The broad retirement proposal remains open. Inventory migration 0006 protects movement and transfer history. Stock rows still cascade and unreferenced catalog deletions remain possible.

## Context

Category and product deletion cascade into stock rows and the stock movement ledger; deletions blocked by order history surface as HTTP 500.

## Decision

Categories and products with stock, movements or order items are retired (inactive, hidden) instead of deleted. `StockMovement.product` and `Stock.product` become `PROTECT`. Delete endpoints return 409 with an actionable message when history exists. Entities without history may still be deleted.

## Consequences

- Stock and order history survive catalog clean-up.
- Seller and admin UIs need a retire action and wording.
- One schema migration; reversible.

## Acceptance

Roadmap A4 and A5.
