# Returns and restoration data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [returns](../../../backend/apps/returns) · [Migration leaf 0005](../../../backend/apps/returns/migrations/0005_remove_duplicate_index.py)

Storage contract of the combined drafts at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55), compared with `main` on 1 January 2027. `main` still has one index that repeats another index ([#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59)): `return_order_idx` on ReturnRequest. Everything else is **IMPLEMENTED** at `4cd0cfdc`. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## ReturnAttachment

`returns.ReturnAttachment` → `returns_returnattachment` · Financial · [Source](../../../backend/apps/returns/models.py)

Private evidence linked to a request and optionally a line.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `return_request` | `return_request_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `returns_returnrequest.id` CASCADE | row |
| `return_item` | `return_item_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `returns_returnitem.id` CASCADE | row |
| `uploaded_by` | `uploaded_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `attachment_type` | `attachment_type` | `CharField` / `varchar(32)` | no / no | `ReturnAttachment.AttachmentType.OTHER` | max 32 · choices `'product_photo'`, `'damage_photo'`, `'receipt'`, `'shipping_label'`, `'other'` | row |
| `file` | `file` | `FileField` / `varchar(100)` | no / no | `—` | max 100 | Restricted |
| `caption` | `caption` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |

## ReturnItem

`returns.ReturnItem` → `returns_returnitem` · Financial · [Source](../../../backend/apps/returns/models.py)

Quantity, condition, inspection and requested resolution for a purchased line.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `return_request` | `return_request_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `returns_returnrequest.id` CASCADE | row |
| `order_item` | `order_item_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `orders_orderitem.id` PROTECT | row |
| `quantity` | `quantity` | `PositiveIntegerField` / `integer` | no / no | `1` | `"quantity" >= 0` | row |
| `reason` | `reason` | `CharField` / `varchar(32)` | no / no | `ReturnRequest.Reason.OTHER` | max 32 · choices `'damaged'`, `'wrong_item'`, `'defective'`, `'not_as_described'`, `'size_or_fit'`, `'changed_mind'`, `'late_delivery'`, `'other'` | row |
| `condition` | `condition` | `CharField` / `varchar(32)` | no / no | `ReturnItem.ItemCondition.UNKNOWN` | max 32 · choices `'new'`, `'opened'`, `'used'`, `'damaged'`, `'unknown'` | row |
| `status` | `status` | `CharField` / `varchar(32)` | no / no | `ReturnItem.ItemStatus.REQUESTED` | index · max 32 · choices `'requested'`, `'approved'`, `'rejected'`, `'received'`, `'accepted'`, `'refunded'`, `'replaced'` | row |
| `customer_note` | `customer_note` | `TextField` / `text` | no / yes | `—` | — | Restricted |
| `inspection_note` | `inspection_note` | `TextField` / `text` | no / yes | `—` | — | row |
| `requested_refund_amount` | `requested_refund_amount` | `DecimalField` / `numeric(18, 2)` | no / no | `0` | precision 18, scale 2 | row |
| `approved_refund_amount` | `approved_refund_amount` | `DecimalField` / `numeric(18, 2)` | no / no | `0` | precision 18, scale 2 | row |

- Constraint `UniqueConstraint: fields=('return_request', 'order_item') name='unique_order_item_per_return_request'`
- Constraint `CheckConstraint: condition=(AND: ('quantity__gt', 0)) name='return_item_quantity_positive'`
- Constraint `CheckConstraint: condition=(AND: ('requested_refund_amount__gte', 0)) name='return_item_requested_refund_non_negative'`
- Constraint `CheckConstraint: condition=(AND: ('approved_refund_amount__gte', 0)) name='return_item_approved_refund_non_negative'`
- Constraint `CheckConstraint: condition=(AND: ('approved_refund_amount__lte', F(requested_refund_amount))) name='return_item_approved_lte_requested'`

## ReturnRequest

`returns.ReturnRequest` → `returns_returnrequest` · Financial · [Source](../../../backend/apps/returns/models.py)

Customer case, order and approval lifecycle. An approved amount alone is not a refund.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `request_number` | `request_number` | `CharField` / `varchar(32)` | no / no | `—` | unique · max 32 | row |
| `customer` | `customer_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `order` | `order_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `orders_order.id` PROTECT | row |
| `status` | `status` | `CharField` / `varchar(32)` | no / no | `ReturnRequest.Status.SUBMITTED` | index · max 32 · choices `'draft'`, `'submitted'`, `'under_review'`, `'approved'`, `'rejected'`, `'waiting_for_item'`, `'item_received'`, `'inspecting'`, `'refund_pending'`, `'refunded'`, `'replaced'`, `'cancelled'`, `'closed'` | row |
| `reason` | `reason` | `CharField` / `varchar(32)` | no / no | `ReturnRequest.Reason.OTHER` | max 32 · choices `'damaged'`, `'wrong_item'`, `'defective'`, `'not_as_described'`, `'size_or_fit'`, `'changed_mind'`, `'late_delivery'`, `'other'` | row |
| `requested_resolution` | `requested_resolution` | `CharField` / `varchar(32)` | no / no | `ReturnRequest.RequestedResolution.REFUND` | max 32 · choices `'refund'`, `'replacement'`, `'store_credit'`, `'repair'`, `'other'` | row |
| `refund_method` | `refund_method` | `CharField` / `varchar(32)` | no / no | `ReturnRequest.RefundMethod.ORIGINAL_PAYMENT` | max 32 · choices `'original_payment'`, `'store_credit'`, `'manual'`, `'none'` | row |
| `customer_note` | `customer_note` | `TextField` / `text` | no / yes | `—` | — | Restricted |
| `internal_note` | `internal_note` | `TextField` / `text` | no / yes | `—` | — | row |
| `total_requested_amount` | `total_requested_amount` | `DecimalField` / `numeric(18, 2)` | no / no | `0` | precision 18, scale 2 | row |
| `total_approved_amount` | `total_approved_amount` | `DecimalField` / `numeric(18, 2)` | no / no | `0` | precision 18, scale 2 | row |
| `reviewed_by` | `reviewed_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `reviewed_at` | `reviewed_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `closed_at` | `closed_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |

- Constraint `CheckConstraint: condition=(AND: ('total_requested_amount__gte', 0)) name='return_total_requested_non_negative'`
- Constraint `CheckConstraint: condition=(AND: ('total_approved_amount__gte', 0)) name='return_total_approved_non_negative'`
- Constraint `CheckConstraint: condition=(AND: ('total_approved_amount__lte', F(total_requested_amount))) name='return_approved_lte_requested'`
- Index `Index: fields=['status', '-created_at'] name='return_status_created_idx'`
- Index `Index: fields=['customer', '-created_at'] name='return_customer_created_idx'`

## ReturnShipment

`returns.ReturnShipment` → `returns_returnshipment` · Financial · [Source](../../../backend/apps/returns/models.py)

Reverse logistics details, private label and receipt timing.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `return_request` | `return_request_id` | `OneToOneField` / `bigint` | no / no | `—` | unique · 1:1 → `returns_returnrequest.id` CASCADE | row |
| `carrier` | `carrier` | `CharField` / `varchar(100)` | no / yes | `—` | max 100 | row |
| `tracking_number` | `tracking_number` | `CharField` / `varchar(120)` | no / yes | `—` | index · max 120 | row |
| `tracking_url` | `tracking_url` | `URLField` / `varchar(200)` | no / yes | `—` | max 200 | row |
| `shipping_label` | `shipping_label` | `FileField` / `varchar(100)` | yes / yes | `—` | max 100 | Restricted |
| `shipped_at` | `shipped_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `received_at` | `received_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |

## ReturnStatusHistory

`returns.ReturnStatusHistory` → `returns_returnstatushistory` · Financial · [Source](../../../backend/apps/returns/models.py)

Ordered lifecycle evidence used to validate refund eligibility.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `return_request` | `return_request_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `returns_returnrequest.id` CASCADE | row |
| `old_status` | `old_status` | `CharField` / `varchar(32)` | no / yes | `—` | max 32 | row |
| `new_status` | `new_status` | `CharField` / `varchar(32)` | no / no | `—` | max 32 | row |
| `changed_by` | `changed_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `note` | `note` | `TextField` / `text` | no / yes | `—` | — | row |

- Index `Index: fields=['return_request', '-created_at'] name='return_history_request_idx'`

## ReturnStockRestoration

`returns.ReturnStockRestoration` → `returns_returnstockrestoration` · Financial · [Source](../../../backend/apps/returns/models.py)

Idempotent link between inspection, restored units and a stock movement.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `return_item` | `return_item_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `returns_returnitem.id` PROTECT | row |
| `movement` | `movement_id` | `OneToOneField` / `bigint` | no / no | `—` | unique · 1:1 → `inventory_stockmovement.id` PROTECT | row |
| `warehouse` | `warehouse_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `inventory_warehouse.id` PROTECT | row |
| `quantity` | `quantity` | `PositiveIntegerField` / `integer` | no / no | `—` | `"quantity" >= 0` | row |
| `idempotency_key` | `idempotency_key` | `CharField` / `varchar(128)` | no / no | `—` | max 128 | row |
| `sellable_confirmed` | `sellable_confirmed` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `actor` | `actor_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` PROTECT | row |
| `note` | `note` | `CharField` / `varchar(2000)` | no / yes | `—` | max 2000 | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

- Constraint `UniqueConstraint: fields=('return_item', 'idempotency_key') name='return_restock_item_key_unique'`
- Constraint `CheckConstraint: condition=(AND: ('quantity__gt', 0)) name='return_restock_quantity_positive'`
- Constraint `CheckConstraint: condition=(AND: ('sellable_confirmed', True)) name='return_restock_sellable_confirmed'`
