"""Memory of checked uploads. A request keeps all of its files until it ends, so nothing large may stay attached to them."""
import gc
import json
import os
import subprocess
import sys
import tempfile
import weakref
from functools import partial
from pathlib import Path
from unittest.mock import patch

from django import forms
from django.conf import settings
from django.db import connection, transaction
from django.test import SimpleTestCase, TestCase, override_settings
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.models import Seller, User
from apps.accounts.serializers import ProfileSerializer
from apps.products.models import Category, ProductImage
from apps.products.serializers import ProductImageSerializer
from apps.returns.customer_workflows import EvidenceInput
from apps.support.serializers import TicketAttachmentSerializer

from .policy import PublicImageFormField, validate_upload
from .test_upload_policy import raster, upload

LARGEST = (4000, 4000)  # The pixel limit. One canvas of this size is 61 MiB, and Pillow's WebP decoder holds two.
ACCEPTED = (("JPEG", "photo.jpg", "image/jpeg"), ("PNG", "photo.png", "image/png"), ("WEBP", "photo.webp", "image/webp"))


def damaged_webp(size=(64, 48)):
    """Container and header are complete, the picture data is not. The decoder exists before decoding fails."""
    raw = raster("WEBP", size, lossless=True)
    data = raw.index(b"VP8L") + 13  # The name and the length of the chunk, then five header bytes.
    return raw[:data] + b"\xff" * (len(raw) - data)


def two_frames(size=(64, 48)):
    return raster("WEBP", size, save_all=True, append_images=[Image.new("RGB", size, "red")])


class PictureForm(forms.Form):
    image = PublicImageFormField()


class OpenedImageLifetimeTests(SimpleTestCase):
    """These checks need no knowledge of Pillow's internals, so they also hold for its next release."""

    def assert_released(self, check):
        """Every opened image is gone as soon as the check returns, without help from the garbage collector."""
        opened, real_open = [], Image.open

        def tracked(*args, **kwargs):
            im = real_open(*args, **kwargs)
            opened.append(weakref.ref(im))
            return im

        gc.disable()
        try:
            with patch("PIL.Image.open", side_effect=tracked):
                kept = check()
            self.assertTrue(opened)
            self.assertEqual(sum(ref() is not None for ref in opened), 0)
        finally:
            gc.enable()
        return kept

    def test_accepted_public_picture_keeps_only_its_format(self):
        for fmt, name, mime in ACCEPTED:
            with self.subTest(fmt=fmt):
                clean = self.assert_released(partial(validate_upload, upload(raster(fmt), name, mime)))
                self.assertNotIsInstance(clean.image, Image.Image)
                self.assertEqual(clean.image.format, fmt)

    def test_accepted_private_evidence_keeps_no_image(self):
        for serializer in (EvidenceInput, TicketAttachmentSerializer):
            for fmt, name, mime in ACCEPTED[:2]:
                with self.subTest(serializer=serializer.__name__, fmt=fmt):
                    raw = raster(fmt)
                    data = serializer(data={"file": upload(raw, name, mime)})
                    self.assertTrue(self.assert_released(data.is_valid), data.errors)
                    self.assertEqual(data.validated_data["file"].read(), raw)

    def test_refused_pictures_keep_no_image(self):
        # Django's ValidationError refers to itself, so a chained traceback stays until the collector runs.
        for case, raw in (("damaged picture data", damaged_webp()), ("two frames", two_frames())):
            for route, field in (
                ("API", ProfileSerializer(data={"avatar": upload(raw, "photo.webp", "image/webp")}, partial=True)),
                ("form", PictureForm(files={"image": upload(raw, "photo.webp", "image/webp")})),
            ):
                with self.subTest(case=case, route=route):
                    self.assertFalse(self.assert_released(field.is_valid))
                    self.assertTrue(field.errors)

    def test_refused_private_evidence_keeps_no_image(self):
        for serializer in (EvidenceInput, TicketAttachmentSerializer):
            with self.subTest(serializer=serializer.__name__):
                data = serializer(data={"file": upload(raster(save_all=True, append_images=[Image.new("RGB", (10, 4), "red")]))})
                self.assertFalse(self.assert_released(data.is_valid))
                self.assertEqual(set(data.errors), {"file"})

    def test_picture_that_is_too_large_after_encoding_keeps_no_image(self):
        raw = raster("PNG", (64, 48))
        with patch("apps.mediaopt.policy.MAX_BYTES", len(raw)), patch("PIL.Image.Image.save", autospec=True) as save:
            save.side_effect = lambda im, buf, **options: buf.write(bytes(len(raw) + 1))
            pixels = []
            real_copy = Image.Image.copy

            def tracked(im):
                copied = real_copy(im)
                pixels.append(weakref.ref(copied))
                return copied

            with patch("PIL.Image.Image.copy", tracked):
                data = ProfileSerializer(data={"avatar": upload(raw)}, partial=True)
                self.assertFalse(self.assert_released(data.is_valid))
            self.assertIn("8 MiB", str(data.errors["avatar"]))
            save.reset_mock()  # The mock remembers its arguments, and with them the pixels.
            self.assertEqual([ref() for ref in pixels], [None])


