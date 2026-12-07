"""Translation management endpoints shared by every translatable record.

Each record type supplies a ``TranslationPolicy`` that maps translation changes
onto that record's existing rules: who may edit it, what publishing requires,
how moderation reacts and how the change is audited. The views never decide
any of that themselves.

Routes (``<base>`` is the record's existing detail URL):

- ``GET <base>/translations/`` per-language overview plus every translation row;
- ``GET <base>/translations/<language>/`` one row;
- ``PUT <base>/translations/<language>/`` create or update one row (omitted
  fields keep their value; ``status`` is ``draft`` or ``published``);
- ``DELETE <base>/translations/<language>/`` remove one row.
"""

from __future__ import annotations

import re

from django.db import transaction
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils.translation import gettext as _
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.observability.models import AuditLog

from .content import translation_overview
from .languages import SUPPORTED_LANGUAGES
from .models import TranslationStatus
from .serializers import build_overview_serializer, build_translation_serializer


class TranslationPolicy:
    """Rules for one record type. Subclasses override the hooks they need."""

    translation_model = None
    audit_object_type = ""

    def source_queryset(self, request):
        raise NotImplementedError

    def get_source(self, request, pk, *, lock=False):
        queryset = self.source_queryset(request)
        if lock:
            queryset = queryset.select_for_update(of=("self",))
        source = get_object_or_404(queryset, pk=pk)
        self.check_view(request, source)
        return source

    def check_view(self, request, source) -> None:
        """Raise PermissionDenied when the user may not see this record's translations."""

    def check_change(self, request, source, before: str | None, after: str | None, text_changed: bool) -> None:
        """Raise PermissionDenied when the user may not move a row from ``before`` to ``after``.

        ``None`` means the row does not exist (before creation or after deletion).
        ``text_changed`` is False for pure status changes such as publishing a draft.
        """

    def after_change(self, request, source, row, action: str, before: str | None, after: str | None) -> None:
        """Moderation side effects of a change, run inside the same transaction."""

    def audit(self, request, source, language: str, action: str, before: str | None, after: str | None) -> None:
        # The audit trail records state changes only, never translated text.
        AuditLog.objects.create(
            actor=request.user,
            action=action,
            object_type=self.audit_object_type,
            object_id=str(source.pk),
            description=f"Translation {action}: {self.audit_object_type} [{language}]",
            metadata={"language": language, "status_before": before, "status_after": after},
        )


def touches_public_content(before: str | None, after: str | None) -> bool:
    """True when a change adds, alters or removes text that is (or becomes) public."""
    return TranslationStatus.PUBLISHED in (before, after)


def _language_or_404(language: str) -> str:
    if language not in SUPPORTED_LANGUAGES:
        raise Http404
    return language


