"""Return API messages follow the request language and stay English by default."""
from decimal import Decimal

from django.urls import reverse
from django.utils import translation
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.orders.models import Order
from apps.returns.customer_workflows import ReturnConflict
from apps.returns.models import ReturnRequest

ZWNJ = chr(0x200C)


def persian(text):
    """Catalog Persian uses the half-space; "~" marks it in these expectations."""
    return text.replace("~", ZWNJ)


class LocalizedReturnMessagesTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.customer = User.objects.create_user(
            phone="+989100000091",
            email="localized_returns@example.com",
            full_name="Localized Returns Customer",
            password="testpass123",
        )
        order = Order.objects.create(
            user=cls.customer,
            status=Order.StatusChoices.DELIVERED,
            payment_status=Order.PaymentStatusChoices.PAID,
            subtotal=Decimal("100000"),
            discount_amount=Decimal("0"),
            shipping_cost=Decimal("0"),
            tax_amount=Decimal("0"),
            receiver_name="Localized Returns Customer",
            receiver_phone="+989100000091",
            province="Tehran",
            city="Tehran",
            address="Test address",
            postal_code="1234567890",
        )
        cls.claim = ReturnRequest.objects.create(order=order, customer=cls.customer)

    def setUp(self):
        self.client.force_authenticate(self.customer)

    def approve(self, **headers):
        url = reverse("return-request-approve", args=[self.claim.pk])
        return self.client.post(url, {}, format="json", **headers)

    def submit_insecure_tracking(self, **headers):
        url = reverse("return-customer-shipment", args=[self.claim.pk])
        payload = {"carrier": "Post", "tracking_number": "TRK-1", "tracking_url": "http://tracking.example/TRK-1"}
        return self.client.post(url, payload, format="json", **headers)

    def test_messages_stay_english_without_a_language(self):
        response = self.approve()
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response["Content-Language"], "en")
        self.assertEqual(response.data["detail"], "Only admins can approve return requests.")

        response = self.submit_insecure_tracking()
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["tracking_url"], ["Use an HTTPS tracking URL."])

    def test_detail_message_follows_accept_language(self):
        german = self.approve(HTTP_ACCEPT_LANGUAGE="de")
        self.assertEqual(german.status_code, 403)
        self.assertEqual(german["Content-Language"], "de")
        self.assertEqual(german.data["detail"], "Nur Administratoren können Rücksendeanträge genehmigen.")

        farsi = self.approve(HTTP_ACCEPT_LANGUAGE="fa-IR,fa;q=0.9")
        self.assertEqual(farsi.status_code, 403)
        self.assertEqual(farsi["Content-Language"], "fa")
        self.assertEqual(
            farsi.data["detail"],
            persian("فقط مدیران می~توانند درخواست~های مرجوعی را تأیید کنند."),
        )

    def test_validation_error_follows_accept_language_and_keeps_its_code(self):
        english = self.submit_insecure_tracking()
        german = self.submit_insecure_tracking(HTTP_ACCEPT_LANGUAGE="de")
        farsi = self.submit_insecure_tracking(HTTP_ACCEPT_LANGUAGE="fa")
        for response in (german, farsi):
            self.assertEqual(response.status_code, 400)
            self.assertEqual(response.data["tracking_url"][0].code, english.data["tracking_url"][0].code)
        self.assertEqual(german.data["tracking_url"], ["Verwenden Sie eine HTTPS-URL für die Sendungsverfolgung."])
        self.assertEqual(farsi.data["tracking_url"], ["برای رهگیری از نشانی URL با HTTPS استفاده کنید."])

    def test_lazy_default_detail_is_resolved_when_raised(self):
        self.assertEqual(str(ReturnConflict().detail), "The return no longer permits this operation.")
        with translation.override("de"):
            self.assertEqual(str(ReturnConflict().detail), "Diese Rücksendung lässt diesen Vorgang nicht mehr zu.")
        with translation.override("fa"):
            self.assertEqual(str(ReturnConflict().detail), persian("این مرجوعی دیگر اجازه این عملیات را نمی~دهد."))
