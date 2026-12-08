# apps/products/urls.py

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .translation_views import (
    BrandTranslationDetailView,
    BrandTranslationListView,
    CategoryTranslationDetailView,
    CategoryTranslationListView,
    ProductTranslationDetailView,
    ProductTranslationListView,
)
from .views import AttributeValueViewSet, AttributeViewSet, BrandViewSet, BulkProductUploadView, CategoryViewSet, ProductComparisonView, ProductExportView, ProductImageViewSet, ProductLabelsView, ProductQRCodeView, ProductVariantViewSet, ProductViewSet, RecentlyViewedViewSet, TagViewSet, WishlistViewSet

router = DefaultRouter()
router.register('categories', CategoryViewSet)
router.register('brands', BrandViewSet)
router.register('products', ProductViewSet)
router.register('attributes', AttributeViewSet)
router.register('attribute-values', AttributeValueViewSet)
router.register('tags', TagViewSet)
router.register('product-images', ProductImageViewSet, basename='product-image')
router.register('product-variants', ProductVariantViewSet, basename='product-variant')
router.register('wishlist', WishlistViewSet, basename='wishlist')

router.register('recently-viewed', RecentlyViewedViewSet, basename='recently-viewed')


urlpatterns = [
    # Translation management (see apps/localization/translation_api.py).
    path('products/<int:pk>/translations/', ProductTranslationListView.as_view(), name='product-translations'),
    path('products/<int:pk>/translations/<str:language>/', ProductTranslationDetailView.as_view(), name='product-translation'),
    path('categories/<int:pk>/translations/', CategoryTranslationListView.as_view(), name='category-translations'),
    path('categories/<int:pk>/translations/<str:language>/', CategoryTranslationDetailView.as_view(), name='category-translation'),
    path('brands/<int:pk>/translations/', BrandTranslationListView.as_view(), name='brand-translations'),
    path('brands/<int:pk>/translations/<str:language>/', BrandTranslationDetailView.as_view(), name='brand-translation'),
    path('', include(router.urls)),
    
    
    path('bulk-upload/', BulkProductUploadView.as_view(), name='bulk-upload'),
    
    path('export/', ProductExportView.as_view(), name='product-export'),
    
    path('compare/', ProductComparisonView.as_view(), name='product-compare'),
    
    path('products/<int:product_id>/qr-code/', ProductQRCodeView.as_view(), name='product-qr-code'),
    
    path('labels/', ProductLabelsView.as_view(), name='product-labels'),


]


