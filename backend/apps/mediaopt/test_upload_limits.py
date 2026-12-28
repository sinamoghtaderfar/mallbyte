"""Limits for uploads: what counts, what a person is told, ways around them and parallel requests. All data is synthetic."""
import random
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest import skipUnless
from unittest.mock import patch

from django.conf import settings
from django.core.cache import cache
from django.db import connection
from django.test import SimpleTestCase, TransactionTestCase, override_settings
from django.test.client import BOUNDARY, encode_multipart
from django.urls import get_resolver, reverse
from redis.client import Pipeline
from redis.exceptions import WatchError
from rest_framework.test import APIClient, APITestCase
from rest_framework.views import APIView

from apps.accounts.models import Seller, User
from apps.content.models import Banner
from apps.orders.models import Order
from apps.products import views as product_views
from apps.products.models import Brand, Category, Product, ProductImage
from apps.returns.customer_workflows import EvidenceThrottle
from apps.returns.models import ReturnAttachment, ReturnRequest
from apps.support.models import SupportTicket, TicketAttachment
from config.media_settings import upload_settings

from . import limits
from .test_upload_policy import raster, upload

APPROVED = {
    "UPLOAD_LIMITS_ENABLED": False,
    "UPLOAD_IMAGES_PER_HOUR": 200,
    "UPLOAD_IMAGES_PER_MINUTE": 20,
    "UPLOAD_IMAGES_PER_PRODUCT": 12,
    "UPLOAD_ATTACHMENTS_PER_HOUR": 30,
    "UPLOAD_IMPORTS_PER_HOUR": 6,
}
# Small numbers keep most tests short. Several tests use the approved ones.
SMALL = {
    "UPLOAD_LIMITS_ENABLED": True,
    "UPLOAD_IMAGES_PER_HOUR": 5,
    "UPLOAD_IMAGES_PER_MINUTE": 3,
    "UPLOAD_IMAGES_PER_PRODUCT": 3,
    "UPLOAD_ATTACHMENTS_PER_HOUR": 2,
    "UPLOAD_IMPORTS_PER_HOUR": 2,
}
START = 1_800_000_000  # The first second of a slice, for the minute and for the hour.
LANGUAGES = ("en", "fa", "de", "tr")


def approved():
    return override_settings(**{**APPROVED, "UPLOAD_LIMITS_ENABLED": True})


def picture(name="photo.png"):
    return upload(raster(), name)


def make_seller(email, **options):
    user = User.objects.create_user(email=email, full_name="Upload limits", is_seller=True, **options)
    slug = email.partition("@")[0]
    Seller.objects.create(user=user, store_name=slug, store_slug=slug, status="approved")
    return user


class UploadSettingsTests(SimpleTestCase):
    def test_limits_are_off_and_have_the_approved_numbers(self):
        self.assertEqual(upload_settings({}), APPROVED)

    def test_every_number_can_be_changed(self):
        changed = {name: "7" for name in APPROVED if name != "UPLOAD_LIMITS_ENABLED"}
        self.assertEqual(
            upload_settings({**changed, "UPLOAD_LIMITS_ENABLED": "true"}),
            {**dict.fromkeys(changed, 7), "UPLOAD_LIMITS_ENABLED": True},
        )

    def test_a_wrong_value_stops_the_start(self):
        for name in APPROVED:
            for value in ("", "0", "-1", "20/min", "99999") if name != "UPLOAD_LIMITS_ENABLED" else ("", "maybe"):
                with self.subTest(name=name, value=value), self.assertRaisesRegex(ValueError, name):
                    upload_settings({name: value})


class RouteTests(SimpleTestCase):
    """A new route is covered without anybody thinking of it, unless it brings throttles of its own."""

    # Sign-in and operations have throttles of their own and read no files. Whoever adds a view here has checked that.
    WITHOUT_FILES = {
        "AdminMFACompleteView", "AdminMFASetupView", "AdminMFAVerifyView", "CookieTokenRefreshView", "IncidentViewSet", "InfrastructureOperationViewSet",
        "OTPRequestView", "OTPVerifyView", "PasswordResetRequestView", "PasswordResetVerifyView", "ThrottledTokenObtainPairView",
    }

    def test_every_route_counts_files_or_takes_none(self):
        unlimited, plain = set(), set()

        def walk(patterns, prefix=""):
            for entry in patterns:
                route = prefix + str(entry.pattern)
                if route.startswith("admin/"):
                    continue  # Production has no admin site.
                if hasattr(entry, "url_patterns"):
                    walk(entry.url_patterns, route)
                    continue
                view = getattr(entry.callback, "cls", None)
                if view is None:
                    plain.add(entry.callback.__name__)
                    continue
                throttles = entry.callback.initkwargs.get("throttle_classes", view.throttle_classes)
                counts = any(issubclass(throttle, (limits.UploadThrottle, EvidenceThrottle)) for throttle in throttles)
                if not counts or view.get_throttles is not APIView.get_throttles:
                    unlimited.add(view.__name__)

        walk(get_resolver().url_patterns)
        self.assertEqual(unlimited, self.WITHOUT_FILES)
        self.assertLessEqual(plain, {"api_home", "liveness", "serve"})  # The last one only with DEBUG.


