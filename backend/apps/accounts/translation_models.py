"""Per-language versions of seller store text. See apps/localization/models.py."""

from django.db import models

from apps.localization.models import ContentTranslation, translation_constraints, translation_indexes


class SellerTranslation(ContentTranslation):
    """Store description in another language. The store name is a name and stays as it is."""

    SOURCE_FIELD = "seller"
    TRANSLATED_FIELDS = ("description",)
    REQUIRED_FIELDS = ("description",)

    seller = models.ForeignKey("accounts.Seller", on_delete=models.CASCADE, related_name="translations")
    description = models.TextField(max_length=500, blank=True)

    class Meta:
        verbose_name = "Seller Store Translation"
        verbose_name_plural = "Seller Store Translations"
        constraints = translation_constraints("seller", "accounts_sellertranslation")
        indexes = translation_indexes("seller", "seller_tr")
