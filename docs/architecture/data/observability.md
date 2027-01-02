# Service operations data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [observability](../../../backend/apps/observability) · [Migration leaf 0003](../../../backend/apps/observability/migrations/0003_incident_control_plane.py)

Storage contract at `4cd0cfdc` · IMPLEMENTED. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## AIDiagnosis

`observability.AIDiagnosis` → `observability_aidiagnosis` · Restricted · [Source](../../../backend/apps/observability/workflow_models.py)

Requested diagnostic output for an incident. Treat generated advice as unverified.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | PK · max 32 | row |
| `incident` | `incident_id` | `ForeignKey` / `uuid` | no / no | `—` | index · FK → `observability_incident.id` CASCADE | row |
| `requested_by` | `requested_by_id` | `ForeignKey` / `bigint` | yes / no | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `model_name` | `model_name` | `CharField` / `varchar(100)` | no / no | `—` | max 100 | row |
| `response` | `response` | `TextField` / `text` | no / yes | `—` | — | row |
| `status` | `status` | `CharField` / `varchar(12)` | no / no | `AIDiagnosis.Status.QUEUED` | index · max 12 · choices `'queued'`, `'running'`, `'succeeded'`, `'failed'` | row |
| `include_description` | `include_description` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | index | row |

## AuditLog

`observability.AuditLog` → `observability_auditlog` · Restricted · [Source](../../../backend/apps/observability/models.py)

