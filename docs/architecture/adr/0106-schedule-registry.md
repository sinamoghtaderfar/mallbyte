# ADR-0106: Single periodic-task registry

- **Status:** Accepted, implemented as a registry and probe (`apps/observability/schedules.py`, `verify_platform_runtime schedules`); installers unchanged
- **Date:** 2026-12-14
- **Addresses:** ARCH-008

## Context

At audit time the analytics dispatcher required a separate command. Initialization now installs it.

## Decision

The accepted scope is an inventory of names, task paths, installers and required flags in [the registry](../../../backend/apps/observability/schedules.py). The owners retain cadence and reconciliation. `verify_platform_runtime schedules` detects missing required name/task pairs and multiple enabled rows per registered task. It does not validate every interval, an arbitrary extra row, or actual execution. Financial audit installation remains manual.

**Amendment (2026-12-15).** Finding R5: `setup_observability_scheduler` preserves an existing row by task, so the probe now matches observability jobs by task as well. An operator-renamed or disabled observability row counts as present. Jobs whose installer upserts by name still need their name and task.

## Consequences

- One place to see and review what runs periodically.
- Must preserve the singleton Beat guarantee (ADR-0004).

## Acceptance

Roadmap B5.
