"""Project-wide DRF exception handler (ARCH-015).

DRF's own handler is kept for everything it already knows, so existing error
bodies (``{"detail": ...}`` and serializer field errors) are unchanged. Two
exceptions that previously escaped as HTTP 500 are mapped:

* Django ``ValidationError`` -> 400 with the same body shape as a DRF
  serializer validation error (field dict, or ``non_field_errors``).
* ``ProtectedError`` / ``RestrictedError`` -> 409 ``{"detail": ..., "code": "protected"}``.

A 500 used to roll the Bearer request transaction back (ADR-0003); these
responses mark it for rollback too, so a mapped error never commits partial work.
"""
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import connections
from django.db.models.deletion import ProtectedError, RestrictedError
from django.utils.translation import gettext as _
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.serializers import as_serializer_error
from rest_framework.views import exception_handler as drf_exception_handler


def _rollback_open_transactions():
    for connection in connections.all(initialized_only=True):
        if connection.in_atomic_block:
            connection.set_rollback(True)


def api_exception_handler(exc, context):
    if isinstance(exc, DjangoValidationError):
        _rollback_open_transactions()
        exc = ValidationError(detail=as_serializer_error(exc))
    elif isinstance(exc, (ProtectedError, RestrictedError)):
        _rollback_open_transactions()
        return Response(
            {"detail": _("This record is still referenced by other records and cannot be deleted."),
             "code": "protected"},
            status=status.HTTP_409_CONFLICT,
        )
    return drf_exception_handler(exc, context)
