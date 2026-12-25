# Media audit

Measured on 25 December 2026 on the baseline revision and, separately, on the exact head of the pending pull request #38. [BASELINE.md](BASELINE.md) describes the environment. How the pipeline works and how to operate it is documented in [Public image optimization](../media-optimization.md) and not repeated here.

Pictures are synthetic and stay inside the documented limits: 8 MiB, 16 megapixels, 8,192 pixels a side. This audit does not test hostile files. That work belongs to pull request #38 and was not repeated.

## Result

- **On main, validation is almost free.** It costs at most 2 ms of a web worker, because it reads the header and checks the structure without decoding the picture.
- **Encoding costs a worker process 0.3 to 5.1 seconds and 23 to 314 MB per picture.** Both are far below the task's 100-second limit. An ordinary six-megapixel photo takes 1.8 seconds, so one process handles about 30 of them per minute.
- **Pull request #38 adds a full decode to the upload request:** 20 ms for a small JPEG photo and 2.4 seconds for the largest WebP picture, which also needs 433 MB for a moment. That is bounded, and it has to be planned for.
- **Nothing limits how many pictures an account uploads.** That matters more once #38 is merged, because the cost then falls on the three web workers.

## Where an image costs time

```mermaid
flowchart LR
  U[Upload request] --> V[Validation in the web worker]
  V --> S[Original stored]
  S --> C[Commit]
  C --> Q[Shared Celery queue]
  Q --> E[Decode, resize up to five widths, encode WebP]
  E --> P[Variants stored, manifest published]
```

Validation runs in the request, so it occupies one of the three API processes. Encoding runs in the worker, so it occupies one of the shared worker processes ([queue effects](REDIS_CELERY_AUDIT.md)).

## Measurements

One picture per process, median of three runs. "Peak" is memory above the loaded application.

| Picture | Original | Validation | Encoding | Peak while encoding | Variants, together |
| --- | ---: | ---: | ---: | ---: | ---: |
| Photo, 1 megapixel, JPEG | 223 kB | 0.2 ms | 0.43 s | 23 MB | 192 kB |
| Photo, 6 megapixels, JPEG | 810 kB | 0.1 ms | 1.77 s | 87 MB | 425 kB |
| Photo, 16 megapixels, JPEG | 1,640 kB | 0.1 ms | 2.90 s | 187 MB | 594 kB |
| Photo, 1 megapixel, WebP | 147 kB | 0.8 ms | 0.37 s | 32 MB | 194 kB |
| Photo, 6 megapixels, WebP | 470 kB | 1.3 ms | 1.68 s | 135 MB | 386 kB |
| Photo, 16 megapixels, WebP | 842 kB | 0.8 ms | 3.40 s | 314 MB | 545 kB |
| Photo, 1 megapixel, PNG | 1,579 kB | 1.6 ms | 0.46 s | 24 MB | 212 kB |
| Flat artwork, 1 megapixel, PNG | 9 kB | 0.2 ms | 0.31 s | 23 MB | 8 kB |
| Flat artwork, 6 megapixels, PNG | 26 kB | 0.1 ms | 1.22 s | 86 MB | 91 kB |
| Flat artwork, 16 megapixels, PNG | 61 kB | 0.1 ms | 3.11 s | 186 MB | 101 kB |
| Transparent cutout, 1 megapixel, PNG | 81 kB | 0.2 ms | 0.65 s | 48 MB | 154 kB |
| Transparent cutout, 6 megapixels, PNG | 201 kB | 0.4 ms | 3.59 s | 135 MB | 261 kB |
| Transparent cutout, 16 megapixels, PNG | 305 kB | 0.3 ms | 5.10 s | 251 MB | 318 kB |

Encoding covers the whole path: decoding, turning the picture upright from its EXIF data, dropping all metadata, up to five sizes and WebP compression. On main an embedded colour profile is dropped and not converted. PR #38 converts it, and that step was not measured, because the synthetic pictures carry no profile.

Checking private evidence costs the same as checking a public picture on main: 0.1 to 2.2 ms. The very first check in a new process takes up to 58 ms, because Pillow loads its format modules then.

A worker process that encodes the largest pictures therefore needs about 550 MB at its peak: 237 MB for the two loaded processes and the parent, plus the picture.

## What pull request #38 changes

These numbers describe a pending change. They are not part of the baseline.

