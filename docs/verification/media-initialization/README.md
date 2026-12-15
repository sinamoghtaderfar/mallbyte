# Deployment and recovery rehearsal

> Historical evidence from the recorded exercise. The original images and any measurements are preserved. For current header and appearance behavior see the [design guide](../../../frontend/docs/design-system.md).

The rehearsal used the normal host deployment and boot commands with the Compose project `mallbyte-mediainit-v1`, loopback API port 43941 and frontend port 51941. It used synthetic category images, a private sentinel, project-specific PostgreSQL, Redis and media volumes, and real Celery delivery. The host retained its existing worker concurrency and systemd configuration.

| Scenario | Observed result |
|---|---|
| Fresh development install | The generated environment enabled both flags with batch 20, interval 60 seconds and cap 50. Migrations, worker readiness and both managed schedules passed. A committed 2,400 × 1,350 JPEG upload (1,840,795 bytes) produced four WebP variants on its first attempt. The job recorded 969 ms. |
| Historical import | Five existing file references created zero upload jobs at import. With batch 2, interval 10 seconds and cap 3, historical admissions went from 0 to 2 at 5.8 seconds and to 3 at 15.9 seconds. At 27.5 seconds there were two pending jobs and one processing. The private reference received no job. |
| Storefront during backfill | Chromium received HTTP 200 and rendered the six synthetic categories while work was pending. [Storefront screenshot](storefront.png) |
| Worker loss and boot | A held category row lock kept one real worker in the publication transaction after it committed its three-minute job lease. The isolated worker received SIGKILL and the project was stopped and booted. The job remained on attempt one before lease expiry. By 132.4 seconds after post-boot sampling started it had completed on attempt two. The other five jobs completed on attempt one. No lease timestamp was edited. |
| Discovery disabled | A fresh upload completed in one attempt. An unregistered historical reference remained untouched through 15.1 seconds with the ten-second discovery schedule disabled. |
| All optimization disabled | Both schedules were inactive. A previously optimized category returned its original with an empty variant array, its stored manifest survived, and a new upload created no job. Re-enabling both flags resumed discovery and produced a fresh healthy scheduler snapshot. |
| Missing derivative in a restored namespace | A second synthetic registration had a completed manifest and three of its four restored files. Targeted dry-run selected one registration. The real worker restored the missing derivative, all four matched the source snapshot byte-for-byte, and a second repair selected zero. |
| Identical deployment repeated | The project completed startup while retaining ten completed jobs, two enabled schedule IDs, and 40 derivatives. A before/after digest covered job IDs, attempts, source checksums, manifests, derivative bytes, schedule IDs/configuration and the private sentinel. |
| Complete backup restored | A PostgreSQL custom-format dump was restored into a separate database. Public and private files were copied into two empty verification volumes. The restored digest matched the pre-deployment digest. The maintenance dry-run found zero missing registrations. |

The matching verification digest was `c13e210b0e0d979a942a22c6f2be50f3d9f30673abddaca87941e1918c634239`. The final live probe reported ten completed jobs, zero pending, processing, retry or failed jobs, and a healthy media pipeline.

## Resource observations

During the 33.6-second import-to-interruption interval the worker cgroup used 2.943 CPU seconds and recorded zero throttling. Its current memory rose from 239.7 to 282.8 MiB. The cgroup lifetime memory peak at interruption was 286.4 MiB. These numbers include the worker processes, health checks and ordinary task activity. The eight distinct original files occupied 14,726,360 bytes. The 40 derivatives added 3,722,700 bytes (25.3% of original-file bytes). Two fixture registrations reused an existing source filename.

The sample exercises file integrity, admission and recovery on one development host. Production throughput, remote object storage and a physical machine reboot were outside the rehearsal. Recovery used a Compose stop and the normal host boot command. The restore copied the synthetic library during a period without media writes. Operators still need coordinated database, broker and storage backups for a live marketplace. See the [operator instructions](../../media-optimization.md#rollout-operation-and-rollback).
