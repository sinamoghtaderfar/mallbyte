# Identity and seller lifecycle data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [accounts](../../../backend/apps/accounts) · [Migration leaf 0027](../../../backend/apps/accounts/migrations/0027_remove_duplicate_index.py)

Storage contract of the combined drafts at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55), compared with `main` on 1 January 2027. `main` still has one index that repeats another index ([#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59)): `accounts_se_store_s_b1b1f3_idx` on Seller. Everything else is **IMPLEMENTED** at `4cd0cfdc`. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## Address

`accounts.Address` → `accounts_address` · Restricted · [Source](../../../backend/apps/accounts/models.py)

Delivery contact belonging to one user. Orders retain their own address after edits.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `title` | `title` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `province` | `province` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `city` | `city` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `street` | `street` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `alley` | `alley` | `CharField` / `varchar(255)` | yes / yes | `—` | max 255 | row |
| `building_number` | `building_number` | `CharField` / `varchar(20)` | no / no | `—` | max 20 | row |
| `floor` | `floor` | `CharField` / `varchar(255)` | yes / yes | `—` | max 255 | row |
| `unit` | `unit` | `CharField` / `varchar(20)` | yes / yes | `—` | max 20 | row |
| `postal_code` | `postal_code` | `CharField` / `varchar(20)` | no / no | `—` | max 20 | Restricted |
| `receiver_name` | `receiver_name` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | Restricted |
| `receiver_phone` | `receiver_phone` | `CharField` / `varchar(20)` | no / no | `—` | max 20 | Restricted |
| `is_default` | `is_default` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Constraint `UniqueConstraint: fields=('user',) name='accounts_one_default_address_per_user' condition=(AND: ('is_default', True))`

## AdminMFAChallenge

`accounts.AdminMFAChallenge` → `accounts_adminmfachallenge` · Secret · [Source](../../../backend/apps/accounts/mfa_models.py)

Short-lived step in privileged sign-in or enrolment. Attempts, expiry and use restrict replay.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `token_hash` | `token_hash` | `CharField` / `varchar(64)` | no / no | `—` | unique · max 64 | Secret |
| `expires_at` | `expires_at` | `DateTimeField` / `timestamp with time zone` | no / no | `—` | — | row |
| `used_at` | `used_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `attempts` | `attempts` | `PositiveSmallIntegerField` / `smallint` | no / no | `0` | `"attempts" >= 0` | row |
| `password_confirmed` | `password_confirmed` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `approval_reference` | `approval_reference` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | index · max 32 | row |
| `approved_by` | `approved_by_id` | `ForeignKey` / `bigint` | yes / no | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `pending_password` | `pending_password` | `CharField` / `varchar(128)` | no / yes | `—` | max 128 | Secret |
| `policy_digest` | `policy_digest` | `CharField` / `varchar(64)` | no / yes | `—` | max 64 | row |
| `session_expires_at` | `session_expires_at` | `DateTimeField` / `timestamp with time zone` | yes / no | `—` | — | row |
| `issued_auth_version` | `issued_auth_version` | `PositiveIntegerField` / `integer` | yes / no | `—` | `"issued_auth_version" >= 0` | row |
| `issued_device_version` | `issued_device_version` | `CharField` / `varchar(64)` | no / yes | `—` | max 64 | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

## AdminMFADevice

`accounts.AdminMFADevice` → `accounts_adminmfadevice` · Secret · [Source](../../../backend/apps/accounts/mfa_models.py)

Enrolled factor, recovery material and replay counter. Version changes revoke prior sessions.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `user` | `user_id` | `OneToOneField` / `bigint` | no / no | `—` | unique · 1:1 → `accounts_user.id` CASCADE | row |
| `encrypted_secret` | `encrypted_secret` | `TextField` / `text` | no / no | `—` | — | Secret |
| `enabled` | `enabled` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `last_counter` | `last_counter` | `BigIntegerField` / `bigint` | no / no | `-1` | — | row |
| `recovery_codes` | `recovery_codes` | `JSONField` / `jsonb` | no / yes | `builtins.list` | — | Secret |
| `session_version` | `session_version` | `CharField` / `varchar(64)` | no / no | `secrets.token_hex` | max 64 | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

## OTP

`accounts.OTP` → `accounts_otp` · Secret · [Source](../../../backend/apps/accounts/models.py)

Single-use sign-in code digest and expiry for the addressed recipient.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `phone` | `phone` | `CharField` / `varchar(15)` | yes / yes | `—` | max 15 | Restricted |
| `code_hash` | `code_hash` | `CharField` / `varchar(80)` | no / no | `''` | max 80 | Secret |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `expires_at` | `expires_at` | `DateTimeField` / `timestamp with time zone` | no / no | `—` | — | row |
| `is_used` | `is_used` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `email` | `email` | `EmailField` / `varchar(254)` | no / no | `—` | index · max 254 | Restricted |

- Constraint `UniqueConstraint: fields=('email',) name='accounts_otp_one_unused_per_email' condition=(AND: ('is_used', False))`
- Index `Index: fields=['email', 'created_at'] name='accounts_ot_email_4c9cd8_idx'`

## Profile

`accounts.Profile` → `accounts_profile` · Restricted · [Source](../../../backend/apps/accounts/models.py)

User preferences and profile details. Loyalty points do not establish money owed.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `user` | `user_id` | `OneToOneField` / `bigint` | no / no | `—` | unique · 1:1 → `accounts_user.id` CASCADE | row |
| `avatar` | `avatar` | `ImageField` / `varchar(100)` | yes / yes | `—` | max 100 | row |
| `birth_date` | `birth_date` | `DateField` / `date` | yes / yes | `—` | — | Restricted |
| `gender` | `gender` | `CharField` / `varchar(1)` | yes / yes | `—` | max 1 · choices `'M'`, `'F'`, `'O'` | row |
| `national_code` | `national_code` | `CharField` / `varchar(10)` | yes / yes | `—` | max 10 | Restricted |
| `loyalty_points` | `loyalty_points` | `IntegerField` / `integer` | no / no | `0` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

## SecurityNotice

`accounts.SecurityNotice` → `accounts_securitynotice` · Restricted · [Source](../../../backend/apps/accounts/mfa_models.py)

Delivery record for an account security event in the recipient's language.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | PK · max 32 | row |
| `recipient` | `recipient` | `EmailField` / `varchar(254)` | no / no | `—` | max 254 | Restricted |
| `event` | `event` | `CharField` / `varchar(160)` | no / no | `—` | max 160 | row |
| `language` | `language` | `CharField` / `varchar(8)` | no / yes | `''` | max 8 · DB default `` | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `sent_at` | `sent_at` | `DateTimeField` / `timestamp with time zone` | yes / no | `—` | index | row |

## Seller

`accounts.Seller` → `accounts_seller` · Financial · [Source](../../../backend/apps/accounts/models.py)

Merchant application, storefront, verification decision and commercial terms. Current balances cannot replace ledger evidence.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `media_manifest` | `media_manifest` | `MediaManifestField` / `jsonb` | no / no | `builtins.dict` | DB default `{}` | row |
| `user` | `user_id` | `OneToOneField` / `bigint` | no / no | `—` | unique · 1:1 → `accounts_user.id` CASCADE | row |
| `store_name` | `store_name` | `CharField` / `varchar(100)` | no / no | `—` | unique · max 100 | row |
| `store_slug` | `store_slug` | `SlugField` / `varchar(120)` | no / no | `—` | unique · max 120 | row |
| `logo` | `logo` | `ImageField` / `varchar(100)` | yes / yes | `—` | max 100 | row |
| `banner` | `banner` | `ImageField` / `varchar(100)` | yes / yes | `—` | max 100 | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | max 500 | row |
| `original_language` | `original_language` | `CharField` / `varchar(8)` | no / yes | `''` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` · DB default `` | row |
| `status` | `status` | `CharField` / `varchar(20)` | no / no | `Seller.StatusChoices.PENDING` | max 20 · choices `'pending'`, `'approved'`, `'rejected'`, `'suspended'`, `'offboarded'` | row |
| `verified_by` | `verified_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `verified_at` | `verified_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `rejection_reason` | `rejection_reason` | `TextField` / `text` | no / yes | `—` | — | row |
| `business_phone` | `business_phone` | `CharField` / `varchar(15)` | no / no | `—` | max 15 | row |
| `business_email` | `business_email` | `EmailField` / `varchar(254)` | no / no | `—` | max 254 | row |
| `website` | `website` | `URLField` / `varchar(200)` | no / yes | `—` | max 200 | row |
| `bank_info` | `bank_info` | `JSONField` / `jsonb` | no / no | `builtins.dict` | — | Financial |
| `documents` | `documents` | `JSONField` / `jsonb` | no / no | `builtins.list` | — | Financial |
| `commission_rate` | `commission_rate` | `DecimalField` / `numeric(5, 2)` | no / no | `10.0` | precision 5, scale 2 | Financial |
| `total_sales` | `total_sales` | `DecimalField` / `numeric(12, 0)` | no / no | `0` | precision 12, scale 0 | Financial |
| `total_orders` | `total_orders` | `PositiveIntegerField` / `integer` | no / no | `0` | `"total_orders" >= 0` | row |
| `balance` | `balance` | `DecimalField` / `numeric(12, 0)` | no / no | `0` | precision 12, scale 0 | Financial |
| `applied_at` | `applied_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Index `Index: fields=['status'] name='accounts_se_status_5844c2_idx'`
- Index `Index: fields=['-total_sales'] name='accounts_se_total_s_7bcbb3_idx'`

## SellerExitCase

`accounts.SellerExitCase` → `accounts_sellerexitcase` · Restricted · [Source](../../../backend/apps/accounts/offboarding_models.py)

Seller closure workflow with separate operational and financial clearances.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `seller` | `seller_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_seller.id` PROTECT | row |
| `stage` | `stage` | `CharField` / `varchar(16)` | no / no | `SellerExitCase.Stage.REQUESTED` | index · max 16 · choices `'requested'`, `'restricted'`, `'completed'`, `'readmitted'`, `'cancelled'` | row |
| `initiated_by` | `initiated_by_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` PROTECT | row |
| `voluntary` | `voluntary` | `BooleanField` / `boolean` | no / no | `—` | — | row |
| `reason` | `reason` | `CharField` / `varchar(500)` | no / no | `—` | max 500 | row |
| `reference` | `reference` | `CharField` / `varchar(100)` | no / yes | `—` | max 100 | row |
| `notes` | `notes` | `TextField` / `text` | no / yes | `—` | — | row |
| `operations_by` | `operations_by_id` | `ForeignKey` / `bigint` | yes / no | `—` | index · FK → `accounts_user.id` PROTECT | row |
| `finance_by` | `finance_by_id` | `ForeignKey` / `bigint` | yes / no | `—` | index · FK → `accounts_user.id` PROTECT | row |
| `finance_revision` | `finance_revision` | `CharField` / `varchar(64)` | no / yes | `—` | max 64 | row |
| `completed_at` | `completed_at` | `DateTimeField` / `timestamp with time zone` | yes / no | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Constraint `UniqueConstraint: fields=('seller',) name='one_current_seller_exit' condition=(AND: ('stage__in', ['requested', 'restricted', 'completed']))`

## SellerExitEvent

`accounts.SellerExitEvent` → `accounts_sellerexitevent` · Restricted · [Source](../../../backend/apps/accounts/offboarding_models.py)

Transition and actor trail for one closure case.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `case` | `case_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_sellerexitcase.id` PROTECT | row |
| `actor` | `actor_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` PROTECT | row |
| `action` | `action` | `CharField` / `varchar(20)` | no / no | `—` | max 20 | row |
| `previous` | `previous` | `CharField` / `varchar(16)` | no / no | `—` | max 16 | row |
| `resulting` | `resulting` | `CharField` / `varchar(16)` | no / no | `—` | max 16 | row |
| `reason` | `reason` | `CharField` / `varchar(500)` | no / no | `—` | max 500 | row |
| `request_id` | `request_id` | `CharField` / `varchar(100)` | no / yes | `—` | max 100 | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

## SellerTranslation

`accounts.SellerTranslation` → `accounts_sellertranslation` · Restricted · [Source](../../../backend/apps/accounts/translation_models.py)

Localized storefront description and publication decision for one seller.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `language` | `language` | `CharField` / `varchar(8)` | no / no | `—` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` | row |
| `status` | `status` | `CharField` / `varchar(16)` | no / no | `TranslationStatus.DRAFT` | max 16 · choices `'draft'`, `'published'` | row |
| `published_at` | `published_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `updated_by` | `updated_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `seller` | `seller_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_seller.id` CASCADE | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | max 500 | row |

- Constraint `UniqueConstraint: fields=('seller', 'language') name='accounts_sellertranslation_one_per_language'`
- Index `Index: fields=['language', 'status', 'seller'] name='seller_tr_lang_status'`

## User

`accounts.User` → `accounts_user` · Secret · [Source](../../../backend/apps/accounts/models.py)

Login identity and lifecycle flags. Deactivation and deletion markers matter for historical joins.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `password` | `password` | `CharField` / `varchar(128)` | no / no | `—` | max 128 | Secret |
| `last_login` | `last_login` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `is_superuser` | `is_superuser` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `first_name` | `first_name` | `CharField` / `varchar(150)` | no / yes | `—` | max 150 | row |
| `last_name` | `last_name` | `CharField` / `varchar(150)` | no / yes | `—` | max 150 | row |
| `is_staff` | `is_staff` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `date_joined` | `date_joined` | `DateTimeField` / `timestamp with time zone` | no / no | `django.utils.timezone.now` | — | row |
| `phone` | `phone` | `CharField` / `varchar(15)` | yes / yes | `—` | unique · max 15 | Restricted |
| `email` | `email` | `EmailField` / `varchar(254)` | no / no | `—` | unique · max 254 | Restricted |
| `full_name` | `full_name` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `is_seller` | `is_seller` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `is_deleted` | `is_deleted` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `deleted_at` | `deleted_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `email_verified` | `email_verified` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `email_verified_at` | `email_verified_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `preferred_language` | `preferred_language` | `CharField` / `varchar(8)` | no / yes | `''` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` · DB default `` | row |
| `auth_version` | `auth_version` | `PositiveIntegerField` / `integer` | no / no | `1` | `"auth_version" >= 0` | row |
| `operator_provisioned_password` | `operator_provisioned_password` | `BooleanField` / `boolean` | no / no | `False` | — | row |

- Many-to-many `groups` → `auth.Group` via `accounts_user_groups`.
- Many-to-many `user_permissions` → `auth.Permission` via `accounts_user_user_permissions`.
- Many-to-many `roles` → `rbac.Role` via `rbac_userrole`.
- Constraint `UniqueConstraint: expressions=(Lower(F(email)),) name='accounts_user_email_case_insensitive_unique'`

## User_groups

`accounts.User_groups` → `accounts_user_groups` · Restricted · [Source of implicit link](../../../backend/apps/accounts/models.py)

Django maintains this link for `accounts.User.groups`. The two keys identify membership.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `group` | `group_id` | `ForeignKey` / `integer` | no / no | `—` | index · FK → `auth_group.id` CASCADE | row |

- Unique together `user, group`.

## User_user_permissions

`accounts.User_user_permissions` → `accounts_user_user_permissions` · Restricted · [Source of implicit link](../../../backend/apps/accounts/models.py)

Django maintains this link for `accounts.User.user_permissions`. The two keys identify membership.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `permission` | `permission_id` | `ForeignKey` / `integer` | no / no | `—` | index · FK → `auth_permission.id` CASCADE | row |

- Unique together `user, permission`.
