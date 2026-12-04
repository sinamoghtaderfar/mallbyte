from django.db import models
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from .policy import PublicImageField
from .services import variants


class VariantSerializer(serializers.Serializer):
    url = serializers.CharField()
    width = serializers.IntegerField()
    height = serializers.IntegerField()


@extend_schema_field(VariantSerializer(many=True))
class VariantField(serializers.Field):
    def __init__(self, image_field):
        self.image_field = image_field
        super().__init__(source="*", read_only=True)

    def to_representation(self, obj):
        return variants(obj, self.image_field)


class PublicImageSerializer(serializers.ModelSerializer):
    serializer_field_mapping = {
        **serializers.ModelSerializer.serializer_field_mapping,
        models.ImageField: PublicImageField,
    }
