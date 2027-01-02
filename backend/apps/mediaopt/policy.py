"""Shared raster checks. Only public, allowlisted sources enter optimization."""

import re
import struct
from io import BytesIO
from pathlib import PurePosixPath
from types import SimpleNamespace
from uuid import uuid4

from django import forms
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils.translation import gettext as _
from PIL import ExifTags, Image, ImageCms, WebPImagePlugin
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
# Modes that are encoded as they are. Others become RGB or RGBA. Expanding a grey or
# palette PNG can push a valid source over the output limit.
_NATIVE_MODES = {"JPEG": ("L", "RGB"), "PNG": ("1", "L", "LA", "P", "RGB", "RGBA"), "WEBP": ("RGB", "RGBA")}
_TURNS = {
    2: Image.Transpose.FLIP_LEFT_RIGHT, 3: Image.Transpose.ROTATE_180, 4: Image.Transpose.FLIP_TOP_BOTTOM,
    5: Image.Transpose.TRANSPOSE, 6: Image.Transpose.ROTATE_270, 7: Image.Transpose.TRANSVERSE,
    8: Image.Transpose.ROTATE_90,
}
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
        for _segment in range(MAX_JPEG_SEGMENTS + 1):  # The end marker is not a segment.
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


def _true_colour(im):
    return im.convert("RGBA" if im.has_transparency_data else "RGB")


def _to_srgb(im):
    """Apply an embedded profile, because it is dropped and browsers then assume sRGB."""
    icc = im.info.get("icc_profile")
    # LittleCMS does not bound the cost of multi-process elements.
    if not icc or b"mpet" in icc:
        return im
    try:
        profile = ImageCms.ImageCmsProfile(BytesIO(icc))
        if (profile.profile.profile_description or "").startswith("sRGB IEC61966"):
            return im
        source = _true_colour(im) if im.mode == "P" else im
        mode = {"1": "L", "LA": "L", "RGBA": "RGB"}.get(source.mode)
        colour = ImageCms.profileToProfile(
            source.convert(mode) if mode else source, profile, ImageCms.createProfile("sRGB"), outputMode="RGB",
        )
    except (ImageCms.PyCMSError, OSError):
        return im  # Browsers also read the samples as sRGB when a profile is unusable.
    if source.mode in ("1", "L", "LA"):
        colour = colour.convert("L")
    if source.has_transparency_data:
        colour.putalpha((source if "A" in source.getbands() else source.convert("RGBA")).getchannel("A"))
    return colour


def _render(im, fmt):
    """Copy upright 8-bit sRGB pixels without metadata, ready to encode as `fmt`."""
    # ImageOps.exif_transpose() also rewrites the EXIF block and fails on tags it cannot serialize.
    turn = _TURNS.get(im.getexif().get(ExifTags.Base.Orientation))
    pixels = im
    if im.mode == "I;16":
        # Match tRNS before distinct 16-bit samples collapse to the same grey.
        alpha = None
        if "transparency" in im.info:
            lut = [255] * 65536
            lut[im.info["transparency"]] = 0
            alpha = im.convert("I").point(lut, "L")
        # convert() clips 16-bit samples instead of scaling them.
        pixels = im.point(lambda value: value / 256).convert("L")
        if alpha is not None:
            pixels.info.pop("transparency", None)
            pixels.putalpha(alpha)
    pixels = _to_srgb(pixels)
    if pixels.mode not in _NATIVE_MODES[fmt]:
        pixels = _true_colour(pixels)
    if turn is not None:
        pixels = pixels.transpose(turn)
    elif pixels is im:
        pixels = im.copy()
    pixels.info = {key: value for key, value in pixels.info.items() if key == "transparency"}
    return pixels


def _encode_public(pixels, fmt):
    """Retry once at a lower quality before refusing a photo that only quality 95 makes too large. None if nothing fits."""
    for quality in (95, 80):
        buf = BytesIO()
        options = {} if fmt == "PNG" else {"quality": quality}
        if fmt == "WEBP":
            options["method"] = 2  # Half the time of the default, so the retry stays affordable.
        pixels.save(buf, format=fmt, **options)
        if buf.tell() <= MAX_BYTES:
            return buf.getvalue()
        if fmt == "PNG" or buf.tell() > 2 * MAX_BYTES:
            break
    return None


class _PublicUpload(SimpleUploadedFile):
    """Only locally encoded bytes are eligible to skip a second encode."""


def _decode(raw, name, mime, public):
    """Check and decode one picture. Returns the format and, for public files, the pixels to store.

    The opened picture must not leave this function. Pillow's WebP decoder holds two whole canvases
    until the image object is gone. Neither close() nor the end of a with block frees them.
    """
    with inspect_image(BytesIO(raw), name) as im:
        fmt = im.format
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
        # Rebuild public pixels only. Never copy EXIF, comments, filenames
        # or bytes following the image into public storage.
        return fmt, _render(im, fmt) if public else None


def _check(data, name, public):
    if data.size > MAX_BYTES:
        raise ValueError("size")
    data.seek(0)
    raw = data.read(MAX_BYTES + 1)
    if not raw or len(raw) > MAX_BYTES:
        raise ValueError("size")
    fmt, pixels = _decode(raw, name, getattr(data, "content_type", None), public)
    if not public:
        return data
    body = _encode_public(pixels, fmt)
    if body is None:
        return None
    clean = _PublicUpload(uuid4().hex + FORMATS[fmt][0], body, Image.MIME[fmt])
    # Content validators read image.format, and a request keeps all of its files until it ends.
    clean.image = SimpleNamespace(format=fmt)
    return clean


def checked_raster(data, name, *, public):
    """Verify structure and decode a bounded single frame. Keep evidence byte-exact.

    Returns None for a valid public picture that is too large after encoding.
    """
    try:
        return _check(data, name, public)
    except (OSError, ValueError, Image.DecompressionBombError, Image.DecompressionBombWarning,
            SyntaxError, EOFError, OverflowError, struct.error) as exc:
        reason = f"{type(exc).__name__}: {exc}"
    finally:
        data.seek(0)
    # Raised after the handler, so the original error is not chained. Django's ValidationError refers
    # to itself: with a chain, file, pixels and decoder would stay until the garbage collector runs.
    raise ValueError(f"Invalid raster ({reason})")


def validate_upload(data, name=None):
    if data.size > MAX_BYTES:
        raise ValidationError(_("Maximum public image size is 8 MiB."))
    try:
        clean = checked_raster(data, name or data.name, public=True)
    except ValueError as exc:
        raise ValidationError(_("Invalid public raster image or image dimensions.")) from exc
    if clean is None:
        raise ValidationError(_("Maximum public image size is 8 MiB."))
    return clean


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
        source = _render(im, "WEBP")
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
