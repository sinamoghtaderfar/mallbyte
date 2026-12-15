# ADR-0102: Explicit state transition tables

- **Status:** Accepted, partly implemented (final remediation: payment, shipment and return request tables in `apps/common/state_machine.py`)
- **Date:** 2026-12-14
- **Addresses:** ARCH-007

## Implementation at a9bf7711

The implemented mixin validates status changes for three models, with a shortcut for unchanged loaded values. Order and seller fulfilment remain workflow-driven. See the [current limits](../CURRENT.md#commerce-and-model-boundaries).

**Amendment (2026-12-15).** Audit findings R1 and R2 showed that the shortcut let a stale full save restore an earlier status and let a partial save refresh the marker without writing status. Saves that write status now always compare with the stored row, and only a status write refreshes the marker. `clean()` keeps the shortcut. `ReturnRequest.mark_closed()` refuses sources without a declared edge (R3).

## Context

Order status has five writers; return and shipment enums contain states that no code assigns; return resolutions other than refund cannot complete.

## Decision

Each aggregate with a status (order, seller fulfilment, payment, shipment, return request, return item) declares an allowed-transition map beside its model. Application services change status only through a helper that checks the map and writes the history row. States without a tested path are either implemented or removed after a data check and migration.

## Consequences

- Transitions become reviewable in one place and testable exhaustively.
- Removing enum values is a migration and a frontend message change; analytics filters must be checked.

## Acceptance

Roadmap B3 and B4.
