# ADR-0105: Module dependency rules enforced by a test

- **Status:** Accepted, test in effect (`config/tests/test_module_dependencies.py`); module moves (C2) not started
- **Date:** 2026-12-14
- **Addresses:** ARCH-006

## Implementation at a9bf7711

The enforced layer test covers the declared imports and allow-list. The original C2 module moves below remain outstanding.

## Context

Seventeen apps form one module-level import cycle; the identity apps import commerce apps for offboarding, lifecycle and super-admin features.

## Decision

Adopt the context layering in [ARCHITECTURE_TO_BE.md](../ARCHITECTURE_TO_BE.md#dependency-rules). Enforce it with a test in the backend suite that parses imports with the standard library `ast` module (no new dependency) and compares them with the rules and an allow-list of current violations. The allow-list may only shrink. Orchestration that spans contexts moves into dedicated modules (seller lifecycle, super-admin overview).

## Consequences

- New cycles fail CI; existing ones are visible and tracked.
- Moving modules changes import paths; storage classes referenced by migrations keep a re-export.

## Acceptance

Roadmap C1 and C2.
