import tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from io import BytesIO, StringIO
from pathlib import Path
from threading import Event
from unittest.mock import patch

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.db import close_old_connections, connection, transaction
from django.test import SimpleTestCase, TransactionTestCase, override_settings
from django.utils import timezone
from PIL import Image

from apps.products.models import Category
from apps.products.serializers import CategorySerializer

from .models import ImageJob
from .policy import MAX_BYTES, encode
from .services import process, register, variants

KEY = ("products.category", "image")


def raster(fmt="PNG", size=(400, 200), **options):
    im = Image.effect_noise(size, 64).convert("RGBA" if fmt == "PNG" else "RGB")
    if fmt == "PNG":
        im.putalpha(128)
    buf = BytesIO()
    im.save(buf, format=fmt, **options)
    return buf.getvalue()


class EncodingTests(SimpleTestCase):
    def test_formats_orientation_privacy_and_geometry(self):
        for fmt, ext in (("JPEG", "jpg"), ("PNG", "png"), ("WEBP", "webp")):
            with self.subTest(fmt=fmt):
                exif = Image.Exif()
                exif[274], exif[270] = 6, "private caption"
                raw = raster(fmt, exif=exif)
                size, output = encode(raw, "art." + ext, KEY)
                self.assertEqual(size, (200, 400))
                widths = [w for w, _, _ in output]
                self.assertTrue(widths)
                self.assertEqual(widths, sorted(set(widths)))
                for width, height, blob in output:
                    self.assertLessEqual(width, size[0])
                    self.assertEqual(height, width * 2)
                    self.assertLess(len(blob), len(raw))
                    result = Image.open(BytesIO(blob))
                    self.assertEqual(result.format, "WEBP")
                    self.assertFalse(result.getexif())
                    if fmt == "PNG":
                        self.assertEqual(result.getpixel((0, 0))[3], 128)

    def test_logo_profile_and_animation(self):
        raw = raster(size=(820, 400))
        _, logos = encode(raw, "logo.png", ("accounts.seller", "logo"))
        self.assertEqual([w for w, _, _ in logos], [160, 320])
        buf = BytesIO()
        Image.new("RGB", (10, 10)).save(
            buf, "PNG", save_all=True, append_images=[Image.new("RGB", (10, 10), "red")]
        )
        self.assertEqual(encode(buf.getvalue(), "anim.png", KEY)[1], [])

    def test_rejects_invalid_size_format_mime_dimensions(self):
        for name, blob, mime in [
            ("bad.svg", b"<svg/>", "image/svg+xml"),
            ("wrong.jpg", raster(), "image/jpeg"),
            ("bad.png", raster(), "text/html"),
            ("large.png", b"x" * (MAX_BYTES + 1), "image/png"),
            ("wide.png", raster(size=(8193, 1)), "image/png"),
        ]:
            with self.subTest(name=name):
                serializer = CategorySerializer(
                    data={"name": "Print", "image": SimpleUploadedFile(name, blob, mime)}
                )
                self.assertFalse(serializer.is_valid())
                self.assertIn("image", serializer.errors)