| Picture | Public upload, main | Public upload, #38 | Extra memory, #38 | Private evidence, one check, #38 | Extra memory, #38 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Photo, 1 megapixel, JPEG | 0.2 ms | 20 ms | 9 MB | 12 ms | 5 MB |
| Photo, 6 megapixels, JPEG | 0.1 ms | 102 ms | 48 MB | 85 ms | 23 MB |
| Photo, 16 megapixels, JPEG | 0.1 ms | 372 ms | 126 MB | 142 ms | 62 MB |
| Photo, 1 megapixel, WebP | 0.8 ms | 162 ms | 33 MB | not accepted | |
| Photo, 6 megapixels, WebP | 1.3 ms | 676 ms | 163 MB | not accepted | |
| Photo, 16 megapixels, WebP | 0.8 ms | 2,412 ms | 433 MB | not accepted | |
| Photo, 1 megapixel, PNG | 1.6 ms | 851 ms | 11 MB | 82 ms | 4 MB |
| Flat artwork, 16 megapixels, PNG | 0.1 ms | 800 ms | 122 MB | 310 ms | 61 MB |
| Transparent cutout, 16 megapixels, PNG | 0.3 ms | 1,438 ms | 122 MB | 369 ms | 61 MB |

Encoding in the worker stayed the same within the variation between runs.

Two consequences for operation:

- **Memory of the web container.** Three web workers that each receive the largest WebP picture at the same moment need about 1.3 GB on top of their normal memory (**estimate**, 3 × 433 MB). The production Compose file sets no memory limit, so nothing contains such a peak today.
- **Web workers.** A 2.4-second upload keeps one of three workers busy. Ordinary photos do not come close to that.

The added cost is the price of a security correction and should be paid. Two parts of it can be reduced later without weakening a check:

| Observation | Where, at `cab23825` | Possible follow-up |
|---|---|---|
| An accepted private picture is fully decoded twice, first by the serializer's validator and again when the model field stores the file | `backend/apps/support/attachment_validation.py`, `backend/apps/support/models.py`, `backend/apps/returns/models.py` | Carry the validated result to the storage step |
| Public pictures are decoded and written again inside the request | `backend/apps/mediaopt/policy.py` | None proposed. Moving it behind the commit would publish an unchecked file |

## Limits

What bounds the cost of images on the baseline revision:

| Limit | Value | Where |
|---|---|---|
| Request body at the gateway | 15 MiB | [`mallbyte-api.conf:10`](../../backend/deploy/nginx/mallbyte-api.conf) |
| Public picture | 8 MiB, 8,192 pixels a side, 16 megapixels | [`policy.py:14`](../../backend/apps/mediaopt/policy.py) and `:45` |
| Private attachment | 8 MiB, header check and `verify()` | [`attachment_validation.py`](../../backend/apps/support/attachment_validation.py) |
| Encoding task | 100 s soft, 120 s hard limit | [`tasks.py:14`](../../backend/apps/mediaopt/tasks.py) |
| Recovery of waiting jobs | two per minute, one encoder at a time | [`tasks.py:34`](../../backend/apps/mediaopt/tasks.py) |
| Return evidence | 20 uploads per user and hour | [`customer_workflows.py:29`](../../backend/apps/returns/customer_workflows.py) |

What is not bounded:

- **Upload rate.** Product pictures, seller artwork, category and brand pictures and support attachments have no throttle. An approved seller can send uploads one after another, and each one costs a web worker the validation above and a worker process the encoding.
- **Pictures per product.** [`validate_images`](../../backend/apps/products/serializers.py) checks only that one picture is the main one. The detail page returns every picture of a product.
- **Profile pictures.** The profile serializer uses the plain image field ([`serializers.py:166`](../../backend/apps/accounts/serializers.py)), without the size and dimension limits of the public policy. Pull request #38 changes this.

Neither was tested to exhaustion, on purpose. Both are policy decisions for the owner: a rate and a count that ordinary sellers never reach.

## Worker transaction

[`process()`](../../backend/apps/mediaopt/services.py) keeps one database transaction and the lock on its job row open while it decodes and encodes. The lock is on the image job only, so shoppers do not wait for it. The effects are an occupied connection for the length of the encoding and an older transaction horizon for vacuum. With encoding times in the low seconds this is not a measured problem. The owner row is locked only after encoding, to publish the result.

## Storage

Every picture keeps its original and up to five variants. In these samples the variants of a JPEG photo add 36 to 86 % to the original. A variant is stored only if it is smaller than the original, but five of them together can be larger, as the flat artwork shows.

**Estimate:** 50,000 products with one six-megapixel JPEG photo each need about 62 GB, of which 21 GB are variants.

Replacing a picture does not delete the old original. Django keeps the file, and the [cleanup command](../media-optimization.md) covers variants only, by design. Storage therefore grows with every replacement. The amounts were not measured, because the synthetic products share a small set of files.

The earlier benchmark in [`docs/media-optimization/`](../media-optimization/README.md) measured the other side: a 390-pixel home page dropped from 686 kB to 57 kB of images. That result is historical and was not repeated.

## Not measured

- Object storage. Files were on the local file system.
- Uploads from a slow client. The gateway buffers the request body before the API sees it.
- Several encoders at the same time on a host with more cores.
