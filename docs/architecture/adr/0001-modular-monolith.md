# ADR-0001: Modular monolith with one Django app per capability and a single release

- **Status:** Inferred, in effect
- **Date:** reconstructed 2026-12-14 from baseline `9f5f2cf`

## Context

The platform covers identity, catalog, inventory, ordering, payments, fulfilment, returns, settlements, content and operations. Core workflows (checkout, capture, refund, offboarding) must update several of these atomically.

## Decision (as implemented)

One Django project with one app per capability (`INSTALLED_APPS`, `backend/config/settings/base.py:36-68`), one PostgreSQL database, Celery for background work, and a separate Next.js client. Frontend and backend are built, tested and released from the same commit by `.github/workflows/deploy.yml`; the API is not versioned.

## Consequences

- Cross-capability workflows use local transactions and row locks instead of distributed coordination.
- Boundaries depend on discipline; at baseline they are cyclic (ARCH-006).
- An API contract change must update both sides in one change (`.claude/skills/mallbyte-architecture/SKILL.md`).

## Evidence

`backend/config/urls.py`, `compose.yaml`, `.github/workflows/deploy.yml`, [README.md](../../../README.md#architecture).