@override_settings(MEDIA_OPTIMIZATION_ENABLED=True)
class LifecycleTests(TransactionTestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        storage = override_settings(MEDIA_ROOT=tmp.name)
        storage.enable()
        self.addCleanup(storage.disable)
        dispatch = patch("apps.mediaopt.tasks.optimize_image.apply_async")
        self.enqueue = dispatch.start()
        self.addCleanup(dispatch.stop)
        self.raw = raster()
        self.cat = Category.objects.create(name="Studio", image="categories/art.png")
        default_storage.save(self.cat.image.name, ContentFile(self.raw))

    def command(self, *args):
        output = StringIO()
        call_command("optimize_existing_media", *args, stdout=output)
        return output.getvalue()

    def test_upload_and_rollback_dispatch(self):
        with transaction.atomic():
            self.cat.image = SimpleUploadedFile("upload.png", self.raw, "image/png")
            self.cat.save()
            self.enqueue.assert_not_called()
        self.enqueue.assert_called_once()
        job = ImageJob.objects.get()
        process(job.pk)
        self.cat.refresh_from_db()
        self.assertTrue(variants(self.cat, "image"))
        with self.assertRaises(RuntimeError), transaction.atomic():
            self.cat.image = SimpleUploadedFile("aborted.png", self.raw, "image/png")
            self.cat.save()
            raise RuntimeError
        self.enqueue.assert_called_once()
        self.assertEqual(ImageJob.objects.count(), 1)

    def test_bounded_resume_private_exclusion_and_source_preservation(self):
        demo = Category.objects.create(
            name="Demo", image="marketplace-demo/" + "a" * 32 + "/category.png"
        )
        default_storage.save(demo.image.name, ContentFile(self.raw))
        for i, path in enumerate(
            [
                "support/attachments/secret.png",
                "categories/../../private_media/a.png",
                "optimized/v1/test.png",
                "https://example.invalid/a.png",
            ]
        ):
            Category.objects.create(name=f"Excluded {i}", image=path)
        self.assertIn("Would select 2", self.command("--dry-run"))
        self.assertFalse(ImageJob.objects.exists())
        for _ in range(2):
            self.assertIn("Selected 1", self.command("--limit", "1"))
        self.assertIn("Selected 0", self.command())
        for job in ImageJob.objects.all():
            process(job.pk)
            process(job.pk)
            job.refresh_from_db()
            self.assertEqual((job.state, job.attempts), ("completed", 1))
            self.assertTrue(job.variants)
            with default_storage.open(job.source, "rb") as f:
                self.assertEqual(f.read(), self.raw)
        stale = self.cat
        stale.name = "Renamed"
        stale.save()
        stale.refresh_from_db()
        self.assertTrue(variants(stale, "image"))
        with override_settings(MEDIA_OPTIMIZATION_ENABLED=False):
            self.assertFalse(variants(stale, "image"))

    def test_repair_restores_only_missing_derivatives(self):
        job = register(self.cat, "image")
        process(job.pk)
        job.refresh_from_db()
        path = job.variants[0]["path"]
        default_storage.delete(path)
        self.assertIn("Would select 1", self.command("--repair-job", str(job.pk), "--dry-run"))
        self.assertFalse(default_storage.exists(path))
        self.command("--repair-job", str(job.pk))
        process(job.pk)
        self.assertTrue(default_storage.exists(path))
        self.assertIn("Selected 0", self.command("--repair-job", str(job.pk)))

    def test_replacement_and_provenance_cleanup(self):
        job = register(self.cat, "image")
        process(job.pk)
        job.refresh_from_db()
        path = job.variants[0]["path"]
        self.cat.image = SimpleUploadedFile("replacement.png", self.raw, "image/png")
        self.cat.save()
        self.cat.refresh_from_db()
        self.assertFalse(variants(self.cat, "image"))
        current = register(self.cat, "image")
        process(current.pk)
        self.assertIn("Would select 1", self.command("--cleanup-obsolete", "--dry-run"))
        self.assertTrue(default_storage.exists(path))
        self.command("--cleanup-obsolete")
        self.assertFalse(default_storage.exists(path))
        self.assertTrue(default_storage.exists(job.source))
        self.cat.refresh_from_db()
        self.assertTrue(variants(self.cat, "image"))
        self.cat.delete()
        with (
            tempfile.TemporaryDirectory() as private,
            override_settings(SUPPORT_PRIVATE_MEDIA_ROOT=private),
        ):
            sentinel = Path(private) / "document.png"
            sentinel.write_bytes(self.raw)
            self.command("--cleanup-obsolete")
            self.assertEqual(sentinel.read_bytes(), self.raw)
        self.assertFalse(ImageJob.objects.exists())

    def test_storage_retry_worker_lease_and_permanent_failure(self):
        job = register(self.cat, "image")
        with patch.object(default_storage, "open", side_effect=OSError):
            process(job.pk)
        job.refresh_from_db()
        self.assertEqual((job.state, job.attempts), ("retry", 1))
        process(job.pk)
        ImageJob.objects.filter(pk=job.pk).update(
            state="processing", retry_at=timezone.now() - timedelta(seconds=1)
        )
        process(job.pk)
        job.refresh_from_db()
        self.assertEqual((job.state, job.attempts), ("completed", 2))
        cat = Category.objects.create(name="Damaged", image="categories/broken.png")
        default_storage.save(cat.image.name, ContentFile(b"damaged"))
        broken = register(cat, "image")
        process(broken.pk)
        broken.refresh_from_db()
        self.assertEqual((broken.state, broken.error), ("failed", "invalid_image"))
        self.command("--only-failed")
        broken.refresh_from_db()
        self.assertEqual((broken.state, broken.attempts), ("pending", 0))

    def test_parallel_delivery_encodes_once(self):
        if connection.vendor != "postgresql":
            self.skipTest("PostgreSQL row locks required")
        job = register(self.cat, "image")
        started, release = Event(), Event()

        def hold(*args):
            started.set()
            self.assertTrue(release.wait(10))
            return encode(*args)

        def run():
            try:
                process(job.pk)
            finally:
                close_old_connections()

        with (
            patch("apps.mediaopt.services.encode", side_effect=hold) as encoder,
            ThreadPoolExecutor(2) as pool,
        ):
            first = pool.submit(run)
            try:
                self.assertTrue(started.wait(10))
                pool.submit(run).result(timeout=5)
            finally:
                release.set()
            first.result(timeout=10)
        encoder.assert_called_once()
