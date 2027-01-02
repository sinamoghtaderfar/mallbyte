# P3 storage, counters and image processing

The [original roadmap](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/OPTIMIZATION_ROADMAP.md#p3-optional) lists these as optional. The numbers below come from [the archived audit probes](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/results/probes.json). The two database timings are means over 300 statements per operation in rolled-back transactions on synthetic L, including 0.148 ms mean round trip. They measure individual SQL operations. There is no separate cold-start series. These paths remain unchanged in this assessment, so there is no new speedup to claim.

## Request log indexes · retain pending production evidence

The L schema probe found 15 indexes over 501,278 rows in `observability_requestlog`. They occupied 202.3 MB of 288.8 MB, or 70%. The insert averaged 1.148 ms. There were **no exact duplicates** on this table. PERF-16 (#59) touched other tables. PERF-17 (#64) concerns task history.

- `backend/apps/observability/models.py:22–64` defines the primary key, actor foreign key, six indexed fields and four composite indexes. PostgreSQL also has three text pattern indexes. The shorter duration, path, status and user indexes share leading columns with composite indexes. Together they occupy 14.8 MB.
- The permission-checked list in `views.py:64–94` under that app sorts by creation time and filters by status, method, path substring, duration and error range. The path substring lookup gives no basis to depend on a prefix index. Time windows, percentile ordering, slow-request detection and cleanup use creation time, status and duration in `metrics.py:39–76` and `services.py:704–709,728–736`.
- Seven indexes had no scans in the sampled workload, covering 111.7 MB. These included both request ID indexes. Those figures overlap with the leading-column group. The workload cannot establish usage during incident investigation, administrative operations or a full retention cycle.

Before removal, review aggregate production statistics including resets and representative plans under separate operator access. Replay the affected reads, writes and cleanup on a disposable copy using `scripts/benchmark/db_report.py` and API probes. Require equal visibility, rows and constraints, a measurable write or storage benefit and no material read regression. Recreate any removed index concurrently from its recorded definition on regression.

## Product views · keep synchronous increments

In the local combined tree at `4a0339eb`, `backend/apps/products/views.py:282,321–324,351–352,453–478` scopes views to active approved products, increments the row atomically, reads back the count and updates the signed-in shopper's recent history, trimming one oldest entry when the count exceeds 20. The response exposes the current count. Catalog sorting and list/detail serializers use it too (`products/serializers.py:219,310–312`).

A view increment averaged 2.661 ms on L. During the [20-minute M soak](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/DATABASE_AUDIT.md#L263-L271), 991 of 999 product updates avoided index writes, and the table stayed at 17.8 MB. This sample gives no evidence that a delayed counter would justify stale sort order, lost buffered views or duplicate delivery on retry. Hot-product contention remains unmeasured.

Reconsider batching if representative traffic shows waits on this update. Any change to count freshness needs a contract decision first. Compare committed increments against accepted views under competing writers, process restarts and redelivery. Preserve public scope, per-user history and ordering. A rollback must drain and reconcile any pending increments once before reverting to direct updates.

## WebP caching · v1 URLs can change content

The gateway at #55 keeps public media for ten minutes and denies the private and legacy sensitive locations (`backend/deploy/nginx/mallbyte-api.conf:39–60`). The [frontend audit](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/FRONTEND_AUDIT.md#L248-L250) reported 686 to 57 kB for responsive photographs in an older example. That measured variant selection. It did not measure repeat traffic after cache expiry.

The assumption that each stored URL has permanent bytes conflicts with the repair path. The following paths are under `backend/apps/mediaopt/` at #38 `466dde3c`.

1. `management/commands/optimize_existing_media.py:108–130` requeues a completed job under the same ID when one variant disappears. The test in `tests.py:157–168` expects restoration at the original path.
2. `services.py:33–58,97–114` checks the **source** checksum and regenerates variants. It deletes any existing differing output and saves the new bytes at the same `optimized/v1/<job>/<slot>.webp` location.
3. `policy.py:17,114–156,268–288` still uses version 1. A different renderer or encoder can produce different bytes even for identical source data. The version did not change when #38 introduced color and grayscale handling.

Keep the current policy. Before extending cache lifetime, measure repeat visits across expiry and prove that every changed encoded payload gets a fresh URL, including on repair. Cover manifest compatibility and cleanup of old versions, content withdrawal, private files, missing responses and unchanged security headers. Restrict any longer lifetime to new, proven immutable derivatives. Rollback restores the short lifetime for future responses. Already cached bytes may persist until expiry.

## Private evidence · wait for #38 to merge

On #38, `backend/apps/support/serializers.py:50` and `backend/apps/returns/customer_workflows.py:33` call the shared validator. `support/attachment_validation.py:24–35,58–67` also validates direct writes and form input. Each raster check verifies structure and reopens the bytes for a full decode in `mediaopt/policy.py:185–217`. Both operations within a check are required. The opportunity is avoiding the second complete check for the same accepted input.

The earlier `cab23825` probe measured one private check at 142.1 ms for a 16 MP JPEG and 369.1 ms for a 16 MP transparent PNG, medians of three calls, with about 61 MiB extra peak memory each. The probe did not time the whole upload or isolate cold decoder imports. The later WebP lifetime fix releases decoder state. Private evidence still excludes WebP.

After #38 merges, compare one versus two full checks on the same fixtures. Reuse validation only for immutable, identical input under the same rules. Changed files and direct writes must still be checked. Require exact original bytes, rejection before storage, private-only authorized downloads, unchanged quotas and bounded memory. Extend `mediaopt/test_upload_policy.py:406–428,442–470` with changed-input and decoder-count cases. Rollback restores validation on every save without rewriting evidence.
