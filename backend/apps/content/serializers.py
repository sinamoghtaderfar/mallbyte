"""Typed CMS contracts. All HTML-like text is untrusted and remains plain text."""
from django.utils.translation import gettext as _
from rest_framework import serializers
from rest_framework.validators import UniqueValidator

from apps.content.models import (
    Announcement,
    Banner,
    ContentPage,
    FAQCategory,
    FAQItem,
    NavigationItem,
    NavigationMenu,
)
from apps.content.validators import (
    reject_direct_publication,
    validate_image_upload,
    validate_link,
    validate_plain_text,
    validate_publication_window,
)
from apps.content.visibility import can_view_unpublished, visible_nav_items
from apps.localization.content import active_language
from apps.localization.serializers import LocalizedContentMixin
from apps.mediaopt.serializers import PublicImageSerializer, VariantField


class PublicationSerializerMixin:
    def validate(self, attrs):
        reject_direct_publication(self.initial_data)
        validate_publication_window(attrs, self.instance)
        return attrs


class OriginalLanguageMixin:
    """New CMS records record the language they were written in (the request language by default)."""

    def validate_original_language(self, value):
        instance = getattr(self, "instance", None)
        if value and instance is not None and instance.translations.filter(language=value).exists():
            raise serializers.ValidationError(
                _("A translation already exists for this language. Remove it before making it the original language."),
                code="translation_exists",
            )
        return value

    def create(self, validated_data):
        if not validated_data.get("original_language"):
            validated_data["original_language"] = active_language()
        return super().create(validated_data)


class ContentPageSerializer(LocalizedContentMixin, OriginalLanguageMixin, PublicationSerializerMixin, serializers.ModelSerializer):
    localized_fields = {
        "title": "title", "excerpt": "excerpt", "content": "content",
        "meta_title": "meta_title", "meta_description": "meta_description", "meta_keywords": "meta_keywords",
    }
    created_by_display = serializers.CharField(source="created_by.full_name", read_only=True)
    updated_by_display = serializers.CharField(source="updated_by.full_name", read_only=True)
    is_visible = serializers.SerializerMethodField()
    slug = serializers.SlugField(required=False, allow_blank=True, max_length=255, validators=[UniqueValidator(queryset=ContentPage.objects.all())])

    class Meta:
        model = ContentPage
        fields = [
            "id", "title", "slug", "page_type", "excerpt", "content",
            "status", "published_at", "starts_at", "ends_at", "is_visible",
            "is_featured", "order", "meta_title", "meta_description",
            "meta_keywords", "created_by", "created_by_display", "updated_by",
            "updated_by_display", "created_at", "updated_at",
            "original_language", "content_language",
        ]
        read_only_fields = [
            "id", "status", "published_at", "created_by", "created_by_display",
            "updated_by", "updated_by_display", "created_at", "updated_at",
        ]

    def get_is_visible(self, obj):
        return obj.is_visible_now()

    def validate_content(self, value):
        return validate_plain_text(value)

    def validate_excerpt(self, value):
        return validate_plain_text(value)


class BannerSerializer(LocalizedContentMixin, OriginalLanguageMixin, PublicationSerializerMixin, PublicImageSerializer):
    localized_fields = {"title": "title", "subtitle": "subtitle", "cta_text": "cta_text"}
    is_visible = serializers.SerializerMethodField()

    image_variants = VariantField("image")
    mobile_image_variants = VariantField("mobile_image")

    class Meta:
        model = Banner
        fields = ['image_variants', 'mobile_image_variants',
            "id", "title", "subtitle", "image", "mobile_image", "placement",
            "cta_text", "link_url", "background_color", "text_color", "order", "category", "product",
            "is_clickable", "status", "published_at", "starts_at", "ends_at",
            "is_visible", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "status", "published_at", "created_at", "updated_at"]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        placement = attrs.get("placement", getattr(self.instance, "placement", Banner.PlacementChoices.HOME_HERO))
        category = attrs.get("category", getattr(self.instance, "category_id", None))
        product = attrs.get("product", getattr(self.instance, "product_id", None))
        if category and placement not in {Banner.PlacementChoices.CATEGORY_TOP, Banner.PlacementChoices.PRODUCT_DETAIL}:
            raise serializers.ValidationError({"category": _("Choose a category or product detail placement.")})
        if product and (category or placement != Banner.PlacementChoices.PRODUCT_DETAIL):
            raise serializers.ValidationError({"product": _("A product target requires product detail placement and no category target.")})
        return attrs

    def get_is_visible(self, obj):
        return obj.is_visible_now()

    def validate_link_url(self, value):
        return validate_link(value)

    def validate_subtitle(self, value):
        return validate_plain_text(value)

    def validate_image(self, value):
        return validate_image_upload(value)

    def validate_mobile_image(self, value):
        return validate_image_upload(value)


class FAQItemSerializer(LocalizedContentMixin, OriginalLanguageMixin, serializers.ModelSerializer):
    localized_fields = {"question": "question", "answer": "answer", "category_name": "category.name"}
    category_name = serializers.CharField(source="category.name", read_only=True)

    class Meta:
        model = FAQItem
        fields = [
            "id", "category", "category_name", "question", "answer",
            "is_active", "is_featured", "order", "created_at", "updated_at",
            "original_language", "content_language",
        ]
        read_only_fields = ["id", "category_name", "created_at", "updated_at"]

    def validate_answer(self, value):
        return validate_plain_text(value)


