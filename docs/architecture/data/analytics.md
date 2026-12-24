# Operational reporting data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [analytics](../../../backend/apps/analytics) · [Migration leaf 0003](../../../backend/apps/analytics/migrations/0003_marketplacedemorun.py)

Storage contract at `4cd0cfdc` · IMPLEMENTED. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## AnalyticsGeneratedReport

`analytics.AnalyticsGeneratedReport` → `analytics_analyticsgeneratedreport` · Financial · [Source](../../../backend/apps/analytics/models.py)

Run status and private export artifact for a report. A saved result can predate corrections.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | PK · max 32 | row |
| `schedule` | `schedule_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `analytics_analyticsreportschedule.id` SET_NULL | row |
| `report_type` | `report_type` | `CharField` / `varchar(30)` | no / no | `—` | index · max 30 · choices `'sales'`, `'orders'`, `'payments'`, `'products'`, `'support'`, `'returns'`, `'reviews'` | row |
| `period` | `period` | `CharField` / `varchar(30)` | no / no | `AnalyticsReportPeriod.YESTERDAY` | index · max 30 · choices `'yesterday'`, `'last_7_days'`, `'last_30_days'`, `'this_month'`, `'previous_month'`, `'all'` | row |
| `status` | `status` | `CharField` / `varchar(30)` | no / no | `AnalyticsGeneratedReport.StatusChoices.PENDING` | index · max 30 · choices `'pending'`, `'processing'`, `'success'`, `'failed'` | row |
| `file` | `file` | `FileField` / `varchar(100)` | yes / yes | `—` | max 100 | Restricted |
| `filename` | `filename` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `rows_count` | `rows_count` | `PositiveIntegerField` / `integer` | no / no | `0` | `"rows_count" >= 0` | row |
| `error_message` | `error_message` | `TextField` / `text` | no / yes | `—` | — | row |
| `task_id` | `task_id` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `started_at` | `started_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `completed_at` | `completed_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `generated_by` | `generated_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Index `Index: fields=['status'] name='analytics_a_status_48781d_idx'`
- Index `Index: fields=['report_type'] name='analytics_a_report__79a202_idx'`
- Index `Index: fields=['period'] name='analytics_a_period_d8e15b_idx'`
- Index `Index: fields=['-created_at'] name='analytics_a_created_8a03f7_idx'`

## AnalyticsReportSchedule

`analytics.AnalyticsReportSchedule` → `analytics_analyticsreportschedule` · Financial · [Source](../../../backend/apps/analytics/models.py)

Recurring report selection, due time and execution metadata.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `name` | `name` | `CharField` / `varchar(120)` | no / no | `—` | max 120 | row |
| `report_types` | `report_types` | `JSONField` / `jsonb` | no / yes | `builtins.list` | — | row |
| `period` | `period` | `CharField` / `varchar(30)` | no / no | `AnalyticsReportPeriod.YESTERDAY` | index · max 30 · choices `'yesterday'`, `'last_7_days'`, `'last_30_days'`, `'this_month'`, `'previous_month'`, `'all'` | row |
| `frequency` | `frequency` | `CharField` / `varchar(30)` | no / no | `AnalyticsReportSchedule.FrequencyChoices.DAILY` | index · max 30 · choices `'daily'`, `'weekly'`, `'monthly'`, `'every_n_days'` | row |
| `time_of_day` | `time_of_day` | `TimeField` / `time` | no / no | `'02:00'` | — | row |
| `day_of_week` | `day_of_week` | `PositiveSmallIntegerField` / `smallint` | yes / yes | `—` | `"day_of_week" >= 0` | row |
| `day_of_month` | `day_of_month` | `PositiveSmallIntegerField` / `smallint` | yes / yes | `—` | `"day_of_month" >= 0` | row |
| `every_n_days` | `every_n_days` | `PositiveSmallIntegerField` / `smallint` | no / no | `3` | `"every_n_days" >= 0` | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | index | row |
| `last_run_at` | `last_run_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `next_run_at` | `next_run_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | index | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Index `Index: fields=['is_active', 'next_run_at'] name='analytics_a_is_acti_57bbe7_idx'`
- Index `Index: fields=['frequency'] name='analytics_a_frequen_b16844_idx'`
- Index `Index: fields=['period'] name='analytics_a_period_1f1054_idx'`

## MarketplaceDemoRun

`analytics.MarketplaceDemoRun` → `analytics_marketplacedemorun` · Financial · [Source](../../../backend/apps/analytics/models.py)

Synthetic dataset provenance and ownership manifest. Exclude demo activity from commercial evidence.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `fingerprint` | `fingerprint` | `CharField` / `varchar(64)` | no / no | `—` | max 64 | row |
| `as_of` | `as_of` | `DateField` / `date` | no / no | `—` | — | row |
| `rows` | `rows` | `JSONField` / `jsonb` | no / no | `builtins.dict` | — | row |
| `files` | `files` | `JSONField` / `jsonb` | no / no | `builtins.list` | — | row |
| `reused_stores` | `reused_stores` | `JSONField` / `jsonb` | no / no | `builtins.list` | — | row |
| `report` | `report` | `JSONField` / `jsonb` | no / no | `builtins.dict` | — | row |
