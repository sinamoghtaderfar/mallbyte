"""Serializer helpers for translated content."""

from __future__ import annotations

from django.utils.translation import gettext_lazy as _
from rest_framework import serializers

from .content import content_language, localized_value
from .languages import SUPPORTED_LANGUAGES
from .models import TranslationStatus

# ``?content=source`` returns a record's own text without translations. Management
# screens use it so an editor never saves a translation over the original.
CONTENT_PARAMETER = "content"


def wants_source_content(context) -> bool:
    if context.get("source_content"):
        return True
    request = context.get("request")
    params = getattr(request, "query_params", None)
    return params is not None and params.get(CONTENT_PARAMETER) == "source"


class LocalizedContentMixin(serializers.Serializer):
    """Serves translatable fields in the request language for public reads.

    ``localized_fields`` maps an output key to a field of the record
    (``"name"``) or of a related record (``"category.name"``). Add
    ``"content_language"`` to ``Meta.fields`` to expose the language of the
    returned text.
    """

    localized_fields: dict[str, str] = {}

    content_language = serializers.SerializerMethodField(
        help_text="Language of the returned text (en, fa, de, tr), or null when it was never recorded.",
    )

    def localization_enabled(self) -> bool:
        return not wants_source_content(self.context)

    def get_content_language(self, obj) -> str | None:
        if not self.localization_enabled():
            return getattr(obj, "original_language", "") or None
        return content_language(obj)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not self.localization_enabled():
            return data
        for key, path in self.localized_fields.items():
            if key not in data:
                continue
            relation, _separator, field = path.rpartition(".")
            target = instance
            for part in relation.split(".") if relation else ():
                target = getattr(target, part, None)
                if target is None:
                    break
            if target is not None:
                data[key] = localized_value(target, field)
        return data


class LanguageStateSerializer(serializers.Serializer):
    language = serializers.ChoiceField(choices=SUPPORTED_LANGUAGES)
    state = serializers.ChoiceField(
        choices=["original", TranslationStatus.PUBLISHED, TranslationStatus.DRAFT, "missing"],
        help_text="original: the record's own text; published or draft: a translation; missing: none yet.",
    )
    updated_at = serializers.DateTimeField(allow_null=True)


def build_translation_serializer(translation_model, field_validators=None):
    """ModelSerializer for one translation table. Drafts may be partial; published rows may not.

    ``field_validators`` applies the source record's own field validators (for example
    plain-text checks on CMS bodies) to the translated fields.
    """
    translated = tuple(translation_model.TRANSLATED_FIELDS)
    required = tuple(translation_model.REQUIRED_FIELDS)
    optional = tuple(translation_model.OPTIONAL_FIELDS)

    class Meta:
        model = translation_model
        fields = ("language", "status", "published_at", "created_at", "updated_at", *translated)
        read_only_fields = ("language", "published_at", "created_at", "updated_at")

    def validate(self, attrs):
        status = attrs.get("status", getattr(self.instance, "status", TranslationStatus.DRAFT))
        if status != TranslationStatus.PUBLISHED:
            return attrs
        source = self.context.get("source")
        missing = {}
        for field in translated:
            value = attrs[field] if field in attrs else getattr(self.instance, field, "")
            if (value or "").strip():
                continue
            source_value = getattr(source, field, "") if source is not None else ""
            if field in required or (field not in optional and (source_value or "").strip()):
                missing[field] = _("Translate this field before publishing.")
        if missing:
            raise serializers.ValidationError(missing, code="translation_incomplete")
        return attrs

    attributes = {
        "Meta": Meta,
        "validate": validate,
        "__module__": translation_model.__module__,
        "__doc__": f"One language version of a {translation_model.SOURCE_FIELD}.",
    }
    for field, validator in (field_validators or {}).items():
        assert field in translated, field
        attributes[f"validate_{field}"] = staticmethod(validator)
    return type(f"{translation_model.__name__}Serializer", (serializers.ModelSerializer,), attributes)


def build_overview_serializer(translation_serializer, name: str):
    return type(
        f"{name}OverviewSerializer",
        (serializers.Serializer,),
        {
            "original_language": serializers.CharField(allow_null=True, help_text="Language of the record's own text."),
            "languages": LanguageStateSerializer(many=True),
            "translations": translation_serializer(many=True),
            "__module__": translation_serializer.__module__,
        },
    )
