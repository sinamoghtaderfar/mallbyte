from types import SimpleNamespace
from unittest.mock import Mock, patch

from django.test import SimpleTestCase, override_settings

from apps.products.utils import generate_product_qr_code


class ProductQRRoutingTests(SimpleTestCase):
    @override_settings(FRONTEND_URL="https://shop.example/")
    @patch("apps.products.utils.qrcode.QRCode")
    def test_qr_uses_numeric_id_not_slug(self, qr_code_class):
        qr_code = qr_code_class.return_value
        qr_code.make_image.return_value.save = Mock()
        qr_field = Mock()
        qr_field.url = "/media/products/qr_numeric.png"
        product = SimpleNamespace(pk=42, slug="numeric-slug", qr_code=qr_field)

        result = generate_product_qr_code(product)

        qr_code.add_data.assert_called_once_with("https://shop.example/en/products/42")
        self.assertEqual(result, "/media/products/qr_numeric.png")

    @override_settings(FRONTEND_URL="https://shop.example")
    @patch("apps.products.utils.qrcode.QRCode")
    def test_numeric_slug_collision_uses_product_id(self, qr_code_class):
        qr_code = qr_code_class.return_value
        qr_code.make_image.return_value.save = Mock()
        qr_field = Mock()
        qr_field.url = "/media/products/qr_collision.png"
        product = SimpleNamespace(pk=73, slug="73", qr_code=qr_field)

        generate_product_qr_code(product)

        qr_code.add_data.assert_called_once_with("https://shop.example/en/products/73")
        self.assertNotEqual(qr_code.add_data.call_args.args[0], "https://shop.example/en/products/73-slug")