class LimitCase(APITestCase):
    """One account that may use every upload route: superuser and approved seller."""

    @classmethod
    def setUpTestData(cls):
        cls.user = make_seller("limits-everything@example.test", is_staff=True, is_superuser=True)
        cls.category = Category.objects.create(name="Limits", slug="limits")
        cls.brand = Brand.objects.create(name="Limits", slug="limits")
        cls.product = Product.objects.create(seller=cls.user, category=cls.category, name="Limits", sku="limits", price=100)
        cls.image = ProductImage.objects.create(product=cls.product, image="products/old.png", alt_text="Old")
        cls.banner = Banner.objects.create(title="Limits", image="content/banners/old.png", placement="home_hero")
        cls.ticket = SupportTicket.objects.create(customer=cls.user, subject="Limits")

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        changed = override_settings(**{
            **SMALL, "MEDIA_ROOT": self.folder / "public", "SUPPORT_PRIVATE_MEDIA_ROOT": self.folder / "private",
            "MEDIA_OPTIMIZATION_ENABLED": False,
        })
        changed.enable()
        self.addCleanup(changed.disable)
        clock = patch("apps.mediaopt.limits._now")
        self.clock = clock.start()
        self.addCleanup(clock.stop)
        self.at(START)
        cache.clear()
        self.addCleanup(cache.clear)
        self.client.force_authenticate(self.user)

    def at(self, seconds):
        self.clock.return_value = seconds

    def stored(self):
        return sorted(str(path) for path in self.folder.rglob("*") if path.is_file())

    def avatar(self, client=None, **headers):
        return (client or self.client).patch(reverse("profile"), {"avatar": picture()}, format="multipart", **headers)

    def add_image(self, product=None, client=None, **headers):
        body = {"product": (product or self.product).pk, "image": picture()}
        return (client or self.client).post(reverse("product-image-list"), body, format="multipart", **headers)

    def new_product(self, sku, images, **headers):
        body = {"name": sku, "description": "Synthetic", "price": "100", "category": self.category.pk, "sku": sku}
        body.update({f"images[{number}]image": picture() for number in range(images)})
        return self.client.post(reverse("product-list"), body, format="multipart", **headers)

    def attach(self, count=1, **headers):
        body = {"file": [upload(b"evidence", f"{number}.txt", "text/plain") for number in range(count)]}
        return self.client.post(reverse("support-ticket-attachments", args=[self.ticket.pk]), body, format="multipart", **headers)

    def import_products(self, **headers):
        rows = upload(b"name,sku,price\n", "products.csv", "text/csv")
        return self.client.post(reverse("bulk-upload"), {"file": rows}, format="multipart", **headers)

    def use_up(self, count=3):
        for _ in range(count):
            self.assertEqual(self.avatar().status_code, 200)

    def assert_left(self, count):
        """Exactly this many more images are accepted now."""
        for _ in range(count):
            self.assertEqual(self.avatar().status_code, 200)
        self.assertEqual(self.avatar().status_code, 429)

    def routes(self):
        """Every route that stores public images, with a valid request and the number of files in it."""
        def two():
            return {"images[0]image": picture(), "images[1]image": picture()}

        product = {"name": "New", "description": "Synthetic", "price": "100", "category": self.category.pk, "sku": "new"}
        banner = {"title": "New", "placement": "home_hero", "image": picture(), "mobile_image": picture()}
        return (
            ("post", reverse("product-list"), {**product, **two()}, 2),
            ("post", reverse("product-image-list"), {"product": self.product.pk, "image": picture()}, 1),
            ("patch", reverse("product-image-detail", args=[self.image.pk]), {"image": picture()}, 1),
            ("put", reverse("product-image-detail", args=[self.image.pk]), {"image": picture()}, 1),
            ("patch", reverse("product-detail", args=[self.product.pk]), two(), 2),
            ("put", reverse("product-detail", args=[self.product.pk]), {**product, "sku": "limits", **two()}, 2),
            ("post", reverse("category-list"), {"name": "New", "image": picture()}, 1),
            ("patch", reverse("category-detail", args=[self.category.pk]), {"image": picture()}, 1),
            ("post", reverse("brand-list"), {"name": "New", "logo": picture()}, 1),
            ("patch", reverse("brand-detail", args=[self.brand.pk]), {"logo": picture()}, 1),
            ("patch", reverse("seller_store"), {"logo": picture(), "banner": picture()}, 2),
            ("patch", reverse("profile"), {"avatar": picture()}, 1),
            ("post", reverse("content-banner-list"), banner, 2),
            ("patch", reverse("content-banner-detail", args=[self.banner.pk]), {"mobile_image": picture()}, 1),
        )


