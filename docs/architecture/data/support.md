# Customer support data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [support](../../../backend/apps/support) · [Migration leaf 0004](../../../backend/apps/support/migrations/0004_private_attachment_storage.py)

Storage contract at `4cd0cfdc` · IMPLEMENTED. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## SupportTag

`support.SupportTag` → `support_supporttag` · Restricted · [Source](../../../backend/apps/support/models.py)

Reusable tag for ticket triage.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `name` | `name` | `CharField` / `varchar(80)` | no / no | `—` | unique · max 80 | row |
| `slug` | `slug` | `SlugField` / `varchar(100)` | no / no | `—` | unique · max 100 | row |
| `color` | `color` | `CharField` / `varchar(20)` | no / yes | `—` | max 20 | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

## SupportTicket

`support.SupportTicket` → `support_supportticket` · Restricted · [Source](../../../backend/apps/support/models.py)

Private customer case with assignment, related commerce records and resolution state.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `ticket_number` | `ticket_number` | `CharField` / `varchar(40)` | no / no | `—` | unique · max 40 | row |
| `customer` | `customer_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `assigned_to` | `assigned_to_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `subject` | `subject` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `category` | `category` | `CharField` / `varchar(30)` | no / no | `SupportTicket.CategoryChoices.OTHER` | index · max 30 · choices `'order'`, `'payment'`, `'shipping'`, `'return'`, `'product'`, `'account'`, `'other'` | row |
| `priority` | `priority` | `CharField` / `varchar(30)` | no / no | `SupportTicket.PriorityChoices.NORMAL` | index · max 30 · choices `'low'`, `'normal'`, `'high'`, `'urgent'` | row |
| `status` | `status` | `CharField` / `varchar(30)` | no / no | `SupportTicket.StatusChoices.OPEN` | index · max 30 · choices `'open'`, `'pending'`, `'resolved'`, `'closed'` | row |
| `order` | `order_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `orders_order.id` SET_NULL | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `products_product.id` SET_NULL | row |
| `return_request` | `return_request_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `returns_returnrequest.id` SET_NULL | row |
| `last_message_at` | `last_message_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `resolved_at` | `resolved_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `closed_at` | `closed_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Many-to-many `tags` → `support.SupportTag` via `support_supportticket_tags`.
- Index `Index: fields=['customer', '-created_at'] name='support_sup_custome_6d3c97_idx'`
- Index `Index: fields=['assigned_to', 'status'] name='support_sup_assigne_87974a_idx'`
- Index `Index: fields=['status', 'priority'] name='support_sup_status_c67c70_idx'`
- Index `Index: fields=['category', 'status'] name='support_sup_categor_65532e_idx'`

## SupportTicket_tags

`support.SupportTicket_tags` → `support_supportticket_tags` · Restricted · [Source of implicit link](../../../backend/apps/support/models.py)

Django maintains this link for `support.SupportTicket.tags`. The two keys identify membership.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `supportticket` | `supportticket_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `support_supportticket.id` CASCADE | row |
| `supporttag` | `supporttag_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `support_supporttag.id` CASCADE | row |

- Unique together `supportticket, supporttag`.

## TicketAttachment

`support.TicketAttachment` → `support_ticketattachment` · Restricted · [Source](../../../backend/apps/support/models.py)

Private evidence associated with a ticket and optionally a message.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `ticket` | `ticket_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `support_supportticket.id` CASCADE | row |
| `message` | `message_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `support_ticketmessage.id` CASCADE | row |
| `uploaded_by` | `uploaded_by_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `file` | `file` | `FileField` / `varchar(100)` | no / no | `—` | max 100 | Restricted |
| `original_filename` | `original_filename` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `content_type` | `content_type` | `CharField` / `varchar(120)` | no / yes | `—` | max 120 | row |
| `size` | `size` | `PositiveBigIntegerField` / `bigint` | no / no | `0` | `"size" >= 0` | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

- Index `Index: fields=['ticket', '-created_at'] name='support_tic_ticket__93d61e_idx'`
- Index `Index: fields=['uploaded_by', '-created_at'] name='support_tic_uploade_ddd966_idx'`

## TicketAuditLog

`support.TicketAuditLog` → `support_ticketauditlog` · Restricted · [Source](../../../backend/apps/support/models.py)

Support action history for one ticket.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `ticket` | `ticket_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `support_supportticket.id` CASCADE | row |
| `actor` | `actor_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `action` | `action` | `CharField` / `varchar(40)` | no / no | `—` | index · max 40 · choices `'created'`, `'replied'`, `'internal_note_created'`, `'assigned'`, `'status_changed'`, `'resolved'`, `'closed'`, `'reopened'`, `'attachment_added'`, `'tag_added'`, `'tag_removed'`, `'priority_changed'` | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | — | row |
| `metadata` | `metadata` | `JSONField` / `jsonb` | no / yes | `builtins.dict` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

- Index `Index: fields=['ticket', '-created_at'] name='support_tic_ticket__f9ed21_idx'`
- Index `Index: fields=['actor', '-created_at'] name='support_tic_actor_i_d89798_idx'`
- Index `Index: fields=['action', '-created_at'] name='support_tic_action_04b1b6_idx'`

## TicketMessage

`support.TicketMessage` → `support_ticketmessage` · Restricted · [Source](../../../backend/apps/support/models.py)

Customer conversation or internal note. Internal notes require agent visibility.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `ticket` | `ticket_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `support_supportticket.id` CASCADE | row |
| `sender` | `sender_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `message` | `message` | `TextField` / `text` | no / no | `—` | — | row |
| `is_internal_note` | `is_internal_note` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Index `Index: fields=['ticket', 'created_at'] name='support_tic_ticket__0cd9bd_idx'`
- Index `Index: fields=['sender', '-created_at'] name='support_tic_sender__519df5_idx'`
- Index `Index: fields=['is_internal_note'] name='support_tic_is_inte_43a12e_idx'`
