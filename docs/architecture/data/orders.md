# Ordering and fulfilment data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [orders](../../../backend/apps/orders) · [Migration leaf 0006](../../../backend/apps/orders/migrations/0006_checkout_seller.py)

Storage contract of the combined drafts at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55), compared with `main` on 1 January 2027. `main` does not have this column yet: `checkout_seller` in OrderItem ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)). Everything else is **IMPLEMENTED** at `4cd0cfdc`. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## Cart

`orders.Cart` → `orders_cart` · Financial · [Source](../../../backend/apps/orders/models.py)

Mutable shopping session for a buyer. It confers no stock entitlement.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `user` | `user_id` | `OneToOneField` / `bigint` | no / no | `—` | unique · 1:1 → `accounts_user.id` CASCADE | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

## CartItem

`orders.CartItem` → `orders_cartitem` · Financial · [Source](../../../backend/apps/orders/models.py)

Requested product and quantity at a provisional unit price.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `cart` | `cart_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `orders_cart.id` CASCADE | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` CASCADE | row |
| `quantity` | `quantity` | `PositiveIntegerField` / `integer` | no / no | `1` | `"quantity" >= 0` | row |
| `unit_price` | `unit_price` | `DecimalField` / `numeric(12, 0)` | no / no | `0` | precision 12, scale 0 | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Constraint `UniqueConstraint: fields=('cart', 'product') name='unique_product_per_cart'`
- Constraint `CheckConstraint: condition=(AND: ('quantity__gt', 0)) name='cart_item_quantity_positive'`
- Constraint `CheckConstraint: condition=(AND: ('unit_price__gte', 0)) name='cart_item_unit_price_non_negative'`

## Order

`orders.Order` → `orders_order` · Financial · [Source](../../../backend/apps/orders/models.py)

Customer commitment, idempotency fingerprint, totals, delivery snapshot and reservation deadline.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `order_number` | `order_number` | `CharField` / `varchar(40)` | no / no | `—` | unique · max 40 | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` PROTECT | row |
| `checkout_key` | `checkout_key` | `CharField` / `varchar(128)` | no / yes | `''` | max 128 | row |
| `checkout_fingerprint` | `checkout_fingerprint` | `CharField` / `varchar(64)` | no / yes | `''` | max 64 | row |
| `reservation_expires_at` | `reservation_expires_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | index | row |
| `status` | `status` | `CharField` / `varchar(30)` | no / no | `Order.StatusChoices.PENDING_PAYMENT` | max 30 · choices `'pending_payment'`, `'paid'`, `'processing'`, `'shipped'`, `'delivered'`, `'cancelled'`, `'refunded'` | row |
| `payment_status` | `payment_status` | `CharField` / `varchar(20)` | no / no | `Order.PaymentStatusChoices.UNPAID` | max 20 · choices `'unpaid'`, `'paid'`, `'failed'`, `'refunded'` | row |
| `subtotal` | `subtotal` | `DecimalField` / `numeric(12, 0)` | no / no | `0` | precision 12, scale 0 | row |
| `discount_amount` | `discount_amount` | `DecimalField` / `numeric(12, 0)` | no / no | `0` | precision 12, scale 0 | row |
| `shipping_cost` | `shipping_cost` | `DecimalField` / `numeric(12, 0)` | no / no | `0` | precision 12, scale 0 | row |
| `tax_amount` | `tax_amount` | `DecimalField` / `numeric(12, 0)` | no / no | `0` | precision 12, scale 0 | row |
| `total_amount` | `total_amount` | `DecimalField` / `numeric(12, 0)` | no / no | `0` | precision 12, scale 0 | row |
| `receiver_name` | `receiver_name` | `CharField` / `varchar(120)` | no / no | `—` | max 120 | Restricted |
| `receiver_phone` | `receiver_phone` | `CharField` / `varchar(20)` | no / no | `—` | max 20 | Restricted |
| `province` | `province` | `CharField` / `varchar(80)` | no / no | `—` | max 80 | row |
| `city` | `city` | `CharField` / `varchar(80)` | no / no | `—` | max 80 | row |
| `address` | `address` | `TextField` / `text` | no / no | `—` | — | Restricted |
| `postal_code` | `postal_code` | `CharField` / `varchar(20)` | no / no | `—` | max 20 | Restricted |
| `customer_note` | `customer_note` | `TextField` / `text` | no / yes | `—` | — | Restricted |
| `admin_note` | `admin_note` | `TextField` / `text` | no / yes | `—` | — | row |
| `paid_at` | `paid_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `cancelled_at` | `cancelled_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `delivered_at` | `delivered_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Constraint `UniqueConstraint: fields=('user', 'checkout_key') name='unique_checkout_key_per_user' condition=(NOT (AND: ('checkout_key', '')))`
- Constraint `CheckConstraint: condition=(AND: ('subtotal__gte', 0)) name='order_subtotal_non_negative'`
- Constraint `CheckConstraint: condition=(AND: ('discount_amount__gte', 0)) name='order_discount_non_negative'`
- Constraint `CheckConstraint: condition=(AND: ('shipping_cost__gte', 0)) name='order_shipping_cost_non_negative'`
- Constraint `CheckConstraint: condition=(AND: ('tax_amount__gte', 0)) name='order_tax_non_negative'`
- Constraint `CheckConstraint: condition=(AND: ('total_amount__gte', 0)) name='order_total_non_negative'`
- Index `Index: fields=['order_number'] name='orders_orde_order_n_f3ada5_idx'`
- Index `Index: fields=['user', '-created_at'] name='orders_orde_user_id_0ae59f_idx'`
- Index `Index: fields=['status'] name='orders_orde_status_c6dd84_idx'`
- Index `Index: fields=['payment_status'] name='orders_orde_payment_bc131d_idx'`
- Index `Index: fields=['-created_at'] name='orders_orde_created_f0ce29_idx'`

## OrderItem

`orders.OrderItem` → `orders_orderitem` · Financial · [Source](../../../backend/apps/orders/models.py)

Purchased line with warehouse, quantity, name, SKU and price. In the combined drafts `checkout_seller` records who sold it. It is empty in lines from before [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) and is never filled in later.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `order` | `order_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `orders_order.id` CASCADE | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` PROTECT | row |
| `checkout_seller` | `checkout_seller_id` | `ForeignKey` / `bigint` | yes / no | `—` | index · FK → `accounts_user.id` PROTECT · not editable | row |
| `warehouse` | `warehouse_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `inventory_warehouse.id` PROTECT | row |
| `product_name` | `product_name` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `product_sku` | `product_sku` | `CharField` / `varchar(100)` | no / no | `—` | max 100 | row |
| `quantity` | `quantity` | `PositiveIntegerField` / `integer` | no / no | `—` | `"quantity" >= 0` | row |
| `unit_price` | `unit_price` | `DecimalField` / `numeric(12, 0)` | no / no | `—` | precision 12, scale 0 | row |
| `total_price` | `total_price` | `DecimalField` / `numeric(12, 0)` | no / no | `—` | precision 12, scale 0 | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

