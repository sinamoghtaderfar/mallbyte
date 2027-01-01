# Outbound logistics data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [shipping](../../../backend/apps/shipping) · [Migration leaf 0003](../../../backend/apps/shipping/migrations/0003_remove_duplicate_index.py)

Storage contract of the combined drafts at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55), compared with `main` on 1 January 2027. `main` still has one index that repeats another index ([#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59)): `shipping_sh_shipmen_33cb73_idx` on Shipment. Everything else is **IMPLEMENTED** at `4cd0cfdc`. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## Shipment

`shipping.Shipment` → `shipping_shipment` · Restricted · [Source](../../../backend/apps/shipping/models.py)

Delivery for an order or seller fulfilment, including a recipient snapshot and tracking.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `shipment_number` | `shipment_number` | `CharField` / `varchar(40)` | no / no | `—` | unique · max 40 | row |
| `order` | `order_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `orders_order.id` PROTECT | row |
| `seller_fulfillment` | `seller_fulfillment_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `orders_sellerorderfulfillment.id` PROTECT | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` PROTECT | row |
| `carrier` | `carrier` | `CharField` / `varchar(30)` | no / no | `Shipment.CarrierChoices.POST` | max 30 · choices `'post'`, `'dhl'`, `'tipax'`, `'snapbox'`, `'other'` | row |
| `status` | `status` | `CharField` / `varchar(30)` | no / no | `Shipment.StatusChoices.PENDING` | max 30 · choices `'pending'`, `'ready_to_ship'`, `'shipped'`, `'in_transit'`, `'out_for_delivery'`, `'delivered'`, `'failed'`, `'returned'`, `'cancelled'` | row |
| `tracking_number` | `tracking_number` | `CharField` / `varchar(120)` | no / yes | `—` | max 120 | row |
| `tracking_url` | `tracking_url` | `URLField` / `varchar(200)` | no / yes | `—` | max 200 | row |
| `shipping_cost` | `shipping_cost` | `DecimalField` / `numeric(12, 0)` | no / no | `0` | precision 12, scale 0 | row |
| `receiver_name` | `receiver_name` | `CharField` / `varchar(120)` | no / no | `—` | max 120 | Restricted |
| `receiver_phone` | `receiver_phone` | `CharField` / `varchar(20)` | no / no | `—` | max 20 | Restricted |
| `province` | `province` | `CharField` / `varchar(80)` | no / no | `—` | max 80 | row |
| `city` | `city` | `CharField` / `varchar(80)` | no / no | `—` | max 80 | row |
| `address` | `address` | `TextField` / `text` | no / no | `—` | — | Restricted |
| `postal_code` | `postal_code` | `CharField` / `varchar(20)` | no / no | `—` | max 20 | Restricted |
| `notes` | `notes` | `TextField` / `text` | no / yes | `—` | — | row |
| `shipped_at` | `shipped_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `delivered_at` | `delivered_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `cancelled_at` | `cancelled_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Constraint `CheckConstraint: condition=(AND: ('shipping_cost__gte', 0)) name='shipment_shipping_cost_non_negative'`
- Constraint `UniqueConstraint: fields=('seller_fulfillment',) name='unique_active_shipment_per_seller_order' condition=(AND: ('seller_fulfillment__isnull', False), (NOT (AND: ('status__in', ['cancelled', 'returned']))))`
- Index `Index: fields=['order', '-created_at'] name='shipping_sh_order_i_a287c9_idx'`
- Index `Index: fields=['seller_fulfillment', 'status'] name='shipping_sh_seller__1924a6_idx'`
- Index `Index: fields=['user', '-created_at'] name='shipping_sh_user_id_970bf4_idx'`
- Index `Index: fields=['carrier'] name='shipping_sh_carrier_4e959d_idx'`
- Index `Index: fields=['status'] name='shipping_sh_status_0644c6_idx'`
- Index `Index: fields=['tracking_number'] name='shipping_sh_trackin_af3d4f_idx'`
- Index `Index: fields=['-created_at'] name='shipping_sh_created_ee9943_idx'`

## ShipmentEvent

`shipping.ShipmentEvent` → `shipping_shipmentevent` · Restricted · [Source](../../../backend/apps/shipping/models.py)

Carrier or workflow status evidence for one shipment.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `shipment` | `shipment_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `shipping_shipment.id` CASCADE | row |
| `old_status` | `old_status` | `CharField` / `varchar(30)` | no / yes | `—` | max 30 | row |
| `new_status` | `new_status` | `CharField` / `varchar(30)` | no / no | `—` | max 30 | row |
| `message` | `message` | `TextField` / `text` | no / yes | `—` | — | row |
| `data` | `data` | `JSONField` / `jsonb` | no / yes | `builtins.dict` | — | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

- Index `Index: fields=['shipment', '-created_at'] name='shipping_sh_shipmen_d11d1e_idx'`
- Index `Index: fields=['new_status'] name='shipping_sh_new_sta_b121b2_idx'`
- Index `Index: fields=['-created_at'] name='shipping_sh_created_21760a_idx'`
