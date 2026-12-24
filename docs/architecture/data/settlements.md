# Financial evidence data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [settlements](../../../backend/apps/settlements) · [Migration leaf 0003](../../../backend/apps/settlements/migrations/0003_financial_audit_leases.py)

Storage contract at `4cd0cfdc` · IMPLEMENTED. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## ConfirmedPayout

`settlements.ConfirmedPayout` → `settlements_confirmedpayout` · Financial · [Source](../../../backend/apps/settlements/models.py)

Evidence of a completed external seller transfer, keyed for replay protection.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `seller` | `seller_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` PROTECT | row |
| `currency` | `currency` | `CharField` / `varchar(10)` | no / no | `—` | max 10 | row |
| `amount` | `amount` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `external_reference` | `external_reference` | `CharField` / `varchar(255)` | no / no | `—` | unique · max 255 | row |
| `idempotency_key` | `idempotency_key` | `CharField` / `varchar(160)` | no / no | `—` | unique · max 160 | row |
| `confirmed_at` | `confirmed_at` | `DateTimeField` / `timestamp with time zone` | no / no | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |

- Constraint `CheckConstraint: condition=(AND: ('amount__gt', 0)) name='positive_confirmed_payout'`

## ConfirmedRefund

`settlements.ConfirmedRefund` → `settlements_confirmedrefund` · Financial · [Source](../../../backend/apps/settlements/models.py)

Confirmed payment reversal linked to a return. Reporting revalidates the evidence.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `payment` | `payment_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `payments_payment.id` PROTECT | row |
| `return_request` | `return_request_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `returns_returnrequest.id` PROTECT | row |
| `gateway_reference` | `gateway_reference` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `idempotency_key` | `idempotency_key` | `CharField` / `varchar(160)` | no / no | `—` | unique · max 160 | row |
| `currency` | `currency` | `CharField` / `varchar(10)` | no / no | `—` | max 10 | row |
| `amount` | `amount` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `confirmed_at` | `confirmed_at` | `DateTimeField` / `timestamp with time zone` | no / no | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |

- Constraint `UniqueConstraint: fields=('payment', 'gateway_reference') name='unique_verified_refund_reference'`
- Constraint `CheckConstraint: condition=(AND: ('amount__gt', 0)) name='positive_confirmed_refund'`

## FinancialAuditAlert

`settlements.FinancialAuditAlert` → `settlements_financialauditalert` · Financial · [Source](../../../backend/apps/settlements/monitoring_models.py)

Reconciliation finding class with bounded samples and open or resolved state.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `code` | `code` | `CharField` / `varchar(100)` | no / no | `—` | unique · max 100 | row |
| `is_open` | `is_open` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `findings_count` | `findings_count` | `PositiveIntegerField` / `integer` | no / no | `0` | `"findings_count" >= 0` | row |
| `sample` | `sample` | `JSONField` / `jsonb` | no / no | `builtins.dict` | — | row |
| `first_seen_at` | `first_seen_at` | `DateTimeField` / `timestamp with time zone` | no / no | `—` | — | row |
| `last_seen_at` | `last_seen_at` | `DateTimeField` / `timestamp with time zone` | no / no | `—` | — | row |
| `resolved_at` | `resolved_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `last_run` | `last_run_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `settlements_financialauditrun.id` PROTECT | row |

- Index `Index: fields=['is_open', '-last_seen_at'] name='sett_alert_open_seen_idx'`

## FinancialAuditRun

`settlements.FinancialAuditRun` → `settlements_financialauditrun` · Financial · [Source](../../../backend/apps/settlements/monitoring_models.py)