class CountingTests(LimitCase):
    def test_limits_that_are_off_neither_refuse_nor_count(self):
        with override_settings(UPLOAD_LIMITS_ENABLED=False), patch("apps.mediaopt.limits.cache") as counters:
            for _ in range(5):
                self.assertEqual(self.avatar().status_code, 200)
            self.assertEqual(self.new_product("off", 4).status_code, 201)
            for _ in range(3):
                self.assertEqual(self.attach().status_code, 201)
                self.assertEqual(self.import_products().status_code, 201)
            counters.assert_not_called()
            self.assertEqual(counters.mock_calls, [])
        self.assert_left(3)

    def test_every_route_counts_its_files_in_the_same_limit(self):
        for method, url, body, files in self.routes():
            with self.subTest(route=f"{method} {url}"):
                cache.clear()
                with override_settings(UPLOAD_IMAGES_PER_MINUTE=files + 1):
                    response = getattr(self.client, method)(url, body, format="multipart")
                    self.assertIn(response.status_code, (200, 201), response.data)
                    self.assert_left(1)

    def test_every_route_refuses_before_it_reads_or_stores_an_image(self):
        self.use_up()
        before = self.stored(), ProductImage.objects.count(), Product.objects.count()
        for method, url, body, _files in self.routes():
            with self.subTest(route=f"{method} {url}"), patch("PIL.Image.open") as opened:
                response = getattr(self.client, method)(url, body, format="multipart")
                self.assertEqual(response.status_code, 429, response.data)
                opened.assert_not_called()
        self.assertEqual((self.stored(), ProductImage.objects.count(), Product.objects.count()), before)

    def test_requests_without_files_do_not_touch_the_counters(self):
        with patch("apps.mediaopt.limits.cache") as counters:
            requests = (
                self.client.get(reverse("profile")),
                self.client.patch(reverse("product-detail", args=[self.product.pk]), {"name": "JSON"}, format="json"),
                self.client.patch(reverse("product-detail", args=[self.product.pk]), {"name": "Form"}, format="multipart"),
                self.client.delete(reverse("product-image-detail", args=[self.image.pk])),
                self.client.get(reverse("support-ticket-attachments", args=[self.ticket.pk])),
            )
            self.assertEqual([response.status_code for response in requests], [200, 200, 200, 204, 200])
            self.assertEqual(counters.mock_calls, [])

    def test_counters_disappear_by_themselves(self):
        with patch("apps.mediaopt.limits.cache", wraps=cache) as counters:
            self.use_up(1)
        self.assertEqual([call.kwargs["timeout"] for call in counters.set.call_args_list], [65, 3900])

    def test_an_upload_that_fails_its_checks_counts(self):
        # Reading a broken image costs as much as reading a good one.
        for _ in range(3):
            broken = {"avatar": upload(raster()[:-20], "photo.png")}
            self.assertEqual(self.client.patch(reverse("profile"), broken, format="multipart").status_code, 400)
        self.assertEqual(self.avatar().status_code, 429)

    def test_refused_requests_do_not_count(self):
        self.use_up()
        for _ in range(10):
            self.assertEqual(self.avatar().status_code, 429)
        self.at(START + 65)
        self.assert_left(2)  # Five in the hour, three are used.

    def test_nobody_without_permission_uses_a_limit_up(self):
        customer = User.objects.create_user(email="limits-customer@example.test", full_name="Customer")
        visitor = APIClient()
        with patch("apps.mediaopt.limits.cache") as counters:
            self.assertEqual(self.add_image(client=visitor).status_code, 401)
            self.client.force_authenticate(customer)
            self.assertEqual(self.add_image().status_code, 403)
            self.assertEqual(self.import_products().status_code, 403)
            self.assertEqual(counters.mock_calls, [])

    def test_an_image_for_the_product_of_somebody_else_counts_and_is_not_stored(self):
        self.client.force_authenticate(make_seller("limits-other@example.test"))
        for _ in range(3):
            self.assertEqual(self.add_image().status_code, 404)
        self.assertEqual(self.add_image().status_code, 429)
        self.assertEqual(self.product.images.count(), 1)

    def test_attachments_and_imports_have_limits_of_their_own(self):
        self.use_up()
        for _ in range(2):
            self.assertEqual(self.attach().status_code, 201)
            self.assertEqual(self.import_products().status_code, 201)
        for refused in (self.attach(), self.import_products()):
            self.assertEqual(refused.status_code, 429)
            self.assertGreater(int(refused["Retry-After"]), 3600)
        self.assertEqual(TicketAttachment.objects.count(), 2)
        self.at(START + 3600 + 300)
        self.assertEqual(self.attach().status_code, 201)
        self.assertEqual(self.import_products().status_code, 201)

    def test_every_attached_file_counts(self):
        self.assertEqual(self.attach(2).status_code, 201)
        self.assertEqual(self.attach().status_code, 429)