Operational action and actor context. This log is distinct from monetary evidence.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | PK · max 32 | row |
| `actor` | `actor_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `action` | `action` | `CharField` / `varchar(30)` | no / no | `—` | index · max 30 · choices `'create'`, `'update'`, `'delete'`, `'login'`, `'logout'`, `'export'`, `'approve'`, `'reject'`, `'assign'`, `'system'` | row |
| `object_type` | `object_type` | `CharField` / `varchar(120)` | no / yes | `—` | index · max 120 | row |
| `object_id` | `object_id` | `CharField` / `varchar(120)` | no / yes | `—` | index · max 120 | row |
| `description` | `description` | `TextField` / `text` | no / no | `—` | — | row |
| `ip_address` | `ip_address` | `GenericIPAddressField` / `inet` | yes / yes | `—` | max 39 | Restricted |
| `user_agent` | `user_agent` | `TextField` / `text` | no / yes | `—` | — | Restricted |
| `metadata` | `metadata` | `JSONField` / `jsonb` | no / yes | `builtins.dict` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | index | row |

- Index `Index: fields=['actor', '-created_at'] name='observabili_actor_i_c7361b_idx'`
- Index `Index: fields=['action', '-created_at'] name='observabili_action_7fb9e4_idx'`
- Index `Index: fields=['object_type', 'object_id'] name='observabili_object__10aec8_idx'`

## CeleryTaskLog

`observability.CeleryTaskLog` → `observability_celerytasklog` · Restricted · [Source](../../../backend/apps/observability/models.py)

Worker execution status, timing and diagnostic context for a task ID.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | PK · max 32 | row |
| `task_id` | `task_id` | `CharField` / `varchar(255)` | no / no | `—` | unique · max 255 | row |
| `task_name` | `task_name` | `CharField` / `varchar(255)` | no / no | `—` | index · max 255 | row |
| `status` | `status` | `CharField` / `varchar(30)` | no / no | `CeleryTaskLog.StatusChoices.UNKNOWN` | index · max 30 · choices `'started'`, `'success'`, `'failure'`, `'retry'`, `'revoked'`, `'unknown'` | row |
| `queue` | `queue` | `CharField` / `varchar(120)` | no / yes | `—` | max 120 | row |
| `started_at` | `started_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `finished_at` | `finished_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `duration_ms` | `duration_ms` | `PositiveIntegerField` / `integer` | yes / yes | `—` | `"duration_ms" >= 0` | row |
| `result_summary` | `result_summary` | `TextField` / `text` | no / yes | `—` | — | row |
| `error_message` | `error_message` | `TextField` / `text` | no / yes | `—` | — | row |
| `traceback` | `traceback` | `TextField` / `text` | no / yes | `—` | — | Restricted |
| `metadata` | `metadata` | `JSONField` / `jsonb` | no / yes | `builtins.dict` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | index | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Index `Index: fields=['task_name', '-created_at'] name='observabili_task_na_f4f558_idx'`
- Index `Index: fields=['status', '-created_at'] name='observabili_status_80e759_idx'`

## ErrorLog

`observability.ErrorLog` → `observability_errorlog` · Restricted · [Source](../../../backend/apps/observability/models.py)

Failure fingerprint, request association and resolution evidence.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | PK · max 32 | row |
| `request_log` | `request_log_id` | `ForeignKey` / `uuid` | yes / yes | `—` | index · FK → `observability_requestlog.id` SET_NULL | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `severity` | `severity` | `CharField` / `varchar(20)` | no / no | `SeverityChoices.ERROR` | index · max 20 · choices `'info'`, `'warning'`, `'error'`, `'critical'` | row |
| `exception_type` | `exception_type` | `CharField` / `varchar(255)` | no / no | `—` | index · max 255 | row |
| `message` | `message` | `TextField` / `text` | no / no | `—` | — | row |
| `traceback` | `traceback` | `TextField` / `text` | no / yes | `—` | — | Restricted |
| `method` | `method` | `CharField` / `varchar(10)` | no / yes | `—` | max 10 | row |
| `path` | `path` | `CharField` / `varchar(500)` | no / yes | `—` | index · max 500 | row |
| `status_code` | `status_code` | `PositiveSmallIntegerField` / `smallint` | no / no | `500` | index · `"status_code" >= 0` | row |
| `ip_address` | `ip_address` | `GenericIPAddressField` / `inet` | yes / yes | `—` | max 39 | Restricted |
| `user_agent` | `user_agent` | `TextField` / `text` | no / yes | `—` | — | Restricted |
| `fingerprint` | `fingerprint` | `CharField` / `varchar(255)` | no / yes | `—` | index · max 255 | row |
| `is_resolved` | `is_resolved` | `BooleanField` / `boolean` | no / no | `False` | index | row |
| `resolved_by` | `resolved_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `resolved_at` | `resolved_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `metadata` | `metadata` | `JSONField` / `jsonb` | no / yes | `builtins.dict` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | index | row |

- Index `Index: fields=['severity', '-created_at'] name='observabili_severit_2b0a75_idx'`
- Index `Index: fields=['exception_type', '-created_at'] name='observabili_excepti_ff871c_idx'`
- Index `Index: fields=['path', '-created_at'] name='observabili_path_569eab_idx'`
- Index `Index: fields=['is_resolved', '-created_at'] name='observabili_is_reso_a538d0_idx'`

## Incident

`observability.Incident` → `observability_incident` · Restricted · [Source](../../../backend/apps/observability/workflow_models.py)

Operational issue, assignment, sources and resolution lifecycle.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | PK · max 32 | row |
| `title` | `title` | `CharField` / `varchar(180)` | no / no | `—` | max 180 | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | — | row |
| `severity` | `severity` | `CharField` / `varchar(12)` | no / no | `Incident.Severity.MEDIUM` | index · max 12 · choices `'low'`, `'medium'`, `'high'`, `'critical'` | row |
| `status` | `status` | `CharField` / `varchar(20)` | no / no | `Incident.Status.OPEN` | index · max 20 · choices `'open'`, `'investigating'`, `'mitigated'`, `'resolved'`, `'closed'` | row |
| `source_error` | `source_error_id` | `ForeignKey` / `uuid` | yes / yes | `—` | index · FK → `observability_errorlog.id` SET_NULL | row |
| `source_alert` | `source_alert_id` | `ForeignKey` / `uuid` | yes / yes | `—` | index · FK → `observability_observabilityalert.id` SET_NULL | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / no | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `assigned_to` | `assigned_to_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `resolved_at` | `resolved_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | index | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

## IncidentEvent

`observability.IncidentEvent` → `observability_incidentevent` · Restricted · [Source](../../../backend/apps/observability/workflow_models.py)

Chronology of changes and notes on one incident.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | PK · max 32 | row |
| `incident` | `incident_id` | `ForeignKey` / `uuid` | no / no | `—` | index · FK → `observability_incident.id` CASCADE | row |
| `actor` | `actor_id` | `ForeignKey` / `bigint` | yes / no | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `event_type` | `event_type` | `CharField` / `varchar(16)` | no / no | `—` | max 16 · choices `'created'`, `'assigned'`, `'status'`, `'comment'`, `'ai'` | row |
| `note` | `note` | `TextField` / `text` | no / yes | `—` | — | row |
| `from_value` | `from_value` | `CharField` / `varchar(120)` | no / yes | `—` | max 120 | row |
| `to_value` | `to_value` | `CharField` / `varchar(120)` | no / yes | `—` | max 120 | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

## InfrastructureOperation

`observability.InfrastructureOperation` → `observability_infrastructureoperation` · Secret · [Source](../../../backend/apps/observability/workflow_models.py)

Time-limited request and approval record for a controlled operation.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | PK · max 32 | row |
| `target` | `target` | `CharField` / `varchar(24)` | no / no | `—` | max 24 · choices `'celery_worker'`, `'celery_beat'`, `'redis'` | row |
| `status` | `status` | `CharField` / `varchar(16)` | no / no | `InfrastructureOperation.Status.PENDING` | index · max 16 · choices `'pending'`, `'approved'`, `'rejected'`, `'cancelled'`, `'running'`, `'succeeded'`, `'failed'`, `'expired'` | row |
| `reason` | `reason` | `TextField` / `text` | no / no | `—` | — | row |
| `requested_by` | `requested_by_id` | `ForeignKey` / `bigint` | yes / no | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `approved_by` | `approved_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `approved_at` | `approved_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `expires_at` | `expires_at` | `DateTimeField` / `timestamp with time zone` | no / no | `apps.observability.workflow_models.operation_expiry` | — | row |
| `started_at` | `started_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `completed_at` | `completed_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `result_message` | `result_message` | `CharField` / `varchar(500)` | no / yes | `—` | max 500 | row |
| `execution_token_hash` | `execution_token_hash` | `CharField` / `varchar(64)` | no / yes | `—` | max 64 | Secret |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | index | row |

## ObservabilityAlert

`observability.ObservabilityAlert` → `observability_observabilityalert` · Restricted · [Source](../../../backend/apps/observability/models.py)

Monitoring signal with acknowledgement and resolution state.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | PK · max 32 | row |
| `alert_type` | `alert_type` | `CharField` / `varchar(40)` | no / no | `—` | index · max 40 · choices `'system'`, `'database'`, `'redis'`, `'celery'`, `'celery_beat'`, `'error_spike'`, `'slow_request'`, `'disk_usage'`, `'memory_usage'`, `'cpu_usage'`, `'scheduled_report'` | row |
| `severity` | `severity` | `CharField` / `varchar(20)` | no / no | `SeverityChoices.WARNING` | index · max 20 · choices `'info'`, `'warning'`, `'error'`, `'critical'` | row |
| `status` | `status` | `CharField` / `varchar(30)` | no / no | `ObservabilityAlert.StatusChoices.OPEN` | index · max 30 · choices `'open'`, `'acknowledged'`, `'resolved'` | row |
| `title` | `title` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `message` | `message` | `TextField` / `text` | no / no | `—` | — | row |
| `source` | `source` | `CharField` / `varchar(120)` | no / yes | `—` | max 120 | row |
| `fingerprint` | `fingerprint` | `CharField` / `varchar(255)` | no / yes | `—` | index · max 255 | row |
| `related_object_type` | `related_object_type` | `CharField` / `varchar(120)` | no / yes | `—` | max 120 | row |
| `related_object_id` | `related_object_id` | `CharField` / `varchar(120)` | no / yes | `—` | max 120 | row |
| `metadata` | `metadata` | `JSONField` / `jsonb` | no / yes | `builtins.dict` | — | row |
| `acknowledged_by` | `acknowledged_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `acknowledged_at` | `acknowledged_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `resolved_by` | `resolved_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `resolved_at` | `resolved_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | index | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Constraint `UniqueConstraint: fields=('fingerprint',) name='obs_one_live_fingerprint' condition=(AND: ('status__in', ['open', 'acknowledged']), (NOT (AND: ('fingerprint', ''))))`
- Index `Index: fields=['status', 'severity'] name='observabili_status_984384_idx'`
- Index `Index: fields=['alert_type', '-created_at'] name='observabili_alert_t_8b1aef_idx'`
- Index `Index: fields=['fingerprint', 'status'] name='observabili_fingerp_688dac_idx'`

## RequestLog

`observability.RequestLog` → `observability_requestlog` · Restricted · [Source](../../../backend/apps/observability/models.py)

Request timing, status and attribution for operational analysis.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | PK · max 32 | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `request_id` | `request_id` | `CharField` / `varchar(100)` | no / yes | `—` | index · max 100 | row |
| `method` | `method` | `CharField` / `varchar(10)` | no / no | `—` | index · max 10 | row |
| `path` | `path` | `CharField` / `varchar(500)` | no / no | `—` | index · max 500 | row |
| `query_string` | `query_string` | `TextField` / `text` | no / yes | `—` | — | Restricted |
| `status_code` | `status_code` | `PositiveSmallIntegerField` / `smallint` | no / no | `—` | index · `"status_code" >= 0` | row |
| `duration_ms` | `duration_ms` | `PositiveIntegerField` / `integer` | no / no | `0` | index · `"duration_ms" >= 0` | row |
| `ip_address` | `ip_address` | `GenericIPAddressField` / `inet` | yes / yes | `—` | max 39 | Restricted |
| `user_agent` | `user_agent` | `TextField` / `text` | no / yes | `—` | — | Restricted |
| `response_size_bytes` | `response_size_bytes` | `PositiveIntegerField` / `integer` | yes / yes | `—` | `"response_size_bytes" >= 0` | row |
| `metadata` | `metadata` | `JSONField` / `jsonb` | no / yes | `builtins.dict` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | index | row |

- Index `Index: fields=['path', 'status_code'] name='observabili_path_6ce3c9_idx'`
- Index `Index: fields=['status_code', '-created_at'] name='observabili_status__2bc786_idx'`
- Index `Index: fields=['duration_ms', '-created_at'] name='observabili_duratio_7d98fd_idx'`
- Index `Index: fields=['user', '-created_at'] name='observabili_user_id_378539_idx'`

## SystemHealthSnapshot

`observability.SystemHealthSnapshot` → `observability_systemhealthsnapshot` · Restricted · [Source](../../../backend/apps/observability/models.py)

Point-in-time resource and service health observation. It cannot establish an SLO.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | PK · max 32 | row |
| `status` | `status` | `CharField` / `varchar(20)` | no / no | `HealthStatusChoices.UNKNOWN` | index · max 20 · choices `'healthy'`, `'degraded'`, `'unhealthy'`, `'unknown'` | row |
| `hostname` | `hostname` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `os_name` | `os_name` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `kernel_version` | `kernel_version` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `uptime_seconds` | `uptime_seconds` | `PositiveBigIntegerField` / `bigint` | no / no | `0` | `"uptime_seconds" >= 0` | row |
| `load_average_1m` | `load_average_1m` | `DecimalField` / `numeric(8, 2)` | yes / yes | `—` | precision 8, scale 2 | row |
| `load_average_5m` | `load_average_5m` | `DecimalField` / `numeric(8, 2)` | yes / yes | `—` | precision 8, scale 2 | row |
| `load_average_15m` | `load_average_15m` | `DecimalField` / `numeric(8, 2)` | yes / yes | `—` | precision 8, scale 2 | row |
| `cpu_percent` | `cpu_percent` | `DecimalField` / `numeric(5, 2)` | yes / yes | `—` | index · precision 5, scale 2 | row |
| `memory_percent` | `memory_percent` | `DecimalField` / `numeric(5, 2)` | yes / yes | `—` | index · precision 5, scale 2 | row |
| `disk_percent` | `disk_percent` | `DecimalField` / `numeric(5, 2)` | yes / yes | `—` | index · precision 5, scale 2 | row |
| `process_count` | `process_count` | `PositiveIntegerField` / `integer` | no / no | `0` | `"process_count" >= 0` | row |
| `database_status` | `database_status` | `CharField` / `varchar(20)` | no / no | `HealthStatusChoices.UNKNOWN` | max 20 · choices `'healthy'`, `'degraded'`, `'unhealthy'`, `'unknown'` | row |
| `database_latency_ms` | `database_latency_ms` | `PositiveIntegerField` / `integer` | yes / yes | `—` | `"database_latency_ms" >= 0` | row |
| `redis_status` | `redis_status` | `CharField` / `varchar(20)` | no / no | `HealthStatusChoices.UNKNOWN` | max 20 · choices `'healthy'`, `'degraded'`, `'unhealthy'`, `'unknown'` | row |
| `redis_latency_ms` | `redis_latency_ms` | `PositiveIntegerField` / `integer` | yes / yes | `—` | `"redis_latency_ms" >= 0` | row |
| `celery_status` | `celery_status` | `CharField` / `varchar(20)` | no / no | `HealthStatusChoices.UNKNOWN` | max 20 · choices `'healthy'`, `'degraded'`, `'unhealthy'`, `'unknown'` | row |
| `celery_beat_status` | `celery_beat_status` | `CharField` / `varchar(20)` | no / no | `HealthStatusChoices.UNKNOWN` | max 20 · choices `'healthy'`, `'degraded'`, `'unhealthy'`, `'unknown'` | row |
| `metadata` | `metadata` | `JSONField` / `jsonb` | no / yes | `builtins.dict` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | index | row |

- Index `Index: fields=['status', '-created_at'] name='observabili_status_5c281a_idx'`
- Index `Index: fields=['cpu_percent', '-created_at'] name='observabili_cpu_per_1909e5_idx'`
- Index `Index: fields=['memory_percent', '-created_at'] name='observabili_memory__32a9d5_idx'`
- Index `Index: fields=['disk_percent', '-created_at'] name='observabili_disk_pe_edb2bf_idx'`