Claim, attempt, summary and outcome of a financial consistency check.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `run_key` | `run_key` | `CharField` / `varchar(96)` | no / no | `—` | unique · max 96 | row |
| `source` | `source` | `CharField` / `varchar(12)` | no / no | `—` | max 12 · choices `'manual'`, `'scheduled'` | row |
| `status` | `status` | `CharField` / `varchar(12)` | no / no | `FinancialAuditRun.Status.RUNNING` | max 12 · choices `'running'`, `'clean'`, `'warnings'`, `'error'` | row |
| `findings_count` | `findings_count` | `PositiveIntegerField` / `integer` | no / no | `0` | `"findings_count" >= 0` | row |
| `summary` | `summary` | `JSONField` / `jsonb` | no / no | `builtins.dict` | — | row |
| `error` | `error` | `TextField` / `text` | no / yes | `—` | — | row |
| `attempts` | `attempts` | `PositiveSmallIntegerField` / `smallint` | no / no | `0` | `"attempts" >= 0` | row |
| `sample_limit` | `sample_limit` | `PositiveSmallIntegerField` / `smallint` | no / no | `20` | `"sample_limit" >= 0` | row |
| `started_at` | `started_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `execution_token` | `execution_token` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | max 32 | Secret |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `finished_at` | `finished_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |

- Index `Index: fields=['-created_at'] name='sett_audit_run_created_idx'`

## ItemAllocation

`settlements.ItemAllocation` → `settlements_itemallocation` · Financial · [Source](../../../backend/apps/settlements/models.py)

Historical seller and currency assignment, charged components, commission and payable per order line.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `order_item` | `order_item_id` | `OneToOneField` / `bigint` | no / no | `—` | unique · 1:1 → `orders_orderitem.id` PROTECT | row |
| `seller` | `seller_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` PROTECT | row |
| `currency` | `currency` | `CharField` / `varchar(10)` | no / no | `'IRR'` | max 10 | row |
| `quantity` | `quantity` | `PositiveIntegerField` / `integer` | no / no | `—` | `"quantity" >= 0` | row |
| `gross` | `gross` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `discount` | `discount` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `shipping` | `shipping` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `tax` | `tax` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `charged` | `charged` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `merchandise_net` | `merchandise_net` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `commission_rate` | `commission_rate` | `DecimalField` / `numeric(5, 2)` | no / no | `—` | precision 5, scale 2 | Financial |
| `commission` | `commission` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `seller_payable` | `seller_payable` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |

- Index `Index: fields=['seller', 'currency'] name='settle_all_seller_currency_idx'`

## RefundAllocation

`settlements.RefundAllocation` → `settlements_refundallocation` · Financial · [Source](../../../backend/apps/settlements/models.py)

Customer component refunds and seller and commission reversals for a particular allocation.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `refund` | `refund_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `settlements_confirmedrefund.id` PROTECT | row |
| `allocation` | `allocation_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `settlements_itemallocation.id` PROTECT | row |
| `customer_amount` | `customer_amount` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `customer_merchandise` | `customer_merchandise` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `customer_shipping` | `customer_shipping` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `customer_tax` | `customer_tax` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `seller_reversal` | `seller_reversal` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `commission_reversal` | `commission_reversal` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |

- Constraint `UniqueConstraint: fields=('refund', 'allocation') name='unique_refund_allocation_item'`
- Constraint `CheckConstraint: condition=(AND: ('customer_amount__gt', 0)) name='positive_refund_allocation'`

## SellerLedgerEntry

`settlements.SellerLedgerEntry` → `settlements_sellerledgerentry` · Financial · [Source](../../../backend/apps/settlements/models.py)

Signed seller obligation movement with a source key. Corrections require compensating history.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `seller` | `seller_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` PROTECT | row |
| `currency` | `currency` | `CharField` / `varchar(10)` | no / no | `—` | max 10 | row |
| `kind` | `kind` | `CharField` / `varchar(12)` | no / no | `—` | max 12 · choices `'sale'`, `'refund'`, `'payout'` | row |
| `amount` | `amount` | `DecimalField` / `numeric(18, 2)` | no / no | `—` | precision 18, scale 2 | row |
| `source_key` | `source_key` | `CharField` / `varchar(180)` | no / no | `—` | unique · max 180 | row |
| `allocation` | `allocation_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `settlements_itemallocation.id` PROTECT | row |
| `refund` | `refund_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `settlements_confirmedrefund.id` PROTECT | row |
| `occurred_at` | `occurred_at` | `DateTimeField` / `timestamp with time zone` | no / no | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |

- Constraint `CheckConstraint: condition=(NOT (AND: ('amount', 0))) name='nonzero_seller_ledger_entry'`
- Index `Index: fields=['seller', 'currency', 'occurred_at'] name='settle_seller_curr_time_idx'`