@override_settings(DATA_UPLOAD_MAX_MEMORY_SIZE=None)
class UploadMemoryTests(SimpleTestCase):
    """The same promise measured in memory, with pictures at the pixel limit."""

    def growth(self, check):
        """MiB that three further checks add while all results are kept."""
        kept, seen = [], []
        gc.collect()
        gc.disable()
        try:
            for _ in range(4):
                kept.append(check())
                seen.append(int(Path("/proc/self/statm").read_text().split()[1]) * os.sysconf("SC_PAGE_SIZE") // 2**20)
        finally:
            gc.enable()
        return seen[-1] - seen[0]

    def test_accepted_pictures_do_not_accumulate(self):
        for fmt, name, mime in (ACCEPTED[0], ACCEPTED[2]):  # JPEG is the control. It never kept a decoder.
            raw = raster(fmt, LARGEST)
            with self.subTest(fmt=fmt):
                self.assertLess(self.growth(lambda raw=raw, name=name, mime=mime: validate_upload(upload(raw, name, mime))), 64)

    def test_refused_pictures_do_not_accumulate(self):
        whole = raster("WEBP", LARGEST)
        for case, raw in (("damaged picture data", damaged_webp(LARGEST)), ("two frames", two_frames(LARGEST)), ("cut off", whole[:-20])):
            def check(raw=raw):
                data = ProductImageSerializer(data={"image": upload(raw, "photo.webp", "image/webp")})
                self.assertFalse(data.is_valid())
                return data

            with self.subTest(case=case):
                self.assertLess(self.growth(check), 64)


def product_request(picture, count=12):
    """Create one product with copies of one picture and print what that took. Everything is rolled back."""
    raw = Path(picture).read_bytes()
    # Only the test runner allows the host name of the test client. A process of its own has to allow it itself.
    with tempfile.TemporaryDirectory() as root, override_settings(ALLOWED_HOSTS=["testserver"], MEDIA_ROOT=root, MEDIA_OPTIMIZATION_ENABLED=False), transaction.atomic():
        user = User.objects.create_user(email="upload-memory@example.test", full_name="Upload memory", is_seller=True)
        Seller.objects.create(user=user, store_name="Upload memory", store_slug="upload-memory", status="approved")
        category = Category.objects.create(name="Upload memory", slug="upload-memory")
        body = {"name": "Upload memory", "description": "Synthetic", "price": "100", "category": category.pk, "sku": "UPLOAD-MEMORY"}
        for number in range(count):
            body[f"images[{number}]image"] = upload(raw, f"{number}.webp", "image/webp")
        client = APIClient()
        client.force_authenticate(user)
        response = client.post("/api/products/products/", body, format="multipart")
        peak = next(int(line.split()[1]) // 1024 for line in Path("/proc/self/status").read_text().splitlines() if line.startswith("VmHWM"))
        print(json.dumps({"status": response.status_code, "stored": ProductImage.objects.filter(product__seller=user).count(), "peak_mib": peak}))
        transaction.set_rollback(True)


class ProductRequestMemoryTests(TestCase):
    def test_twelve_large_webp_pictures_fit_in_one_product_request(self):
        # A process of its own: the peak of this one also holds what earlier tests needed.
        code = "import django, sys; django.setup(); from apps.mediaopt.test_upload_memory import product_request; product_request(sys.argv[1])"
        with tempfile.NamedTemporaryFile(suffix=".webp") as picture:
            picture.write(raster("WEBP", LARGEST))
            picture.flush()
            child = subprocess.run(
                [sys.executable, "-c", code, picture.name], cwd=settings.BASE_DIR, capture_output=True, text=True, timeout=180,
                env={**os.environ, "DB_NAME": connection.settings_dict["NAME"]},
            )
        self.assertEqual(child.returncode, 0, child.stderr[-2000:])
        result = json.loads(child.stdout.splitlines()[-1])
        self.assertEqual((result["status"], result["stored"]), (201, 12), result)
        self.assertLess(result["peak_mib"], 500, result)
