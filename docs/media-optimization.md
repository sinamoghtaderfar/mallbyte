# Public image optimization

Mallbyte stores uploaded originals in Django storage. Previously a product card, gallery thumbnail and cart line could each request a 2,400-pixel JPEG. The optional pipeline creates smaller WebP files in the same public store. Existing API image fields keep their meaning. Newly generated root development environments enable upload optimization and bounded historical discovery. Existing installations with absent flags and the staging/production templates default to disabled.

## Images and policy v1

| Public field | Width slots in pixels | WebP quality |
|---|---|---:|
| Product gallery | 160, 320, 640, 1200, 1920 | 85 |
| Category | 160, 320, 640, 1200 | 88 |
| Brand and seller logos | 160, 320 | 92 |
| Seller banner | 320, 640, 1200, 1920 | 88 |
| CMS banner desktop | 320, 640, 1200, 1920 | 90 |
| CMS banner mobile | 320, 640, 1200 | 90 |

The API checks raster content, filename extension, declared MIME type, file size (8 MiB), maximum edge (8,192 px) and decoded pixel count (16 million). JPEG, PNG and WebP are supported. Django's CMS banner upload form uses the same checks. Generic binary MIME is accepted when the bytes and extension agree. Existing seller ownership, moderation, CMS publishing and privileged-session checks still govern writes.

Pillow applies EXIF orientation, preserves alpha, resizes with Lanczos, clears metadata and encodes with method 4. Every output preserves its aspect ratio. A source narrower than a slot can fill that slot at its actual width once. Only derivatives smaller than the original are stored. Animation retains the original playback. No remote URL fetch, SVG rendering, video processing or private-file scan takes place. Original uploads and their metadata retain the application's existing access rules. Derivatives contain no source EXIF or GPS data.

## Upload, delivery and recovery

1. A genuine public field upload registers its source with an object, field and policy version. The database enforces uniqueness across that tuple. Celery dispatch waits for commit. A rolled-back transaction schedules no work.
2. A worker claims the job with a PostgreSQL row lock and records an attempt and three-minute lease before decoding. A duplicate delivery skips locked work. The task has a 100-second soft limit and 120-second hard limit. Beat offers up to two ready jobs per minute. Recovery messages expire after 55 seconds. A nonblocking PostgreSQL advisory lock admits one background encoder at a time across workers. I/O failures back off for two and four minutes before the third attempt. A stale processing lease allows a replacement worker to recover after interruption.
3. Storage slots have the form `optimized/v1/<job UUID>/<slot>.webp`. A partial attempt can reuse its own files. The worker locks the owner and checks the live source again before publishing the complete manifest in one database transaction. Concurrent ordinary model saves preserve the worker's published manifest. Replacing the source changes the namespace and suppresses stale variants immediately.
4. The registry records source SHA-256, bytes, oriented dimensions, attempts, duration, timestamps, state, sanitized error and each variant's path, dimensions and bytes. A permanent validation failure leaves the original available. Filesystem storage reserves 32 MiB beyond the bytes about to be written. Object storage uses the Django storage API without a local disk-space check.

The public API adds read-only arrays such as `image_variants`, `mobile_image_variants`, `logo_variants`, `banner_variants` and `main_image_variants`. Each entry contains a URL and actual width and height. The arrays live on already-loaded catalog/CMS records. Cart and order lines receive a thumbnail URL and the original as a fallback. Wishlist and recently viewed entries use a 320-pixel candidate when available.

Next.js delivers backend images directly with native responsive markup. Product cards, category artwork, seller previews and CMS use width candidates and layout-specific sizes. The gallery loads the selected large image, small thumbnails and an on-demand enlargement in a keyboard-accessible dialog. Failed responsive requests can fall back to the original. Existing CMS mobile art direction takes precedence on small screens across all seven placements, including the database placement named `global`. The app currently exposes seller artwork through the seller store workspace. The Super Admin landing screen has no product image table.

