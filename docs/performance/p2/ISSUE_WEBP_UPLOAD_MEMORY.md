# Issue: WebP uploads keep their memory in pull request #38

**Status:** corrected in [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) on 27 December 2026 with `e93fb1357b79f02fdc7ad1a82b2f0d48b69c67fc`. #38 is still a draft and not merged. The owner approved the correction on the same day.

The problem was found on 27 December 2026, while the costs for [PERF-19](PROPOSAL_UPLOAD_LIMITS.md) were measured. It concerned #38 at `cab2382587daf28264006ead41ed8800633c0d1a`, and not `main`. The next section describes the correction. Everything from [evidence](#evidence) on is the original report and speaks about `cab23825`.

This is not the open advisory of Pillow (GHSA-rr9w-vmjp-9cg9). The correction does not resolve that advisory, which still blocks #38 and every other merge.

## Resolution

| Commit | Content |
| --- | --- |
| `e93fb1357b79f02fdc7ad1a82b2f0d48b69c67fc` | The correction, eight tests and the documentation of the memory that the web service needs |
| `466dde3c45911177f7fe636a79f3498ae70cee0f` | One line of a new test. CI showed that the test depended on the environment. No application code. |

The second form of the [proposed correction](#proposed-correction) was built, the one without a private name of Pillow. The picture is opened, checked and decoded inside one function, which returns only the format and the pixels. The upload keeps its encoded bytes and a small object with the name of the format.

**A second path appeared while it was built.** A refused picture stayed in memory as well. Django's `ValidationError` refers to itself, so the chained error kept the opened picture until the garbage collector ran. Twelve damaged WebP files of 678 bytes each were enough for 730 MiB. The refusal is now raised after the handler, and the type and text of the original error stay in its message.

One request with one new product, in a process of its own that uses 162 MiB before the request and may use 1,536 MiB:

| Pictures in the request | `cab23825` | `e93fb135` |
| --- | ---: | ---: |
| 1 WebP, 16 megapixels | 440 MiB | 413 MiB |
| 2 | 602 MiB | 418 MiB |
| 4 | 854 MiB | 424 MiB |
| 8 | 1,357 MiB | 433 MiB |
| **12** | Ended at the limit | **449 MiB**, 201, twelve stored, 23.4 s |
| 12 damaged WebP | 895 MiB, 400 | 223 MiB, 400 |
| 12 WebP with two frames | 167 MiB, 400 | 165 MiB, 400 |
| 12 WebP that are cut off | 182 MiB, 400 | 173 MiB, 400 |
| 8 JPEG, 16 megapixels | 338 MiB | 338 MiB |
| 12 PNG with transparency, 16 megapixels | 298 MiB | 298 MiB |

Three such requests at the same moment, in the production image with three workers: with a limit of 1.5 GiB all three were stored, with 1,088 MiB together and after 42 to 47 seconds. With 1 GiB one worker was ended. Decoding one picture still needs about 250 MiB in its worker, so the web service needs at least 1.5 GiB. The numbers are in [`results/webp-memory.json`](results/webp-memory.json).

| Required test | Result |
| --- | --- |
| Four large WebP pictures in a list | Passes. Failed on `cab23825` with 366 MiB of growth. |
| The same with JPEG | Passes, before and after |
| The upload does not refer to an opened picture, its format is still readable | Passes. Counted with the garbage collector switched off, for JPEG, PNG and WebP, accepted and refused. |
| Wrong extension, also nested and as banner | Passes, before and after |
| One request with twelve large WebP pictures | Passes: 201, twelve stored, 449 MiB. It is a unit test now, with a process of its own. On `cab23825` that process was killed. |
| Cut-off and animated WebP files, and the memory afterwards | Passes: refused, with 173 and 165 MiB at the peak |
| All tests of #38 | Pass: 1,450 tests in the complete suite, locally and in [CI](https://github.com/sinamoghtaderfar/mallbyte/actions/runs/52166051310) |

#38 checks every uploaded picture in the web worker, which `main` does not do. For a WebP picture of 16 megapixels, the checked picture then keeps about 125 MiB of memory until the request ends. One request with eight such pictures, 6.7 MB together, needs 1,356 MiB. The checks themselves are right and have to stay.

## Evidence

### Complete requests

One seller creates one product with several pictures. One request at a time, each in a process of its own that uses 161 MiB before the request and may use 1,536 MiB. Synthetic data, the computer of the [audit](../BASELINE.md).

| Pictures in the request | Size | `main` | #38 | #38 with the decoder released |
| --- | ---: | ---: | ---: | ---: |
| 1 WebP, 16 megapixels | 0.8 MB | 168 MiB, 0.2 s | 438 MiB, 2.3 s | 412 MiB, 1.8 s |
| 2 | 1.7 MB | not measured | 600 MiB, 3.7 s | not measured |
| 4 | 3.4 MB | not measured | **852 MiB**, 7.3 s | 420 MiB, 8.7 s |
| 8 | 6.7 MB | not measured | **1,356 MiB**, 15.5 s | not measured |
| 12 | 10.1 MB | 193 MiB, 0.3 s | **Ended at the limit of 1,536 MiB** | 448 MiB, 25.2 s |
| 3 JPEG, 16 megapixels | 4.9 MB | not measured | 302 MiB, 1.1 s | not affected |
| 12 JPEG, 6 megapixels | 9.7 MB | 182 MiB, 0.2 s | 247 MiB, 1.5 s | not affected |

The raw numbers are in [`results/uploads.json`](results/uploads.json).

### What a checked picture keeps

Four pictures of 16 megapixels go through `validate_upload` one after another, and the results stay in a list like the files of one request. Memory of the process:

| Four pictures | Before | After each picture |
| --- | ---: | --- |
| WebP, #38 as it is | 94 MiB | 220, 342, 469, 591 MiB |
| WebP, decoder released after the check | 94 MiB | 98, 100, 101, 103 MiB |
| JPEG, #38 as it is | 93 MiB | 95, 98, 100, 102 MiB |

### Reproduce it

Save this as `reproduce.py` and run the command in its first line from `backend/`, in a disposable copy of the application with the code of #38 and never next to real data. It needs Linux and about 700 MiB of memory. It opens no database connection and writes no file.

```python
# python manage.py shell < reproduce.py
import gc, io, os, random
from PIL import Image
from django.core.files.uploadedfile import SimpleUploadedFile
from apps.mediaopt.policy import validate_upload

def resident():
    with open("/proc/self/statm") as statm:
        return int(statm.read().split()[1]) * os.sysconf("SC_PAGE_SIZE") // 2**20

coarse = Image.frombytes("RGB", (24, 24), random.Random(1).randbytes(24 * 24 * 3))
picture = coarse.resize((4000, 4000), Image.Resampling.BICUBIC)
for kind, name, mime in (("JPEG", "photo.jpg", "image/jpeg"), ("WEBP", "photo.webp", "image/webp")):
    file = io.BytesIO()
    picture.save(file, kind, quality=85)
    checked, seen = [], []
    for number in range(4):
        checked.append(validate_upload(SimpleUploadedFile(name, file.getvalue(), mime)))
        gc.collect()
        seen.append(resident())
    print(kind, len(file.getvalue()) // 1000, "kB each, MiB after each picture:", seen)
```

Output with the unchanged code of #38 at `cab23825`, on 27 December 2026:

```text
JPEG 776 kB each, MiB after each picture: [154, 155, 156, 158]
WEBP 268 kB each, MiB after each picture: [278, 400, 524, 647]
```

Each WebP picture adds about 123 MiB, and the garbage collector does not free them. Each JPEG picture with the same number of pixels adds one or two. The same script with the one-line prototype from [below](#proposed-correction):

```text
JPEG 776 kB each, MiB after each picture: [154, 156, 157, 158]
WEBP 268 kB each, MiB after each picture: [155, 155, 156, 156]
```

## Cause

`checked_raster` in `backend/apps/mediaopt/policy.py` closes the picture and then keeps the object:

```python
            pixels = _render(im, fmt)
            # Release the decoded source before encoding, and before the next
            # image in a nested upload. Content validators still read image.format.
            im.close()
            clean = _PublicUpload(uuid4().hex + FORMATS[fmt][0], _encode_public(pixels, fmt), Image.MIME[fmt])
            clean.image = im
```

The comment says what the author wanted. For JPEG and PNG it works. For WebP it does not: Pillow 13.0.0 creates a decoder when it opens the file (`self._decoder = _webp.WebPAnimDecoder(s)`), and `close()` frees the file and the pixels, but not this decoder. The decoder holds two complete canvases with four bytes per pixel. For 16 megapixels that is 122 MiB, which matches the measurement.

The upload keeps the picture, and the request keeps the upload. All pictures of a request are checked before the first one is stored, so their decoders exist at the same time.

## Impact

| Question | Answer |
| --- | --- |
| Who can cause it? | Every approved seller with one request to `POST`, `PUT` or `PATCH /api/products/products/` with nested `images`. No special right is needed, but a visitor without an account cannot do it. |
| Which other routes keep a picture? | Store artwork and banners, two pictures each, and the Django admin where it is switched on. Every other route takes one picture. Attachments of support tickets and returns are not affected: there #38 returns the original file and drops the picture. |
| How much memory? | About 125 MiB for each picture of 16 megapixels, and less for smaller ones: 46 MiB for 6 megapixels (calculated). |
| Is there an upper limit? | No practical one. The gateway accepts 15 MiB in one request, enough for 18 of the sample files, or 2.4 GiB (calculated). |
| What happens then? | The system ends a process. With a memory limit for the web service that is a web worker, and its request fails. The production files set no such limit, so there the memory of the server decides, and the process can be another one on the same server, such as the database. Three workers can run such a request at the same time. |
| Does a rate limit help? | No. One request is enough. The limits of PERF-19 come after this correction. |

Not examined: whether files of an ended request stay behind in the storage, and the same request against a production server.

## Proposed correction

It belongs into #38, as a normal new commit on its branch.

The measured prototype adds one line after `im.close()`:

```python
            im._decoder = None
```

It keeps every check, the stored files and the time per picture. But it uses a private name of Pillow, and the next release of Pillow is planned for 2 January 2027. A form without that name is better: leave the `with` block before encoding, drop `im`, and give the upload a small object that holds only the format, because `validate_image_upload` in `backend/apps/content/validators.py` reads nothing else from it. This second form was not measured.

## Required regression tests

| Test | On #38 today | After the correction |
| --- | --- | --- |
| Four WebP pictures of 16 megapixels go through `validate_upload` and stay in a list. From the first to the fourth, the memory of the process (`/proc/self/statm`) grows by less than 64 MiB. This test does not depend on names inside Pillow, so it also protects against a new release. | Fails: 371 MiB | Passes: 5 MiB with the prototype |
| The same with JPEG, as a control | Passes: 7 MiB | Passes |
| The upload no longer refers to an open Pillow image, and its `image.format` still answers `WEBP`, `JPEG` or `PNG` | Fails for WebP | Passes |
| A file whose extension does not match its content is still refused, also as nested product picture and as banner | Passes | Passes |
| One product request with twelve WebP pictures of 16 megapixels, in a process of its own: status 201, twelve pictures stored, less than 500 MiB at the peak | Fails: the process is ended | Passes: 448 MiB with the prototype |
| A WebP file that is cut off or has several frames is refused, and the memory is back at its old level afterwards | Not measured | Has to pass |
| All existing tests of #38, above all `apps/mediaopt/test_upload_policy.py` | Pass | Pass |

The fifth test takes about 25 seconds and needs its own process. It fits better into the benchmark scripts than into the unit tests.

## Decision needed

May #38 be corrected this way? Until then it should not be merged, although all of its own tests pass.

Answered on 27 December 2026: approved, see [resolution](#resolution).
