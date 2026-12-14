"""ARCH-007: every status write is checked against one declared table per aggregate."""
from itertools import product
from unittest.mock import patch

from django.core.exceptions import ValidationError
from django.test import SimpleTestCase

from apps.payments.models import Payment
from apps.returns.models import ReturnRequest
from apps.shipping.models import Shipment

MODELS = (
    (Payment, Payment.StatusChoices),
    (Shipment, Shipment.StatusChoices),
    (ReturnRequest, ReturnRequest.Status),
)


def persisted(model, status):
    instance = model(pk=1, status=status)
    instance._state.adding = False
    return instance


class StatusTransitionTableTests(SimpleTestCase):
    def test_every_pair_is_allowed_exactly_when_declared(self):
        for model, choices in MODELS:
            for old, new in product(choices.values, repeat=2):
                with self.subTest(model=model.__name__, old=old, new=new):
                    instance = persisted(model, new)
                    with patch.object(model, "_stored_status", return_value=old):
                        allowed = old == new or new in model.STATUS_TRANSITIONS.get(old, ())
                        if allowed:
                            instance.check_status_transition()
                        else:
                            with self.assertRaises(ValidationError) as caught:
                                instance.check_status_transition()
                            self.assertEqual(caught.exception.error_dict["status"][0].code, "invalid_transition")

    def test_tables_only_name_declared_states(self):
        for model, choices in MODELS:
            for source, targets in model.STATUS_TRANSITIONS.items():
                self.assertIn(source, choices.values)
                self.assertTrue(set(targets) <= set(choices.values), model.__name__)

    def test_terminal_states_have_no_exit(self):
        self.assertEqual(Payment.allowed_status_targets(Payment.StatusChoices.REFUNDED), frozenset())
        self.assertEqual(Payment.allowed_status_targets(Payment.StatusChoices.CANCELLED), frozenset())
        self.assertEqual(Shipment.allowed_status_targets(Shipment.StatusChoices.DELIVERED), frozenset())
        self.assertEqual(ReturnRequest.allowed_status_targets(ReturnRequest.Status.REFUNDED), frozenset())
        self.assertEqual(ReturnRequest.allowed_status_targets(ReturnRequest.Status.REJECTED), frozenset())

    def test_save_checks_against_the_stored_value_not_a_stale_copy(self):
        instance = persisted(Payment, Payment.StatusChoices.REFUNDED)
        instance._loaded_status = Payment.StatusChoices.SUCCESS
        # Another transaction already cancelled the payment: refunding it now is refused.
        with patch.object(Payment, "_stored_status", return_value=Payment.StatusChoices.CANCELLED):
            with self.assertRaises(ValidationError):
                instance.check_status_transition()

    def test_unchanged_status_and_inserts_are_not_queried(self):
        instance = persisted(Shipment, Shipment.StatusChoices.SHIPPED)
        instance._loaded_status = Shipment.StatusChoices.SHIPPED
        new = Shipment(status=Shipment.StatusChoices.DELIVERED)
        with patch.object(Shipment, "_stored_status", side_effect=AssertionError("no query expected")):
            instance.check_status_transition()
            new.check_status_transition()

    def test_admin_form_validation_uses_the_same_table(self):
        instance = persisted(ReturnRequest, ReturnRequest.Status.REFUNDED)
        with patch.object(ReturnRequest, "_stored_status", return_value=ReturnRequest.Status.SUBMITTED), \
             patch("django.db.models.Model.clean"):
            with self.assertRaises(ValidationError):
                instance.clean()
