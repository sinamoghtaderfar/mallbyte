# Target architecture (proposed)

> Original design proposals. See the [roadmap](ARCHITECTURE_ROADMAP.md) for what shipped. Use [current architecture](CURRENT.md) for the merged behavior at `a9bf7711`.

> **Status: proposed.** Nothing in this document is implemented at baseline `9f5f2cf`. It evolves the current system; it does not replace it.

## Goals and constraints

The target addresses the confirmed findings, in this order of value: a working production payment path (ARCH-001, ARCH-002), preserved history and predictable errors (ARCH-003, ARCH-015), one place per use case (ARCH-005, ARCH-007), enforceable module boundaries (ARCH-006), and operability (ARCH-004, ARCH-008, ARCH-009, ARCH-010).

Constraints taken from the code and the project rules:

- Every invariant in [DOMAIN_MODEL.md](DOMAIN_MODEL.md#aggregates-and-their-invariants) stays enforced in the database and under the same lock order (Order → Payment → Stock; Order → Return).
- Money stays integer IRR in `DecimalField`; side effects stay after commit; exactly one Beat; Redis is never the only copy of data (`.claude/skills/mallbyte-architecture/SKILL.md`).
- Frontend and backend keep shipping from one release commit.
- No new infrastructure unless a measurement justifies it.

## Architecture style: keep the modular monolith

<!-- diagram: target-architecture.mmd -->
```mermaid
%% PROPOSED target architecture (TO-BE). Not implemented. Modular monolith retained.
flowchart TB
    subgraph http["HTTP adapters (views, serializers): parse, authorize, map errors"]
        v1["DRF views"]
        v2["signed gateway endpoints"]
        v3["Django admin, read-mostly"]
    end
    subgraph app["Application services per context: one transaction per use case, on_commit side effects"]
        a1["ordering.checkout, cancel_order"]
        a2["payments.start_payment, capture_payment, fail_payment"]
        a3["fulfilment.ship, deliver"]
        a4["returns.approve, receive, close_refunded"]
        a5["catalog.retire_product, retire_category"]
        a6["seller_lifecycle.offboard, readiness"]
    end
    subgraph domain["Domain models: invariants, explicit transition tables, DB constraints"]
        d1["Order, Payment, Shipment, ReturnRequest transition maps"]
        d2["Stock, StockMovement ledger"]
        d3["Settlement ledger"]
    end
    subgraph infra["Infrastructure ports and adapters"]
        i1["PaymentGateway port<br/>adapters: mock (DEBUG), signed bridge, future PSP"]
        i2["Notifier: in-app now, email via Celery"]
        i3["Schedule registry reconciled by initialize_platform"]
    end
    http --> app
    app --> domain
    app --> infra
    v2 --> a2
```

_Source: [diagrams/target-architecture.mmd](diagrams/target-architecture.mmd)_

Each commerce and after-sales app gains an explicit application-service layer:

| Layer | Responsibility | Rule |
| --- | --- | --- |
| HTTP adapters | Parse input (serializers), authorize (permission classes, queryset scoping), call one service, map errors through the global handler | No `transaction.atomic`, no cross-app writes |
| Application services | One function per use case; own the transaction, the lock order and on-commit side effects (events, notifications, Celery publishes) | Called by every entry point: views, signed bridge, admin actions, tasks |
| Domain models | Fields, constraints, invariants of their own aggregate, transition table | No writes to other apps |
| Infrastructure | Gateway port and adapters, mail delivery, schedule registry | Selected by settings; mock adapters only with `DEBUG` |

The returns and settlements apps already follow this shape and are the reference implementation.

## Key changes

| Change | Addresses | Decision record |
| --- | --- | --- |
| `PaymentGateway` port with a DEBUG-only mock adapter and a production adapter; the signed bridge becomes one adapter's callback; capture enablement gets its own setting, independent of `SETTLEMENTS_LEDGER_ENABLED`; bridge contract documented | ARCH-001 | [ADR-0103](adr/0103-payment-gateway-port.md) |
| `capture_payment` service writes the payment event and queues the notification for every entry point | ARCH-002 | [ADR-0101](adr/0101-application-service-layer.md) |
| Catalog entities with history are retired, not deleted; ledger foreign keys become `PROTECT`; protected deletes answer 409 | ARCH-003 | [ADR-0104](adr/0104-retain-history-on-catalog-delete.md) |
| Global DRF exception handler with one error envelope and stable codes | ARCH-015 | covered by ADR-0101 |
| Transition table per aggregate (order, fulfilment, payment, shipment, return); unreachable states implemented or removed | ARCH-007 | [ADR-0102](adr/0102-explicit-state-transitions.md) |
| Dependency rules enforced by a test; seller lifecycle and super-admin aggregation moved out of the identity apps | ARCH-006 | [ADR-0105](adr/0105-module-dependency-rules.md) |
| One schedule registry reconciled at initialization | ARCH-008 | [ADR-0106](adr/0106-schedule-registry.md) |
| Request transaction scope reviewed after measurement; no network I/O in request transactions | ARCH-004 | [ADR-0003](adr/0003-request-scoped-transaction.md) |

## Dependency rules

<!-- diagram: target-dependency-rules.mmd -->
```mermaid
%% PROPOSED dependency rules between contexts (TO-BE). Arrows point to allowed dependencies.
%% Enforced by a stdlib AST test in the backend test suite (see ADR-0105).
flowchart BT
    SH["Shared: notifications, localization, mediaopt, common"]
    IAM["Identity and access: accounts core, rbac"]
    CAT["Catalog: products, content"]
    COM["Commerce: inventory, orders, discounts, payments, shipping, settlements"]
    AFT["After-sales: returns, support, reviews"]
    ORC["Orchestration: seller_lifecycle, super_admin aggregation"]
    PL["Platform read side: analytics, observability"]
    IAM --> SH
    CAT --> IAM
    CAT --> SH
    COM --> CAT
    COM --> IAM
    COM --> SH
    AFT --> COM
    AFT --> CAT
    AFT --> IAM
    ORC --> AFT
    ORC --> COM
    ORC --> IAM
    PL --> AFT
    PL --> COM
    PL --> IAM
```

_Source: [diagrams/target-dependency-rules.mmd](diagrams/target-dependency-rules.mmd)_

- Arrows show allowed module-level imports. Shared services import nothing above them except identity for user references.
- `accounts` and `rbac` import only shared services at module level; anything that needs commerce data moves to an orchestration module.
- Platform apps (analytics, observability) may read from any context but nothing may import them except through permission classes, which move to `rbac` or a shared permissions module.
- Function-local imports that break these rules are listed in an allow-list that may only shrink.

## What not to change

| Option | Why not now | What would change the decision |
| --- | --- | --- |
| Microservices | Checkout, capture, refunds and offboarding rely on single-database transactions and row locks across five apps; splitting them would need distributed transactions or sagas for no measured benefit | Independent scaling or team ownership needs that a modular monolith cannot meet |
| Kubernetes | Target deployment is one host with Compose; no autoscaling requirement exists | Multi-host operation with measured need |
| Event sourcing | Append-only ledgers already give auditability where needed (stock, seller ledger, histories) | Regulatory need to rebuild arbitrary past state |
| CQRS read stores | Analytics reads the primary database; no measured contention | Report queries that measurably affect checkout latency (R-03) |
| Message broker between apps | In-process calls inside one transaction are simpler and consistent | A second deployable that must react to commerce events |
| API versioning | Frontend and API release together | An independently released client |

## Expected outcome

- Every payment entry point produces the same state, events and notifications.
- Adding a use case touches one service module plus its HTTP adapter.
- An import-rule test prevents new cycles; the identity apps can be tested without loading commerce apps.
- Deleting catalog data cannot erase financial or stock history.
- Error responses are predictable for the frontend and documented in OpenAPI.
