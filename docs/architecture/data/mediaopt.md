# Public image processing data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [mediaopt](../../../backend/apps/mediaopt) · [Migration leaf 0002](../../../backend/apps/mediaopt/migrations/0002_discoverystate.py)

Storage contract at `4cd0cfdc` · IMPLEMENTED. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## DiscoveryState

`mediaopt.DiscoveryState` → `mediaopt_discoverystate` · Internal · [Source](../../../backend/apps/mediaopt/models.py)

Persistent scan cursor and backpressure state for public image discovery.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `cursors` | `cursors` | `JSONField` / `jsonb` | no / no | `builtins.dict` | — | row |
| `next_profile` | `next_profile` | `PositiveSmallIntegerField` / `smallint` | no / no | `0` | `"next_profile" >= 0` | row |
| `rescan_after` | `rescan_after` | `DateTimeField` / `timestamp with time zone` | yes / no | `—` | — | row |
| `last_success` | `last_success` | `DateTimeField` / `timestamp with time zone` | yes / no | `—` | — | row |
| `last_registered` | `last_registered` | `PositiveSmallIntegerField` / `smallint` | no / no | `0` | `"last_registered" >= 0` | row |
| `backlog_paused` | `backlog_paused` | `BooleanField` / `boolean` | no / no | `False` | — | row |

## ImageJob

`mediaopt.ImageJob` → `mediaopt_imagejob` · Internal · [Source](../../../backend/apps/mediaopt/models.py)

Source identity, policy version, attempts and derivative publication state for one public image field.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `UUIDField` / `uuid` | no / no | `uuid.uuid4` | PK · max 32 | row |
| `owner` | `owner` | `CharField` / `varchar(48)` | no / no | `—` | max 48 | row |
| `object_id` | `object_id` | `PositiveBigIntegerField` / `bigint` | no / no | `—` | `"object_id" >= 0` | row |
| `field` | `field` | `CharField` / `varchar(32)` | no / no | `—` | max 32 | row |
| `source` | `source` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `version` | `version` | `PositiveSmallIntegerField` / `smallint` | no / no | `—` | `"version" >= 0` | row |
| `state` | `state` | `CharField` / `varchar(16)` | no / no | `'pending'` | index · max 16 | row |
| `attempts` | `attempts` | `PositiveSmallIntegerField` / `smallint` | no / no | `0` | `"attempts" >= 0` | row |
| `retry_at` | `retry_at` | `DateTimeField` / `timestamp with time zone` | yes / no | `—` | — | row |
| `checksum` | `checksum` | `CharField` / `varchar(64)` | no / yes | `—` | max 64 | row |
| `source_bytes` | `source_bytes` | `PositiveIntegerField` / `integer` | no / no | `0` | `"source_bytes" >= 0` | row |
| `width` | `width` | `PositiveIntegerField` / `integer` | no / no | `0` | `"width" >= 0` | row |
| `height` | `height` | `PositiveIntegerField` / `integer` | no / no | `0` | `"height" >= 0` | row |
| `variants` | `variants` | `JSONField` / `jsonb` | no / no | `builtins.list` | — | row |
| `duration_ms` | `duration_ms` | `PositiveIntegerField` / `integer` | no / no | `0` | `"duration_ms" >= 0` | row |
| `error` | `error` | `CharField` / `varchar(32)` | no / yes | `—` | max 32 | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Constraint `UniqueConstraint: fields=('owner', 'object_id', 'field', 'source', 'version') name='unique_public_image_job'`
