# Payment attempts data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [payments](../../../backend/apps/payments) · [Migration leaf 0004](../../../backend/apps/payments/migrations/0004_remove_duplicate_index.py)

Storage contract of the combined drafts at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55), compared with `main` on 1 January 2027. `main` still has one index that repeats another index ([#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59)): `payments_pa_payment_a0847d_idx` on Payment. Everything else is **IMPLEMENTED** at `4cd0cfdc`. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## Payment

`payments.Payment` → `payments_payment` · Financial · [Source](../../../backend/apps/payments/models.py)

Attempt against an order with currency, amount and outcome timestamps. Failed attempts are not captures.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `payment_number` | `payment_number` | `CharField` / `varchar(40)` | no / no | `—` | unique · max 40 | row |
| `order` | `order_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `orders_order.id` PROTECT | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` PROTECT | row |
| `provider` | `provider` | `CharField` / `varchar(30)` | no / no | `Payment.ProviderChoices.MOCK` | max 30 · choices `'mock'`, `'cash_on_delivery'`, `'zarinpal'`, `'stripe'` | row |
| `status` | `status` | `CharField` / `varchar(20)` | no / no | `Payment.StatusChoices.PENDING` | max 20 · choices `'pending'`, `'success'`, `'failed'`, `'cancelled'`, `'refunded'` | row |
| `amount` | `amount` | `DecimalField` / `numeric(12, 0)` | no / no | `—` | precision 12, scale 0 | row |
| `currency` | `currency` | `CharField` / `varchar(10)` | no / no | `'IRR'` | max 10 | row |
| `gateway_reference` | `gateway_reference` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `gateway_response` | `gateway_response` | `JSONField` / `jsonb` | no / yes | `builtins.dict` | — | Financial |
| `failure_reason` | `failure_reason` | `TextField` / `text` | no / yes | `—` | — | row |
| `paid_at` | `paid_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `failed_at` | `failed_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `cancelled_at` | `cancelled_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `refunded_at` | `refunded_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Constraint `CheckConstraint: condition=(AND: ('amount__gt', 0)) name='payment_amount_positive'`
- Constraint `UniqueConstraint: fields=('order',) name='unique_successful_payment_per_order' condition=(AND: ('status', 'success'))`
- Constraint `UniqueConstraint: fields=('provider', 'gateway_reference') name='unique_provider_verified_capture_reference' condition=(AND: ('gateway_reference__gt', ''), ('status__in', ('success', 'refunded')))`
- Index `Index: fields=['order', '-created_at'] name='payments_pa_order_i_288dd3_idx'`
- Index `Index: fields=['user', '-created_at'] name='payments_pa_user_id_7a85fd_idx'`
- Index `Index: fields=['provider'] name='payments_pa_provide_502c98_idx'`
- Index `Index: fields=['status'] name='payments_pa_status_7ad4af_idx'`
- Index `Index: fields=['-created_at'] name='payments_pa_created_3147e3_idx'`

## PaymentEvent

`payments.PaymentEvent` → `payments_paymentevent` · Financial · [Source](../../../backend/apps/payments/models.py)

Attempt event and status evidence. Avoid treating repeated events as additional cash.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `payment` | `payment_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `payments_payment.id` CASCADE | row |
| `event_type` | `event_type` | `CharField` / `varchar(50)` | no / no | `—` | max 50 | row |
| `old_status` | `old_status` | `CharField` / `varchar(20)` | no / yes | `—` | max 20 | row |
| `new_status` | `new_status` | `CharField` / `varchar(20)` | no / no | `—` | max 20 | row |
| `message` | `message` | `TextField` / `text` | no / yes | `—` | — | row |
| `data` | `data` | `JSONField` / `jsonb` | no / yes | `builtins.dict` | — | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

- Index `Index: fields=['payment', '-created_at'] name='payments_pa_payment_a3a0f0_idx'`
- Index `Index: fields=['event_type'] name='payments_pa_event_t_3e4d61_idx'`
- Index `Index: fields=['new_status'] name='payments_pa_new_sta_1375cc_idx'`
