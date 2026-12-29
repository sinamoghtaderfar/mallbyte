# Task log retention runbook

The platform writes one row for every background task into `observability_celerytasklog`. This runbook covers the deletion of old rows. It is **off by default**, and the code deletes nothing until an operator activates it.

Commands run from `backend/` against the production Compose file. For another installation use its own project and files.

## Policy

Approved by the owner on 27 December 2026.

| Rows | Kept for | Setting |
| --- | --- | --- |
| Successful tasks | 30 days after their end | `OBSERVABILITY_TASK_LOG_RETENTION_DAYS` |
| Failed tasks | 90 days after their end | `OBSERVABILITY_FAILED_TASK_LOG_RETENTION_DAYS` |
| Started, retry and unknown | Always | none |
| Revoked | Always, the approval does not cover them | none |
| Without an end time | Always | none |
| The daily and the manual financial audit | Always, whatever their status | none |

`OBSERVABILITY_TASK_LOG_RETENTION_ENABLED` switches the deletion on. Periods below one day are refused.

No other table is touched. Request logs, resolved errors, health snapshots and the audit log keep [their own periods](../../../docs/architecture/DATABASE_ARCHITECTURE.md#data-lifecycle-and-retention). Orders, payments, settlements, financial audit results and security notices are never deleted by this job.

## What a run does

- The existing daily task `apps.observability.tasks.cleanup_observability_logs` starts it after the other cleanups. There is no new schedule.
- It deletes the oldest rows first, at most 5,000 in one transaction.
- Every row is locked, and the statement that deletes it checks status, end time and task again. A row that another session is changing at that moment is skipped until the next run.
- Two runs never delete at the same time. Each batch takes a PostgreSQL advisory lock in its own transaction, so the lock ends with the commit, with an error and also with a lost connection. A run that meets another one ends with `already running` and reports the rows it has deleted until then. The other run finds the rest.
- A run that is stopped keeps its finished batches. The open batch is rolled back, and the next run continues. Celery stops every task after 30 minutes.

The code is in [task_log_retention.py](../../apps/observability/task_log_retention.py).

## Look first

This command only reads, and it works while the deletion is off:

```sh
docker compose --env-file .env.production -f compose.production.yaml exec web python manage.py cleanup_task_logs --dry-run
```

It lists every status with its period, all rows, the expired rows, the batches and the oldest row. The last line is the number of rows that a run would delete now. Other periods can be previewed with `--success-days` and `--failure-days`. They never apply to a deletion.

## Activate

Deleted rows come back only from a backup.

1. Get the owner's approval for this environment.
2. Create a backup and prove that it can be restored: [backup and recovery](../STAGING_AND_RECOVERY.md).
3. Run the preview and compare the numbers with what you expect.
4. Set `OBSERVABILITY_TASK_LOG_RETENTION_ENABLED=true` in the environment file and recreate `web` and `celery_worker`:

   ```sh
   docker compose --env-file .env.production -f compose.production.yaml up -d --no-build web celery_worker
   ```

5. Start the first run in a quiet hour, or wait for the daily task:

   ```sh
   docker compose --env-file .env.production -f compose.production.yaml exec web python manage.py cleanup_task_logs
   ```

6. Run the preview again. The expired rows are now 0.

## Monitor

- The worker logs `Task log retention deleted … successful and … failed rows` after every run. Production does not store task results, so this line is the record.
- The next query only reads. With the approved periods, `overdue` is 0 after a daily run:

  ```sql
  SELECT count(*) FILTER (WHERE status = 'success' AND finished_at < now() - interval '32 days'
                             OR status = 'failure' AND finished_at < now() - interval '92 days') AS overdue,
         count(*) AS all_rows,
         pg_size_pretty(pg_total_relation_size('observability_celerytasklog')) AS size
  FROM observability_celerytasklog
  WHERE task_name NOT LIKE 'apps.settlements.tasks.run_%_financial_audit';
  ```

- Old rows with the status `started` belong to tasks whose worker was killed. They stay, and a growing number of them is worth a look at the worker.

## Stop

Set `OBSERVABILITY_TASK_LOG_RETENTION_ENABLED=false` and recreate `web` and `celery_worker` with the command of step 4. A run that is active ends together with its worker. Nothing is deleted after that.

## Disk space

Deleted rows make room for new ones inside the same files. The files do not shrink. `VACUUM FULL` would shrink them, but it blocks the table completely. It is not part of this procedure and needs its own approval and a verified backup.
