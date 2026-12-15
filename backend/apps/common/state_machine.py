"""Declared status transitions for aggregates (ARCH-007, ADR-0102).

A model lists its allowed transitions in ``STATUS_TRANSITIONS`` (source ->
targets). clean() and saves that include status check changes to an existing
row. A value equal to _loaded_status skips the database lookup. This is
validation, not concurrency control. Lock and refresh rows before mutation.
Inserts and QuerySet.update() bypass the transition check.
"""
from django.core.exceptions import ValidationError
from django.utils.translation import gettext as _


class StatusTransitionMixin:
    STATUS_FIELD = "status"
    STATUS_TRANSITIONS = {}

    @classmethod
    def allowed_status_targets(cls, source):
        return frozenset(cls.STATUS_TRANSITIONS.get(source, ()))

    def _stored_status(self):
        return (type(self)._base_manager.using(self._state.db or "default")
                .filter(pk=self.pk).values_list(self.STATUS_FIELD, flat=True).first())

    def check_status_transition(self):
        if self._state.adding or self.pk is None:
            return
        new = getattr(self, self.STATUS_FIELD)
        if getattr(self, "_loaded_status", object()) == new:
            return
        old = self._stored_status()
        if old is None or old == new or new in self.allowed_status_targets(old):
            return
        message = _("Status cannot change from %(old)s to %(new)s.") % {"old": old, "new": new}
        raise ValidationError({self.STATUS_FIELD: ValidationError(message, code="invalid_transition")})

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
        if update_fields is None or self.STATUS_FIELD in update_fields:
            self.check_status_transition()
        super().save(*args, **kwargs)
        self._loaded_status = getattr(self, self.STATUS_FIELD)
