# Analytics report correctness and delivery

> **Note (20 December 2026).** Cash-flow refunds and the payments export follow verified refund evidence; see [refund evidence reporting](REFUND_EVIDENCE_REPORTING.md).
>
> **Note (27 December 2026).** A report whose worker process was killed is started again at most twice. A report that is still "processing" when its claim expires after the third start is marked as failed with `WorkerInterrupted`. The column `attempts` counts the starts. After the third start, only a Celery retry of the same failed generation can continue. A retry after a failed lookup or a delayed delivery cannot reopen an expired third claim or a report marked `WorkerInterrupted`. Reports that never started remain eligible for redelivery.
>
> **Historical backend change record.** The application now installs the minute dispatcher during initialization. Report functions are split into modules. See the [merged implementation](../../docs/architecture/CURRENT.md) as of 15 December 2026.

Scheduled/export-now reports now resolve every advertised period explicitly in the active Django time zone. `yesterday`, `last_7_days` and `last_30_days` include completed calendar days; `this_month` includes the current partial month; `previous_month` uses the completed prior calendar month. `all` ends at the report creation instant. Retries use that creation instant, so a retry after midnight cannot silently change the data window. Unknown periods are rejected rather than exporting all historical data.

All report-producing API paths and the scheduler publish tasks only after the database transaction commits. A failed broker publish leaves a durable pending row; the existing periodic schedule runner redelivers pending rows older than five minutes and processing rows older than 35 minutes (beyond the configured 30-minute task limit), at most 50 per pass. A row lock claims work; completed reports and fresh active claims are skipped. Finalization verifies the claim timestamp so a superseded worker cannot replace a newer successful report. Storage/database transient errors request up to three Celery retries with capped exponential delay. Non-transient errors fail visibly with a sanitized class-only message and require correction/manual rerun.

The schedule runner must remain installed and running for broker/worker recovery. This does not guarantee exactly-once broker delivery: duplicate messages are expected and the database claim makes generation idempotent. File storage should be private (see the separate private-media PR); this change does not migrate existing files.

Generated analytics CSV, live analytics CSV and product CSV/XLSX share a formula-safe cell sanitizer, including leading whitespace/control-character variants. Numeric cells remain numeric. Support/returns/reviews export columns labelled customer email now contain email rather than phone.

Regression coverage includes calendar windows, actual order filtering, repeated generation, superseded-worker fencing, after-commit dispatch, broker recovery, sanitized bounded retries and CSV/XLSX injection payloads. Apply `analytics.0005_report_attempts` before starting workers that check this limit. Earlier workers can still insert reports using the database default, but do not enforce the limit.