class WaysAroundTests(LimitCase):
    def send(self, content_type):
        content = encode_multipart(BOUNDARY, {"avatar": picture()})
        return self.client.generic("PATCH", reverse("profile"), content, content_type=content_type)

    def test_more_files_in_one_request(self):
        for body in ({"avatar": [picture(), picture(), picture()]}, {"avatar": picture(), "other": picture(), "third": picture()}):
            with self.subTest(fields=list(body)):
                cache.clear()
                self.assertEqual(self.client.patch(reverse("profile"), body, format="multipart").status_code, 200)
                self.assertEqual(self.avatar().status_code, 429)

    def test_other_spellings_of_the_content_type(self):
        for name in ("multipart/FORM-Data", "multipart/*"):
            with self.subTest(content_type=name):
                cache.clear()
                content_type = f"{name}; boundary={BOUNDARY}"
                self.assertEqual([self.send(content_type).status_code for _ in range(4)], [200, 200, 200, 429])

    def test_another_address(self):
        self.use_up()
        for headers in ({"REMOTE_ADDR": "203.0.113.9"}, {"HTTP_X_FORWARDED_FOR": "198.51.100.7"}, {"HTTP_X_REAL_IP": "198.51.100.8"}):
            with self.subTest(headers=headers):
                self.assertEqual(self.avatar(**headers).status_code, 429)

    def test_deleting_gives_nothing_back(self):
        for _ in range(3):
            added = self.add_image()
            self.assertIn(added.status_code, (201, 400))
            self.client.delete(reverse("product-image-detail", args=[added.data["id"]]))
        self.assertEqual(self.add_image().status_code, 429)

    def test_another_account_on_the_same_address_is_not_affected(self):
        self.use_up()
        self.client.force_authenticate(User.objects.create_user(email="limits-neighbour@example.test", full_name="Neighbour"))
        self.assert_left(3)

    def test_no_burst_between_two_minutes(self):
        self.at(START + 59)
        self.use_up()
        for seconds in (60, 61, 90, 119):
            with self.subTest(seconds=seconds):
                self.at(START + seconds)
                self.assertEqual(self.avatar().status_code, 429)
        self.at(START + 120)
        self.assertEqual(self.avatar().status_code, 200)

    def test_a_request_that_was_overtaken_at_the_edge_of_a_slice(self):
        self.at(START + 5)
        self.use_up()
        self.at(START + 4.9)
        self.assertEqual(self.avatar().status_code, 429)

    def test_never_more_than_the_limit_in_any_minute_and_nothing_is_held_longer_than_65_seconds(self):
        chance = random.Random(19)
        accepted, now = [], START + 2.5
        for _ in range(400):
            now += chance.expovariate(1 / 6)
            self.at(now)
            files = chance.choice((1, 1, 1, 2, 4))
            try:
                limits.count_files("test", self.user.pk, files, ((60, 10),))
            except limits.UploadLimitReached:
                self.assertGreater(sum(count for when, count in accepted if when > now - 65) + files, 10)
            else:
                accepted.append((now, files))
                self.assertLessEqual(sum(count for when, count in accepted if when > now - 60), 10)
        self.assertGreater(len(accepted), 100)
        self.assertLess(len(accepted), 390)