The existing Nginx public-media location uses a ten-minute cache lifetime, content sniffing protection and a sandbox policy. Versioned derivative paths allow browser reuse and avoid cache purges on replacement. Private routes retain their existing gateway exclusions. For a future CDN or object store, preserve the public URL contract or extend the frontend's explicit derivative-origin policy. A new encoding policy must increment the version.

This page covers optimized copies of public pictures. Limits for uploads, private files and the stricter checks that wait in pull requests are described in [file uploads](security/FILE_UPLOADS.md).

## Rollout, operation and rollback

Platform initialization applies the additive migrations before starting workers. Accounts, content and products gain manifest columns with a database default for old application writers. The mediaopt migrations create the job registry and a separate discovery checkpoint table. Existing registrations, manifests and files retain their identifiers. Migrations do no image processing. Web, worker and Beat require the same settings, writable public storage and broker. Use the settings below in the intended environment. The existing Celery queue is sufficient. The benchmark used one prefork child and a prefetch multiplier of one. Size concurrency from measured workload and available memory. No change to a running service is implicit.

| Environment variable | New root development file | Missing variable / remote template | Accepted values |
|---|---:|---:|---|
| `MEDIA_OPTIMIZATION_ENABLED` | true | false | true/false, yes/no, on/off, 1/0 |
| `MEDIA_AUTO_BACKFILL_ENABLED` | true | false | same boolean forms |
| `MEDIA_BACKFILL_BATCH_SIZE` | 20 | 20 | 1–100 |
| `MEDIA_BACKFILL_INTERVAL_SECONDS` | 60 | 60 | 10–86400 |
| `MEDIA_BACKFILL_MAX_PENDING_JOBS` | 50 | 50 | 1–500 |

Both flags must be on for automatic discovery. For upload processing alone, enable only the first. Root Compose interpolates the shell environment before the root `.env`; an explicit service environment entry in a local Compose override can override that result. Staging and production take the service settings from their respective backend environment files. Preflight validates the effective policy across web, Worker and Beat, and passes it to development initialization even when a legacy override omits the migration service. Run the normal **deploy** after changing the policy. **Boot** restores the existing containers and checks their policy.

Discovery advances durable primary-key cursors across the seven public image fields. A tick examines at most `max(50, 4 × batch size)` owner IDs. After catching up, it checks newly appended IDs and revisits earlier IDs after 24 hours. It skips registered source/policy pairs regardless of job state. Permanent failures require an explicit retry. The admission lock serializes automatic and manual historical registration. Pending, processing and retry jobs count toward the ceiling. Ordinary new uploads can raise the total above it, in which case historical admission pauses. There is no filesystem crawl. Drain delivery uses the existing queue and encoder. With only one worker slot any running encoder can delay another task up to the existing time limit.

The singleton dispatcher reconciles one drain schedule and one discovery schedule under the deployment policy. Disabling discovery preserves its checkpoint. Already admitted jobs and genuine uploads continue while optimization is enabled. Disabling optimization stops scheduled dispatch and makes API clients use originals. Unstarted deliveries then do no encoding. An already running encoder may finish before worker replacement. Re-enabling resumes eligible jobs with their existing attempts, checksums and leases.

The existing Observability overview displays public image optimization status and queue progress. Its protected statistics include `media_pipeline` with current-policy counts, outstanding work, cap, pause state, last successful discovery time, last admissions and the worker status from the latest fresh health snapshot. Enabled media aggregates are cached for 30 seconds. A missing or stale worker snapshot reports unknown. Run `python manage.py verify_platform_runtime media` in web for a live round trip. A pending queue or individual failed images permit startup. An inconsistent schedule, missing schema, inaccessible public volume or failed worker probe blocks readiness.

Restore PostgreSQL and coordinated public and private media backups on separate volumes. Include the optimized namespace and original filenames. Preserve ownership, database manifests and policy versions. Discovery trusts a current registration and does not verify each completed file during boot. Check representative derivative URLs after restore and use targeted repair below for missing files. Restoring a database alone cannot recover lost originals. No cleanup or scan of private storage is part of startup.

