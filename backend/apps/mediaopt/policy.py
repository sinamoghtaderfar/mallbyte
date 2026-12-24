"""Shared raster checks. Only public, allowlisted sources enter optimization."""

import re
import struct
from io import BytesIO
from pathlib import PurePosixPath
from uuid import uuid4

from django import forms
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils.translation import gettext as _
from PIL import Image, ImageOps, WebPImagePlugin
from rest_framework import serializers

VERSION = 1
MAX_BYTES = 8 * 1024 * 1024
FORMATS = {"JPEG": (".jpg", ".jpeg"), "PNG": (".png",), "WEBP": (".webp",)}
# Each JPEG scan revisits every block, however few bytes it holds, so file size and
# dimensions do not bound decoding. Standard progressive files have at most 18 scans.
MAX_JPEG_SCANS = 64
# 8 MiB of full-size metadata is 129 segments. The rest is room for tables between scans.
MAX_JPEG_SEGMENTS = 512
# SOF0-SOF2, DHT, SOS, DQT, DNL, DRI, APPn and COM. Arithmetic and lossless frames are
# left out: browsers cannot show them, and each of their scans costs several times more.
_JPEG_SEGMENTS = frozenset((0xC0, 0xC1, 0xC2, 0xC4, 0xDA, 0xDB, 0xDC, 0xDD, *range(0xE0, 0xF0), 0xFE))
# The last FF before a code. FF00 is image data; TEM (01) and RSTn (D0-D7) have no length.
_JPEG_MARKER = re.compile(rb"\xff([\x02-\xcf\xd8-\xfe])")
PROFILES = {
    ("products.productimage", "image"): ("products/", (160, 320, 640, 1200, 1920), 85),
    ("products.category", "image"): ("categories/", (160, 320, 640, 1200), 88),
    ("products.brand", "logo"): ("brands/", (160, 320), 92),
    ("accounts.seller", "logo"): ("sellers/logos/", (160, 320), 92),
    ("accounts.seller", "banner"): ("sellers/banners/", (320, 640, 1200, 1920), 88),
    ("content.banner", "image"): ("content/banners/", (320, 640, 1200, 1920), 90),
    ("content.banner", "mobile_image"): ("content/banners/", (320, 640, 1200), 90),
}


def eligible(key, name):
    return bool(
        name
        and len(name) <= 255
        and "\\" not in name
        and ":" not in name
        and all(part not in ("", ".", "..") for part in name.split("/"))
        and (
            name.startswith(PROFILES[key][0])
            or re.fullmatch(r"marketplace-demo/[a-f0-9]{32}/[\w-]+\.png", name)
        )
    )


def _allowed_size(size):
    width, height = size
    return 0 < width <= 8192 and 0 < height <= 8192 and width * height <= 16_000_000


def _check_jpeg(raw):
    """Count scans on the marker path that libjpeg follows, before any decoder runs."""
    position, scans = 2, 0
    if raw.startswith(b"\xff\xd8"):
        for _segment in range(MAX_JPEG_SEGMENTS):
            found = _JPEG_MARKER.search(raw, position)
            if not found:
                break
            marker = found[1][0]
            if marker == 0xD9 and scans:
                return
            # libjpeg skips reserved codes without a length, so trusting one could hide scans.
            length = int.from_bytes(raw[found.end():found.end() + 2], "big")
            scans += marker == 0xDA
            if marker not in _JPEG_SEGMENTS or length < 2 or scans > MAX_JPEG_SCANS:
                break
            position = found.end() + length
    raise ValueError("Invalid or excessive JPEG structure")


def inspect_image(stream, name):
    suffix = PurePosixPath(name).suffix.lower()
    formats = [fmt for fmt, extensions in FORMATS.items() if suffix in extensions]
    if not formats:
        raise ValueError("Unsupported extension")
    if "WEBP" in formats:
        # Pillow 13 allocates the WebP canvas inside open(), before load().
        # Reuse its header reader, then check the decoder's dimensions too.
        size = WebPImagePlugin._get_size(stream.read(30))
        stream.seek(0)
        if not size or not _allowed_size(size):
            raise ValueError("Invalid WebP canvas")
    if "JPEG" in formats:
        _check_jpeg(stream.read())
        stream.seek(0)
    im = Image.open(stream, formats=formats)
    if im.format not in formats or not _allowed_size(im.size):
        im.close()
        raise ValueError("Invalid image format or dimensions")
    return im


