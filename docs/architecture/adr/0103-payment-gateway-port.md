# ADR-0103: Payment gateway port and capture setting independent of the ledger

- **Status:** Proposed and intentionally deferred. ARCH-001 is a future commercial choice. The mock provider is the intended laboratory architecture.
- **Date:** 2026-12-14
- **Addresses:** ARCH-001

## Context

Clients can create only `mock` payments; production disables mock capture; the signed capture bridge works only when the settlement ledger flag is on; no provider integration exists in the repository.

## Decision

1. Introduce a `PaymentGateway` interface (start payment, verify callback, refund request) with a mock adapter available only when `DEBUG` is true and one production adapter for the chosen provider.
2. `PaymentCreateSerializer` accepts the providers enabled by settings.
3. A dedicated setting enables verified capture; `SETTLEMENTS_LEDGER_ENABLED` controls only ledger posting.
4. The signed-bridge contract (headers, signature, payloads, idempotency) is documented, and every required variable is added to `backend/.env.production.example` and `docs/deployment.md`.
5. "Real payment verified in staging" becomes a release gate.

## Alternatives considered

- Keep the external adapter model only (status quo): workable if an adapter is built and operated outside the repository, but capture still must be decoupled from the ledger flag and the contract documented.
- Direct provider SDK calls from views: rejected; network calls inside request transactions conflict with ADR-0003 and the backend rules.

## Consequences

- Payment logic gains one seam for providers; capture keeps the existing lock order and idempotency.
- Requires credentials management for the provider (Phase 4 review).

## Acceptance

Roadmap A1 and A3.