class FAQCategorySerializer(LocalizedContentMixin, OriginalLanguageMixin, serializers.ModelSerializer):
    localized_fields = {"name": "name", "description": "description"}
    items = serializers.SerializerMethodField()

    class Meta:
        model = FAQCategory
        fields = [
            "id", "name", "slug", "description", "is_active", "order",
            "items", "created_at", "updated_at", "original_language", "content_language",
        ]
        read_only_fields = ["id", "slug", "items", "created_at", "updated_at"]

    def get_items(self, obj):
        request = self.context.get("request")
        items = getattr(obj, "_cms_items", None)
        if items is None:
            items = obj.items.select_related("category").all()
        if "cms_draft_viewer" not in self.context:
            self.context["cms_draft_viewer"] = bool(request and can_view_unpublished(request.user))
        if not self.context["cms_draft_viewer"]:
            items = [item for item in items if item.is_active]
        return FAQItemSerializer(items, many=True, context=self.context).data


class AnnouncementSerializer(LocalizedContentMixin, OriginalLanguageMixin, PublicationSerializerMixin, serializers.ModelSerializer):
    localized_fields = {"title": "title", "message": "message", "link_text": "link_text"}
    is_visible = serializers.SerializerMethodField()

    class Meta:
        model = Announcement
        fields = [
            "id", "title", "message", "level", "placement", "link_text",
            "link_url", "is_dismissible", "order", "status", "published_at",
            "starts_at", "ends_at", "is_visible", "created_at", "updated_at",
            "original_language", "content_language",
        ]
        read_only_fields = [
            "id", "status", "published_at", "created_at", "updated_at",
        ]

    def get_is_visible(self, obj):
        return obj.is_visible_now()

    def validate_message(self, value):
        return validate_plain_text(value)

    def validate_link_url(self, value):
        return validate_link(value)


class NavigationItemSerializer(LocalizedContentMixin, OriginalLanguageMixin, serializers.ModelSerializer):
    localized_fields = {"label": "label", "page_title": "page.title"}
    url = serializers.CharField(source="resolved_url", read_only=True)
    page_slug = serializers.CharField(source="page.slug", read_only=True, allow_null=True)
    page_title = serializers.CharField(source="page.title", read_only=True, allow_null=True)
    children = serializers.SerializerMethodField()

    class Meta:
        model = NavigationItem
        fields = [
            "id", "menu", "parent", "label", "url", "link_url", "page",
            "page_slug", "page_title", "icon", "is_active", "requires_auth",
            "open_in_new_tab", "order", "children", "created_at", "updated_at",
            "original_language", "content_language",
        ]
        read_only_fields = [
            "id", "url", "page_slug", "page_title", "children", "created_at", "updated_at",
        ]

    def validate_link_url(self, value):
        return validate_link(value)

    def validate(self, attrs):
        menu = attrs.get("menu", getattr(self.instance, "menu", None))
        parent = attrs.get("parent", getattr(self.instance, "parent", None))
        if parent:
            if self.instance and self.instance.children.exists():
                raise serializers.ValidationError({"parent": _("Move or remove child items before nesting a parent item.")})
            if parent.parent_id is not None:
                raise serializers.ValidationError({
                    "parent": _("Navigation supports only two levels.")
                })
            if menu and parent.menu_id != menu.pk:
                raise serializers.ValidationError({
                    "parent": _("Parent item must belong to the same menu.")
                })
            cursor, seen = parent, set()
            while cursor and cursor.pk not in seen:
                if self.instance and cursor.pk == self.instance.pk:
                    raise serializers.ValidationError({"parent": _("Navigation hierarchy cycle.")})
                seen.add(cursor.pk)
                cursor = cursor.parent
        if self.instance and menu and menu.pk != self.instance.menu_id:
            if self.instance.children.exclude(menu_id=menu.pk).exists():
                raise serializers.ValidationError({
                    "menu": _("Move or remove child items before moving a parent.")
                })
        return attrs

    def get_children(self, obj):
        # The contract supports two levels; prefetched children are leaf nodes.
        if self.context.get("navigation_leaf"):
            return []
        children_map = self.context.get("navigation_children")
        children = children_map.get(obj.pk, []) if children_map is not None else getattr(obj, "_cms_visible_children", None)
        if children is None:
            request = self.context.get("request")
            from django.contrib.auth.models import AnonymousUser
            children = visible_nav_items(
                obj.children.select_related("page", "menu", "parent"), request.user if request else AnonymousUser(),
            ).order_by("order", "label", "pk")
        return NavigationItemSerializer(
            children, many=True, context={**self.context, "navigation_leaf": True},
        ).data


class NavigationMenuSerializer(serializers.ModelSerializer):
    items = serializers.SerializerMethodField()

    class Meta:
        model = NavigationMenu
        fields = [
            "id", "name", "slug", "placement", "is_active", "order",
            "items", "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "slug", "items", "created_at", "updated_at",
        ]

    def get_items(self, obj):
        items = getattr(obj, "_cms_visible_items", None)
        if items is None:
            request = self.context.get("request")
            from django.contrib.auth.models import AnonymousUser
            items = visible_nav_items(
                obj.items.select_related("page", "menu", "parent"), request.user if request else AnonymousUser(),
            ).order_by("order", "label", "pk")
        children = {}
        for item in items:
            children.setdefault(item.parent_id, []).append(item)
        return NavigationItemSerializer(
            children.get(None, []), many=True, context={**self.context, "navigation_children": children},
        ).data
