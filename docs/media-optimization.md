# Public image optimization

Mallbyte stores public image sources in Django storage. New uploads are normalized before storage. Previously a product card, gallery thumbnail and cart line could each request a 2,400-pixel JPEG. The optional pipeline creates smaller WebP files in the same public store. Existing API image fields keep their meaning. Newly generated root development environments enable upload optimization and bounded historical discovery. Existing installations with absent flags and the staging/production templates default to disabled.

## Images and policy v1

| Public field | Width slots in pixels | WebP quality |
|---|---|---:|
| Product gallery | 160, 320, 640, 1200, 1920 | 85 |
| Category | 160, 320, 640, 1200 | 88 |
| Brand and seller logos | 160, 320 | 92 |
| Seller banner | 320, 640, 1200, 1920 | 88 |
| CMS banner desktop | 320, 640, 1200, 1920 | 90 |
| CMS banner mobile | 320, 640, 1200 | 90 |

## Admission of new uploads

The [shared policy](../backend/apps/mediaopt/policy.py) accepts a single static JPEG, PNG or WebP of at most 8 MiB, 8,192 pixels per edge and 16 million pixels. The extension selects the permitted decoder. An explicit image MIME must match the bytes. Missing or generic binary MIME still requires a matching decoder and extension. The policy checks actual byte length, verifies structure, reopens and loads the image. A truncated JPEG can pass verification alone. WebP can allocate a canvas during open, so the policy checks its header first. Test the Pillow-specific header reader and the canvas regression on each Pillow upgrade.

**JPEG structure.** Each scan makes the decoder revisit every block, however few bytes the scan holds, so byte size and dimensions do not bound decoding time. Before any decoder runs, the policy follows the marker segments as libjpeg does and refuses a file with more than 64 scans or 512 segments. Standard progressive files have at most 18 scans, and 8 MiB of full-size metadata is 129 segments. Only Huffman-coded frames (SOF0 to SOF2) are accepted. Browsers do not display arithmetic-coded or lossless frames, and each of their scans costs several times more. The policy also refuses reserved markers, impossible segment lengths and a missing end marker. Bytes after the end marker are ignored. The check applies to public uploads, private evidence and the optimizer. Repeat its regressions on each Pillow upgrade, because the bundled libjpeg determines how markers are read.

On 24 December 2026, with Pillow 13.0.0 on the development host, a 4,000 × 4,000 file of 113 KiB with 1,006 scans took 18 seconds before this check. It is now refused in less than one millisecond. The slowest accepted file found, with 64 scans at the same dimensions, decoded in 1.4 seconds.

The public policy covers every field above and profile avatars, even with optimization disabled. DRF, the profile and CMS admin forms and new field-file writes use the same policy. Nested product uploads use the product image serializer. The server applies EXIF orientation, preserves transparency and re-encodes in the same format, without copying original metadata, into a UUID filename. Avatars stay outside the optimization and discovery registry. Existing permissions still govern writes. Never assign a client-supplied path directly to a model or use a raw storage write as an upload endpoint.

**Stored pixels.** An embedded ICC profile is applied and then dropped with the other metadata, so stored colours are sRGB. A profile that LittleCMS cannot use is ignored, as is one with multi-process elements, whose evaluation cost has no limit. Their pixels are read as sRGB. Grey and palette PNG files keep their layout. 16-bit grey is scaled to 8 bits. The encoded file must also fit 8 MiB. JPEG and WebP are encoded at quality 95, with one retry at quality 80 when the first result is too large. PNG has no retry. A file that still exceeds the limit is refused with the size message.

**Memory.** A request keeps all of its files until it ends, so a checked public picture holds only its encoded bytes and the name of its format. Pillow's WebP decoder occupies two whole canvases, 122 MiB at 16 million pixels, until the opened image object is gone. Closing the file does not free them. No opened image may leave the policy module, neither on the checked file nor through a chained exception. Django's `ValidationError` refers to itself, so a chained traceback keeps its images until the garbage collector runs. [Regression tests](../backend/apps/mediaopt/test_upload_memory.py) watch both paths without using names inside Pillow.

On 27 December 2026, with Pillow 13.0.0, one product request with twelve 16-megapixel WebP pictures peaked at 449 MiB, in a process that used 162 MiB before it. Decoding one such picture needs about 250 MiB of that, however many the request holds. Three Gunicorn workers that handled three of these requests at the same moment used 1,111 MiB together. A web service limited to 1 GiB lost a worker, and that request failed with 502. The same requests passed with 1.5 GiB. Give the web service at least that much for three workers, and more for additional ones.

