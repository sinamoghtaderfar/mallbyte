"""ARCH-015: uncaught Django errors map to client errors and never commit partial work."""
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import connection, transaction
from django.db.models.deletion import ProtectedError
from django.test import TestCase
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.test import APIRequestFactory
from rest_framework.views import APIView


def view_raising(exc):
    class Raising(APIView):
        permission_classes = [AllowAny]
        authentication_classes = []

        def get(self, request):
            raise exc
    return Raising.as_view()


class APIExceptionHandlerTests(TestCase):
    def call(self, exc):
        return view_raising(exc)(APIRequestFactory().get("/api/probe/"))

    def test_django_validation_error_message_becomes_400_non_field_errors(self):
        response = self.call(DjangoValidationError("Quantity exceeds stock."))
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data, {"non_field_errors": ["Quantity exceeds stock."]})

    def test_django_validation_error_dict_keeps_field_shape(self):
        response = self.call(DjangoValidationError({"quantity": ["Must be positive."]}))
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data, {"quantity": ["Must be positive."]})

    def test_protected_delete_returns_409_envelope(self):
        response = self.call(ProtectedError("protected", set()))
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data["code"], "protected")
        self.assertIn("detail", response.data)

    def test_mapped_errors_mark_the_request_transaction_for_rollback(self):
        with transaction.atomic():
            self.call(DjangoValidationError("invalid"))
            self.assertTrue(connection.needs_rollback)
            transaction.set_rollback(False)

    def test_existing_drf_errors_are_unchanged(self):
        self.assertEqual(self.call(NotFound()).data, {"detail": "Not found."})
        response = self.call(PermissionDenied())
        self.assertEqual(response.status_code, 403)
        self.assertEqual(set(response.data), {"detail"})

    def test_unexpected_errors_still_propagate(self):
        with self.assertRaises(RuntimeError):
            self.call(RuntimeError("boom"))
