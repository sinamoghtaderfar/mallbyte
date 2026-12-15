# ADR-0106: Single periodic-task registry

- **Status:** Accepted, implemented as a registry and probe (`apps/observability/schedules.py`, `verify_platform_runtime schedules`); installers unchanged
- **Date:** 2026-12-14
- **Addresses:** ARCH-008

## Context

Periodic tasks are registered by settings, two setup commands run at initialization, and two manual commands; analytics schedules do nothing unless an undocumented command is run.

## Decision

Declare every periodic task once (name, task path, interval or crontab, enable setting) in one registry module. `initialize_platform` reconciles the `django_celery_beat` tables with it, and `verify_platform_runtime` reports missing or extra entries. Opt-in jobs are enabled by settings, not by remembering a command. Existing `PeriodicTask` names are kept to avoid duplicates.

## Consequences

- One place to see and review what runs periodically.
- Must preserve the singleton Beat guarantee (ADR-0004).

## Acceptance

Roadmap B5.