class AnswerTests(LimitCase):
    def assert_wait_is_true(self, refused, now):
        """The stated time is enough, and one second less is not."""
        wait = int(refused["Retry-After"])
        self.at(now + wait - 1)
        self.assertEqual(self.avatar().status_code, 429)
        self.at(now + wait)
        self.assertEqual(self.avatar().status_code, 200)
        return wait

    def test_retry_after_for_the_minute(self):
        for offset in (0, 2.25, 4.75):
            with self.subTest(offset=offset):
                cache.clear()
                self.at(START + offset)
                self.use_up()
                self.at(START + offset + 10)
                refused = self.avatar()
                self.assertEqual(refused.status_code, 429)
                self.assertLessEqual(self.assert_wait_is_true(refused, START + offset + 10), 55)

    def test_retry_after_waits_only_for_what_has_to_expire(self):
        with override_settings(UPLOAD_IMAGES_PER_HOUR=50):
            for seconds in (0, 20, 40):
                self.at(START + seconds)
                self.use_up(1)
            self.at(START + 45)
            self.assertEqual(self.avatar()["Retry-After"], "20")
            two = self.client.patch(reverse("profile"), {"avatar": [picture(), picture()]}, format="multipart")
            self.assertEqual(two["Retry-After"], "40")

    def test_retry_after_for_the_hour(self):
        self.use_up()
        self.at(START + 65)
        self.use_up(2)
        refused = self.avatar()
        self.assertEqual(refused.status_code, 429)
        self.assertEqual(self.assert_wait_is_true(refused, START + 65), 3900 - 65)

    def test_attempts_during_the_wait_do_not_prolong_it(self):
        self.use_up()
        self.at(START + 65)
        self.use_up(2)
        self.at(START + 3899)
        for _ in range(3):  # As many as the minute allows.
            self.assertEqual(self.avatar()["Retry-After"], "1")
        self.at(START + 3900)
        self.assertEqual(self.avatar().status_code, 200)

    def test_the_longest_wait_counts(self):
        self.use_up(2)
        self.at(START + 65)
        self.use_up(3)  # Full for this minute and for the hour.
        self.assertEqual(self.avatar()["Retry-After"], str(3900 - 65))

    def test_more_files_than_a_limit_allows_is_a_wrong_request(self):
        # Waiting would not help, so this is not a 429.
        four = {"avatar": [picture(), picture(), picture(), picture()]}
        with patch("PIL.Image.open") as opened:
            refused = self.client.patch(reverse("profile"), four, format="multipart")
            opened.assert_not_called()
        self.assertEqual((refused.status_code, refused.data), (400, {"detail": "One request can contain at most 3 files."}))
        self.assertNotIn("Retry-After", refused)
        self.assert_left(3)

    def test_four_languages(self):
        four = {"en": [
            "Upload limit reached. Try again in 65 minutes.", "Upload limit reached. Try again in 1 minute.",
            "One request can contain at most 3 files.", "A product can have at most 3 images.",
        ], "fa": [
            "به سقف بارگذاری رسیده‌اید. 65 دقیقهٔ دیگر دوباره تلاش کنید.", "به سقف بارگذاری رسیده‌اید. 1 دقیقهٔ دیگر دوباره تلاش کنید.",
            "هر درخواست حداکثر می‌تواند 3 فایل داشته باشد.", "هر محصول حداکثر می‌تواند 3 تصویر داشته باشد.",
        ], "de": [
            "Upload-Limit erreicht. Bitte versuchen Sie es in 65 Minuten erneut.", "Upload-Limit erreicht. Bitte versuchen Sie es in 1 Minute erneut.",
            "Eine Anfrage darf höchstens 3 Dateien enthalten.", "Ein Produkt kann höchstens 3 Bilder haben.",
        ], "tr": [
            "Yükleme sınırına ulaştınız. 65 dakika sonra tekrar deneyin.", "Yükleme sınırına ulaştınız. 1 dakika sonra tekrar deneyin.",
            "Bir istek en fazla 3 dosya içerebilir.", "Bir ürünün en fazla 3 görseli olabilir.",
        ]}
        self.assertEqual(tuple(four), LANGUAGES)
        for language, texts in four.items():
            with self.subTest(language=language):
                cache.clear()
                self.at(START)
                accept = {"HTTP_ACCEPT_LANGUAGE": language}
                hour = [self.attach(**accept) for _ in range(3)][-1]
                self.use_up()
                self.at(START + 10)
                minute = self.avatar(**accept)
                many = self.client.patch(reverse("profile"), {"avatar": [picture() for _ in range(4)]}, format="multipart", **accept)
                self.at(START + 65)
                with override_settings(UPLOAD_IMAGES_PER_MINUTE=4, UPLOAD_IMAGES_PER_HOUR=9):
                    images = self.new_product(f"language-{language}", 4, **accept)
                self.assertEqual([hour.data["detail"], minute.data["detail"], many.data["detail"], *images.data["images"]], texts)
                self.assertEqual([response.status_code for response in (hour, minute, many, images)], [429, 429, 400, 400])


