from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.content import translation_views as tv
from apps.content.views import (
    AnnouncementViewSet,
    BannerViewSet,
    ContentPageViewSet,
    FAQCategoryViewSet,
    FAQItemViewSet,
    HomepageContentView,
    NavigationItemViewSet,
    NavigationMenuViewSet,
)

router = DefaultRouter()
router.register("pages", ContentPageViewSet, basename="content-page")
router.register("banners", BannerViewSet, basename="content-banner")
router.register("faq-categories", FAQCategoryViewSet, basename="faq-category")
router.register("faqs", FAQItemViewSet, basename="faq-item")
router.register("announcements", AnnouncementViewSet, basename="announcement")
router.register("navigation", NavigationMenuViewSet, basename="navigation-menu")
router.register("navigation-items", NavigationItemViewSet, basename="navigation-item")

# Translation management per CMS record (see apps/localization/translation_api.py).
TRANSLATION_ROUTES = (
    ("pages", "content-page", tv.ContentPageTranslationListView, tv.ContentPageTranslationDetailView),
    ("banners", "content-banner", tv.BannerTranslationListView, tv.BannerTranslationDetailView),
    ("faq-categories", "faq-category", tv.FAQCategoryTranslationListView, tv.FAQCategoryTranslationDetailView),
    ("faqs", "faq-item", tv.FAQItemTranslationListView, tv.FAQItemTranslationDetailView),
    ("announcements", "announcement", tv.AnnouncementTranslationListView, tv.AnnouncementTranslationDetailView),
    ("navigation-items", "navigation-item", tv.NavigationItemTranslationListView, tv.NavigationItemTranslationDetailView),
)

urlpatterns = [
    path("homepage/", HomepageContentView.as_view(), name="content-homepage"),
    *(
        route
        for prefix, name, list_view, detail_view in TRANSLATION_ROUTES
        for route in (
            path(f"{prefix}/<int:pk>/translations/", list_view.as_view(), name=f"{name}-translations"),
            path(f"{prefix}/<int:pk>/translations/<str:language>/", detail_view.as_view(), name=f"{name}-translation"),
        )
    ),
    path("", include(router.urls)),
]
