# File uploads

Verified on 1 January 2027 against the source of `main` ([`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13)) and of the [candidate](../PROJECT_STATUS.md#revisions) ([`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55)). The candidate contains three drafts: [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) at [`466dde3c`](https://github.com/sinamoghtaderfar/mallbyte/commit/466dde3c45911177f7fe636a79f3498ae70cee0f) (content checks and memory protection), [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65) at [`3fd10646`](https://github.com/sinamoghtaderfar/mallbyte/commit/3fd106468c2ffa6197c412dd1c7d3c6ba87b76e6) (limits per account) and [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) at [`4244cda1`](https://github.com/sinamoghtaderfar/mallbyte/commit/4244cda1b5f6cf5debda10cfe3cc4a15ca2b4bd7) (exact counting).

**In short**

- On `main` an upload is checked for type, size and dimensions, but the original file is published unchanged, and nothing limits how many files an account sends.
- The candidate decodes and re-encodes every public picture, bounds the work and the memory of a single file, and keeps private evidence unchanged behind authorized downloads.
- **The limits per account and product are implemented but off by default.** Switching them on needs the owner's approval.
- The upload path is not secure under every possible workload. The [remaining limits](#remaining-limits) are part of this page.

## Controls by revision

| Control | On main | Candidate, awaiting merge |
| --- | --- | --- |
| Size of a request | 15 MiB at the gateway. Django alone has no such limit | Same |
| Size of a file | 8 MiB | Same |
| Public formats | JPEG, PNG, WebP. Animated files accepted | The same, one static picture only |
| Dimensions | 8,192 pixels per edge, 16 million pixels | Same |
| Type check | Extension, content type and decoder must agree | Same, and the real byte count is checked |
| Truncated or damaged files | `verify()` only, which accepts some truncated JPEG files | The picture is decoded completely before it is accepted |
| Structure of a JPEG | Not checked | At most 64 scans and 512 segments, Huffman coding only (SOF0 to SOF2), no reserved markers, an end marker is required. Checked before a decoder runs |
| Decompression bombs | Pixel limit | Pixel limit, and for WebP the header is checked before the decoder allocates its canvas |
| Published original | As uploaded, with all metadata | Normalized by re-encoding: orientation applied, colors converted to sRGB, all metadata removed |
| File name | Chosen from the upload by Django's storage | Random UUID, never from the client |
| Profile pictures | Only Django's own image check | Same policy as all public pictures |
| Private evidence | Type, signature and size | Same policy for pictures, decoded completely, **original bytes kept** |
| Memory of several pictures in one request | Not bounded | Each checked picture keeps only its encoded bytes |
| Number of files | Return evidence: 20 per hour and account | The same, and [further limits](#limits-per-account), off by default |

Sources: [policy on main](../../backend/apps/mediaopt/policy.py), [policy of the candidate](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/mediaopt/policy.py), [limits](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/mediaopt/limits.py), [private files](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/support/attachment_validation.py). The full description is the [media guide of the candidate](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/media-optimization.md#admission-of-new-uploads).

## Path of a public picture

The path of the candidate:

```mermaid
flowchart TD
    U["Request, at most 15 MiB"] --> G["Gateway"]
    G --> S["Sign-in and permission"]
    S --> L{"Limits switched on?"}
    L -->|yes| Q["Reserve places in Redis<br/>full: 429 with Retry-After"]
    L -->|no, default| C
    Q --> C["Check bytes, extension, type,<br/>JPEG structure, WebP header, pixels"]
    C -->|refused| E["400, translated message"]
    C --> D["Decode completely"]
    D --> R["Orientation, sRGB, no metadata,<br/>encode again, UUID name"]
    R --> T["Save with the product,<br/>in one transaction"]
    T --> J["After commit: background job"]
    J --> V["Smaller WebP versions,<br/>one encoder at a time"]
```

- JPEG and WebP are encoded with quality 95 and once more with 80 if the result is larger than 8 MiB. PNG has no second attempt. A file that is still too large is refused.
- Pictures that existed before are not rewritten. Their metadata stays until the picture is replaced.
- Server-generated QR codes do not use uploaded pixels.

## Private evidence

Support files, return evidence and return labels accept JPEG, PNG, PDF and plain UTF-8 text. A PDF must start with the PDF signature, and a text must not contain zero bytes. **The original bytes are kept**, because changing evidence would destroy its value. This includes metadata such as a location.

Downloads go through the API, which checks the account, and are sent as attachments with `nosniff` and `private, no-store`. Customers see their own evidence, sellers only buyer evidence for their own lines. The gateway answers 404 for the former public paths. Details: [private files](../../backend/docs/PRIVATE_FINANCIAL_AND_RETURN_MEDIA.md).

A PDF is never opened or scanned by the server.

## Limits per account

Implemented in [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65) and [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71), switched by `UPLOAD_LIMITS_ENABLED`, **default `false`**. The owner approved the numbers on 27 December 2026. Nobody has approved the activation.

| Limit | Default | Setting |
| --- | ---: | --- |
| Pictures per account and minute | 20 | `UPLOAD_IMAGES_PER_MINUTE` |
| Pictures per account and hour | 200 | `UPLOAD_IMAGES_PER_HOUR` |
| Pictures per product | 12 | `UPLOAD_IMAGES_PER_PRODUCT` |
| Support attachments per account and hour | 30 | `UPLOAD_ATTACHMENTS_PER_HOUR` |
| Product imports per account and hour | 6 | `UPLOAD_IMPORTS_PER_HOUR` |
| Return evidence per account and hour | 20 | Fixed, always on, also on `main` |

- Files are counted, not requests, and before any picture is decoded. An upload that fails its checks counts as well.
- Over the limit the answer is 429 with `Retry-After`. A request that could never fit, or a full product, gets 400. Messages exist in all four languages.
- Products that already have more than 12 pictures keep them and can still be edited.
- The minute and the hour are sliding. They are counted in twelve slices, so a file can count up to five seconds or five minutes longer.

**Simultaneous uploads.** [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) replaced the counters of [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65). One Redis transaction reads the minute and the hour, checks both and writes both. If another request changes them in between, the transaction fails and is repeated, at most eight times. A refused request changes nothing. Redis supplies the time for all workers. The process-local cache (`CACHE_BACKEND=locmem`, allowed only with `DEBUG`) cannot do this across processes and must not be used to enforce limits.

**Activation.** Seven steps in the [activation plan](https://github.com/sinamoghtaderfar/mallbyte/blob/4562daddb17a60235ec8a08a05cbd69f5afe7891/docs/performance/p2/PLAN_UPLOAD_LIMITS.md#way-to-activation), in short: fixed Pillow release, [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38), then [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65) with [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) merged, numbers compared with the real catalog by two read-only queries, 1.5 GiB for the API service, staging, production. Going back means switching the setting off. No data changes.

## Background processing

Smaller versions of public pictures are made by a Celery worker, on `main` and in the candidate.

| Topic | Behavior |
| --- | --- |
| Start | Only after the transaction of the upload is committed |
| Duplicates | A row lock and a lease of three minutes. A second delivery skips the job |
| Parallel work | One encoder at a time across all workers, by an advisory lock |
| Time | 100 seconds soft and 120 seconds hard limit |
| Failures | Three attempts with growing pauses. A damaged file fails for good, and the original stays visible |
| Replacement | A new original gets new addresses. Old versions are no longer referenced |
| Disk | Refuses to write if fewer than 32 MiB would remain free |
| Switches | `MEDIA_OPTIMIZATION_ENABLED`, `MEDIA_AUTO_BACKFILL_ENABLED`. Off unless configured, on in new local setups |

Recovery and rollback are described in the [media guide](../media-optimization.md).

## Resources

Measured on 27 December 2026 with Pillow 13.0.0 and synthetic pictures on the development laptop. These are laboratory figures.

| Case | Before | Candidate |
| --- | --- | --- |
| JPEG of 113 KiB with 1,006 scans | 18 s of decoding | Refused in less than 1 ms |
| Slowest JPEG that is still accepted | - | 1.4 s |
| One request with twelve WebP pictures of 16 million pixels | Killed at 1,536 MiB | 449 MiB, 23 s |
| The same with damaged pictures | 895 MiB | 223 MiB |
| Three such requests at once, three workers, 1 GiB | - | One worker killed, one answer 502 |
| The same with 1.5 GiB | - | All accepted, 1,088 to 1,111 MiB, 42 to 47 s |

- **Memory:** give the API service at least 1.5 GiB for three workers, and more for additional workers. No Compose file enforces this.
- **Storage:** with the limits on, one account can store about 1.7 GB in an hour. There is no total limit.

## Failures

| Situation | Result |
| --- | --- |
| Redis unavailable, limits on | Uploads answer 500, other requests continue |
| Redis loses its data | The counters start again at zero |
| Redis answers after the reservation is stored, but the reply is lost | The files of this attempt stay counted until they expire |
| Background worker stopped | Originals are shown. Jobs continue later |
| Worker stops during a job | Another worker takes over after the lease ends |
| Decoding longer than 60 seconds | Gunicorn ends the worker, the client gets an error, nothing is saved |

## Remaining limits

These limits remain with all three drafts merged and switched on. None of the possible answers is approved.

| Limit | Size | Possible answer |
| --- | --- | --- |
| Pillow 13.0.0 has an open advisory | See [dependency security](README.md#dependency-security) | 13.1.0 is published. Separate approval and regression tests with #38 are required. **Blocks every release** |
| One account can hold all workers for a short time | 20 of the most expensive pictures need 41 to 44 s of work | Limit for simultaneous uploads at the gateway |
| Several accounts decode at once | About 250 MiB in each worker | One large decoder at a time for all workers |
| A refused request was already received | Up to 15 MiB each | Request limit at the gateway |
| The gateway limits only the size of a request | No limit for rate or connections | Gateway or operator's proxy |
| No storage quota | About 1.7 GB per account and hour | Quota per account |
| Product import runs in a web worker | 1,000 rows took 37 s | Import in the background |
| No malware scan | Files are validated by format, not by intent | Scanner service |
| Django admin has no upload limits | Not mounted in production | - |
| Many accounts multiply every limit | Seller accounts need an approval | Operational rule |

Format checks and limits do not replace a fixed image library.
