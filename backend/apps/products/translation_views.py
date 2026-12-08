"""Translation management for products, categories and brands.

Products follow the existing seller edit rules: only the owning verified seller
(or a product admin) manages translations, closed stores cannot change them,
and any seller change that touches published text sends the product back to
moderation exactly like an edit of the original text, an image or a variant.
Drafts are private and never require moderation.
"""

from django.utils.translation import gettext as _
from rest_framework.exceptions import PermissionDenied

from apps.accounts.commercial_access import require_commercial_access
from apps.localization.translation_api import TranslationPolicy, touches_public_content, translation_views
from apps.rbac.permissions import CanManageCategories, IsProductAdmin, user_has_active_role

from .models import Brand, Category, Product
from .services import requeue_product_for_review
from .translation_models import BrandTranslation, CategoryTranslation, ProductTranslation


def is_product_admin(user) -> bool:
    return bool(user.is_authenticated and (user.is_superuser or user_has_active_role(user, "product_admin")))


class ProductTranslationPolicy(TranslationPolicy):
    translation_model = ProductTranslation
    audit_object_type = "products.product.translation"

    def source_queryset(self, request):
        user = request.user
        if is_product_admin(user):
            return Product.objects.all()
        seller = getattr(user, "seller", None)
        if seller is not None and seller.is_verified:
            # Other sellers' products stay invisible (404), as in the product endpoints.
            return Product.objects.filter(seller=user)
        return Product.objects.none()

    def check_change(self, request, source, before, after, text_changed):
        if not is_product_admin(request.user):
            require_commercial_access(request.user.pk)

    def after_change(self, request, source, row, action, before, after):
        if not is_product_admin(request.user) and touches_public_content(before, after):
            requeue_product_for_review(source)


class CategoryTranslationPolicy(TranslationPolicy):
    translation_model = CategoryTranslation
    audit_object_type = "products.category.translation"

    def source_queryset(self, request):
        if not CanManageCategories().has_permission(request, None):
            raise PermissionDenied(_("You do not have permission to manage categories."))
        return Category.objects.all()


class BrandTranslationPolicy(TranslationPolicy):
    translation_model = BrandTranslation
    audit_object_type = "products.brand.translation"

    def source_queryset(self, request):
        if not IsProductAdmin().has_permission(request, None):
            raise PermissionDenied(_("You do not have permission to manage brands."))
        return Brand.objects.all()


ProductTranslationListView, ProductTranslationDetailView = translation_views(
    ProductTranslationPolicy, name="Product", tag="products",
)
CategoryTranslationListView, CategoryTranslationDetailView = translation_views(
    CategoryTranslationPolicy, name="Category", tag="products",
)
BrandTranslationListView, BrandTranslationDetailView = translation_views(
    BrandTranslationPolicy, name="Brand", tag="products",
)
