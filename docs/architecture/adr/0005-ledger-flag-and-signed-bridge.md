# ADR-0005: Settlement ledger behind a flag; money confirmed only by signed external events

- **Status:** Inferred, in effect
- **Date:** reconstructed 2026-12-14 from baseline `9f5f2cf`

## Context

Historical orders predate the settlement ledger; financial records must not be posted from unverified client actions.

## Decision (as implemented)

`SETTLEMENTS_LEDGER_ENABLED` defaults to false ("Financial feature rollout is OFF until historical records have been audited", `backend/config/settings/base.py:85-86`). Captures, refunds and payouts are accepted in production only as HMAC-signed events from an external adapter (`backend/apps/settlements/gateway_bridge.py`), with per-purpose secrets, a 300-second timestamp window and idempotency keys. Mock and demo capture are DEBUG-only.

## Consequences

- No unverified money movement can be recorded.
- Capture itself is coupled to the ledger flag and to an adapter that does not exist in the repository, so production cannot take payments with the shipped configuration until a real provider integration exists (ARCH-001, a production-readiness limitation). ADR-0103 proposes decoupling.
