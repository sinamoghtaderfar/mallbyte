"""ARCH-007 on PostgreSQL: a saved status is checked against the stored row, not a stale in-memory marker.

Regression coverage for audit findings R1 (a stale full save could restore an earlier
status) and R2 (a partial save without status refreshed the marker, so a later
status-only save persisted a disallowed value). R3 covers ``ReturnRequest.mark_closed()``.
"""
from django.core.exceptions import ValidationError
from django.test import TestCase

from apps.accounts.models import User
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.returns.models import ReturnRequest
from apps.shipping.models import Shipment

# model, initial, allowed next status, status the table forbids from initial, unrelated text field
CASES = (
    (Payment, Payment.StatusChoices.PENDING, Payment.StatusChoices.SUCCESS, Payment.StatusChoices.REFUNDED, "failure_reason"),
    (Shipment, Shipment.StatusChoices.PENDING, Shipment.StatusChoices.SHIPPED, Shipment.StatusChoices.DELIVERED, "tracking_number"),
    (ReturnRequest, ReturnRequest.Status.SUBMITTED, ReturnRequest.Status.APPROVED, ReturnRequest.Status.REFUNDED, "internal_note"),
)


class StatusTransitionPersistenceTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(email="transitions@example.test")
        cls.order = Order.objects.create(user=cls.user, subtotal=300)

    def create(self, model, status):
        if model is Payment:
            return Payment.objects.create(order=self.order, user=self.user, amount=300, status=status)
        if model is Shipment:
            return Shipment.objects.create(order=self.order, user=self.user, status=status)
        return ReturnRequest.objects.create(order=self.order, customer=self.user, status=status)

    def stored(self, row):
        return type(row).objects.values_list("status", flat=True).get(pk=row.pk)

    def assert_invalid_transition(self, save):
        with self.assertRaises(ValidationError) as caught:
            save()
        self.assertEqual(caught.exception.error_dict["status"][0].code, "invalid_transition")

    def test_stale_full_save_cannot_reverse_a_stored_transition(self):
        for model, initial, advanced, _forbidden, field in CASES:
            with self.subTest(model=model.__name__):
                row = self.create(model, initial)
                fresh, stale = model.objects.get(pk=row.pk), model.objects.get(pk=row.pk)
                fresh.status = advanced
                fresh.save()

                setattr(stale, field, "stale edit")
                self.assert_invalid_transition(stale.save)
                self.assert_invalid_transition(lambda s=stale, f=field: s.save(update_fields=["status", f]))
                self.assertEqual(self.stored(row), advanced)

    def test_stale_instance_may_still_write_fields_other_than_status(self):
        for model, initial, advanced, _forbidden, field in CASES:
            with self.subTest(model=model.__name__):
                row = self.create(model, initial)
                fresh, stale = model.objects.get(pk=row.pk), model.objects.get(pk=row.pk)
                fresh.status = advanced
                fresh.save()

                setattr(stale, field, "partial edit")
                stale.save(update_fields=[field])
                self.assertEqual(self.stored(row), advanced)
                stale.refresh_from_db()
                self.assertEqual(stale.status, advanced)
                stale.save()  # refreshed copy is current again

    def test_partial_save_without_status_does_not_launder_a_disallowed_status(self):
        for model, initial, _advanced, forbidden, field in CASES:
            with self.subTest(model=model.__name__):
                row = model.objects.get(pk=self.create(model, initial).pk)
                row.status = forbidden
                setattr(row, field, "unrelated")
                row.save(update_fields=[field])
                self.assertEqual(self.stored(row), initial)

                self.assert_invalid_transition(lambda r=row: r.save(update_fields=["status"]))
                self.assert_invalid_transition(row.save)
                self.assertEqual(self.stored(row), initial)

    def test_declared_transition_and_unchanged_saves_still_succeed(self):
        for model, initial, advanced, _forbidden, field in CASES:
            with self.subTest(model=model.__name__):
                row = model.objects.get(pk=self.create(model, initial).pk)
                setattr(row, field, "unchanged status")
                row.save()
                row.status = advanced
                row.save(update_fields=["status"])
                row.save()
                self.assertEqual(self.stored(row), advanced)


class ReturnCloseHelperTests(TestCase):
    """R3: no declared transition enters ``closed``; the helper must not pretend otherwise."""

    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(email="close-helper@example.test")
        cls.order = Order.objects.create(user=cls.user, subtotal=300)

    def test_mark_closed_is_refused_from_every_other_status_without_side_effects(self):
        for source in ReturnRequest.Status.values:
            if source == ReturnRequest.Status.CLOSED:
                continue
            with self.subTest(source=source):
                row = ReturnRequest.objects.create(order=self.order, customer=self.user, status=source)
                row = ReturnRequest.objects.get(pk=row.pk)
                with self.assertRaises(ValidationError) as caught:
                    row.mark_closed()
                self.assertEqual(caught.exception.error_dict["status"][0].code, "invalid_transition")
                self.assertEqual(row.status, source)
                self.assertIsNone(row.closed_at)
                # A direct assignment is refused by the save as well.
                row.status = ReturnRequest.Status.CLOSED
                with self.assertRaises(ValidationError):
                    row.save(update_fields=["status"])
                stored = ReturnRequest.objects.values_list("status", "closed_at").get(pk=row.pk)
                self.assertEqual(stored, (source, None))