Run the following inside the chosen Django container. Each invocation has a limit of 20 by default and a hard maximum of 200. Begin with a dry run and inspect the queue between batches.

```bash
python manage.py migrate --plan
python manage.py optimize_existing_media --status
python manage.py optimize_existing_media --dry-run --limit 20
python manage.py optimize_existing_media --media-type products.productimage.image --limit 20 --batch-size 10
python manage.py optimize_existing_media --status
python manage.py optimize_existing_media --only-failed --dry-run --limit 5
python manage.py optimize_existing_media --only-failed --limit 5
```

Repeat the bounded backfill to resume. Already registered current sources are excluded in SQL. Seeder-generated public paths can be registered using the same command after seeding. Assigning existing storage names during seed generation does not enqueue thousands of upload jobs. Original seed ownership and cleanup remain with the seeder.

If a completed derivative disappears, find its UUID in the read-only Django admin image-job list. Preview and repair that one registration. When an owner or source is removed, preview cleanup and then run the same selection. Cleanup deletes only registry-owned derivative slots. Private attachments, verification documents, authenticated exports and originals are outside this command.

```bash
python manage.py optimize_existing_media --repair-job "$JOB_UUID" --dry-run
python manage.py optimize_existing_media --repair-job "$JOB_UUID"
python manage.py optimize_existing_media --cleanup-obsolete --dry-run --limit 20
python manage.py optimize_existing_media --cleanup-obsolete --limit 20
```

Use the admin registry to inspect failure codes, last update and input size. The existing protected observability stats endpoint includes counts, attempts, source bytes and average duration by job state when enabled. If work stays pending, check worker/Beat health, broker configuration and shared volume access. For repeated storage errors, check disk headroom and the original's availability before retrying. An in-place change to historical source bytes should be replaced via the authorized upload workflow. Roll back delivery by disabling the flag on web, worker and Beat and restarting those services through the normal approved process. Original files and schema can remain in place.

## Reproducing the isolated check

The verification compose file publishes only loopback ports 43933 and 51933. It uses its own database, media volume, Redis and mail receiver. For a freshly created verification project, supply a local high-resolution JPEG and a transparent PNG as `MEDIA_PHOTOGRAPH` and `MEDIA_ARTWORK`. The fixture expects product and category IDs to start at one. Use the repository's Playwright test environment with Chromium installed.

```bash
runner="$(mktemp -d)"
npm install --prefix "$runner" --no-save @playwright/test@1.58.2
export NODE_PATH="$runner/node_modules"
"$runner/node_modules/.bin/playwright" install chromium
export MEDIA_BENCH_SECRET="$(openssl rand -hex 32)"
dc=(docker compose -p mallbyte-media-bench -f scripts/media-optimization/compose.yaml)
"${dc[@]}" up -d --build
"${dc[@]}" cp "$MEDIA_PHOTOGRAPH" web:/tmp/media-acer.jpg
"${dc[@]}" cp "$MEDIA_ARTWORK" web:/tmp/media-mark.png
"${dc[@]}" exec -T web python manage.py shell -c 'import sys; exec(sys.stdin.read())' < scripts/media-optimization/fixture.py
node scripts/media-optimization/measure.cjs
node scripts/media-optimization/verify.cjs
"${dc[@]}" stop
```

The browser verifier uses a delivered email OTP for the synthetic seller and a separate synthetic administrator with TOTP. It exercises seller image management, moderation, bytes and checksums, image replacement, denied operations, gallery selection, cart, seller artwork and all CMS placements. Screenshots go to a temporary directory unless `MEDIA_SCREENSHOTS` names an existing output directory.

## Measurements

The [deployment rehearsal](verification/media-initialization/README.md) records bounded admissions, worker interruption, rollback, restore and host resource usage.

See the [benchmark report and screenshots](media-optimization/README.md) for before-and-after samples, layout-shift attribution, storage cost and worker measurements.
