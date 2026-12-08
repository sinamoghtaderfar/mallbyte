"""Per-language versions of CMS text. See apps/localization/models.py."""

from django.db import models

from apps.localization.models import ContentTranslation, translation_constraints, translation_indexes


class ContentPageTranslation(ContentTranslation):
    SOURCE_FIELD = "page"
    TRANSLATED_FIELDS = ("title", "excerpt", "content", "meta_title", "meta_description", "meta_keywords")
    REQUIRED_FIELDS = ("title", "content")
    OPTIONAL_FIELDS = ("meta_keywords",)

    page = models.ForeignKey("content.ContentPage", on_delete=models.CASCADE, related_name="translations")
    title = models.CharField(max_length=255, blank=True)
    excerpt = models.TextField(blank=True)
    content = models.TextField(blank=True)
    meta_title = models.CharField(max_length=255, blank=True)
    meta_description = models.TextField(max_length=500, blank=True)
    meta_keywords = models.CharField(max_length=500, blank=True)

    class Meta:
        verbose_name = "Content Page Translation"
        verbose_name_plural = "Content Page Translations"
        constraints = translation_constraints("page", "content_contentpagetranslation")
        indexes = translation_indexes("page", "page_tr")


class BannerTranslation(ContentTranslation):
    SOURCE_FIELD = "banner"
    TRANSLATED_FIELDS = ("title", "subtitle", "cta_text")
    REQUIRED_FIELDS = ("title",)

    banner = models.ForeignKey("content.Banner", on_delete=models.CASCADE, related_name="translations")
    title = models.CharField(max_length=255, blank=True)
    subtitle = models.TextField(blank=True)
    cta_text = models.CharField(max_length=100, blank=True)

    class Meta:
        verbose_name = "Banner Translation"
        verbose_name_plural = "Banner Translations"
        constraints = translation_constraints("banner", "content_bannertranslation")
        indexes = translation_indexes("banner", "banner_tr")


class FAQCategoryTranslation(ContentTranslation):
    SOURCE_FIELD = "category"
    TRANSLATED_FIELDS = ("name", "description")
    REQUIRED_FIELDS = ("name",)

    category = models.ForeignKey("content.FAQCategory", on_delete=models.CASCADE, related_name="translations")
    name = models.CharField(max_length=120, blank=True)
    description = models.TextField(blank=True)

    class Meta:
        verbose_name = "FAQ Category Translation"
        verbose_name_plural = "FAQ Category Translations"
        constraints = translation_constraints("category", "content_faqcategorytranslation")
        indexes = translation_indexes("category", "faqcat_tr")


class FAQItemTranslation(ContentTranslation):
    SOURCE_FIELD = "item"
    TRANSLATED_FIELDS = ("question", "answer")
    REQUIRED_FIELDS = ("question", "answer")

    item = models.ForeignKey("content.FAQItem", on_delete=models.CASCADE, related_name="translations")
    question = models.CharField(max_length=255, blank=True)
    answer = models.TextField(blank=True)

    class Meta:
        verbose_name = "FAQ Item Translation"
        verbose_name_plural = "FAQ Item Translations"
        constraints = translation_constraints("item", "content_faqitemtranslation")
        indexes = translation_indexes("item", "faqitem_tr")


class AnnouncementTranslation(ContentTranslation):
    SOURCE_FIELD = "announcement"
    TRANSLATED_FIELDS = ("title", "message", "link_text")
    REQUIRED_FIELDS = ("title", "message")

    announcement = models.ForeignKey("content.Announcement", on_delete=models.CASCADE, related_name="translations")
    title = models.CharField(max_length=255, blank=True)
    message = models.TextField(blank=True)
    link_text = models.CharField(max_length=100, blank=True)

    class Meta:
        verbose_name = "Announcement Translation"
        verbose_name_plural = "Announcement Translations"
        constraints = translation_constraints("announcement", "content_announcementtranslation")
        indexes = translation_indexes("announcement", "announce_tr")


class NavigationItemTranslation(ContentTranslation):
    SOURCE_FIELD = "item"
    TRANSLATED_FIELDS = ("label",)
    REQUIRED_FIELDS = ("label",)

    item = models.ForeignKey("content.NavigationItem", on_delete=models.CASCADE, related_name="translations")
    label = models.CharField(max_length=120, blank=True)

    class Meta:
        verbose_name = "Navigation Item Translation"
        verbose_name_plural = "Navigation Item Translations"
        constraints = translation_constraints("item", "content_navigationitemtranslation")
        indexes = translation_indexes("item", "navitem_tr")
