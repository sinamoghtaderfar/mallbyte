# Design patterns

> Counts, probes and numbered source references belong to the original architecture audit. The [diagram index](diagrams/README.md) identifies current and historical figures. Use [current architecture](CURRENT.md) for the merged behavior at `a9bf7711`.

Patterns that the code actually implements at baseline `9f5f2cf`, followed by observed anti-patterns. Names describe what the code does; they are not claims of textbook completeness.

## Patterns in use

| Pattern | Where | How it is used | Assessment |
| --- | --- | --- | --- |
| Modular monolith | `backend/apps/*` | One Django app per capability, one database, one deployable | Appropriate for the team size and the shared-transaction workflows; boundaries are weakened by cycles (ARCH-006) |
| Active Record with domain methods | `Order.cancel`, `Payment.mark_success`, `Shipment.mark_*`, `Stock.reserve` | Models own locking and state changes | Works, but methods orchestrate other contexts (ARCH-005) |
| Service layer (partial) | `returns/services.py`, `settlements/services.py`, `discounts/services.py`, `accounts/offboarding.py` | Function-style use cases with `@transaction.atomic` and keyword-only arguments | Best-structured code in the backend; the target for other apps |
| Append-only ledger | `StockMovement`, `SellerLedgerEntry`, `OrderStatusHistory`, `PaymentEvent`, `ShipmentEvent`, `ReturnStatusHistory` | Immutable rows recording every change; `StockMovement.save` refuses edits | Strong auditability; undermined only by catalog cascades (ARCH-003) |
| Pessimistic locking with fixed lock order | Commerce models and services | `select_for_update` in a documented order (order, payment, stock; order, return) | Correct choice for stock and money under concurrency |
| Idempotency key | Checkout, signed financial events, ledger `source_key` | Database uniqueness plus fingerprint comparison | Makes client retries and gateway replays safe |
| Snapshot | `OrderItem.product_name`, `product_sku`, `unit_price`; order address fields | Copies mutable data at checkout | Correct for order history |
| Derived aggregate status | `Shipment._sync_order_status` | Order status computed from all seller fulfilments | Good fit for multi-seller orders |
| Signed webhook (inbound port) | `SignedBridgeView` | HMAC with timestamp window and per-purpose secrets; DRF auth disabled | Sound contract, missing documentation and coupled to the ledger flag (ARCH-001) |
| Transactional outbox (light) | `SecurityNotice` rows retried by Beat; `AnalyticsGeneratedReport` pending rows re-dispatched | Durable row first, publish after commit, periodic retry | Reliable delivery without new infrastructure |
| After-commit dispatch | `transaction.on_commit` for Celery publishes | Tasks never see uncommitted rows | Consistently applied where used |
| Singleton via advisory lock | `SingletonDatabaseScheduler`, `initialize_platform` | `pg_try_advisory_lock` on a dedicated connection, verified each tick | Prevents duplicate schedulers and concurrent migrations |
| Fail-closed configuration | `build_cache_settings`, production settings | Refuses LocMem cache without DEBUG; forces secure cookies, disables mock payments | Prevents silent misconfiguration |
| Fail-open instrumentation | `RequestLogMiddleware` | Logging errors never fail the request | Right trade-off for monitoring |
| Strategy by settings | `shipping_charge`, `reservation_deadline` | Server-owned policy in one function each | Simple seam for future pricing rules |
| Frontend feature modules | `frontend/src/features/<domain>/` | API, types and components per domain | Clear and consistent |
| Session generation guard | `frontend/src/lib/auth/session-storage.ts`, stores | Responses from an older session are dropped | Prevents cross-account data bleed in the SPA |
| Design-system kit | `frontend/src/components/ui/` | Shared primitives and tokens | Keeps UI consistent without a component library |

## Anti-patterns observed

| Anti-pattern | Evidence | Finding |
| --- | --- | --- |
| Business transaction inside a serializer | `CheckoutSerializer.create` locks rows in seven tables and writes to at least eight | ARCH-005 |
| Side effects in the view instead of the domain operation | At baseline only the mock view wrote both. Now `Payment.mark_success` owns the event and notification. | ARCH-002 |
| God module | The original 1,631-line analytics module, now a [service package](../../backend/apps/analytics/services/); views over 900 lines in `accounts` and `support` | ARCH-013 |
| Cyclic dependencies hidden by function-local imports | 17-app strongly connected component | ARCH-006 |
| Misleading module names | `services.py` in `orders`, `payments`, `shipping`, `inventory` hold only notification helpers | ARCH-005 |
| Implicit state machine and dead states | Three models now have transition tables. Six return and four shipment choices have no ordinary inbound API transition. | ARCH-007 |
| Schedule ownership | One registry and a runtime probe now cover the distributed installers | ARCH-008 |
| Per-call-site error mapping | Existing local shapes remain. Global handling now covers unhandled Django validation and protected or restricted deletion. | ARCH-015 |
| Dead code left after a design change | `clear_user_permissions_cache` deletes a key never written | ARCH-011 |

Patterns deliberately **not** present and not recommended without new evidence: microservices, message bus between apps, CQRS read stores, event sourcing, Kubernetes. Reasons are in [ARCHITECTURE_TO_BE.md](ARCHITECTURE_TO_BE.md#what-not-to-change).
