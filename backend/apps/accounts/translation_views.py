"""Translation management for a seller's own store description.

Same rules as editing the store text itself: verified sellers only, their own
store only, and closed stores cannot change it.
"""

from django.http import Http404
from django.utils.translation import gettext as _
from rest_framework.exceptions import PermissionDenied

from apps.localization.translation_api import TranslationPolicy, translation_views

from .commercial_access import require_commercial_access
from .models import Seller
from .translation_models import SellerTranslation


class SellerTranslationPolicy(TranslationPolicy):
    translation_model = SellerTranslation
    audit_object_type = "accounts.seller.translation"

    def source_queryset(self, request):
        return Seller.objects.filter(user=request.user)

    def get_source(self, request, pk, *, lock=False):
        seller = getattr(request.user, "seller", None)
        if seller is None:
            raise Http404
        if not seller.is_verified:
            raise PermissionDenied(_("Only verified sellers can manage store translations."))
        queryset = self.source_queryset(request)
        if lock:
            queryset = queryset.select_for_update(of=("self",))
        return queryset.get(pk=seller.pk)

    def check_change(self, request, source, before, after, text_changed):
        require_commercial_access(request.user.pk)


SellerTranslationListView, SellerTranslationDetailView = translation_views(
    SellerTranslationPolicy, name="SellerStore", tag="auth", with_pk=False,
)
