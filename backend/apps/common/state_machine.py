"""Declared status transitions for aggregates (ARCH-007, ADR-0102).

A model lists its allowed transitions in ``STATUS_TRANSITIONS`` (source ->
targets). Every save that writes the status column of an existing row (a full
save, or ``update_fields`` naming it) compares the new value with the value
stored in the database, so a stale copy cannot reverse a transition another
instance already saved. ``_loaded_status`` tracks the last value read from or
written to the database; only clean() uses it, to skip the lookup when a form
left the status unchanged. This is validation, not concurrency control. Lock
and refresh rows before mutation. Inserts and QuerySet.update() bypass the
transition check.
"""
from django.core.exceptions import ValidationError
from django.utils.translation import gettext as _


class StatusTransitionMixin:
    STATUS_FIELD = "status"
    STATUS_TRANSITIONS = {}

    @classmethod
    def allowed_status_targets(cls, source):
        return frozenset(cls.STATUS_TRANSITIONS.get(source, ()))

    @classmethod
    def status_transition_error(cls, old, new):
        message = _("Status cannot change from %(old)s to %(new)s.") % {"old": old, "new": new}
        return ValidationError({cls.STATUS_FIELD: ValidationError(message, code="invalid_transition")})

    def _stored_status(self):
        return (type(self)._base_manager.using(self._state.db or "default")
                .filter(pk=self.pk).values_list(self.STATUS_FIELD, flat=True).first())

    def check_status_transition(self, *, against_stored=False):
        """Validate the in-memory status against the stored one.

        Without ``against_stored`` an unchanged value (equal to ``_loaded_status``)
        is accepted without a query; save() always passes ``against_stored=True``.
        """
        if self._state.adding or self.pk is None:
            return
        new = getattr(self, self.STATUS_FIELD)
        if not against_stored and getattr(self, "_loaded_status", object()) == new:
            return
        old = self._stored_status()
        if old is None or old == new or new in self.allowed_status_targets(old):
            return
        raise self.status_transition_error(old, new)

    @classmethod
    def from_db(cls, db, field_names, values):
        instance = super().from_db(db, field_names, values)
        if cls.STATUS_FIELD in field_names:
            instance._loaded_status = getattr(instance, cls.STATUS_FIELD)
        return instance

    def refresh_from_db(self, *args, **kwargs):
        super().refresh_from_db(*args, **kwargs)
        fields = kwargs.get("fields")
        if fields is None or self.STATUS_FIELD in fields:
            self._loaded_status = getattr(self, self.STATUS_FIELD)

    def clean(self):
        super().clean()
        self.check_status_transition()

    def save(self, *args, **kwargs):
        update_fields = kwargs.get("update_fields")
        writes_status = update_fields is None or self.STATUS_FIELD in update_fields
        if writes_status:
            self.check_status_transition(against_stored=True)
        super().save(*args, **kwargs)
        if writes_status:
            # Only a write of the status column makes the in-memory value the stored one.
            self._loaded_status = getattr(self, self.STATUS_FIELD)
