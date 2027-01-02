# Warehouse operations data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [inventory](../../../backend/apps/inventory) · [Migration leaf 0007](../../../backend/apps/inventory/migrations/0007_remove_duplicate_indexes.py)

Storage contract of the combined drafts at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55), compared with `main` on 1 January 2027. `main` still has 4 indexes that repeat another index ([#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59)): `inventory_s_product_112b63_idx` and `inventory_s_warehou_ecb923_idx` on Stock; `inventory_s_product_5b102b_idx` on StockTransfer; `inventory_w_code_2cdc02_idx` on Warehouse. Everything else is **IMPLEMENTED** at `4cd0cfdc`. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## Stock

`inventory.Stock` → `inventory_stock` · Internal · [Source](../../../backend/apps/inventory/models.py)

Product quantity and reservation counter at one warehouse. Availability depends on eligibility as well as quantity.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` CASCADE | row |
| `warehouse` | `warehouse_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `inventory_warehouse.id` PROTECT | row |
| `quantity` | `quantity` | `PositiveIntegerField` / `integer` | no / no | `0` | `"quantity" >= 0` | row |
| `reserved_quantity` | `reserved_quantity` | `PositiveIntegerField` / `integer` | no / no | `0` | `"reserved_quantity" >= 0` | row |
| `low_stock_threshold` | `low_stock_threshold` | `PositiveIntegerField` / `integer` | no / no | `5` | `"low_stock_threshold" >= 0` | row |
| `aisle` | `aisle` | `CharField` / `varchar(20)` | no / yes | `—` | max 20 | row |
| `shelf` | `shelf` | `CharField` / `varchar(20)` | no / yes | `—` | max 20 | row |
| `bin_code` | `bin_code` | `CharField` / `varchar(20)` | no / yes | `—` | max 20 | row |
| `updated_by` | `updated_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `last_updated` | `last_updated` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Constraint `UniqueConstraint: fields=('product', 'warehouse') name='unique_stock_per_product_warehouse'`
- Constraint `CheckConstraint: condition=(AND: ('quantity__gte', 0)) name='stock_quantity_non_negative'`
- Constraint `CheckConstraint: condition=(AND: ('reserved_quantity__gte', 0)) name='stock_reserved_quantity_non_negative'`
- Constraint `CheckConstraint: condition=(AND: ('reserved_quantity__lte', F(quantity))) name='stock_reserved_lte_quantity'`
- Index `Index: fields=['quantity'] name='inventory_s_quantit_287c3e_idx'`
- Index `Index: fields=['last_updated'] name='inventory_s_last_up_75ebfc_idx'`

## StockMovement

`inventory.StockMovement` → `inventory_stockmovement` · Internal · [Source](../../../backend/apps/inventory/models.py)

Quantity change and reference with before and after counts for stock reconciliation.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` PROTECT | row |
| `warehouse` | `warehouse_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `inventory_warehouse.id` PROTECT | row |
| `movement_type` | `movement_type` | `CharField` / `varchar(20)` | no / no | `—` | max 20 · choices `'purchase'`, `'sale'`, `'return'`, `'transfer_in'`, `'transfer_out'`, `'adjustment'`, `'damaged'` | row |
| `quantity` | `quantity` | `IntegerField` / `integer` | no / no | `—` | — | row |
| `reference_id` | `reference_id` | `CharField` / `varchar(100)` | no / yes | `—` | max 100 | row |
| `reason` | `reason` | `TextField` / `text` | no / yes | `—` | — | row |
| `before_quantity` | `before_quantity` | `PositiveIntegerField` / `integer` | no / no | `0` | `"before_quantity" >= 0` | row |
| `after_quantity` | `after_quantity` | `PositiveIntegerField` / `integer` | no / no | `0` | `"after_quantity" >= 0` | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `notes` | `notes` | `TextField` / `text` | no / yes | `—` | — | row |

- Constraint `CheckConstraint: condition=(NOT (AND: ('quantity', 0))) name='stock_movement_quantity_not_zero'`
- Index `Index: fields=['product', 'warehouse'] name='inventory_s_product_5d230d_idx'`
- Index `Index: fields=['movement_type'] name='inventory_s_movemen_018f99_idx'`
- Index `Index: fields=['reference_id'] name='inventory_s_referen_bb4dbe_idx'`
- Index `Index: fields=['-created_at'] name='inventory_s_created_2ec5f1_idx'`

## StockTransfer

`inventory.StockTransfer` → `inventory_stocktransfer` · Internal · [Source](../../../backend/apps/inventory/models.py)

Request and movement between two locations with handoff actors and milestones.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `from_warehouse` | `from_warehouse_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `inventory_warehouse.id` PROTECT | row |
| `to_warehouse` | `to_warehouse_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `inventory_warehouse.id` PROTECT | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` PROTECT | row |
| `quantity` | `quantity` | `PositiveIntegerField` / `integer` | no / no | `—` | `"quantity" >= 0` | row |
| `status` | `status` | `CharField` / `varchar(20)` | no / no | `StockTransfer.StatusChoices.PENDING` | max 20 · choices `'pending'`, `'approved'`, `'in_transit'`, `'completed'`, `'cancelled'` | row |
| `tracking_number` | `tracking_number` | `CharField` / `varchar(100)` | no / yes | `—` | max 100 | row |
| `shipped_at` | `shipped_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `received_at` | `received_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `reason` | `reason` | `TextField` / `text` | no / yes | `—` | — | row |
| `requested_by` | `requested_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `approved_by` | `approved_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `approved_at` | `approved_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `shipped_by` | `shipped_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `received_by` | `received_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Constraint `CheckConstraint: condition=(AND: ('quantity__gt', 0)) name='stock_transfer_quantity_positive'`
- Constraint `CheckConstraint: condition=(NOT (AND: ('from_warehouse', F(to_warehouse)))) name='stock_transfer_different_warehouses'`
- Index `Index: fields=['from_warehouse', 'to_warehouse'] name='inventory_s_from_wa_fc172e_idx'`
- Index `Index: fields=['status'] name='inventory_s_status_8e22d4_idx'`
- Index `Index: fields=['-created_at'] name='inventory_s_created_c8896c_idx'`

## Warehouse

`inventory.Warehouse` → `inventory_warehouse` · Restricted · [Source](../../../backend/apps/inventory/models.py)

Physical location, operating status and contact for inventory.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `name` | `name` | `CharField` / `varchar(100)` | no / no | `—` | unique · max 100 | row |
| `code` | `code` | `CharField` / `varchar(20)` | no / no | `—` | unique · max 20 | row |
| `type` | `type` | `CharField` / `varchar(20)` | no / no | `Warehouse.TypeChoices.BRANCH` | max 20 · choices `'main'`, `'branch'`, `'third_party'` | row |
| `province` | `province` | `CharField` / `varchar(50)` | no / no | `—` | max 50 | row |
| `city` | `city` | `CharField` / `varchar(50)` | no / no | `—` | max 50 | row |
| `address` | `address` | `TextField` / `text` | no / no | `—` | — | Restricted |
| `postal_code` | `postal_code` | `CharField` / `varchar(10)` | no / no | `—` | max 10 | Restricted |
| `phone` | `phone` | `CharField` / `varchar(15)` | no / no | `—` | max 15 | Restricted |
| `email` | `email` | `EmailField` / `varchar(254)` | no / yes | `—` | max 254 | Restricted |
| `manager_name` | `manager_name` | `CharField` / `varchar(100)` | no / no | `—` | max 100 | row |
| `manager_phone` | `manager_phone` | `CharField` / `varchar(15)` | no / no | `—` | max 15 | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Index `Index: fields=['is_active'] name='inventory_w_is_acti_3ddeac_idx'`
- Index `Index: fields=['city'] name='inventory_w_city_950b2f_idx'`

## WarehouseMembership

`inventory.WarehouseMembership` → `inventory_warehousemembership` · Restricted · [Source](../../../backend/apps/inventory/models.py)

Assignment of a user to a warehouse. Active membership constrains operational scope.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `warehouse` | `warehouse_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `inventory_warehouse.id` CASCADE | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `assigned_by` | `assigned_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Constraint `UniqueConstraint: fields=('user', 'warehouse') name='unique_user_warehouse_membership'`