Support and return evidence use the same checks for JPEG and PNG. Private files keep their original bytes, including any sensitive metadata, behind authorized downloads. Their separate PDF and UTF-8 text rules remain in force. See [the HTTP contract](../backend/docs/OPENAPI_CONTRACTS.md#image-uploads).

**Existing files and workers.** No historical source is rewritten. Historical animation keeps its original playback without new derivatives. Worker output uses EXIF orientation, the same sRGB conversion, alpha, Lanczos resizing, cleared metadata and WebP method 4. Derivatives published before the sRGB conversion are not regenerated. The policy version covers widths and encoder settings, which are unchanged. Every output preserves its aspect ratio. A source narrower than a slot can fill that slot at its actual width once. Only smaller derivatives are stored. No remote URL fetch, SVG rendering, video processing or private-file scan takes place. Server-generated product QR codes and MFA images do not take uploaded pixels as input.

**Dependency boundary.** On 23 December 2026 the [Pillow maintainer advisory](https://github.com/python-pillow/Pillow/security/advisories/GHSA-rr9w-vmjp-9cg9) identifies 13.1.0, while the [reviewed advisory](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9) lists no released patch. The application does not invoke ImageMath division or modulo on uploads. Continue auditing Pillow and test a stable patched release independently. These controls do not patch Pillow.

## Upload limits

One account can upload a limited number of files, and one product can have a limited number of images. [These limits](../backend/apps/mediaopt/limits.py) bound what one account can take from the web workers, the encoder and the storage. They are off until `UPLOAD_LIMITS_ENABLED` is on in the web service.

| Environment variable | Default | Accepted values | What it limits |
|---|---:|---:|---|
| `UPLOAD_LIMITS_ENABLED` | false | true/false, yes/no, on/off, 1/0 | Switches all limits below |
| `UPLOAD_IMAGES_PER_MINUTE` | 20 | 1 to 1000 | Images from one account, for products, the store, the profile, the catalog and the CMS together |
| `UPLOAD_IMAGES_PER_HOUR` | 200 | 1 to 10000 | The same images |
| `UPLOAD_IMAGES_PER_PRODUCT` | 12 | 1 to 100 | Images of one product |
| `UPLOAD_ATTACHMENTS_PER_HOUR` | 30 | 1 to 1000 | Support attachments from one account |
| `UPLOAD_IMPORTS_PER_HOUR` | 6 | 1 to 100 | Product import files from one account |

Return evidence keeps its own limit of 20 files an hour, which is always on. The limits of 8 MiB for an image and 15 MiB for a request stay as they are.

**Counting.** The limits count files, not requests. Every file of a request counts, whatever its field is called, and it counts before any image is decoded. An upload that fails its checks counts, for example an image for a full product or for a product of another seller. A request that gets 429 does not count, nor does one with more files than a limit allows, nor one without a valid sign-in or without the role for the route. Deleting an image gives nothing back. The limits belong to the account and not to its network address. Staff accounts have the same numbers.

**Periods.** A limit holds for any minute or any hour, not for the hour on the clock. The counters work in twelve slices, so a file can count up to five seconds or five minutes longer.

**Simultaneous uploads.** Redis supplies the time for all web workers. Each reservation watches the account's slices for every applicable period, reads their counts together and writes the new totals in one Redis transaction. A competing write or expiry invalidates the transaction. The caller retries from a fresh snapshot up to eight attempts in total. A refusal leaves all periods unchanged, including when two requests arrive on opposite sides of a slice boundary. The Django development memory cache serializes requests only within its process. Never use it to enforce limits across workers.

**Answers.** An account that has reached a limit gets 429. `Retry-After` gives the seconds until the upload fits, and the message gives the minutes. A request with more files than a limit allows would never fit, so it gets 400. An image for a full product also gets 400, with the message under `images`. The messages exist in all four languages, and the web client shows them next to the form.

**Existing products.** A product that already has more images keeps them. They can be described, reordered, replaced and deleted. A new one is accepted once the product is below the limit. A list of images that replaces those of a product can never be longer than the limit.

**New routes.** The image limit is the default throttle of the API. A view with throttles of its own has to add an upload throttle if it takes files. [A test](../backend/apps/mediaopt/test_upload_limits.py) goes through all routes and fails for one that takes files without a limit. Django admin has no upload limit. Production does not mount it.

**Switching on and off.** Compare the numbers with the real catalog first. These queries only read. They give the largest number and the 99th percentile of images per product, and of images per account and hour in the last 90 days, without deleted images:

```sql
SELECT max(n), percentile_disc(0.99) WITHIN GROUP (ORDER BY n)
FROM (SELECT count(*) AS n FROM products_productimage GROUP BY product_id) AS per_product;

SELECT max(n), percentile_disc(0.99) WITHIN GROUP (ORDER BY n)
FROM (SELECT count(*) AS n FROM products_productimage i JOIN products_product p ON p.id = i.product_id
      WHERE i.created_at > now() - interval '90 days'
      GROUP BY p.seller_id, date_trunc('hour', i.created_at)) AS per_hour;
```

Activation requires the image hardening in #38, catalog review and separate owner approval. Leave `UPLOAD_LIMITS_ENABLED=false` until then. For an approved rollout, keep the same Django cache namespace and finish replacing older web workers before enabling the limits. Both versions use the same integer counters and expiry periods, but the older writers can expose provisional counts. A Redis outage or eight failed attempts prevent the upload and return 500. If Redis loses the reply after committing, that attempt may consume quota until expiry. The worker does not replay a reservation after a connection error. Losing the Redis data resets usage. To roll back, switch off the feature on all web workers before restoring the previous code. The counters expire automatically. No database migration or cache flush is required.

**What remains.** The limits bound the work of one account in an hour. They do not bound the work of one moment.

- One account can still occupy all web workers for most of a minute. Its requests wait for each other on its database lock, and each waiting request holds a worker. On 27 December 2026 one account uploaded over four connections without a pause while a customer read the catalog. With ordinary photos the customer's median wait fell from about 380 ms without limits to about 180 ms with them. With 16-megapixel WebP images it was more than 3 seconds in the first minute either way, because the web service needs 41 to 44 seconds for 20 of those.
- Several accounts can make all workers decode large images at once. Each worker then needs the [memory for decoding](#admission-of-new-uploads). One request with twelve 16-megapixel WebP images took 23 seconds, and up to 47 seconds when three workers did the same. Gunicorn stops a worker after 60 seconds.
- An import of 1,000 rows occupied a worker for 37 seconds.
- A refused request has already been received and parsed, up to 15 MiB. The gateway does not limit the number of requests.
- One account can store up to 1.7 GB of images in an hour, and nothing limits its total. The encoder works through the images of all accounts one after another.

These limits do not change the checks of an image, and they are no answer to the Pillow advisory described above.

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
