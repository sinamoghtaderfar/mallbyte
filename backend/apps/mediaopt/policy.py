"""Public raster policy. Private storage and arbitrary URLs are never sources."""

import re
from io import BytesIO
from pathlib import PurePosixPath

from django import forms
from django.core.exceptions import ValidationError
from django.utils.translation import gettext as _
from PIL import Image, ImageOps
from rest_framework import serializers

VERSION = 1
MAX_BYTES = 8 * 1024 * 1024
FORMATS = {"JPEG": (".jpg", ".jpeg"), "PNG": (".png",), "WEBP": (".webp",)}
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


def inspect_image(stream, name):
    im = Image.open(stream, formats=list(FORMATS))
    if PurePosixPath(name).suffix.lower() not in FORMATS.get(im.format, ()):
        raise ValueError("Format and extension must match.")
    if max(im.size) > 8192 or im.width * im.height > 16_000_000:
        raise ValueError("Image dimensions exceed the public image limit.")
    return im


def validate_upload(data):
    if getattr(data, "size", 0) > MAX_BYTES:
        raise ValidationError(_("Maximum public image size is 8 MiB."))
    if not hasattr(data, "read"):
        return
    try:
        im = inspect_image(data, data.name)
        mime = getattr(data, "content_type", None)
        if mime and mime not in (Image.MIME[im.format], "application/octet-stream"):
            raise ValueError("Content type mismatch")
        im.verify()
    except (OSError, ValueError, Image.DecompressionBombError, SyntaxError) as exc:
        raise ValidationError(_("Invalid public raster image or image dimensions.")) from exc
    finally:
        data.seek(0)


class PublicImageField(serializers.ImageField):
    def to_internal_value(self, data):
        validate_upload(data)
        return super().to_internal_value(data)


class PublicImageFormField(forms.ImageField):
    def to_python(self, data):
        validate_upload(data)
        return super().to_python(data)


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
