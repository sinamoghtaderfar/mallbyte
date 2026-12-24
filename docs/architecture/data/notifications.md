# Inbox and preferences data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [notifications](../../../backend/apps/notifications) · [Migration leaf 0005](../../../backend/apps/notifications/migrations/0005_localized_messages.py)

Storage contract at `4cd0cfdc` · IMPLEMENTED. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## Notification

`notifications.Notification` → `notifications_notification` · Restricted · [Source](../../../backend/apps/notifications/models.py)

Recipient inbox event and localization context. Read state does not establish external delivery.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `title` | `title` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `message` | `message` | `TextField` / `text` | no / no | `—` | — | row |
| `notification_type` | `notification_type` | `CharField` / `varchar(30)` | no / no | `Notification.NotificationType.SYSTEM` | index · max 30 · choices `'order'`, `'payment'`, `'shipping'`, `'return'`, `'discount'`, `'system'`, `'product'`, `'inventory'`, `'support'` | row |
| `channel` | `channel` | `CharField` / `varchar(30)` | no / no | `Notification.Channel.IN_APP` | index · max 30 · choices `'in_app'`, `'email'`, `'sms'`, `'push'` | row |
| `priority` | `priority` | `CharField` / `varchar(30)` | no / no | `Notification.Priority.NORMAL` | index · max 30 · choices `'low'`, `'normal'`, `'high'`, `'urgent'` | row |
| `is_read` | `is_read` | `BooleanField` / `boolean` | no / no | `False` | index | row |
| `read_at` | `read_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `related_object_type` | `related_object_type` | `CharField` / `varchar(80)` | no / yes | `—` | max 80 | row |
| `related_object_id` | `related_object_id` | `CharField` / `varchar(80)` | no / yes | `—` | max 80 | row |
| `action_url` | `action_url` | `CharField` / `varchar(500)` | no / yes | `—` | max 500 | row |
| `metadata` | `metadata` | `JSONField` / `jsonb` | no / yes | `builtins.dict` | — | row |
| `template_key` | `template_key` | `CharField` / `varchar(80)` | no / yes | `''` | max 80 · DB default `` | row |
| `template_context` | `template_context` | `JSONField` / `jsonb` | no / yes | `builtins.dict` | DB default `{}` | row |
| `language` | `language` | `CharField` / `varchar(8)` | no / yes | `''` | max 8 · DB default `` | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Index `Index: fields=['user', 'is_read', '-created_at'] name='notificatio_user_id_f2ad08_idx'`
- Index `Index: fields=['notification_type', '-created_at'] name='notificatio_notific_d8746a_idx'`
- Index `Index: fields=['channel', '-created_at'] name='notificatio_channel_b98f82_idx'`

## NotificationPreference

`notifications.NotificationPreference` → `notifications_notificationpreference` · Restricted · [Source](../../../backend/apps/notifications/models.py)

User delivery preferences and muted event classes.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `user` | `user_id` | `OneToOneField` / `bigint` | no / no | `—` | unique · 1:1 → `accounts_user.id` CASCADE | row |
| `muted_notification_types` | `muted_notification_types` | `JSONField` / `jsonb` | no / yes | `builtins.list` | — | row |
| `muted_channels` | `muted_channels` | `JSONField` / `jsonb` | no / yes | `builtins.list` | — | row |
| `email_enabled` | `email_enabled` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `sms_enabled` | `sms_enabled` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `push_enabled` | `push_enabled` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `in_app_enabled` | `in_app_enabled` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
