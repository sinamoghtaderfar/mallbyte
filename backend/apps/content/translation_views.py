"""Translation management for CMS content.

Mirrors the CMS editorial workflow for source records:

- writing or deleting translated text requires manage_content (like editing);
- publishing or unpublishing requires publish_content (like publish/archive),
  so a publisher can publish a draft prepared by an editor;
- changing text that is or becomes public requires both, exactly like editing
  a published page;
- draft viewers (view_content_drafts) may read translations only.
"""

from django.utils.translation import gettext as _
from rest_framework.exceptions import PermissionDenied

from apps.localization.translation_api import TranslationPolicy, touches_public_content, translation_views

from .models import Announcement, Banner, ContentPage, FAQCategory, FAQItem, NavigationItem
from .permissions import EDIT, PUBLISH, VIEW, content_has
from .translation_models import (
    AnnouncementTranslation,
    BannerTranslation,
    ContentPageTranslation,
    FAQCategoryTranslation,
    FAQItemTranslation,
    NavigationItemTranslation,
)
from .validators import validate_plain_text


class CMSTranslationPolicy(TranslationPolicy):
    source_model = None

    def source_queryset(self, request):
        return self.source_model.objects.all()

    def check_view(self, request, source):
        user = request.user
        if not any(content_has(user, codename) for codename in (VIEW, EDIT, PUBLISH)):
            raise PermissionDenied(_("Your account does not have the required CMS permission."))

    def check_change(self, request, source, before, after, text_changed):
        user = request.user
        if text_changed and not content_has(user, EDIT):
            raise PermissionDenied(_("Your account does not have the required CMS permission."))
        if touches_public_content(before, after) and not content_has(user, PUBLISH):
            raise PermissionDenied(_("Publishing or changing a published translation requires publish permission."))


def cms_policy(model, translation_model):
    return type(
        f"{model.__name__}TranslationPolicy",
        (CMSTranslationPolicy,),
        {
            "source_model": model,
            "translation_model": translation_model,
            "audit_object_type": f"cms.{model._meta.model_name}.translation",
        },
    )


PLAIN_TEXT = validate_plain_text

ContentPageTranslationListView, ContentPageTranslationDetailView = translation_views(
    cms_policy(ContentPage, ContentPageTranslation), name="ContentPage", tag="content",
    field_validators={"content": PLAIN_TEXT, "excerpt": PLAIN_TEXT},
)
BannerTranslationListView, BannerTranslationDetailView = translation_views(
    cms_policy(Banner, BannerTranslation), name="Banner", tag="content",
)
FAQCategoryTranslationListView, FAQCategoryTranslationDetailView = translation_views(
    cms_policy(FAQCategory, FAQCategoryTranslation), name="FAQCategory", tag="content",
)
FAQItemTranslationListView, FAQItemTranslationDetailView = translation_views(
    cms_policy(FAQItem, FAQItemTranslation), name="FAQItem", tag="content",
    field_validators={"answer": PLAIN_TEXT},
)
AnnouncementTranslationListView, AnnouncementTranslationDetailView = translation_views(
    cms_policy(Announcement, AnnouncementTranslation), name="Announcement", tag="content",
    field_validators={"message": PLAIN_TEXT},
)
NavigationItemTranslationListView, NavigationItemTranslationDetailView = translation_views(
    cms_policy(NavigationItem, NavigationItemTranslation), name="NavigationItem", tag="content",
)
