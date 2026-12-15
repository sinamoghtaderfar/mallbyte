# ADR-0101: Application service layer and global error mapping

- **Status:** Accepted, partly implemented (final remediation: seller and staff order status services)
- **Date:** 2026-12-14
- **Addresses:** ARCH-002, ARCH-005, ARCH-015

## Implementation at a9bf7711

The original target below is broader than delivery. The live handler preserves DRF and local shapes, including field errors. The shared capture method and two order status workflows are implemented. Checkout and cancellation still use their original layers.

## Context

Commerce use cases live in serializers, model methods and view actions; side effects differ by entry point (payment events and notifications exist only on the mock path); domain errors are translated per call site into three body shapes, and uncaught ones become 500.

## Decision

1. Each commerce and after-sales use case gets one function in `apps/<app>/services.py` (or a named workflow module) that owns `transaction.atomic`, the lock order and all after-commit side effects. Views, serializers, signed bridge views, admin actions and tasks call it.
2. Model methods keep only invariants of their own aggregate and never write other apps' tables.
3. A project `EXCEPTION_HANDLER` maps Django `ValidationError` to 400, domain conflicts and `ProtectedError` to 409, and returns one envelope `{"detail": ..., "code": ...}`.

## Consequences

- One place to read, test and change each use case; returns and settlements already follow this style.
- Migration is incremental, one use case per change, guarded by existing integrity tests.
- The error envelope is a contract change; the frontend helper changes in the same release.

## Acceptance

See roadmap A2, B1 and B2 in [ARCHITECTURE_ROADMAP.md](../ARCHITECTURE_ROADMAP.md).
