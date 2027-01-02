# Domain model

> Counts, probes and numbered source references belong to the original architecture audit. The [diagram index](diagrams/README.md) identifies current and historical figures. Use [current architecture](CURRENT.md) for the merged behavior at `a9bf7711`.

Bounded contexts, aggregates, invariants and state machines as implemented at baseline `9f5f2cf`. Entity-level schemas are in [DATABASE_ARCHITECTURE.md](DATABASE_ARCHITECTURE.md).

## Ownership and evidence

**IMPLEMENTED at `4cd0cfdc`**, compared on 1 January 2027 with the combined drafts at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55). The [enforced layer map](../../backend/config/module_layers.py) supplements the historical grouping below. Use the [operational dictionary](DATA_DICTIONARY.md) for table and field definitions.

- The buyer owns the cart and order. The order groups [lines and seller fulfilments](data/orders.md). A fulfilment pairs a seller with an order. On `main` a line references its product and carries sale facts without a seller of its own. In the combined drafts checkout stores the seller in `OrderItem.checkout_seller`, and a database trigger refuses a later change ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)).
- On `main`, seller orders and seller returns filter through the product seller, and seller analytics uses the recorded allocation where present and current product ownership for unallocated lines. Reassignment can therefore affect the interpretation of earlier activity.
- In the combined drafts all of these reads follow [one rule](../../backend/apps/orders/ownership.py) ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), **PENDING PR**). The seller stored at checkout or a financial allocation proves who sold a line, and a contradiction between them proves nothing. A line without proof belongs to no seller and is never filled in from the present catalog. See [historical ownership](../../backend/docs/HISTORICAL_SELLER_OWNERSHIP.md).
- A [shipment](data/shipping.md) records physical progress. A [return item](data/returns.md) refers to an order line. Receipt, restoration and monetary approval have distinct histories. A financial reversal cannot prove physical restocking.
- [Settlement evidence](data/settlements.md) links the payment and return to confirmations and allocation reversals. Credits and debits record seller obligations per currency. Preserve source keys, history and discrepancies. Apply [refund evidence v2](../../backend/docs/REFUND_EVIDENCE_REPORTING.md) before reporting cash.

## Bounded contexts

The code has no explicit context boundary beyond Django apps. The grouping below follows `.claude/skills/mallbyte-architecture/SKILL.md` and moves generic subdomains (notifications, localization, media optimisation) into a separate "Shared" group because nearly every app depends on them.

<!-- diagram: domain-context-map.mmd -->
```mermaid
%% Domain relationship diagram: bounded contexts and their relationships (implemented).
%% Grouping follows .claude/skills/mallbyte-architecture; "Shared" holds generic subdomains.
flowchart TB
    subgraph IAM["Identity and access (core, upstream)"]
        A1["accounts: User, Seller, OTP, MFA, SellerExitCase"]
        A2["rbac: Role, Permission, UserRole, AdminLog"]
    end
    subgraph CAT["Catalog and content"]
        C1["products: Category, Brand, Product, ProductVariant, Wishlist"]
        C2["content: ContentPage, Banner, FAQ, Navigation"]
    end
    subgraph COM["Commerce (core domain)"]
        M1["inventory: Warehouse, Stock, StockMovement, StockTransfer"]
        M2["orders: Cart, Order, OrderItem, SellerOrderFulfillment"]
        M3["discounts: Discount, DiscountUsage"]
        M4["payments: Payment, PaymentEvent"]
        M5["shipping: Shipment, ShipmentEvent"]
        M6["settlements: ItemAllocation, ConfirmedRefund, SellerLedgerEntry, ConfirmedPayout"]
    end
    subgraph AFT["After-sales"]
        R1["returns: ReturnRequest, ReturnItem, ReturnStockRestoration"]
        R2["support: SupportTicket, TicketMessage"]
        R3["reviews: ProductReview"]
    end
    subgraph SH["Shared services (generic)"]
        S1["notifications"]
        S2["localization"]
        S3["mediaopt"]
    end
    subgraph PL["Platform and reporting"]
        P1["analytics (reads commerce, owns reports)"]
        P2["observability"]
    end
    IAM -->|"identity and permissions for all"| CAT
    IAM --> COM
    IAM --> AFT
    C1 -->|"product snapshot copied into OrderItem"| M2
    C1 -->|"Stock per product"| M1
    M2 -->|"reserve and release stock"| M1
    M2 -->|"apply code at checkout"| M3
    M4 -->|"capture marks order paid, converts reservation to sale"| M2
    M5 -->|"per-seller shipment drives order status"| M2
    M6 -->|"allocates order items, posts ledger"| M2
    M6 -->|"verified capture and refund evidence"| M4
    R1 -->|"claims against OrderItem"| M2
    R1 -->|"refund evidence via ConfirmedRefund"| M6
    R1 -->|"restock via StockMovement"| M1
    R2 -->|"optional link to order, product, return"| M2
    R3 -->|"delivered OrderItem required"| M2
    COM --> S1
    AFT --> S1
    CAT --> S2
    CAT --> S3
    P1 -->|"reads"| COM
    P1 -->|"reads"| AFT
```

