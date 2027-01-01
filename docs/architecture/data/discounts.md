# Promotions data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [discounts](../../../backend/apps/discounts) · [Migration leaf 0002](../../../backend/apps/discounts/migrations/0002_remove_duplicate_index.py)

Storage contract of the combined drafts at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55), compared with `main` on 1 January 2027. `main` still has one index that repeats another index ([#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59)): `discounts_d_code_3a970a_idx` on Discount. Everything else is **IMPLEMENTED** at `4cd0cfdc`. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## Discount

`discounts.Discount` → `discounts_discount` · Financial · [Source](../../../backend/apps/discounts/models.py)

Promotion parameters, applicability and limits. Later edits must not reprice a checkout.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `code` | `code` | `CharField` / `varchar(50)` | no / no | `—` | unique · max 50 | row |
| `title` | `title` | `CharField` / `varchar(120)` | no / no | `—` | max 120 | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | — | row |
| `discount_type` | `discount_type` | `CharField` / `varchar(30)` | no / no | `Discount.DiscountTypeChoices.PERCENTAGE` | max 30 · choices `'percentage'`, `'fixed_amount'` | row |
| `value` | `value` | `DecimalField` / `numeric(12, 0)` | no / no | `—` | precision 12, scale 0 | row |
| `max_discount_amount` | `max_discount_amount` | `DecimalField` / `numeric(12, 0)` | yes / yes | `—` | precision 12, scale 0 | row |
| `min_order_amount` | `min_order_amount` | `DecimalField` / `numeric(12, 0)` | no / no | `0` | precision 12, scale 0 | row |
| `usage_limit_total` | `usage_limit_total` | `PositiveIntegerField` / `integer` | yes / yes | `—` | `"usage_limit_total" >= 0` | row |
| `usage_limit_per_user` | `usage_limit_per_user` | `PositiveIntegerField` / `integer` | yes / yes | `—` | `"usage_limit_per_user" >= 0` | row |
| `used_count` | `used_count` | `PositiveIntegerField` / `integer` | no / no | `0` | `"used_count" >= 0` | row |
| `start_at` | `start_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `end_at` | `end_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Many-to-many `applicable_products` → `products.Product` via `discounts_discount_applicable_products`.
- Many-to-many `applicable_categories` → `products.Category` via `discounts_discount_applicable_categories`.
- Constraint `CheckConstraint: condition=(AND: ('value__gte', 0)) name='discount_value_non_negative'`
- Constraint `CheckConstraint: condition=(AND: ('min_order_amount__gte', 0)) name='discount_min_order_non_negative'`
- Constraint `CheckConstraint: condition=(AND: ('used_count__gte', 0)) name='discount_used_count_non_negative'`
- Index `Index: fields=['is_active'] name='discounts_d_is_acti_ae32b7_idx'`
- Index `Index: fields=['start_at', 'end_at'] name='discounts_d_start_a_f3ecf0_idx'`
- Index `Index: fields=['-created_at'] name='discounts_d_created_7af897_idx'`

## Discount_applicable_categories

`discounts.Discount_applicable_categories` → `discounts_discount_applicable_categories` · Financial · [Source of implicit link](../../../backend/apps/discounts/models.py)

Django maintains this link for `discounts.Discount.applicable_categories`. The two keys identify membership.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `discount` | `discount_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `discounts_discount.id` CASCADE | row |
| `category` | `category_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_category.id` CASCADE | row |

- Unique together `discount, category`.

## Discount_applicable_products

`discounts.Discount_applicable_products` → `discounts_discount_applicable_products` · Financial · [Source of implicit link](../../../backend/apps/discounts/models.py)

Django maintains this link for `discounts.Discount.applicable_products`. The two keys identify membership.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `discount` | `discount_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `discounts_discount.id` CASCADE | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` CASCADE | row |

- Unique together `discount, product`.

## DiscountUsage

`discounts.DiscountUsage` → `discounts_discountusage` · Financial · [Source](../../../backend/apps/discounts/models.py)

Redemption record linking an order and buyer to the applied code and amount.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `discount` | `discount_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `discounts_discount.id` PROTECT | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` PROTECT | row |
| `order` | `order_id` | `OneToOneField` / `bigint` | yes / yes | `—` | unique · 1:1 → `orders_order.id` PROTECT | row |
| `code_snapshot` | `code_snapshot` | `CharField` / `varchar(50)` | no / no | `—` | max 50 | row |
| `discount_amount` | `discount_amount` | `DecimalField` / `numeric(12, 0)` | no / no | `—` | precision 12, scale 0 | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

- Constraint `CheckConstraint: condition=(AND: ('discount_amount__gte', 0)) name='discount_usage_amount_non_negative'`
- Index `Index: fields=['code_snapshot'] name='discounts_d_code_sn_fa6f75_idx'`
- Index `Index: fields=['user', '-created_at'] name='discounts_d_user_id_046be0_idx'`
- Index `Index: fields=['discount', '-created_at'] name='discounts_d_discoun_25a5bd_idx'`
- Index `Index: fields=['-created_at'] name='discounts_d_created_0516e6_idx'`
