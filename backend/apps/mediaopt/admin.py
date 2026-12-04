from django.contrib import admin

from .models import ImageJob


@admin.register(ImageJob)
class ImageJobAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "owner",
        "field",
        "state",
        "attempts",
        "width",
        "height",
        "source_bytes",
        "duration_ms",
        "error",
        "updated_at",
    )
    list_filter = ("state", "owner", "version")
    exclude = ("source", "variants")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