def translation_views(policy_class, *, name: str, tag: str, with_pk: bool = True, field_validators=None):
    """Builds the collection and detail views for one record type.

    With ``with_pk=False`` the routes carry no record id and the policy resolves the
    record from the request (for example a seller's own store).
    """
    policy = policy_class()
    model = policy.translation_model
    translation_serializer = build_translation_serializer(model, field_validators)
    overview_serializer = build_overview_serializer(translation_serializer, name)
    source_field = model.SOURCE_FIELD
    language_parameter = OpenApiParameter(
        "language", str, OpenApiParameter.PATH, enum=list(SUPPORTED_LANGUAGES), description="Translation language",
    )
    id_parameters = [OpenApiParameter("pk", int, OpenApiParameter.PATH, description=f"{name} id")] if with_pk else []
    # Stable operation ids: the generated client names its methods after them.
    slug = re.sub(r"(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])", "_", name).lower()

    class Base(APIView):
        permission_classes = [IsAuthenticated]
        serializer_class = translation_serializer

        def finalize_response(self, request, response, *args, **kwargs):
            response = super().finalize_response(request, response, *args, **kwargs)
            # Drafts are private to editors.
            response["Cache-Control"] = "private, no-store"
            return response

    class Collection(Base):
        @extend_schema(
            tags=[tag], parameters=id_parameters, responses=overview_serializer,
            operation_id=f"{slug}_translations_list", summary=f"List {name} translations",
            description="Original language, the state of every supported language and all translation rows.",
        )
        def get(self, request, pk=None):
            source = policy.get_source(request, pk)
            rows = list(model.objects.filter(**{source_field: source}).order_by("language"))
            return Response({
                "original_language": getattr(source, "original_language", "") or None,
                "languages": translation_overview(source, rows),
                "translations": translation_serializer(rows, many=True).data,
            })

    class Detail(Base):
        def _row(self, source, language, *, lock=False):
            queryset = model.objects.filter(**{source_field: source, "language": language})
            if lock:
                queryset = queryset.select_for_update()
            return queryset.first()

        @extend_schema(
            tags=[tag], parameters=[*id_parameters, language_parameter],
            responses=translation_serializer, summary=f"Get one {name} translation",
            operation_id=f"{slug}_translation_retrieve",
        )
        def get(self, request, language, pk=None):
            language = _language_or_404(language)
            source = policy.get_source(request, pk)
            row = self._row(source, language)
            if row is None:
                raise Http404
            return Response(translation_serializer(row).data)

        @extend_schema(
            tags=[tag], parameters=[*id_parameters, language_parameter], request=translation_serializer,
            responses={200: translation_serializer, 201: translation_serializer},
            summary=f"Create or update one {name} translation", operation_id=f"{slug}_translation_update",
        )
        def put(self, request, language, pk=None):
            language = _language_or_404(language)
            with transaction.atomic():
                source = policy.get_source(request, pk, lock=True)
                if language == (getattr(source, "original_language", "") or None):
                    raise serializers.ValidationError(
                        {"language": _("This is the original language. Edit the original text instead.")},
                        code="original_language",
                    )
                row = self._row(source, language, lock=True)
                before = row.status if row is not None else None
                serializer = translation_serializer(
                    row, data=request.data, partial=row is not None,
                    context={"request": request, "source": source},
                )
                serializer.is_valid(raise_exception=True)
                after = serializer.validated_data.get("status", before or TranslationStatus.DRAFT)
                text_changed = row is None or any(
                    field in serializer.validated_data and serializer.validated_data[field] != getattr(row, field)
                    for field in model.TRANSLATED_FIELDS
                )
                policy.check_change(request, source, before, after, text_changed)
                extra = {"updated_by": request.user}
                if row is None:
                    extra.update({source_field: source, "language": language, "created_by": request.user})
                row = serializer.save(**extra)
                if after == TranslationStatus.PUBLISHED and row.published_at is None:
                    row.mark_status(after)
                    row.save(update_fields=["status", "published_at"])
                action = AuditLog.ActionChoices.CREATE if before is None else AuditLog.ActionChoices.UPDATE
                policy.after_change(request, source, row, action, before, after)
                policy.audit(request, source, language, action, before, after)
            return Response(
                translation_serializer(row).data,
                status=status.HTTP_201_CREATED if before is None else status.HTTP_200_OK,
            )

        @extend_schema(
            tags=[tag], parameters=[*id_parameters, language_parameter], responses={204: None},
            summary=f"Delete one {name} translation", operation_id=f"{slug}_translation_destroy",
        )
        def delete(self, request, language, pk=None):
            language = _language_or_404(language)
            with transaction.atomic():
                source = policy.get_source(request, pk, lock=True)
                row = self._row(source, language, lock=True)
                if row is None:
                    raise Http404
                before = row.status
                policy.check_change(request, source, before, None, True)
                row.delete()
                policy.after_change(request, source, None, AuditLog.ActionChoices.DELETE, before, None)
                policy.audit(request, source, language, AuditLog.ActionChoices.DELETE, before, None)
            return Response(status=status.HTTP_204_NO_CONTENT)

    for view, suffix in ((Collection, "TranslationListView"), (Detail, "TranslationDetailView")):
        view.__name__ = view.__qualname__ = f"{name}{suffix}"
    return Collection, Detail
