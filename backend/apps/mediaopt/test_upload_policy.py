"""Bounded public and private upload regressions. All data is synthetic."""
import tempfile
from io import BytesIO
from pathlib import Path
from unittest.mock import patch
from uuid import UUID

from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase
from django.urls import reverse
from PIL import Image, WebPImagePlugin
from rest_framework.test import APITestCase

from apps.accounts.models import Profile, User
from apps.accounts.serializers import ProfileSerializer, SellerUpdateSerializer
from apps.content.serializers import BannerSerializer
from apps.products.models import Category
from apps.products.serializers import BrandSerializer, CategorySerializer, ProductImageSerializer
from apps.returns.customer_workflows import EvidenceInput
from apps.returns.models import ReturnAttachment
from apps.support.models import TicketAttachment
from apps.support.serializers import TicketAttachmentSerializer

from .policy import MAX_BYTES, PublicImageFormField


def raster(fmt="PNG", size=(10, 4), **options):
    buf = BytesIO()
    Image.new("RGB", size, "blue").save(buf, fmt, **options)
    return buf.getvalue()


def upload(raw, name="photo.png", mime="image/png"):
    return SimpleUploadedFile(name, raw, mime)


def animated():
    return raster(save_all=True, append_images=[Image.new("RGB", (10, 4), "red")])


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
                with self.subTest(model=field.instance._meta.label), self.assertRaises(ValidationError):
                    field.save("bad.png", upload(b"malformed"), save=False)
            self.assertFalse(list(Path(root).rglob("*.png")))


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
            invalid = self.client.patch(url, {"avatar": upload(animated())}, format="multipart")
            self.assertEqual(invalid.status_code, 400)
            self.assertEqual(Profile.objects.get(user=user).avatar.name, current.name)
            self.assertEqual(list(Path(root).rglob("*")), before)