class _PublicUpload(SimpleUploadedFile):
    """Only locally encoded bytes are eligible to skip a second encode."""


def checked_raster(data, name, *, public):
    """Verify structure and decode a bounded single frame. Keep evidence byte-exact."""
    try:
        if data.size > MAX_BYTES:
            raise ValueError("size")
        data.seek(0)
        raw = data.read(MAX_BYTES + 1)
        if not raw or len(raw) > MAX_BYTES:
            raise ValueError("size")
        with inspect_image(BytesIO(raw), name) as im:
            fmt = im.format
            mime = getattr(data, "content_type", None)
            if mime and mime.lower() not in (Image.MIME[fmt], "application/octet-stream"):
                raise ValueError("Content type mismatch")
            if getattr(im, "n_frames", 1) != 1 or getattr(im, "is_animated", False):
                raise ValueError("Multiple frames")
            if fmt == "PNG" and not raw.endswith(b"\0\0\0\0IEND\xaeB\x60\x82"):
                raise ValueError("Incomplete PNG")
            im.verify()
        # verify() alone does not read the JPEG pixel stream. Reopen after verify.
        with inspect_image(BytesIO(raw), name) as im:
            im.load()
            if not public:
                return data
            # Rebuild public pixels only. Never copy EXIF, comments, filenames
            # or bytes following the image into public storage.
            ImageOps.exif_transpose(im, in_place=True)
            mode = "RGBA" if im.has_transparency_data and fmt != "JPEG" else "RGB"
            with im.convert(mode) as pixels:
                pixels.info.clear()
                buf = BytesIO()
                options = {"quality": 95} if fmt in ("JPEG", "WEBP") else {}
                pixels.save(buf, format=fmt, **options)
                if buf.tell() > MAX_BYTES:
                    raise ValueError("Encoded size exceeds limit")
                clean = _PublicUpload(uuid4().hex + FORMATS[fmt][0], buf.getvalue(), Image.MIME[fmt])
                # Existing content validators read image.format. Release the
                # decoded pixels before the next image in a nested upload.
                im.close()
                clean.image = im
                return clean
    except (OSError, ValueError, Image.DecompressionBombError, Image.DecompressionBombWarning,
            SyntaxError, EOFError, OverflowError, struct.error) as exc:
        raise ValueError("Invalid raster") from exc
    finally:
        data.seek(0)


def validate_upload(data, name=None):
    if data.size > MAX_BYTES:
        raise ValidationError(_("Maximum public image size is 8 MiB."))
    try:
        return checked_raster(data, name or data.name, public=True)
    except ValueError as exc:
        raise ValidationError(_("Invalid public raster image or image dimensions.")) from exc


class PublicImageField(serializers.ImageField):
    def to_internal_value(self, data):
        # Django's default ImageField probes all Pillow formats and replaces MIME.
        return validate_upload(serializers.FileField.to_internal_value(self, data))


class PublicImageFormField(forms.ImageField):
    def to_python(self, data):
        value = forms.FileField.to_python(self, data)
        return validate_upload(value) if value else value


def encode(raw, name, key):
    if len(raw) > MAX_BYTES:
        raise ValueError("size")
    with inspect_image(BytesIO(raw), name) as im:
        if getattr(im, "is_animated", False):
            return im.size, []
        try:
            im.load()
        except OSError as exc:
            raise ValueError("Incomplete image data") from exc
        source = ImageOps.exif_transpose(im)
        source = source.convert("RGBA" if source.has_transparency_data else "RGB")
        source.info.clear()
        _prefix, widths, quality = PROFILES[key]
        result = []
        for width in sorted({min(w, source.width) for w in widths}):
            height = max(1, round(source.height * width / source.width))
            scaled = source.resize((width, height), Image.Resampling.LANCZOS)
            buf = BytesIO()
            scaled.save(buf, format="WEBP", quality=quality, method=4)
            if buf.tell() < len(raw):
                result.append((width, height, buf.getvalue()))
        return source.size, result
