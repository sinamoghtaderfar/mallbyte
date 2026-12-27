"""Bounded public and private upload regressions. All data is synthetic."""
import random
import struct
import tempfile
from io import BytesIO
from pathlib import Path
from unittest.mock import patch
from uuid import UUID

from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase
from django.urls import reverse
from PIL import Image, ImageCms, ImageOps, WebPImagePlugin
from rest_framework.test import APITestCase

from apps.accounts.models import Profile, User
from apps.accounts.serializers import ProfileSerializer, SellerUpdateSerializer
from apps.content.serializers import BannerSerializer
from apps.products.models import Category
from apps.products.serializers import BrandSerializer, CategorySerializer, ProductCreateUpdateSerializer, ProductImageSerializer
from apps.returns.customer_workflows import EvidenceInput
from apps.returns.models import ReturnAttachment
from apps.support.models import TicketAttachment
from apps.support.serializers import TicketAttachmentSerializer

from .policy import MAX_BYTES, PublicImageFormField, encode


def raster(fmt="PNG", size=(10, 4), **options):
    buf = BytesIO()
    Image.new("RGB", size, "blue").save(buf, fmt, **options)
    return buf.getvalue()


def upload(raw, name="photo.png", mime="image/png"):
    return SimpleUploadedFile(name, raw, mime)


def animated():
    return raster(save_all=True, append_images=[Image.new("RGB", (10, 4), "red")])


def segment(marker, payload=b""):
    return bytes((0xFF, marker)) + (len(payload) + 2).to_bytes(2, "big") + payload


def with_segments(extra, raw=None):
    raw = raw or raster("JPEG")
    return raw[:2] + extra + raw[2:]


def multiscan(count, **options):
    """A valid 16 x 16 progressive JPEG that repeats its final scan. Decoding stays cheap at this size."""
    raw = encoded(Image.new("L", (16, 16), 128), "JPEG", progressive=True, **options)
    repeated = raw[raw.rindex(b"\xff\xc4"):-2]
    return raw[:-2] + repeated * (count - raw.count(b"\xff\xda")) + raw[-2:]


def sequential(count, frame=0xC0):
    """A 16 x 16 JPEG whose scans leave out one of four components, so a decoder accepts any number of them."""
    raw = encoded(Image.new("CMYK", (16, 16)), "JPEG")
    head = raw[:raw.index(b"\xff\xda")].replace(b"\xff\xc0", bytes((0xFF, frame)), 1)
    return head + (segment(0xDA, b"\3C\0M\0Y\0\0\x3f\0") + b"\0") * count + b"\xff\xd9"


def exif_block(*entries):
    tags = b"".join(struct.pack("<HHI", tag, kind, 1) + value.ljust(4, b"\0") for tag, kind, value in entries)
    return b"Exif\0\0II*\0\x08\0\0\0" + struct.pack("<H", len(entries)) + tags + bytes(4)


def profile(*changes):
    """The built-in sRGB profile with same-length replacements."""
    icc = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
    for old, new in changes:
        icc = icc.replace(old, new, 1)
    return icc


# The red primary is physically blue, so a missing conversion is obvious.
SWAPPED = ((b"rXYZ", b"tXYZ"), (b"bXYZ", b"rXYZ"), (b"tXYZ", b"bXYZ"))
# One grey channel with a linear response instead of the sRGB curve.
LINEAR_GREY = ((b"RGB ", b"GRAY"), (b"rTRC", b"kTRC"), (b"\0\2\x66\x66", b"\0\1\0\0"))


