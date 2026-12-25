"""Time and peak memory of one image operation, for the application code found on sys.path.

    media_probe.py                     every case, each in its own process
    media_probe.py --case public photo-6mp.jpg

The same file measures two revisions: run it in the tools container for this checkout, and with
another checkout mounted at /app for a pending change (docs/performance/MEDIA_AUDIT.md). It uses
valid synthetic pictures inside the documented limits (8 MiB, 16 megapixels, 8192 pixels a side).

    public    validation of a storefront upload, in the web request
    private   validation of support and return evidence, in the web request
    encode    the resized WebP variants of a product picture, in the worker
"""

import argparse
import json
import os
import random
import resource
import statistics
import subprocess
import sys
import time
from io import BytesIO

LABEL = os.environ.get("BENCH_LABEL", "main")
OUT = os.environ.get("BENCH_OUT", "/out")
MEGAPIXELS = {"1mp": (1200, 900), "6mp": (3000, 2000), "16mp": (4000, 4000)}
SAMPLES = [f"{kind}-{size}.{extension}" for kind, extension in (("photo", "jpg"), ("photo", "webp"), ("artwork", "png"), ("cutout", "png")) for size in MEGAPIXELS] + ["photo-1mp.png"]


def picture(name):
    """Deterministic pixels: a photo has fine grain, artwork has flat areas, a cutout adds transparency."""
    from PIL import Image

    stem, extension = name.split(".")
    kind, size = stem.split("-")
    width, height = MEGAPIXELS[size]
    dice = random.Random(314159)
    coarse = Image.frombytes("RGB", (24, 24), dice.randbytes(24 * 24 * 3))
    if kind == "photo":
        base = coarse.resize((width, height), Image.Resampling.BICUBIC)
        grain = Image.frombytes("RGB", (512, 512), dice.randbytes(512 * 512 * 3)).resize((width, height), Image.Resampling.BILINEAR)
        image = Image.blend(base, grain, 0.12)
    else:
        image = coarse.resize((width, height), Image.Resampling.NEAREST)
        if kind == "cutout":
            image.putalpha(Image.radial_gradient("L").resize((width, height)))
    buffer = BytesIO()
    options = {"jpg": {"format": "JPEG", "quality": 88}, "webp": {"format": "WEBP", "quality": 85}, "png": {"format": "PNG"}}[extension]
    image.save(buffer, **options)
    return buffer.getvalue(), {"jpg": "image/jpeg", "webp": "image/webp", "png": "image/png"}[extension]


def memory_kib(field):
    with open("/proc/self/status") as handle:
        return int(next(line for line in handle if line.startswith(field)).split()[1])


def single(operation, name):
    """One case in this process, so that its peak memory belongs to it alone."""
    cached = f"/tmp/media-probe-{name}"
    if not os.path.exists(cached):
        subprocess.run([sys.executable, __file__, "--prepare", name], check=True)
    with open(cached, "rb") as handle:
        raw = handle.read()
    mime = {"jpg": "image/jpeg", "webp": "image/webp", "png": "image/png"}[name.split(".")[1]]
    import django

    django.setup()
    from django.core.files.uploadedfile import SimpleUploadedFile

    from apps.mediaopt import policy
    from apps.support import attachment_validation

    action = {
        "public": lambda: policy.validate_upload(SimpleUploadedFile(name, raw, mime)),
        "private": lambda: attachment_validation.validate_support_attachment(SimpleUploadedFile(name, raw, mime)),
        "encode": lambda: policy.encode(raw, name, ("products.productimage", "image")),
    }[operation]
    before, times, error, outcome = memory_kib("VmRSS"), [], None, None
    for _ in range(3):
        started = time.perf_counter()
        try:
            outcome = action()
        except Exception as exc:  # A refusal is a result: report its class and message.
            error = f"{type(exc).__name__}: {exc}"[:160]
        times.append((time.perf_counter() - started) * 1000)
    # What the worker stores next to the original: every variant that came out smaller.
    stored = {"variants": len(outcome[1]), "variant_bytes": sum(len(content) for _, _, content in outcome[1])} if operation == "encode" and outcome else {}
    return {"operation": operation, "image": name, "bytes": len(raw), **stored, "ms": round(statistics.median(times), 1), "max_ms": round(max(times), 1),
            "peak_extra_mb": round(max(0, resource.getrusage(resource.RUSAGE_SELF).ru_maxrss - before) / 1024, 1), "refused": error}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--case", nargs=2, metavar=("OPERATION", "IMAGE"))
    parser.add_argument("--prepare", help=argparse.SUPPRESS)
    options = parser.parse_args()
    if options.prepare:
        with open(f"/tmp/media-probe-{options.prepare}", "wb") as handle:
            handle.write(picture(options.prepare)[0])
        return
    if options.case:
        print(json.dumps(single(*options.case)))
        return
    results = []
    for name in SAMPLES:
        for operation in ("public", "private", "encode"):
            if operation == "private" and name.endswith("webp"):
                continue  # Evidence accepts JPEG and PNG pictures only.
            run = subprocess.run([sys.executable, __file__, "--case", operation, name], capture_output=True, text=True)
            row = json.loads(run.stdout.splitlines()[-1]) if run.returncode == 0 else {"operation": operation, "image": name, "error": run.stderr[-300:]}
            results.append(row)
            print(json.dumps(row), flush=True)
    with open(f"{OUT}/media-{LABEL}.json", "w") as handle:
        json.dump(results, handle, indent=1)


if __name__ == "__main__":
    main()