- Constraint `CheckConstraint: condition=(AND: ('quantity__gt', 0)) name='order_item_quantity_positive'`
- Trigger `orders_checkout_seller_immutable` refuses every change of a recorded `checkout_seller`. See [migration 0006](../../../backend/apps/orders/migrations/0006_checkout_seller.py) and [historical ownership](../../../backend/docs/HISTORICAL_SELLER_OWNERSHIP.md).
- Constraint `CheckConstraint: condition=(AND: ('unit_price__gte', 0)) name='order_item_unit_price_non_negative'`
- Constraint `CheckConstraint: condition=(AND: ('total_price__gte', 0)) name='order_item_total_price_non_negative'`

## OrderStatusHistory

`orders.OrderStatusHistory` → `orders_orderstatushistory` · Financial · [Source](../../../backend/apps/orders/models.py)

Order transition record for support and reconciliation.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `order` | `order_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `orders_order.id` CASCADE | row |
| `old_status` | `old_status` | `CharField` / `varchar(30)` | no / yes | `—` | max 30 | row |
| `new_status` | `new_status` | `CharField` / `varchar(30)` | no / no | `—` | max 30 | row |
| `changed_by` | `changed_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `note` | `note` | `TextField` / `text` | no / yes | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

## SellerOrderFulfillment

`orders.SellerOrderFulfillment` → `orders_sellerorderfulfillment` · Financial · [Source](../../../backend/apps/orders/models.py)

Seller-specific work on a shared order. Use this grain for progress.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `order` | `order_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `orders_order.id` CASCADE | row |
| `seller` | `seller_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` PROTECT | row |
| `status` | `status` | `CharField` / `varchar(30)` | no / no | `Order.StatusChoices.PENDING_PAYMENT` | max 30 · choices `'pending_payment'`, `'paid'`, `'processing'`, `'shipped'`, `'delivered'`, `'cancelled'`, `'refunded'` | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Constraint `UniqueConstraint: fields=('order', 'seller') name='unique_order_seller_fulfillment'`
- Index `Index: fields=['order', 'seller'] name='orders_sell_order_i_e5fd49_idx'`
- Index `Index: fields=['seller', 'status'] name='orders_sell_seller__e4cc5f_idx'`

## SellerOrderFulfillmentHistory

`orders.SellerOrderFulfillmentHistory` → `orders_sellerorderfulfillmenthistory` · Financial · [Source](../../../backend/apps/orders/models.py)

Who changed one seller's progress and when.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `fulfillment` | `fulfillment_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `orders_sellerorderfulfillment.id` CASCADE | row |
| `old_status` | `old_status` | `CharField` / `varchar(30)` | no / yes | `—` | max 30 | row |
| `new_status` | `new_status` | `CharField` / `varchar(30)` | no / no | `—` | max 30 | row |
| `changed_by` | `changed_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `note` | `note` | `TextField` / `text` | no / yes | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