def detailed(mode="RGB", size=(160, 120)):
    """Deterministic photo-like detail."""
    small = Image.frombytes("RGB", (size[0] // 2, size[1] // 2), random.Random(7).randbytes(size[0] * size[1] * 3 // 4))
    return small.resize(size, Image.Resampling.BICUBIC).convert(mode)


def encoded(im, fmt, **options):
    buf = BytesIO()
    im.save(buf, fmt, **options)
    return buf.getvalue()


def avatar(raw, ext):
    mime = "image/" + {"jpg": "jpeg"}.get(ext, ext)
    return ProfileSerializer(data={"avatar": upload(raw, f"photo.{ext}", mime)}, partial=True)


class JpegComplexityTests(SimpleTestCase):
    inputs = ((ProfileSerializer, "avatar"), (EvidenceInput, "file"), (TicketAttachmentSerializer, "file"))

    def accepts(self, cls, key, raw):
        data = cls(data={key: upload(raw, "photo.jpg", "image/jpeg")}, partial=True)
        valid = data.is_valid()
        if valid and key == "file":
            self.assertEqual(data.validated_data["file"].read(), raw)
        elif not valid:
            self.assertEqual(set(data.errors), {key})
        return valid

    def assert_refused_before_decoding(self, **cases):
        for name, raw in cases.items():
            for cls, key in self.inputs:
                with self.subTest(cls=cls.__name__, case=name), patch("PIL.Image.open", wraps=Image.open) as opened:
                    self.assertFalse(self.accepts(cls, key, raw))
                    opened.assert_not_called()

    def test_scan_limit_applies_before_decoding(self):
        for name, build in (("progressive", multiscan), ("sequential", sequential)):
            for cls, key in self.inputs:
                with self.subTest(cls=cls.__name__, case=name):
                    self.assertTrue(self.accepts(cls, key, build(64)))
        self.assert_refused_before_decoding(progressive=multiscan(65), sequential=sequential(65))
        with self.assertRaises(ValueError):
            encode(multiscan(65), "old.jpg", ("products.category", "image"))

    def test_reserved_markers_cannot_hide_scans(self):
        # While libjpeg looks for a restart marker it skips FF02 without reading a length.
        raw = multiscan(80, restart_marker_blocks=1)
        start = raw.index(b"\xff\xd0")
        hidden = raw[start + 2:-2]
        self.assert_refused_before_decoding(hidden=raw[:start] + segment(0x02, hidden) + raw[-2:])

    def test_only_huffman_frames_reach_the_decoder(self):
        # Browsers show neither type, and a scan of either costs several times more.
        self.assert_refused_before_decoding(arithmetic=sequential(1, 0xC9), lossless=sequential(1, 0xC3))

    def test_segment_limit_applies_before_header_parsing(self):
        plain = raster("JPEG")
        room = 512 - sum(plain.count(bytes((0xFF, code))) for code in (0xE0, 0xDB, 0xC0, 0xC4, 0xDA))
        for cls, key in self.inputs:
            with self.subTest(cls=cls.__name__):
                self.assertTrue(self.accepts(cls, key, with_segments(segment(0xFE) * room, plain)))
        self.assert_refused_before_decoding(
            comments=with_segments(segment(0xFE) * (room + 1), plain), exif=with_segments(segment(0xE1, b"Exif\0\0x") * (room + 1), plain),
        )

    def test_ordinary_encodings_remain_valid(self):
        plain = raster("JPEG", (48, 32))
        thumbnail = raster("JPEG", (8, 8))
        for name, raw in (
            ("baseline", plain),
            ("grey progressive", encoded(Image.new("L", (48, 32)), "JPEG", progressive=True)),
            ("colour progressive", raster("JPEG", (48, 32), progressive=True, optimize=True)),
            ("CMYK progressive, 18 scans", encoded(Image.new("CMYK", (48, 32)), "JPEG", progressive=True)),
            ("restart markers", encoded(detailed(), "JPEG", restart_marker_blocks=1)),
            ("scan codes inside metadata", with_segments(segment(0xFE, b"\xff\xda" * 500) + segment(0xEB, thumbnail * 40), plain)),
            ("fill bytes before a marker", with_segments(b"\xff\xff\xff", plain)),
            ("bytes after the image", plain + thumbnail + bytes(64)),
            ("full metadata", with_segments(segment(0xE2, bytes(65533)) * 100, plain)),
        ):
            for cls, key in self.inputs:
                with self.subTest(cls=cls.__name__, case=name):
                    self.assertTrue(self.accepts(cls, key, raw))

    def test_malformed_structure_is_a_validation_error(self):
        plain = raster("JPEG", (48, 32))
        scan = plain.index(b"\xff\xda")
        for name, raw in (
            ("missing end", plain[:-2]),
            ("cut inside a segment", plain[:40]),
            ("cut inside the scan", plain[:scan + 20]),
            ("segment longer than the file", with_segments(b"\xff\xfe\xff\xff", plain)),
            ("segment without a length", with_segments(b"\xff\xfe\0\0", plain)),
            ("end before the first scan", with_segments(b"\xff\xd9\xff\xd8", plain)),
            ("no image", b"\xff\xd8\xff\xd9"),
        ):
            for cls, key in self.inputs:
                with self.subTest(cls=cls.__name__, case=name):
                    self.assertFalse(self.accepts(cls, key, raw))


class PublicRenderingTests(SimpleTestCase):
    def stored(self, raw, ext):
        data = avatar(raw, ext)
        self.assertTrue(data.is_valid(), data.errors)
        im = Image.open(BytesIO(data.validated_data["avatar"].read()))
        im.load()
        self.assertFalse(set(im.info) & {"icc_profile", "exif", "xmp", "comment"})
        return im

    def test_unwritable_exif_tags_still_orient_the_image(self):
        # Pillow reads these tags but cannot serialize them again.
        for name, tag in (("float text", (271, 11, struct.pack("<f", 1))), ("byte ratio", (282, 7, b"abcd"))):
            for fmt, ext in (("JPEG", "jpg"), ("PNG", "png"), ("WEBP", "webp")):
                with self.subTest(tag=name, fmt=fmt):
                    raw = raster(fmt, exif=exif_block((274, 3, b"\6\0"), tag))
                    self.assertEqual(self.stored(raw, ext).size, (4, 10))

    def test_every_orientation_matches_pillow(self):
        for turn in range(1, 9):
            with self.subTest(orientation=turn):
                raw = encoded(detailed(size=(14, 8)), "PNG", exif=exif_block((274, 3, bytes((turn, 0)))))
                with Image.open(BytesIO(raw)) as source:
                    expected = ImageOps.exif_transpose(source)
                im = self.stored(raw, "png")
                self.assertEqual((im.size, im.tobytes()), (expected.size, expected.tobytes()))

    def test_unreadable_exif_is_handled(self):
        # Pillow ignores a bad header in JPEG and raises for the other formats.
        broken = b"Exif\0\0not a TIFF header"
        self.assertEqual(self.stored(raster("JPEG", exif=broken), "jpg").size, (10, 4))
        for ext in ("png", "webp"):
            with self.subTest(ext=ext):
                data = avatar(raster(ext, exif=broken), ext)
                self.assertFalse(data.is_valid())
                self.assertEqual(set(data.errors), {"avatar"})

    def test_sixteen_bit_grey_is_scaled(self):
        grey = Image.frombytes("I;16", (4, 1), struct.pack("<4H", 0, 0x4000, 0x8000, 0xFFFF))
        im = self.stored(encoded(grey, "PNG"), "png")
        self.assertEqual([im.convert("L").getpixel((x, 0)) for x in range(4)], [0, 64, 128, 255])
        im = self.stored(encoded(grey, "PNG", transparency=0x8000), "png")
        self.assertEqual([im.convert("RGBA").getpixel((x, 0))[3] for x in range(4)], [255, 255, 0, 255])

    def test_sixteen_bit_grey_transparency_matches_the_full_sample(self):
        grey = Image.frombytes("I;16", (5, 1), struct.pack("<5H", 0, 1, 0x8000, 0x8001, 0xFFFF))
        for key, alpha in ((0, [0, 255, 255, 255, 255]), (0x8001, [255, 255, 255, 0, 255])):
            for icc in (None, profile(*LINEAR_GREY)):
                with self.subTest(key=key, profiled=bool(icc)):
                    im = self.stored(encoded(grey, "PNG", transparency=key, icc_profile=icc), "png")
                    self.assertEqual(list(im.convert("RGBA").getchannel("A").tobytes()), alpha)
                    for x in (2, 3):
                        self.assertAlmostEqual(im.convert("L").getpixel((x, 0)), 190 if icc else 128, delta=6 if icc else 0)

    def test_embedded_profile_is_converted_to_srgb(self):
        icc = profile(*SWAPPED)
        red = Image.new("RGBA", (16, 16), (255, 0, 0, 60))
        for ext, raw in (
            ("jpg", encoded(red.convert("RGB"), "JPEG", icc_profile=icc)),
            ("png", encoded(red, "PNG", icc_profile=icc)),
            ("png", encoded(red.convert("RGB").quantize(4), "PNG", icc_profile=icc)),
            ("png", encoded(red.convert("RGB"), "PNG", icc_profile=icc, transparency=(255, 0, 0))),
            ("webp", encoded(red, "WEBP", lossless=True, icc_profile=icc)),
        ):
            with self.subTest(ext=ext):
                r, g, b, a = self.stored(raw, ext).convert("RGBA").getpixel((8, 8))
                self.assertLess(max(r, g), 12)
                self.assertGreater(b, 240)
                with Image.open(BytesIO(raw)) as source:
                    self.assertEqual(a, source.convert("RGBA").getpixel((8, 8))[3])
        # The optimizer applies the same rules to sources stored before this policy.
        _, variants = encode(encoded(red.resize((200, 200)), "PNG", icc_profile=icc), "old.png", ("products.category", "image"))
        with Image.open(BytesIO(variants[0][2])) as im:
            self.assertGreater(im.convert("RGB").getpixel((8, 8))[2], 240)

    def test_grey_profile_is_converted_and_stays_grey(self):
        for mode, colour in (("L", 128), ("LA", (128, 60))):
            with self.subTest(mode=mode):
                im = self.stored(encoded(Image.new(mode, (8, 8), colour), "PNG", icc_profile=profile(*LINEAR_GREY)), "png")
                self.assertEqual(im.mode, mode)
                self.assertAlmostEqual(im.convert("L").getpixel((1, 1)), 190, delta=6)
                self.assertEqual(im.convert("RGBA").getpixel((1, 1))[3], 60 if mode == "LA" else 255)

    def test_unusable_profiles_keep_the_pixels(self):
        grey, red = Image.new("L", (8, 8), 100), Image.new("RGB", (8, 8), "red")
        for name, im, icc in (("corrupt", red, b"not a profile" * 20), ("wrong colour space", grey, profile(*SWAPPED))):
            with self.subTest(profile=name):
                stored = self.stored(encoded(im, "PNG", icc_profile=icc), "png")
                self.assertEqual(stored.getpixel((1, 1)), im.getpixel((1, 1)))

    def test_profiles_that_need_no_or_unbounded_work_are_not_applied(self):
        # Standard sRGB needs no conversion. One multi-process element can be listed
        # thousands of times and LittleCMS evaluates it for every entry.
        standard = profile(("built-in".encode("utf-16-be"), "IEC61966".encode("utf-16-be")))
        for name, icc in (("sRGB", standard), ("multi-process", profile(*SWAPPED) + b"mpet")):
            with self.subTest(profile=name), patch("PIL.ImageCms.profileToProfile", side_effect=AssertionError("converted")):
                raw = encoded(Image.new("RGB", (8, 8), "red"), "PNG", icc_profile=icc)
                self.assertEqual(self.stored(raw, "png").getpixel((1, 1)), (255, 0, 0))

    def test_valid_source_within_the_limit_is_not_refused_after_reencoding(self):
        for ext, raw in (
            ("jpg", encoded(detailed(), "JPEG", quality=90)),
            ("jpg", encoded(detailed("L"), "JPEG", quality=90)),
            ("webp", encoded(detailed(), "WEBP", quality=90)),
            *(("png", encoded(im, "PNG")) for im in (detailed("1"), detailed("L"), detailed("LA"), detailed().quantize(256))),
        ):
            with Image.open(BytesIO(raw)) as source:
                mode = source.mode
            with self.subTest(ext=ext, mode=mode), patch("apps.mediaopt.policy.MAX_BYTES", len(raw)):
                self.assertEqual(self.stored(raw, ext).mode, mode)

    def test_output_limit_still_applies(self):
        for ext, raw, factor, attempts in (
            ("png", encoded(detailed(), "PNG"), 1, 1),
            ("jpg", encoded(detailed(), "JPEG"), 1, 2),
            ("jpg", encoded(detailed(), "JPEG"), 2, 1),
        ):
            with self.subTest(ext=ext, factor=factor), patch("apps.mediaopt.policy.MAX_BYTES", len(raw)), patch(
                "PIL.Image.Image.save", autospec=True,
            ) as save:
                blob = bytes(len(raw) * factor + 1)
                save.side_effect = lambda im, buf, blob=blob, **options: buf.write(blob)
                data = avatar(raw, ext)
                self.assertFalse(data.is_valid())
                self.assertIn("8 MiB", str(data.errors["avatar"]))
                self.assertEqual(save.call_count, attempts)

    def test_palette_transparency_is_kept(self):
        im = Image.new("P", (4, 1))
        im.putpalette([255, 0, 0, 0, 255, 0, 0, 0, 255])
        for x, index in enumerate((0, 1, 2, 1)):
            im.putpixel((x, 0), index)
        stored = self.stored(encoded(im, "PNG", transparency=b"\xff\x50\x00"), "png")
        self.assertEqual(stored.mode, "P")
        self.assertEqual(
            [stored.convert("RGBA").getpixel((x, 0)) for x in range(4)],
            [(255, 0, 0, 255), (0, 255, 0, 80), (0, 0, 255, 0), (0, 255, 0, 80)],
        )


class UploadPolicyTests(SimpleTestCase):
    def test_public_serializers_reject_truncated_or_animated_images(self):
        for serializer, key in (
            (ProfileSerializer, "avatar"), (CategorySerializer, "image"),
            (ProductImageSerializer, "image"), (BrandSerializer, "logo"),
            (SellerUpdateSerializer, "logo"), (SellerUpdateSerializer, "banner"),
            (BannerSerializer, "image"), (BannerSerializer, "mobile_image"),
        ):
            for blob, name, mime in (
                (raster("JPEG")[:-2], "photo.jpg", "image/jpeg"),
                (animated(), "photo.png", "image/png"),
            ):
                with self.subTest(field=key, serializer=serializer.__name__, name=name):
                    data = serializer(data={key: upload(blob, name, mime)}, partial=True)
                    self.assertFalse(data.is_valid())
                    self.assertIn(key, data.errors)

    def test_invalid_avatar_inputs(self):
        for blob, name, mime in (
            (b"bad", "photo.png", "image/png"),
            (raster("GIF"), "photo.gif", "image/gif"),
            (raster(), "photo.jpg", "image/png"),
            (raster(), "photo.png", "image/jpeg"),
            (raster(size=(8193, 1)), "photo.png", "image/png"),
            (raster()[:-8], "photo.png", "image/png"),
        ):
            with self.subTest(name=name, mime=mime, length=len(blob)):
                data = ProfileSerializer(data={"avatar": upload(blob, name, mime)}, partial=True)
                self.assertFalse(data.is_valid())
                self.assertIn("avatar", data.errors)

    def test_extension_must_match_the_content_on_nested_and_banner_uploads(self):
        for fmt, name, mime in (
            ("JPEG", "photo.webp", None), ("WEBP", "photo.jpg", None), ("PNG", "photo.jpg", "image/jpeg"), ("WEBP", "photo.png", "image/webp"),
        ):
            for label, data in (
                ("product", ProductCreateUpdateSerializer(data={"images": [{"image": upload(raster(fmt), name, mime)}]}, partial=True)),
                ("banner", BannerSerializer(data={"image": upload(raster(fmt), name, mime)}, partial=True)),
                ("mobile banner", BannerSerializer(data={"mobile_image": upload(raster(fmt), name, mime)}, partial=True)),
            ):
                with self.subTest(route=label, content=fmt, name=name):
                    self.assertFalse(data.is_valid())
                    self.assertEqual(len(data.errors), 1)

    def test_declared_size_checked_before_open(self):
        data = upload(raster())
        data.size = MAX_BYTES + 1
        with patch("PIL.Image.open", side_effect=AssertionError("decoder called")) as opened:
            serializer = ProfileSerializer(data={"avatar": data}, partial=True)
            self.assertFalse(serializer.is_valid())
            opened.assert_not_called()

    def test_bounded_read_defends_against_understated_size(self):
        data = upload(raster())
        data.size = 1
        with patch("apps.mediaopt.policy.MAX_BYTES", 16):
            self.assertFalse(ProfileSerializer(data={"avatar": data}, partial=True).is_valid())

    def test_pixel_limit_before_loading_and_bomb_errors(self):
        raw = raster()
        with patch("PIL.Image.open", side_effect=Image.DecompressionBombError("synthetic")):
            for cls, key in ((ProfileSerializer, "avatar"), (EvidenceInput, "file")):
                with self.subTest(cls=cls):
                    self.assertFalse(cls(data={key: upload(raw)}).is_valid())
        with patch("PIL.Image.open") as opened:
            opened.return_value.format = "PNG"
            opened.return_value.size = (4001, 4000)
            opened.return_value.width, opened.return_value.height = opened.return_value.size
            self.assertFalse(ProfileSerializer(data={"avatar": upload(raw)}).is_valid())
            opened.return_value.load.assert_not_called()

    def test_webp_canvas_limit_precedes_decoder_creation(self):
        # Only one row of pixels. Pillow creates the WebP canvas during open().
        raw = raster("WEBP", (8193, 1))
        with patch.object(WebPImagePlugin._webp, "WebPAnimDecoder",
                          wraps=WebPImagePlugin._webp.WebPAnimDecoder) as decoder:
            data = ProfileSerializer(data={"avatar": upload(raw, "wide.webp", "image/webp")}, partial=True)
            self.assertFalse(data.is_valid())
            decoder.assert_not_called()

    def test_private_attachment_inputs(self):
        grey = Image.frombytes("I;16", (2, 1), struct.pack("<2H", 0x8000, 0x8001))
        for cls in (EvidenceInput, TicketAttachmentSerializer):
            for blob, name, mime in (
                (raster("JPEG")[:-2], "photo.jpg", "image/jpeg"),
                (animated(), "photo.png", "image/png"),
                (raster(size=(8193, 1)), "wide.png", "image/png"),
                (raster(), "photo.png", "image/jpeg"),
                (raster("WEBP"), "photo.webp", "image/webp"),
            ):
                with self.subTest(cls=cls, name=name, mime=mime, length=len(blob)):
                    data = cls(data={"file": upload(blob, name, mime)})
                    self.assertFalse(data.is_valid())
                    self.assertIn("file", data.errors)
            for blob, name, mime in (
                (raster(), "photo.png", "application/octet-stream"),
                (encoded(grey, "PNG", transparency=0x8001), "grey.png", "image/png"),
                (raster("JPEG"), "image.jpeg", "image/jpeg"),
                (b"%PDF-1.6", "record.pdf", "application/pdf"),
                (b"evidence", "record.txt", "text/plain"),
            ):
                data = cls(data={"file": upload(blob, name, mime)})
                self.assertTrue(data.is_valid(), data.errors)
                self.assertEqual(data.validated_data["file"].read(), blob)

    def test_webp_lossless_alpha_and_animation(self):
        buf = BytesIO()
        Image.new("RGBA", (6, 8), (0, 0, 255, 60)).save(buf, "WEBP", lossless=True)
        data = ProfileSerializer(data={"avatar": upload(buf.getvalue(), "art.webp", "image/webp")}, partial=True)
        self.assertTrue(data.is_valid(), data.errors)
        with Image.open(data.validated_data["avatar"]) as stored:
            self.assertEqual(stored.getpixel((0, 0))[3], 60)
        frames = raster("WEBP", save_all=True, append_images=[Image.new("RGB", (10, 4), "red")])
        data = ProfileSerializer(data={"avatar": upload(frames, "art.webp", "image/webp")}, partial=True)
        self.assertFalse(data.is_valid())

    def test_private_image_original_and_form_validation(self):
        exif = Image.Exif()
        exif[315] = "private evidence"
        raw = raster("JPEG", exif=exif)
        with tempfile.TemporaryDirectory() as root, self.settings(SUPPORT_PRIVATE_MEDIA_ROOT=root):
            item = ReturnAttachment()
            item.file.save("original.jpg", upload(raw, "original.jpg", "image/jpeg"), save=False)
            self.assertNotIn("original", item.file.name)
            self.assertEqual(Path(item.file.path).read_bytes(), raw)
            with self.assertRaises(ValueError):
                _ = item.file.url
            item.file = upload(animated())
            with self.assertRaises(ValidationError):
                item._meta.get_field("file").clean(item.file, item)

    def test_public_form(self):
        with self.assertRaises(ValidationError):
            PublicImageFormField().clean(upload(animated()))
        self.assertIsNone(PublicImageFormField(required=False).clean(None))

    def test_direct_writes_reject_before_storage(self):
        with tempfile.TemporaryDirectory() as root, self.settings(
            MEDIA_ROOT=Path(root) / "public", SUPPORT_PRIVATE_MEDIA_ROOT=Path(root) / "private",
            MEDIA_OPTIMIZATION_ENABLED=False,
        ):
            for field in (Profile().avatar, Category().image, TicketAttachment().file, ReturnAttachment().file):
                for name, blob in (("bad.png", b"malformed"), ("scans.jpg", multiscan(65))):
                    with self.subTest(model=field.instance._meta.label, name=name), self.assertRaises(ValidationError):
                        field.save(name, upload(blob, name, None), save=False)
            self.assertFalse([path for path in Path(root).rglob("*") if path.is_file()])


class AvatarTests(APITestCase):
    def test_profile_upload_requires_owner_and_preserves_previous_on_rejection(self):
        user = User.objects.create_user(email="avatar@example.test", full_name="Avatar")
        url = reverse("profile")
        with tempfile.TemporaryDirectory() as root, self.settings(MEDIA_ROOT=root):
            self.assertEqual(self.client.patch(url, {"avatar": upload(raster())}, format="multipart").status_code, 401)
            self.client.force_authenticate(user=user)
            exif = Image.Exif()
            exif[274], exif[315] = 6, "synthetic author"
            for fmt, ext in (("JPEG", "jpg"), ("PNG", "png"), ("WEBP", "webp")):
                with self.subTest(fmt=fmt):
                    photo = upload(raster(fmt, exif=exif), f"personal.{ext}", "image/" + fmt.lower())
                    result = self.client.patch(url, {"avatar": photo}, format="multipart")
                    self.assertEqual(result.status_code, 200, result.data)
                    current = Profile.objects.get(user=user).avatar
                    self.assertTrue(current.name.startswith("avatars/"))
                    with self.subTest(check="filename"):
                        self.assertNotIn("personal", current.name)
                        self.assertEqual(UUID(Path(current.name).stem).version, 4)
                    with Image.open(current.path) as stored:
                        self.assertFalse(stored.getexif())
                        self.assertEqual(stored.size, (4, 10))
                        self.assertEqual(stored.format, fmt)
            before = list(Path(root).rglob("*"))
            for photo in (upload(animated()), upload(multiscan(65), "scans.jpg", "image/jpeg")):
                with self.subTest(rejected=photo.name):
                    invalid = self.client.patch(url, {"avatar": photo}, format="multipart")
                    self.assertEqual(invalid.status_code, 400)
                    self.assertEqual(set(invalid.data), {"avatar"})
                    self.assertEqual(Profile.objects.get(user=user).avatar.name, current.name)
                    self.assertEqual(list(Path(root).rglob("*")), before)
