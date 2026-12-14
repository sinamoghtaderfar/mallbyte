# ADR-0004: Single Celery Beat enforced by a PostgreSQL advisory lock

- **Status:** Inferred, in effect
- **Date:** reconstructed 2026-12-14 from baseline `9f5f2cf`

## Context

Duplicate schedulers would double-run reservation expiry, audits and report dispatch.

## Decision (as implemented)

Beat uses `SingletonDatabaseScheduler`, which takes `pg_try_advisory_lock` on a dedicated connection at start, re-verifies it on every tick and refuses to run without it (`backend/apps/observability/beat_scheduler.py`). Schedules are stored in `django_celery_beat` tables. Platform initialization uses a second advisory lock (`initialize_platform`).

## Consequences

- At most one active dispatcher per database, even if a second Beat container starts.
- Beat is a single point of failure for periodic work; restart policy covers it.
- Schedule registration is spread across five mechanisms (ARCH-008).
