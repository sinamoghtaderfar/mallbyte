"""Per-language versions of catalog text. See apps/localization/models.py."""

from django.contrib.postgres.search import SearchVector, SearchVectorField
from django.db import models

from apps.localization.models import ContentTranslation, translation_constraints, translation_indexes
from apps.localization.search import SearchFold


class ProductTranslation(ContentTranslation):
    SOURCE_FIELD = "product"
    TRANSLATED_FIELDS = ("name", "short_description", "description", "meta_title", "meta_description")
    REQUIRED_FIELDS = ("name", "description")

    product = models.ForeignKey("products.Product", on_delete=models.CASCADE, related_name="translations")
    name = models.CharField(max_length=255, blank=True)
    short_description = models.TextField(max_length=500, blank=True)
    description = models.TextField(blank=True)
    meta_title = models.CharField(max_length=200, blank=True)
    meta_description = models.TextField(max_length=500, blank=True)
    name_folded = models.GeneratedField(
        expression=SearchFold("name"), output_field=models.TextField(), db_persist=True,
    )
    search_vector = models.GeneratedField(
        expression=SearchVector(SearchFold("name"), weight="A", config="simple"),
        output_field=SearchVectorField(), db_persist=True,
    )
    # Folded search copy of the description (see Product.description_folded).
    description_folded = models.GeneratedField(
        expression=SearchFold("description"), output_field=models.TextField(), db_persist=True,
    )

    class Meta:
        verbose_name = "Product Translation"
        verbose_name_plural = "Product Translations"
        constraints = translation_constraints("product", "products_producttranslation")
        indexes = translation_indexes("product", "prod_tr")


class CategoryTranslation(ContentTranslation):
    SOURCE_FIELD = "category"
    TRANSLATED_FIELDS = ("name", "description")
    REQUIRED_FIELDS = ("name",)

    category = models.ForeignKey("products.Category", on_delete=models.CASCADE, related_name="translations")
    name = models.CharField(max_length=100, blank=True)
    description = models.TextField(blank=True)

    class Meta:
        verbose_name = "Category Translation"
        verbose_name_plural = "Category Translations"
        constraints = translation_constraints("category", "products_categorytranslation")
        indexes = translation_indexes("category", "cat_tr")


class BrandTranslation(ContentTranslation):
    SOURCE_FIELD = "brand"
    TRANSLATED_FIELDS = ("name", "description")
    # Brand names usually stay as they are; a transliteration is optional.
    OPTIONAL_FIELDS = ("name",)

    brand = models.ForeignKey("products.Brand", on_delete=models.CASCADE, related_name="translations")
    name = models.CharField(max_length=100, blank=True)
    description = models.TextField(blank=True)

    class Meta:
        verbose_name = "Brand Translation"
        verbose_name_plural = "Brand Translations"
        constraints = translation_constraints("brand", "products_brandtranslation")
        indexes = translation_indexes("brand", "brand_tr")
