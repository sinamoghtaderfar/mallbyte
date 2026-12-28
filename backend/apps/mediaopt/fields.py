from django.db import models
from django.db.models.fields.files import ImageFieldFile

from .policy import _PublicUpload, validate_upload


class MediaManifestField(models.JSONField):
    """Only the locked worker publication may replace an existing manifest.

    Saving a stale catalog instance after editing its title, for example,
    must preserve variants published since the instance was loaded.
    """

    def pre_save(self, model_instance, add):
        if not add:
            return models.F(self.attname)
        return super().pre_save(model_instance, add)


class _PublicImageFile(ImageFieldFile):
    def save(self, name, content, save=True):
        if not isinstance(content, _PublicUpload):
            content = validate_upload(content, name)
        super().save(content.name, content, save=save)


def public_image_field(**kwargs):
    """Use the same Django column and path, including for historical values.

    Bind validation to writes of actual files, including FieldFile.save()
    and bulk inserts, independently of optimization signals.
    """
    field = models.ImageField(**kwargs)
    field.attr_class = _PublicImageFile
    return field
