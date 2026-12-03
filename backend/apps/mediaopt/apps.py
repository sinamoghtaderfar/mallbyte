from django.apps import AppConfig
from django.conf import settings
from django.db import transaction
from django.db.models.signals import post_save, pre_save


class MediaOptConfig(AppConfig):
    name = "apps.mediaopt"

    def ready(self):
        from .policy import PROFILES
        from .services import register
        from .tasks import optimize_image

        def mark(sender, instance, raw=False, **kwargs):
            if raw or not settings.MEDIA_OPTIMIZATION_ENABLED:
                return
            instance._public_uploads = [
                f
                for m, f in PROFILES
                if m == sender._meta.label_lower
                and getattr(instance, f)
                and not getattr(instance, f)._committed
            ]

        def enqueue(sender, instance, raw=False, **kwargs):
            if raw or not settings.MEDIA_OPTIMIZATION_ENABLED:
                return
            for field in getattr(instance, "_public_uploads", ()):
                job = register(instance, field)
                if job and job.state == "pending":
                    transaction.on_commit(
                        lambda pk=str(job.pk): optimize_image.apply_async(args=[pk], retry=False),
                        robust=True,
                    )

        for label in {m for m, _ in PROFILES}:
            model = self.apps.get_model(label)
            pre_save.connect(mark, sender=model, weak=False, dispatch_uid="public_media_mark")
            post_save.connect(
                enqueue, sender=model, weak=False, dispatch_uid="public_media_enqueue"
            )