_Source: [diagrams/domain-context-map.mmd](diagrams/domain-context-map.mmd)_

| Context | Type | Owner apps | Core concepts |
| --- | --- | --- | --- |
| Identity and access | Supporting, upstream of everything | `accounts`, `rbac` | User, security epoch (`auth_version`), seller profile, seller exit case, role, permission |
| Catalog and content | Supporting | `products`, `content` | Category tree, product with moderation status, variants, translations, CMS records |
| Commerce | Core | `inventory`, `orders`, `discounts`, `payments`, `shipping`, `settlements` | Stock and movement ledger, order with seller fulfilments, payment attempt, shipment, allocation and seller ledger |
| After-sales | Core | `returns`, `support`, `reviews` | Return claim and refund evidence, support ticket, review tied to a delivered item |
| Shared | Generic | `notifications`, `localization`, `mediaopt`, `common` | Notification template, language catalog, image job |
| Platform | Generic, read side | `analytics`, `observability` | Report, schedule, request and error log, incident |

## Aggregates and their invariants

Invariants are listed only when the code enforces them; the enforcing mechanism is named.

| Aggregate root | Members | Invariant | Enforced by |
| --- | --- | --- | --- |
| `Stock` (product, warehouse) | — | `0 <= reserved_quantity <= quantity`; one row per product and warehouse | DB constraints `stock_reserved_lte_quantity`, `stock_quantity_non_negative`, `unique_stock_per_product_warehouse`; row lock in `reserve` and `release_reservation` (`backend/apps/inventory/models.py:225-269`) |
| `StockMovement` | — | Immutable; physical quantity changes only through a movement that also records before and after quantities | `StockMovement.save` locks `Stock` and rejects edits (`backend/apps/inventory/models.py:400-454`) |
| `Order` | `OrderItem`, `SellerOrderFulfillment`, `OrderStatusHistory` | Non-negative money; total recomputed on every save; one checkout key per user; one fulfilment per seller | Constraints on `Order`, `OrderItem`, `SellerOrderFulfillment`; `Order.save` (`backend/apps/orders/models.py:260-289`) |
| `Order` (checkout) | — | Price, name and SKU are snapshotted; shipping charge comes from settings; products and sellers must be active and approved; closed stores cannot sell | `CheckoutSerializer.create` (`backend/apps/orders/serializers.py:712-806`) |
| `OrderItem` (combined drafts) | — | The seller recorded at checkout never changes | Trigger `orders_checkout_seller_immutable` from `orders.0006` ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) |
| `Payment` | `PaymentEvent` | At most one successful payment per order; amount positive and equal to order total at capture; verified capture reference unique per provider | Constraints `unique_successful_payment_per_order`, `payment_amount_positive`, `unique_provider_verified_capture_reference`; checks in `Payment.mark_success` |
| `Shipment` | `ShipmentEvent` | One active shipment per seller fulfilment; order must be paid | Constraint `unique_active_shipment_per_seller_order`; `_ensure_paid_order` (`backend/apps/shipping/models.py:133-141`) |
| `ReturnRequest` | `ReturnItem`, `ReturnAttachment`, `ReturnShipment`, history | Approved amount never exceeds requested; one claim line per order item per request; refunded only with matching verified refund evidence | Constraints `return_approved_lte_requested`, `unique_order_item_per_return_request`; `mark_return_refunded` (`backend/apps/returns/services.py:438-494`) |
| `ReturnStockRestoration` | — | Restock once per return item key, positive quantity, saleability confirmed | Constraints `return_restock_*` |
| Settlement ledger | `ItemAllocation`, `ConfirmedRefund`, `RefundAllocation`, `SellerLedgerEntry`, `ConfirmedPayout` | Postings are idempotent and never zero; refunds positive and unique per gateway reference | `unique=True` on `source_key`, `idempotency_key`, `external_reference` (`backend/apps/settlements/models.py:54,113,148-149`); constraints `nonzero_seller_ledger_entry`, `unique_verified_refund_reference` |
| `Discount` | `DiscountUsage` | Usage counter non-negative; one usage per order | Constraint `discount_used_count_non_negative`; `DiscountUsage.order` one-to-one; lock in `apply_discount_to_order` |
| `User` | `Profile`, `Address`, MFA device | Case-insensitive unique email; one default address; one unused OTP per email | Constraints `accounts_user_email_case_insensitive_unique`, `accounts_one_default_address_per_user`, `accounts_otp_one_unused_per_email` |

