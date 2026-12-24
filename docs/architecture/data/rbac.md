# Access administration data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [rbac](../../../backend/apps/rbac) · [Migration leaf 0015](../../../backend/apps/rbac/migrations/0015_seller_exit_permissions.py)

Storage contract at `4cd0cfdc` · IMPLEMENTED. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## AdminLog

`rbac.AdminLog` → `rbac_adminlog` · Restricted · [Source](../../../backend/apps/rbac/models.py)

Delegated access administration history with target and actor.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `admin` | `admin_id` | `ForeignKey` / `bigint` | yes / no | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `action` | `action` | `CharField` / `varchar(50)` | no / no | `—` | max 50 · choices `'assign_role'`, `'remove_role'`, `'approve_seller'`, `'reject_seller'`, `'suspend_user'`, `'activate_user'`, `'change_permission'`, `'create_role'`, `'delete_role'`, `'delete_user'`, `'update_role'` | row |
| `target_user` | `target_user_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `target_role` | `target_role_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `rbac_role.id` SET_NULL | row |
| `details` | `details` | `JSONField` / `jsonb` | no / no | `builtins.dict` | — | row |
| `ip_address` | `ip_address` | `GenericIPAddressField` / `inet` | yes / yes | `—` | max 39 | Restricted |
| `user_agent` | `user_agent` | `TextField` / `text` | no / yes | `—` | — | Restricted |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

## Permission

`rbac.Permission` → `rbac_permission` · Restricted · [Source](../../../backend/apps/rbac/models.py)

Application capability identified by codename.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `name` | `name` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `codename` | `codename` | `CharField` / `varchar(100)` | no / no | `—` | unique · max 100 | row |
| `module` | `module` | `CharField` / `varchar(50)` | no / no | `—` | max 50 · choices `'accounts'`, `'products'`, `'inventory'`, `'orders'`, `'payments'`, `'discounts'`, `'reviews'`, `'shipping'`, `'content'`, `'support'`, `'analytics'`, `'observability'`, `'rbac'` | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

## Role

`rbac.Role` → `rbac_role` · Restricted · [Source](../../../backend/apps/rbac/models.py)

Named bundle of application permissions with management level.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `name` | `name` | `CharField` / `varchar(255)` | no / no | `—` | unique · max 255 | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | — | row |
| `level` | `level` | `IntegerField` / `integer` | no / no | `0` | — | row |
| `is_system_role` | `is_system_role` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

## RolePermission

`rbac.RolePermission` → `rbac_rolepermission` · Restricted · [Source](../../../backend/apps/rbac/models.py)

Capability granted to one application role.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `role` | `role_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `rbac_role.id` CASCADE | row |
| `permission` | `permission_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `rbac_permission.id` CASCADE | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

- Unique together `role, permission`.

## UserRole

`rbac.UserRole` → `rbac_userrole` · Restricted · [Source](../../../backend/apps/rbac/models.py)

User assignment including active state and expiry for live authorization.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `role` | `role_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `rbac_role.id` CASCADE | row |
| `assigned_by` | `assigned_by_id` | `ForeignKey` / `bigint` | yes / no | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `assigned_at` | `assigned_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `expires_at` | `expires_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | — | row |

- Unique together `user, role`.
