# Proposal: retention of the task log (PERF-17)

**Status:** approved on 27 December 2026 and built in the draft pull request [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64). It is not merged and switched off by default, and no real row was deleted. Everything from [decisions needed](#decisions-needed) on is the proposal as the owner read it. The code differs from it in the points below.

## Approved, and built differently

The owner approved questions 1 to 3: 30 days for successful tasks, 90 days for failed ones, daily, in batches of 5,000 rows, off by default. Question 4, the first run on real rows, needs an approval of its own and a verified backup. So does `VACUUM FULL`.

| Proposal | #64 | Reason |
| --- | --- | --- |
| An empty period means that nothing is deleted | One switch, `OBSERVABILITY_TASK_LOG_RETENTION_ENABLED`, and two periods with a default: `OBSERVABILITY_TASK_LOG_RETENTION_DAYS` and `OBSERVABILITY_FAILED_TASK_LOG_RETENTION_DAYS` | Activation is one clear step, and the approved periods are the defaults |
| Everything except failed tasks goes after 30 days | Only tasks that succeeded. Running, waiting, retried, revoked and unknown ones stay, and so does a row without an end. | The approval covers successful and failed tasks only |
| Counted from the creation of the row | Counted from the end of the task | A task that started long ago and ended today is not old |
| All tasks | The rows of the two financial audit tasks stay always | They show that a financial audit ran, or why it did not |
| Rows are read first and deleted afterwards by number | Each batch locks its rows and checks the complete condition again in the statement that deletes them | A task can start again between the two steps |
| Two runs at the same time wait for each other | The second one ends at once and says so | Waiting would only repeat the work |
| The task log keeps the result of each run | Each run writes its numbers to the log of the worker | Production stores no results of tasks, so the statement under [monitoring](#monitoring) was wrong |
| The cleanup of the request log could change too | Unchanged | It was not part of the approval |

Final measurements with 1,261,440 synthetic rows: 1,148,827 rows deleted in 230 batches and 55 seconds, with 1.8 MiB more memory. A run that was killed after 205,000 rows was completed by the next one. The [report](README.md#retention-of-task-logs-perf-17) has the details, and the [runbook](https://github.com/sinamoghtaderfar/mallbyte/blob/54f8cdb4341804032dc6bbcb7d66715773b87b17/backend/docs/observability/RUNBOOK_TASK_LOG_RETENTION.md) in #64 has the steps for operators. The queries below fit the old rules, so use those of the runbook.

[PERF-17](../FINDINGS_REGISTER.md#perf-17) found that the platform writes a row for every background task and never deletes one. The nightly cleanup covers request logs, health snapshots, resolved errors and the audit log, but not this table.

## Decisions needed

| # | Question | Suggestion | Main reason |
| --- | --- | --- | --- |
| 1 | How long does a finished task stay in the log? | 30 days | The same as request logs, so both sides of an incident stay readable together |
| 2 | Do failed tasks stay longer? | Yes, 90 days | Their error message is stored nowhere else in the database, and there are few of them |
| 3 | May the platform delete older rows by itself, once a day? | Yes | A cleanup that somebody has to start is forgotten |
| 4 | May the first run delete the rows that exist already? | Yes, after a backup and a look at the numbers | Otherwise the old rows stay forever |
| 5 | Does any rule of the business need task logs for longer? | Not known | Money movements, orders and the audit log are other tables and are not touched |

The audit used 30 days only as an example. No period is approved until the owner says so.

## The table today

Each row holds the name and number of a task, its status, start, end and duration, and up to 2,000 characters of its result or error, already cleaned of secrets. Staff with observability rights read it in the admin area, and no calculation uses it.

The fixed schedules alone write 48 rows in 20 minutes, measured by the audit. That is 3,456 rows a day. Notifications, pictures and reports add more.

| Period | Rows | Size with indexes | |
| --- | ---: | ---: | --- |
| 7 days | 24,000 | 14 MB | calculated |
| **30 days** | 104,000 | 59 MB | calculated |
| 90 days | 311,000 | 176 MB | calculated |
| One year, and growing | 1,261,000 | 713 MB | measured |

The calculated values use the 565 bytes per row of the measured year.

## How it would work

- **One new setting for each period**, `OBSERVABILITY_TASK_LOG_RETENTION_DAYS` and `OBSERVABILITY_FAILED_TASK_RETENTION_DAYS`. Empty means that nothing is deleted. That stays the default in the code, so the merge alone deletes nothing.
- **The existing daily task** does the work. No new schedule, queue or service is needed.
- **Batches of 5,000 rows**, each in a transaction of its own, oldest first. The index on `created_at` exists already.
- An interrupted run keeps what it finished, and the next one continues. Two runs at the same time only wait for each other.

```python
def delete_in_batches(queryset, size=5000):
    """Delete old rows in short transactions. Memory and locks do not grow with the table."""
    deleted = 0
    while True:
        with transaction.atomic():
            keys = list(queryset.order_by("created_at").values_list("pk", flat=True)[:size])
            queryset.model.objects.filter(pk__in=keys).delete()
        deleted += len(keys)
        if len(keys) < size:
            return deleted
```

## Measured with a prototype

On a private copy of dataset L, filled with one year of synthetic task rows. The rows repeat those that the fixed schedules wrote during the audit. Another session wrote task rows during each step, as the workers do.

| Step | Rows deleted | Duration | Extra memory | Slowest write of the other session |
| --- | ---: | ---: | ---: | ---: |
| First cleanup of a year, one statement | 1,157,764 | 3.7 s | none | 354 ms |
| First cleanup of a year, batches of 5,000 | 1,157,764 | 36.2 s | 3 MiB | 221 ms |
| Ordinary day, one batch | 3,458 | 0.24 s | none | 83 ms |

The median batch took 138 ms and the longest 403 ms. One statement is faster in total, but it holds its locks until the end, and an interruption loses all of its work.

The same function would help the cleanup that exists. Django loads request logs before it deletes them, because errors refer to them:

| Request log, 282,520 of 519,036 rows | Duration | Extra memory |
| --- | ---: | ---: |
| Today's code, one transaction | 34.6 s | 422 MiB |
| Batches of 5,000 | 66.5 s | none |

This part changes no period and could go into the same pull request.

**Disk space.** Deleting makes room inside the files, and new rows use it. The files themselves did not shrink (713 MB before and after a normal `VACUUM`). `VACUUM FULL` returned the space in 2.3 seconds and left 50 MB for 102,000 rows. It blocks the table completely, and task logging waits meanwhile, so it belongs into a quiet hour, once, after the first cleanup.

## Monitoring

- The daily task returns the number of deleted rows for each table, and its own row in the task log keeps that result.
- This query only reads. `overdue` has to be 0 on the day after a cleanup:

  ```sql
  SELECT count(*) FILTER (WHERE created_at < now() - interval '32 days' AND status <> 'failure') AS overdue,
         count(*) AS all_rows,
         pg_size_pretty(pg_total_relation_size('observability_celerytasklog')) AS size
  FROM observability_celerytasklog;
  ```

- A growing number of failed rows is a signal by itself, because they stay longest.

## Before switching it on

1. Read the real numbers. This query only reads:

   ```sql
   SELECT status, count(*), min(created_at), count(*) FILTER (WHERE created_at < now() - interval '30 days') AS older_than_30_days
   FROM observability_celerytasklog GROUP BY status ORDER BY 2 DESC;
   ```

2. Confirm that a current backup exists. Deleted rows come back only from there.
3. Set the periods, restart the workers and check the result of the first run.

## Tests and acceptance

- Rows older than the period are gone after one run, newer ones and failed ones within their own period stay.
- Without a setting, no row is deleted.
- A run over more than one batch deletes everything that is due, and its memory does not grow with the table.
- A run that stops in the middle loses nothing but old rows, and the next run finishes the work.
- `apps/observability/tests_hardening/test_observability_hardening.py` stays green.

## Rollback

Remove the settings and restart the workers. The cleanup then stops. Rows that were deleted return only from a backup.