class ProductImageLimitTests(LimitCase):
    def setUp(self):
        super().setUp()
        room = override_settings(UPLOAD_IMAGES_PER_MINUTE=50, UPLOAD_IMAGES_PER_HOUR=50)
        room.enable()
        self.addCleanup(room.disable)

    def fill(self, count):
        ProductImage.objects.bulk_create(ProductImage(product=self.product, image=f"products/{number}.png") for number in range(count))

    def test_new_product(self):
        self.assertEqual(self.new_product("three", 3).status_code, 201)
        before = self.stored()
        with patch("PIL.Image.open") as opened:
            refused = self.new_product("four", 4)
            opened.assert_not_called()
        self.assertEqual((refused.status_code, refused.data), (400, {"images": ["A product can have at most 3 images."]}))
        self.assertFalse(Product.objects.filter(sku="four").exists())
        self.assertEqual(self.stored(), before)

    def test_one_image_at_a_time(self):
        for _ in range(2):
            self.assertEqual(self.add_image().status_code, 201)
        refused = self.add_image()
        self.assertEqual((refused.status_code, refused.data), (400, {"images": ["A product can have at most 3 images."]}))
        self.assertEqual(self.product.images.count(), 3)
        self.assertEqual(self.client.delete(reverse("product-image-detail", args=[self.image.pk])).status_code, 204)
        self.assertEqual(self.add_image().status_code, 201)

    def test_replacing_all_images_of_a_product(self):
        self.fill(2)
        url = reverse("product-detail", args=[self.product.pk])
        kept = sorted(self.product.images.values_list("pk", flat=True))
        four = {f"images[{number}]image": picture() for number in range(4)}
        for method in ("patch", "put"):
            body = {"name": "Limits", "description": "Synthetic", "price": "100", "category": self.category.pk, "sku": "limits", **four}
            refused = getattr(self.client, method)(url, body, format="multipart")
            self.assertEqual((refused.status_code, set(refused.data)), (400, {"images"}))
        self.assertEqual(sorted(self.product.images.values_list("pk", flat=True)), kept)
        four.popitem()
        self.assertEqual(self.client.patch(url, {f"images[{number}]image": picture() for number in range(3)}, format="multipart").status_code, 200)
        self.assertEqual(self.product.images.count(), 3)

    def test_an_older_product_with_more_images_keeps_them(self):
        self.fill(5)
        product, image = reverse("product-detail", args=[self.product.pk]), reverse("product-image-detail", args=[self.image.pk])
        self.assertEqual(self.client.patch(product, {"name": "Renamed"}, format="json").status_code, 200)
        self.assertEqual(self.client.patch(image, {"alt_text": "New text"}, format="json").status_code, 200)
        self.assertEqual(self.client.patch(image, {"image": picture()}, format="multipart").status_code, 200)
        self.assertEqual(self.product.images.count(), 6)
        self.assertEqual(len(self.client.get(product).data["images"]), 6)
        self.assertEqual(self.add_image().status_code, 400)
        self.assertEqual(self.client.delete(image).status_code, 204)
        self.assertEqual(self.product.images.count(), 5)

    def test_malformed_lists_are_refused_as_before(self):
        for images in ("text", {"image": None}, 7):
            with self.subTest(images=images):
                response = self.client.patch(reverse("product-detail", args=[self.product.pk]), {"images": images}, format="json")
                self.assertEqual((response.status_code, set(response.data["images"])), (400, {"non_field_errors"}))

    def test_no_limit_while_the_limits_are_off(self):
        with override_settings(UPLOAD_LIMITS_ENABLED=False):
            self.assertEqual(self.new_product("many", 5).status_code, 201)
            self.fill(5)
            self.assertEqual(self.add_image().status_code, 201)


