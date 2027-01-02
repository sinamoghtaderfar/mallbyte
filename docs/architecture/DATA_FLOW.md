# Data flow

> Counts, probes and numbered source references belong to the original architecture audit. The [diagram index](diagrams/README.md) identifies current and historical figures. Use [current architecture](CURRENT.md) for the merged behavior at `a9bf7711`.

How data moves through Mallbyte, as implemented at baseline `9f5f2cf`. Transaction boundaries depend on the operation; asynchronous flows go through Celery. Authentication sequences are in [API_ARCHITECTURE.md](API_ARCHITECTURE.md).

## Commerce data flow

At `4cd0cfdc`, dashed edges show where `SETTLEMENTS_LEDGER_ENABLED` gates checkout allocations, capture postings and the signed bridge. The [posting services](../../backend/apps/settlements/services.py) can also be called directly by trusted code. The flag does not determine how recorded refunds are reported. In the combined drafts the receipt of a signed capture is stored even while the flag is off ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)). See [the read path](../product/APP_FLOW.md#from-refund-evidence-to-platform-cash).

<!-- diagram: dataflow-commerce.mmd -->
```mermaid
%% Data flow: cart to settlement (implemented). Dashed edges show the ledger-enabled checkout, capture and signed bridge paths.
flowchart LR
    cart[("Cart, CartItem")]
    order[("Order, OrderItem snapshot,<br/>SellerOrderFulfillment")]
    stock[("Stock.reserved_quantity")]
    ledger[("StockMovement sale, return")]
    pay[("Payment, PaymentEvent")]
    alloc[("ItemAllocation")]
    sle[("SellerLedgerEntry")]
    ship[("Shipment, ShipmentEvent")]
    ret[("ReturnRequest, ReturnItem")]
    cref[("ConfirmedRefund, RefundAllocation")]
    payout[("ConfirmedPayout")]
    notif[("Notification")]
    hist[("OrderStatusHistory, fulfilment history")]

    cart -->|"checkout: copy price, name, SKU"| order
    order -->|"reserve per item, first active warehouse"| stock
    order -.->|"build_order_allocations"| alloc
    order -->|"payment attempt"| pay
    pay -->|"capture: release reservation"| stock
    pay -->|"capture: negative sale movement"| ledger
    pay -.->|"post_captured_payment"| sle
    order -->|"per seller"| ship
    ship -->|"aggregate status sync"| order
    order -->|"delivered items"| ret
    ret -.->|"signed refund confirmation"| cref
    cref -->|"seller reversal"| sle
    ret -->|"manual restock"| ledger
    bridge["Signed payout bridge"] -.->|"verified confirmation"| payout
    payout -->|"payout debit"| sle
    order --> hist
    pay -->|"payment_successful"| notif
    order --> notif
    ret --> notif
    ship --> notif
```

_Source: [diagrams/dataflow-commerce.mmd](diagrams/dataflow-commerce.mmd)_

## Checkout

<!-- diagram: seq-checkout.mmd -->
```mermaid
%% Sequence: checkout and order creation (implemented).
%% orders/views.py checkout action -> CheckoutSerializer.create in orders/serializers.py
sequenceDiagram
    autonumber
    actor C as Customer
    participant FE as Next.js client
    participant V as OrderViewSet.checkout
    participant S as CheckoutSerializer
    participant DB as PostgreSQL
    participant ST as Stock.reserve
    participant D as discounts.services
    C->>FE: confirm address and code
    FE->>V: POST /api/orders/orders/checkout/
    Note over FE,V: Current UI omits the optional replay key. API callers can provide it.
    V->>S: is_valid, save
    S->>DB: atomic, lock Cart
    alt API caller supplied a key already used by this user
        S->>DB: find Order by user and checkout_key
        S-->>V: same order, or 400 if fingerprint differs
    else new checkout
        S->>DB: lock cart items, seller accounts shared, products, seller profiles
        S->>S: reject closed stores, inactive or unapproved products and sellers
        S->>S: server shipping_charge, reject client mismatch
        S->>D: validate_discount_for_cart
        S->>DB: create Order pending_payment with reservation_expires_at
        loop each cart item
            S->>ST: reserve in first active warehouse with enough stock
            ST->>DB: lock Stock row, reserved_quantity plus quantity
            S->>DB: create OrderItem with locked checkout seller and SellerOrderFulfillment
        end
        S->>D: apply_discount_to_order, lock Discount, used_count plus 1
        opt SETTLEMENTS_LEDGER_ENABLED
            S->>DB: build_order_allocations
        end
        S->>DB: OrderStatusHistory, Notification order_created
        S->>DB: clear cart
    end
    V-->>FE: 201 order
```

_Source: [diagrams/seq-checkout.mmd](diagrams/seq-checkout.mmd)_

- The [API](../../backend/apps/orders/serializers.py) accepts an optional `Idempotency-Key` header or `idempotency_key` body field and rejects conflicting fingerprints. The [browser caller](../../frontend/src/features/orders/api.ts) omits this key at `4cd0cfdc`.
- Stock is allocated to the first active warehouse that can cover the full line quantity; lines are never split across warehouses (`CheckoutSerializer` in `backend/apps/orders/serializers.py`).
- Notifications are database rows created inside the checkout transaction, so a rollback removes them as well.
- `main` locks the seller accounts exclusively, so a purchase waits for every open request and report of that seller. The diagram shows the shared locks of the combined drafts ([#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53)). The [lock order](../finance/README.md#locks-and-concurrency) of every operation is described with the financial system.

## Payment capture

ARCH-001 remains intentionally deferred. The mock provider is deliberate. Signed confirmations record external events and do not implement a payment provider.

<!-- diagram: seq-payment-capture.mmd -->
```mermaid
%% Sequence: payment attempt and capture (implemented). Three entry points reach
%% Payment.mark_success; this shared method writes the payment_success event and notification.
sequenceDiagram
    autonumber
    actor C as Customer
    participant FE as Next.js payment simulator
    participant PV as PaymentViewSet
    participant DM as DemoCaptureView
    participant BR as CaptureConfirmationView
    participant PSP as Gateway adapter, external
    participant PM as Payment.mark_success
    participant DB as PostgreSQL
    C->>FE: pay
    FE->>PV: POST /api/payments/payments/ provider mock
    PV->>DB: lock Order, recheck pending and reservation, reuse matching pending attempt or create Payment and payment_created event
    alt DEBUG with SETTLEMENTS_ALLOW_MOCK_SUCCESS
        FE->>PV: POST /api/payments/payments/{id}/mark-success/
        PV->>PM: mark_success
    else DEBUG with demo and ledger enabled
        Note over FE,DM: active superuser and mock payment required
        FE->>DM: POST /api/settlements/demo/capture/
        DM->>PM: mark_success for a new capture
    else signed bridge
        PSP->>BR: POST /api/settlements/integrations/capture-confirmed/ HMAC
        BR->>DB: lock Order then Payment, check provider, amount, currency, duplicate reference
        Note over BR: provider mock rejected unless signed mock events are allowed, DEBUG only
        BR->>DB: commit the receipt as PaymentEvent before any posting
        Note over BR: ledger disabled, receipt kept for review and answer 503
        BR->>PM: mark_success in a second transaction, needs SETTLEMENTS_LEDGER_ENABLED
        Note over BR: a refused posting keeps the receipt, adds capture_requires_review and answers 409
    end
    PM->>DB: lock Order then Payment, verify pending, amount, reservation not expired
    loop each OrderItem
        PM->>DB: lock Stock, release reservation, StockMovement sale negative quantity
    end
    PM->>DB: Payment success, Order.mark_paid
    opt SETTLEMENTS_LEDGER_ENABLED
        PM->>DB: post_captured_payment ledger entries
    end
    PM->>DB: fulfilments paid with history, OrderStatusHistory, cancel other pending attempts
    PM->>DB: PaymentEvent payment_success and Notification payment_successful on transition
```

_Source: [diagrams/seq-payment-capture.mmd](diagrams/seq-payment-capture.mmd)_

- The only provider a client can choose is `mock` (`backend/apps/payments/serializers.py:171-176`).
- Production settings force `SETTLEMENTS_ALLOW_MOCK_SUCCESS`, `SETTLEMENTS_ALLOW_SIGNED_MOCK_EVENTS` and `SETTLEMENTS_DEMO_ENABLED` to false (`backend/config/settings/production.py:9-11`), and the signed bridge answers 503 while the ledger flag is off (`backend/apps/settlements/gateway_bridge.py`). With the shipped configuration no request can complete a payment in production until a real provider integration exists (ARCH-001, a production-readiness limitation confirmed by code reading). The development mock flow is unaffected.
- ARCH-002 recorded a baseline omission on bridge and demo paths. [Payment.mark_success](../../backend/apps/payments/models.py) now creates `payment_success` and the `payment_successful` notification in the capture transaction for all three entry points. Replaying a successful transition does not issue a second success notification.
- On `main` a refused signed capture leaves no trace. In the combined drafts the receipt is committed first, as the diagram shows. `capture_discrepancy` marks a message that contradicts the payment, and `capture_requires_review` a receipt that could not be posted ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)). Nobody is informed automatically: an operator finds both in the payment events.

## Refund

<!-- diagram: seq-refund.mmd -->
```mermaid
%% Sequence: return approval, verified refund and closing (implemented).
%% returns/services.py, settlements/gateway_bridge.py, settlements/services.py
sequenceDiagram
    autonumber
    actor C as Customer
    actor A as Returns staff
    participant RV as ReturnRequestViewSet
    participant RS as returns.services
    participant PSP as Gateway adapter, external
    participant BR as RefundConfirmationView
    participant SS as post_verified_refund
    participant DB as PostgreSQL
    C->>RV: POST /api/returns/requests/ items, reason, resolution
    RV->>RS: create_return_request, status submitted
    A->>RV: POST approve with approved amounts
    RV->>RS: approve_return_request, status approved
    C->>RV: POST requests/id/shipment/ tracking, status waiting_for_item
    A->>RV: POST mark-received
    RV->>RS: status item_received
    Note over A,PSP: money movement happens outside Mallbyte
    PSP->>BR: POST /api/settlements/integrations/refund-confirmed/ HMAC
    BR->>SS: post_verified_refund
    SS->>DB: lock seller accounts shared and the ledger of each seller
    SS->>DB: lock Order, Payment, ReturnRequest, allocations, return items
    SS->>DB: ConfirmedRefund, RefundAllocation, seller ledger debit
    opt total confirmed equals captured amount
        SS->>DB: Payment refunded, Order refunded, OrderStatusHistory
    end
    A->>RV: POST mark-refunded
    RV->>RS: require valid refunds equal positive total_approved_amount
    RS->>DB: status refunded, items refunded, history, notification
    opt saleable goods
        A->>RV: POST requests/id/items/item_id/restock/
        RV->>DB: StockMovement return, ReturnStockRestoration
    end
```

_Source: [diagrams/seq-refund.mmd](diagrams/seq-refund.mmd)_

The adapter records an external fact. [Completion](../../backend/apps/returns/services.py) requires a positive approved amount matched by valid confirmations, even with ledger generation disabled. [Evidence validation](../../backend/apps/settlements/refund_evidence.py) checks historical status and reversal integrity independently of signature acceptance. `main` locks the order first and the sellers last. The diagram shows the order of the combined drafts ([#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83)).

## Inventory reservation

<!-- diagram: flow-inventory-reservation.mmd -->
```mermaid
%% Inventory reservation lifecycle (implemented). Quantities refer to one Stock row
%% (product, warehouse). Physical quantity changes only through StockMovement.save.
flowchart TD
    start(["Checkout item"]) --> pick["Lock active-warehouse Stock rows ordered by pk<br/>CheckoutSerializer in orders/serializers.py"]
    pick --> enough{"quantity - reserved >= requested?"}
    enough -->|"no, try next warehouse"| pick
    enough -->|"none left"| fail(["400 Not enough stock"])
    enough -->|"yes"| reserve["Stock.reserve<br/>commercial access check, lock, reserved += n"]
    reserve --> held(["Held until Order.reservation_expires_at<br/>ORDER_RESERVATION_TTL_SECONDS, default 1800"])
    held --> cap{"Outcome"}
    cap -->|"capture"| sale["Payment.mark_success<br/>release_reservation, then StockMovement sale -n<br/>quantity -= n"]
    cap -->|"customer cancel"| rel["Order.cancel<br/>release_reservation, restore discount usage,<br/>cancel pending payments"]
    cap -->|"TTL passed"| exp["Beat every 60 s: expire_pending_orders<br/>calls Order.cancel per order"]
    exp --> rel
    sale --> later{"Return accepted and saleable?"}
    later -->|"yes, staff confirms"| restock["StockMovement return +n<br/>ReturnStockRestoration"]
    later -->|"no"| done(["Done"])
    rel --> done
    restock --> done
```

_Source: [diagrams/flow-inventory-reservation.mmd](diagrams/flow-inventory-reservation.mmd)_

A failed payment keeps the reservation (`Payment.mark_failed` docstring, `backend/apps/payments/models.py:335-340`); the customer can retry until `reservation_expires_at`, after which the Beat task cancels the order.

## Celery task processing

<!-- diagram: flow-celery-processing.mmd -->
```mermaid
%% Celery task processing (implemented). One default queue; no task routes are configured.
flowchart LR
    subgraph producers["Producers"]
        req["API requests<br/>on_commit enqueue"]
        beatp["Celery Beat x1"]
        cmd["management commands"]
    end
    subgraph schedules["Schedule sources"]
        s1["CELERY_BEAT_SCHEDULE in settings<br/>retry-security-notices 300 s<br/>expire-pending-order-reservations 60 s"]
        s2["setup_observability_scheduler<br/>run by initialize_platform"]
        s3["mediaopt.runtime.reconcile_schedules<br/>run by initialize_platform and Beat start"]
        s4["setup_analytics_report_scheduler<br/>initialize_platform, every minute"]
        s5["install_financial_audit_schedule<br/>manual, opt-in"]
    end
    registry["observability.schedules.registry<br/>verify_platform_runtime schedules"] -.->|"checks database rows"| schedules
    broker[("Redis broker, root DB 0")]
    results[("Redis results, root DB 2, remote examples DB 1")]
    worker["celery_worker<br/>CELERY_TASK_TIME_LIMIT 30 min"]
    subgraph tasks["Registered tasks"]
        t1["apps.accounts.tasks.retry_security_notices"]
        t2["apps.orders.tasks.expire_pending_orders"]
        t3["observability: health snapshot, cleanup,<br/>AI diagnosis"]
        t4["mediaopt: optimize_image, backfill, probes"]
        t5["analytics: generate report, run due schedules"]
        t6["settlements: daily, manual and recovery audits"]
    end
    tl[("CeleryTaskLog via signals")]
    s1 & s2 & s3 & s4 & s5 --> beatp
    beatp --> broker
    req --> broker
    cmd --> broker
    broker --> worker
    worker --> t1 & t2 & t3 & t4 & t5 & t6
    worker --> results
    worker --> tl
```

_Source: [diagrams/flow-celery-processing.mmd](diagrams/flow-celery-processing.mmd)_

| Aspect | Implementation | Evidence |
| --- | --- | --- |
| Broker and results | Redis; JSON serialization only | `backend/config/settings/base.py:245-258` |
| Enqueue after commit | `transaction.on_commit` for report generation, media jobs, security notices and AI diagnosis | `backend/apps/analytics/tasks.py:140,153`, `backend/apps/mediaopt/apps.py:32-35`, `backend/apps/accounts/security_mail.py:25`, `backend/apps/observability/workflow_views.py:223-231` |
| Direct enqueue | Manual financial audit calls `.delay()` inside the request (and its transaction) and answers 503 if the broker is unavailable | `backend/apps/settlements/monitoring_views.py:86-100` |
| Retries | Explicit on settlement audits, report generation; `acks_late` and `reject_on_worker_lost` on image optimisation | `backend/apps/settlements/tasks.py:25-58`, `backend/apps/mediaopt/tasks.py:14` |
| Time limits | Global hard limit 30 minutes; per-task soft limits on media tasks | `backend/config/settings/base.py:262` |
| Queues | One default queue; no `task_routes` | `backend/config/settings/base.py` (no routing settings) |
| Visibility | `CeleryTaskLog` rows from `task_prerun` / `task_postrun` signals | `backend/apps/observability/signals.py` |
| Restart after a lost worker | The dispatcher starts a generated report again when its claim is too old. In the combined drafts three times at most ([#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62)), and no longer after a failed read ([#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68)) | `backend/apps/analytics/tasks.py` |

Failure behaviour: if Redis is down, `.delay()` raises inside the calling request. Media optimisation and security notices register their publish with `on_commit(..., robust=True)`, and analytics report dispatch catches publish errors and leaves a pending row for the scheduler (`backend/apps/analytics/tasks.py:97-103`); AI diagnosis marks the diagnosis failed when the publish fails. In all these paths the committed business transaction stands. The manual financial audit view publishes before commit and returns 503 on a broker error. Missed scheduled work (reservation expiry, notice retries) resumes on the next Beat tick once the broker is back.

## Observability and reporting data flow

<!-- diagram: dataflow-observability.mmd -->
```mermaid
%% Data flow: observability and reporting (implemented).
flowchart LR
    req["HTTP request"] --> mw["RequestLogMiddleware"]
    mw -->|"insert after response, fail-open"| rl[("RequestLog")]
    mw -->|"process_exception"| el[("ErrorLog")]
    beat["Celery Beat"] -->|"collect snapshot task"| hs[("SystemHealthSnapshot")]
    beat -->|"cleanup task, retention days from settings"| rl
    beat --> el
    celerysig["Celery task_prerun / task_postrun signals"] --> ctl[("CeleryTaskLog")]
    beat -.->|"same cleanup task, optional and off by default"| ctl
    rl --> metrics["metrics.py<br/>cached 30 s in default cache"]
    el --> metrics
    metrics --> dash["/api/observability/ dashboards"]
    el --> inc[("Incident")]
    inc -->|"optional Celery task"| ai[("AIDiagnosis")]
    ai -.->|"configured provider, scrubbed context"| provider["OpenAI or Groq"]
    commerce[("orders, payments, returns,<br/>settlements tables")] -->|"read-only aggregates"| an["analytics services"]
    an --> rep[("AnalyticsGeneratedReport<br/>file in private storage")]
```

_Source: [diagrams/dataflow-observability.mmd](diagrams/dataflow-observability.mmd)_

- Retention: request logs, health snapshots and resolved error logs 30 days, audit log 365 days by default (`OBSERVABILITY_LOG_RETENTION_DAYS`, `OBSERVABILITY_AUDIT_RETENTION_DAYS`), applied by the cleanup task that `setup_observability_scheduler` installs.
- The same task can delete finished tasks from the Celery task log. This is off by default: [task log retention](../../backend/docs/observability/RUNBOOK_TASK_LOG_RETENTION.md).
- A report or export that a person waits for is computed inside the request. In the combined drafts it first needs a free slot and then has 12 or 45 seconds. Otherwise the answer is 503: [reports and exports](../finance/README.md#reports-and-exports).
- Production disables storing tracebacks, exception messages and task results (`backend/config/settings/production.py`, end of file).
- Analytics reads operational tables directly; there is no separate reporting store. Generated report files go to private storage (`backend/apps/analytics/models.py:299-302`).
