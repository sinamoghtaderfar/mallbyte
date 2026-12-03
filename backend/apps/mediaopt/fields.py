from django.db import models


class MediaManifestField(models.JSONField):
    """Only the locked worker publication may replace an existing manifest.

    Saving a stale catalog instance after editing its title, for example,
    must preserve variants published since the instance was loaded.
    """

    def pre_save(self, model_instance, add):
        if not add:
            return models.F(self.attname)
        return super().pre_save(model_instance, add)