class ApprovedNumbersTests(LimitCase):
    """The numbers that the owner approved, as an account meets them."""

    def setUp(self):
        super().setUp()
        numbers = approved()
        numbers.enable()
        self.addCleanup(numbers.disable)

    def test_twenty_images_in_a_minute_and_two_hundred_in_an_hour(self):
        for turn in range(10):
            self.at(START + 65 * turn)
            self.use_up(20)
            refused = self.avatar()
            self.assertEqual(refused.status_code, 429)
            self.assertEqual(refused["Retry-After"], "65" if turn < 9 else str(3900 - 65 * turn))
        self.at(START + 3899)
        self.assertEqual(self.avatar().status_code, 429)
        self.at(START + 3900)
        self.assertEqual(self.avatar().status_code, 200)

    def test_twelve_images_of_a_product(self):
        self.assertEqual(self.new_product("twelve", 12).status_code, 201)
        self.at(START + 65)
        self.assertEqual(self.new_product("thirteen", 13).status_code, 400)

    def test_thirty_attachments_and_six_imports_in_an_hour(self):
        self.assertEqual({self.attach().status_code for _ in range(30)}, {201})
        self.assertEqual(self.attach().status_code, 429)
        self.assertEqual({self.import_products().status_code for _ in range(6)}, {201})
        self.assertEqual(self.import_products().status_code, 429)

    def test_an_ordinary_hour_of_a_seller(self):
        """Twelve new products with five images each, one image at a time as in the product form."""
        self.client.force_authenticate(make_seller("limits-ordinary@example.test"))
        now = START
        for number in range(12):
            created = self.new_product(f"ordinary-{number}", 0)
            self.assertEqual(created.status_code, 201, created.data)
            product = Product.objects.get(sku=f"ordinary-{number}")
            for _ in range(5):
                now += 50
                self.at(now)
                self.assertEqual(self.add_image(product).status_code, 201)
        self.assertEqual(now - START, 3000)
        self.assertEqual(ProductImage.objects.filter(product__sku__startswith="ordinary-").count(), 60)


class ReturnEvidenceTests(APITestCase):
    """This limit existed before and does not depend on the new switch."""

    def setUp(self):
        self.customer = User.objects.create_user(email="limits-evidence@example.test", full_name="Evidence")
        order = Order.objects.create(
            user=self.customer, status=Order.StatusChoices.DELIVERED, payment_status=Order.PaymentStatusChoices.PAID, subtotal=100,
            receiver_name="Evidence", receiver_phone="+989300009001", province="Tehran", city="Tehran", address="Test street", postal_code="1234567890",
        )
        self.claim = ReturnRequest.objects.create(order=order, customer=self.customer, status=ReturnRequest.Status.SUBMITTED, reason=ReturnRequest.Reason.DAMAGED)
        self.client.force_authenticate(self.customer)
        cache.clear()
        self.addCleanup(cache.clear)

    def test_twenty_files_in_an_hour(self):
        url = reverse("return-evidence-upload", args=[self.claim.pk])
        for enabled in (False, True):
            with self.subTest(enabled=enabled), tempfile.TemporaryDirectory() as folder, override_settings(
                **{**SMALL, "UPLOAD_LIMITS_ENABLED": enabled}, SUPPORT_PRIVATE_MEDIA_ROOT=folder, RETURNS_PRIVATE_MEDIA_ROOT=folder,
            ):
                cache.clear()
                before = ReturnAttachment.objects.count()
                answers = [self.client.post(url, {"file": picture()}, format="multipart") for _ in range(21)]
                self.assertEqual([answer.status_code for answer in answers], [201] * 20 + [429])
                self.assertGreater(int(answers[-1]["Retry-After"]), 0)
                self.assertEqual(ReturnAttachment.objects.count() - before, 20)
                # Evidence uses up nothing else.
                self.assertEqual(self.client.patch(reverse("profile"), {"avatar": picture()}, format="multipart").status_code, 200)


@skipUnless(settings.CACHES["default"]["BACKEND"] == "django_redis.cache.RedisCache", "Requires Redis WATCH")
class RedisWindowTests(SimpleTestCase):
    def test_a_lost_reply_does_not_repeat_the_charge(self):
        cache.clear()
        self.addCleanup(cache.clear)
        execute = Pipeline.execute

        def lose_reply(pipe):
            execute(pipe)
            raise WatchError("Lost connection while watching") from ConnectionError()

        with patch.object(limits, "_now", return_value=START), patch.object(
            Pipeline, "execute", lose_reply,
        ), self.assertRaises(WatchError):
            limits.count_files("image", 1, 1, ((60, 2),))

        minute = limits.Window("image:1", 60, 2, START)
        self.assertEqual(cache.get(minute.key(minute.current)), 1)

    def test_conflict_rechecks_both_periods_without_spending_the_minute(self):
        minute = limits.Window("image:1", 60, 2, START)
        hour = limits.Window("image:1", 3600, 3, START)
        keys = [minute.key(minute.current), hour.key(hour.current)]
        cache.clear()
        self.addCleanup(cache.clear)
        reserve = limits._reserve

        def competing_writer(*args):
            reserve(*args)
            # Another connection fills the hourly quota after MULTI but before EXEC.
            cache.set(keys[1], 3, timeout=3900)

        with patch.object(limits, "_now", return_value=START), patch.object(
            limits, "_reserve", side_effect=competing_writer,
        ) as attempts, self.assertRaises(limits.UploadLimitReached) as denied:
            limits.count_files("image", 1, 1, ((60, 2), (3600, 3)))

        self.assertEqual(attempts.call_count, 2)
        self.assertEqual(denied.exception.wait, 3900)
        self.assertEqual(cache.get_many(keys), {keys[1]: 3})