Orders record whole IRR. Settlement allocations, ledger amounts and confirmed refunds use two decimal places. There is no currency conversion.

## Commerce workflows

| Workflow | Steps | Sequence |
| --- | --- | --- |
| Checkout | lock cart, validate eligibility, create order, reserve stock per item, apply discount, optional allocations, history and notification, clear cart | [DATA_FLOW.md](DATA_FLOW.md#checkout) |
| Payment | create attempt (mock provider only), capture via mock view, demo view or signed bridge | [DATA_FLOW.md](DATA_FLOW.md#payment-capture) |
| Fulfilment | per-seller shipment; order status derived from all seller fulfilments | `Shipment._sync_order_status` (`backend/apps/shipping/models.py:241-295`) |
| Return and refund | submit, approve, customer ships, staff receives, external refund confirmed through bridge, staff marks refunded, optional restock | [DATA_FLOW.md](DATA_FLOW.md#refund) |
| Reservation expiry | Beat task every 60 s cancels expired pending orders through `Order.cancel` | `backend/apps/orders/tasks.py:9-25` |

## State machines

`Payment`, `Shipment` and `ReturnRequest` declare model transition tables. The figures separate normal service paths from additional permitted exits on stored rows. Saves that write status are checked against the stored row; see [validation limits](CURRENT.md#commerce-and-model-boundaries). Order and fulfilment transitions still depend on workflows.

### Order

Writers: `backend/apps/orders/models.py` (`mark_paid`, `cancel`), `backend/apps/orders/fulfillment_workflows.py`, `backend/apps/payments/models.py:251`, `backend/apps/shipping/models.py:241-295`, `backend/apps/settlements/services.py:297-310`.

<!-- diagram: state-order.mmd -->
```mermaid
%% Order state machine (implemented). Writers: orders/models.py, orders/fulfillment_workflows.py,
%% payments/models.py, shipping/models.py (_sync_order_status), settlements/services.py.
stateDiagram-v2
    [*] --> pending_payment: CheckoutSerializer.create
    pending_payment --> paid: Payment.mark_success via Order.mark_paid
    pending_payment --> cancelled: Order.cancel, customer, staff or reservation expiry
    paid --> processing: seller-status, staff update-status, or shipment ready
    paid --> shipped: all seller fulfilments shipped or delivered with at least one shipped
    processing --> shipped: all seller fulfilments shipped or delivered
    shipped --> delivered: all seller fulfilments delivered
    processing --> paid: shipment cancelled, sync recomputes
    shipped --> processing: shipment cancelled, sync recomputes
    shipped --> paid: shipment cancelled, sync recomputes
    paid --> refunded: verified refunds equal captured amount
    processing --> refunded: verified refunds equal captured amount
    shipped --> refunded: verified refunds equal captured amount
    delivered --> refunded: verified refunds equal captured amount
    cancelled --> [*]
    refunded --> [*]
    note right of paid
        payment_status is a separate field:
        unpaid, paid, failed, refunded
    end note
```

_Source: [diagrams/state-order.mmd](diagrams/state-order.mmd)_

`SellerOrderFulfillment.status` reuses `Order.StatusChoices` (`backend/apps/orders/models.py:515-519`). A partial refund leaves the order status unchanged; only a refund equal to the captured amount sets `refunded`.

### Payment

<!-- diagram: state-payment.mmd -->
```mermaid
%% Payment.STATUS_TRANSITIONS in payments/models.py, including the verified settlements path.
stateDiagram-v2
    [*] --> pending: PaymentCreateSerializer.create
    pending --> success: mark_success, mock view, demo or signed capture
    pending --> failed: mark_failed
    pending --> cancelled: Payment.cancel, Order.cancel, or another attempt succeeded
    success --> refunded: verified refunds equal amount
    failed --> cancelled: Payment.cancel
    cancelled --> [*]
    refunded --> [*]
```

_Source: [diagrams/state-payment.mmd](diagrams/state-payment.mmd)_

### Return request

<!-- diagram: state-return.mmd -->
```mermaid
%% Return request state machine (service flow plus additional model rules).
%% Declared but never assigned by API code: draft, under_review, inspecting,
%% refund_pending, replaced, closed.
%% No transition enters closed; ReturnRequest.mark_closed() refuses every other source.
stateDiagram-v2
    [*] --> submitted: create_return_request
    submitted --> approved: approve_return_request
    submitted --> rejected: reject_return_request
    submitted --> cancelled: cancel_return_request
    approved --> waiting_for_item: customer adds return tracking
    approved --> item_received: mark_return_item_received
    waiting_for_item --> item_received: mark_return_item_received
    item_received --> refunded: mark_return_refunded, needs matching ConfirmedRefund total
    rejected --> [*]
    cancelled --> [*]
    refunded --> [*]
    state "Additional model sources without normal inbound API transitions" as reserved {
        draft
        under_review
        inspecting
        refund_pending
    }
    draft --> cancelled
    under_review --> approved
    under_review --> rejected
    under_review --> cancelled
    inspecting --> refunded
    refund_pending --> refunded
    state "Other declared choices without inbound transitions" as unused {
        replaced
        closed
    }
```

_Source: [diagrams/state-return.mmd](diagrams/state-return.mmd)_

The request accepts resolutions `refund`, `replacement`, `store_credit`, `repair` and `other` (`backend/apps/returns/serializers.py:42-45`), but only the refund path has a completing transition. Django admin (enabled only when `DJANGO_ADMIN_ENABLED`, off in production) applies model validation to edits of `status` (`backend/apps/returns/admin.py:70-76` lists it as editable).

### Shipment

<!-- diagram: state-shipment.mmd -->
```mermaid
%% Shipment service flow plus model exits for reserved states.
%% Declared but never assigned: in_transit, out_for_delivery, failed, returned.
stateDiagram-v2
    [*] --> pending: Shipment.create_from_order per seller fulfilment
    pending --> ready_to_ship: mark_ready
    pending --> shipped: mark_shipped
    ready_to_ship --> shipped: mark_shipped
    shipped --> delivered: mark_delivered
    pending --> cancelled: cancel
    ready_to_ship --> cancelled: cancel
    shipped --> cancelled: cancel
    state "Reserved sources without normal inbound service transitions" as reserved {
        in_transit
        out_for_delivery
        failed
        returned
    }
    in_transit --> delivered
    in_transit --> cancelled
    out_for_delivery --> delivered
    out_for_delivery --> cancelled
    failed --> cancelled
    returned --> cancelled
    delivered --> [*]
    cancelled --> [*]
```

_Source: [diagrams/state-shipment.mmd](diagrams/state-shipment.mmd)_

## Cross-domain dependencies

- Commerce depends on Identity for ownership and on RBAC for `can_view_all` and `can_manage` checks (`backend/apps/rbac/commerce.py`).
- Settlements depends on orders, payments and returns at module level; returns depends on settlements for refund amounts (`backend/apps/returns/refund_amounts.py:10-11`), forming a two-way dependency.
- Identity depends on Commerce for seller offboarding readiness and lifecycle checks (`backend/apps/accounts/offboarding_readiness.py:12-16`, `backend/apps/accounts/lifecycle.py:5-7`).
- Checkout depends on Identity for the seller-exit rule (`backend/apps/orders/serializers.py:753-755`) and on Inventory through `Stock.reserve`, which calls `require_commercial_access` in `accounts` (`backend/apps/inventory/models.py:230-232`).

Table ownership is per app by convention only. Cross-app writes happen in orchestrating code, for example `Payment.mark_success` (stock, orders), `Order.cancel` (stock, discounts, payments), `post_verified_refund` (orders, payments) and seller offboarding in `accounts` (products, roles). No rule or check restricts them; [ARCHITECTURE_TO_BE.md](ARCHITECTURE_TO_BE.md) proposes one.