@override_settings(CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "upload-race"}})
class WindowRaceTests(SimpleTestCase):
    def test_requests_in_adjacent_slices_share_one_place(self):
        # If both callers spend a place before checking the other slice, let both
        # read those provisional counts before either one can undo them.
        start = threading.Barrier(2, timeout=5)
        pending = threading.Barrier(2, timeout=5)
        undo = threading.Barrier(2, timeout=5)

        def reserve(*args, **kwargs):
            result = cache.incr(*args, **kwargs)
            pending.wait()
            return result

        def release(*args, **kwargs):
            undo.wait()
            return cache.decr(*args, **kwargs)

        def upload():
            start.wait()
            try:
                limits.count_files("image", 1, 1, ((60, 1),))
            except limits.UploadLimitReached:
                return False
            return True

        cache.clear()
        self.addCleanup(cache.clear)
        with patch.object(limits, "time") as clock, patch.object(limits, "cache", wraps=cache) as counters:
            counters.incr.side_effect, counters.decr.side_effect = reserve, release
            clock.time.side_effect = (START + 4.99, START + 5.01)
            with ThreadPoolExecutor(max_workers=2) as pool:
                results = [pool.submit(upload) for _ in range(2)]
                self.assertEqual(sorted(result.result() for result in results), [False, True])


class ParallelTests(TransactionTestCase):
    """Without a token there is no lock on the account, so only the limits themselves can keep the numbers."""

    def setUp(self):
        self.user = make_seller("limits-parallel@example.test")
        category = Category.objects.create(name="Parallel", slug="parallel")
        self.product = Product.objects.create(seller=self.user, category=category, name="Parallel", sku="parallel", price=100)
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        changed = override_settings(**{**SMALL, "UPLOAD_IMAGES_PER_PRODUCT": 100}, MEDIA_ROOT=folder.name, MEDIA_OPTIMIZATION_ENABLED=False)
        changed.enable()
        self.addCleanup(changed.disable)
        cache.clear()
        self.addCleanup(cache.clear)

    def add_image(self):
        client = APIClient()
        client.force_authenticate(self.user)
        return client.post(reverse("product-image-list"), {"product": self.product.pk, "image": picture()}, format="multipart").status_code

    def together(self, count):
        answers = []

        def request():
            try:
                answers.append(self.add_image())
            finally:
                connection.close()

        threads = [threading.Thread(target=request) for _ in range(count)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(60)
        return sorted(answers)

    def test_parallel_requests_share_the_last_places(self):
        barrier, count = threading.Barrier(6, timeout=20), limits.count_files

        def admit(*args):
            barrier.wait()
            return count(*args)

        with patch.object(limits, "count_files", admit):
            self.assertEqual(self.together(6), [201] * 3 + [429] * 3)
        self.assertEqual(self.product.images.count(), 3)
        # The three refused requests left nothing behind.
        with override_settings(UPLOAD_IMAGES_PER_MINUTE=4):
            self.assertEqual([self.add_image(), self.add_image()], [201, 429])

    def test_parallel_requests_do_not_exceed_the_images_of_a_product(self):
        barrier, check = threading.Barrier(2, timeout=1), product_views.too_many_images

        def looks_then_waits(count):
            message = check(count)
            try:
                barrier.wait()  # Both requests get here at the same time only if the product is not locked.
            except threading.BrokenBarrierError:
                pass
            return message

        ProductImage.objects.create(product=self.product, image="products/old.png")
        with override_settings(UPLOAD_IMAGES_PER_PRODUCT=2), patch("apps.products.views.too_many_images", looks_then_waits):
            self.assertEqual(self.together(2), [201, 400])
        self.assertEqual(self.product.images.count(), 2)
