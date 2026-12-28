import zipfile
from functools import partial

from django.contrib.postgres.search import SearchQuery, SearchRank, SearchVectorField
from django.core.paginator import Paginator
from django.db import transaction
from django.db.models import F, FilteredRelation, Prefetch, Q, Value
from django.db.models.deletion import ProtectedError
from django.db.models.expressions import CombinedExpression
from django.db.models.functions import Coalesce
from django.http import FileResponse, HttpResponse, StreamingHttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.translation import gettext as _
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, generics, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.accounts.commercial_access import require_commercial_access
from apps.common.exports import ROWS_PER_FETCH, csv_lines, safe_spreadsheet_value
from apps.common.report_deadlines import bounded_report
from apps.content.models import Banner
from apps.localization.content import active_language, published_translations_prefetch
from apps.localization.models import TranslationStatus
from apps.localization.search import fold_search_text
from apps.mediaopt.limits import ImportThrottle, too_many_images
from apps.products.services import create_product_notification, requeue_product_for_review
from apps.rbac.permissions import CanManageCategories, IsProductAdmin, IsVendor, user_has_active_role
from config.pagination import StandardPageNumberPagination

from .filters import ProductFilter
from .models import (
    Attribute,
    AttributeValue,
    Brand,
    BrandTranslation,
    Category,
    CategoryTranslation,
    Product,
    ProductAttribute,
    ProductImage,
    ProductTranslation,
    ProductVariant,
    RecentlyViewed,
    Tag,
    Wishlist,
)
from .querysets import catalog_queryset, catalog_translations_prefetch, product_images_prefetch, with_catalog_data
from .serializers import (
    AttributeSerializer,
    AttributeValueSerializer,
    BrandSerializer,
    CategorySerializer,
    ProductCreateUpdateSerializer,
    ProductDetailSerializer,
    ProductImageSerializer,
    ProductListSerializer,
    ProductVariantSerializer,
    RecentlyViewedSerializer,
    TagSerializer,
    WishlistSerializer,
    catalog_write,
)


class CatalogOrderingFilter(filters.OrderingFilter):
    """Relevance-first search unless the customer explicitly chooses a sort order."""

    def get_ordering(self, request, queryset, view):
        # Same folding as the relevance annotation, so both agree on "is there a search".
        if fold_search_text(request.query_params.get("search", "")) and not request.query_params.get("ordering"):
            return ["-_catalog_relevance", "-created_at", "-id"]
        ordering = super().get_ordering(request, queryset, view)
        return [*ordering, "-pk"] if ordering else ordering


class CatalogRecordInUse(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = _(
        "This item has order or inventory history and cannot be deleted. Deactivate it instead."
    )
    default_code = "catalog_record_in_use"


def remove_catalog_record(instance):
    try:
        instance.delete()
    except ProtectedError as exc:
        if any(isinstance(item, Banner) for item in exc.protected_objects):
            raise serializers.ValidationError({"detail": _("Clear the target from the CMS banner before deleting this item.")}) from exc
        # Orders and the stock ledger protect the product; nothing was deleted.
        raise CatalogRecordInUse() from exc


# ==================== Category Views ====================


def category_translations_prefetch():
    return (
        published_translations_prefetch(CategoryTranslation),
        published_translations_prefetch(CategoryTranslation, "parent__translations"),
    )


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.filter(is_active=True)
    serializer_class = CategorySerializer

    parser_classes = [JSONParser, MultiPartParser, FormParser]
    filter_backends = [filters.SearchFilter]
    search_fields = ["name", "slug"]

    @action(detail=False, permission_classes=[IsAuthenticated, IsProductAdmin])
    def manage(self, request):
        categories = self.filter_queryset(Category.objects.select_related("parent").order_by("order", "name", "pk"))
        page = self.paginate_queryset(categories)
        return self.get_paginated_response(self.get_serializer(page, many=True).data)

    @catalog_write
    def create(self, request, *args, **kwargs):
        return super().create(request, *args, **kwargs)

    @catalog_write
    def update(self, request, *args, **kwargs):
        return super().update(request, *args, **kwargs)

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        response["Cache-Control"] = "private, no-store"
        return response

    def perform_destroy(self, instance):
        remove_catalog_record(instance)

    def get_permissions(self):
        if self.action in ["list", "retrieve"]:
            return [AllowAny()]
        return [IsAuthenticated(), CanManageCategories()]

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.action not in ("list", "retrieve"):
            # Category management always edits the original text, never a translation.
            context["source_content"] = True
        if self.action == "manage" or self.action == "list" and self.request.query_params.get("flat") == "true":
            context["flat_categories"] = True
        elif self.action in ("list", "retrieve"):
            children = {}
            categories = Category.objects.filter(is_active=True).select_related("parent").prefetch_related(
                *category_translations_prefetch(),
            ).order_by("order", "pk")
            for category in categories:
                children.setdefault(category.parent_id, []).append(category)
            context["category_children"] = children
        return context

    def get_queryset(self):
        queryset = (Category.objects.all() if self.action not in ("list", "retrieve") else super().get_queryset()).select_related("parent")
        if self.action in ("list", "retrieve"):
            queryset = queryset.prefetch_related(*category_translations_prefetch())
        if self.action in ("update", "partial_update"):
            queryset = queryset.select_for_update(of=("self",))
        if self.action != "list" or self.request.query_params.get("flat") == "true":
            return queryset.order_by("order", "name", "pk")
        parent = self.request.query_params.get("parent")
        if parent == "null" or parent is None:
            queryset = queryset.filter(parent__isnull=True)
        elif parent:
            field = serializers.IntegerField(min_value=1, max_value=2 ** 63 - 1)
            try:
                parent_id = field.run_validation(parent)
            except serializers.ValidationError as exc:
                raise serializers.ValidationError({"parent": exc.detail}) from exc
            queryset = queryset.filter(parent_id=parent_id)
        return queryset


# ==================== Brand Views ====================


class BrandViewSet(viewsets.ModelViewSet):
    queryset = Brand.objects.filter(is_active=True)
    serializer_class = BrandSerializer

    def get_permissions(self):
        if self.action in ["list", "retrieve"]:
            return [AllowAny()]
        return [IsAuthenticated(), IsProductAdmin()]

    def get_queryset(self):
        if self.action not in ("list", "retrieve"):
            return Brand.objects.all()
        return super().get_queryset().prefetch_related(published_translations_prefetch(BrandTranslation))

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.action not in ("list", "retrieve"):
            context["source_content"] = True
        return context


# ==================== Attribute Views ====================


class AttributeViewSet(viewsets.ModelViewSet):
    """ViewSet for managing attributes"""

    queryset = Attribute.objects.all()
    serializer_class = AttributeSerializer
    permission_classes = [IsAuthenticated, IsProductAdmin]


class AttributeValueViewSet(viewsets.ModelViewSet):
    """ViewSet for managing attribute values"""

    queryset = AttributeValue.objects.all()
    serializer_class = AttributeValueSerializer
    permission_classes = [IsAuthenticated, IsProductAdmin]

    def get_queryset(self):
        queryset = super().get_queryset()
        attribute_id = self.request.query_params.get("attribute")
        if attribute_id:
            queryset = queryset.filter(attribute_id=attribute_id)
        return queryset


# ==================== Tag Views ====================


class TagViewSet(viewsets.ModelViewSet):
    queryset = Tag.objects.all()
    serializer_class = TagSerializer

    def get_permissions(self):
        if self.action in ["list"]:
            return [AllowAny()]
        return [IsAuthenticated(), IsProductAdmin()]


# ==================== Product Views ====================
class CatalogPaginator(Paginator):
    def __init__(self, *args, page_source=None, **kwargs):
        super().__init__(*args, **kwargs)
        self.page_source = self.object_list if page_source is None else page_source

    def page(self, number):
        page = super().page(number)
        # Keep visibility, filters (including in-stock EXISTS), relevance and
        # tie-breaking in the slice. Join stock only for those IDs in the
        # same SQL snapshot. The outer query retains the requested ordering.
        rows = self.page_source.filter(pk__in=page.object_list.values("pk"))
        page.object_list = with_catalog_data(rows)
        return page


class CatalogPagination(StandardPageNumberPagination):
    def paginate_queryset(self, queryset, request, view=None):
        # The ID subquery already enforces every filter. Keep the public
        # scope and identical ordering outside it without matching the whole
        # catalog a second time to hydrate twenty search results.
        source = None
        if getattr(view, "action", None) == "list" and fold_search_text(request.query_params.get("search", "")):
            source = CatalogOrderingFilter().filter_queryset(request, view.get_queryset(), view)
        self.django_paginator_class = partial(CatalogPaginator, page_source=source)
        return super().paginate_queryset(queryset, request, view)


class ProductViewSet(viewsets.ModelViewSet):
    pagination_class = CatalogPagination
    queryset = Product.objects.all()
    # ProductFilter handles ?search= across the original text and published translations.
    filter_backends = [
        DjangoFilterBackend,
        CatalogOrderingFilter,
    ]
    filterset_class = ProductFilter
    ordering_fields = ["price", "created_at", "views_count"]
    ordering = ["-created_at"]

    @transaction.atomic
    def perform_destroy(self, instance):
        require_commercial_access(instance.seller_id)
        remove_catalog_record(instance)

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.action in ("create", "update", "partial_update", "my_products"):
            # Seller workspaces edit the original text; translations have their own endpoints.
            context["source_content"] = True
        return context

    def get_serializer_class(self):
        if self.action == "list":
            return ProductListSerializer
        elif self.action in ["create", "update", "partial_update"]:
            return ProductCreateUpdateSerializer
        return ProductDetailSerializer

    def get_permissions(self):
        if self.action in ["list", "retrieve"]:
            return [AllowAny()]
        elif self.action in ["create", "update", "partial_update", "destroy"]:
            return [IsAuthenticated(), IsVendor()]
        elif self.action in ["approve", "reject", "feature"]:
            return [IsAuthenticated(), IsProductAdmin()]
        return super().get_permissions()

    def get_queryset(self):
        queryset = super().get_queryset()
        user = self.request.user
        action = getattr(self, "action", None)
        if action in ("approve", "reject", "feature") and "pk" in self.kwargs:
            owner = get_object_or_404(queryset.only("seller_id"), pk=self.kwargs["pk"])
            require_commercial_access(owner.seller_id)
            queryset = queryset.select_for_update(of=("self",))
        publicly_visible = Q(
            status=Product.StatusChoices.APPROVED,
            is_active=True,
        )

        # Storefront queries must not change when a customer is also a seller.
        if action == "list":
            queryset = queryset.filter(publicly_visible).order_by("-created_at", "-pk")
            search = fold_search_text(self.request.query_params.get("search", ""))
            if search:
                query = SearchQuery(search, search_type="websearch", config="simple")
                # Preserve the original weighted positions (name + SKU + optional
                # brand). Description-only matches still tie at zero.
                vector = CombinedExpression(
                    F("search_vector"), "||",
                    Coalesce(F("brand__search_vector"), Value(""), output_field=SearchVectorField()),
                    output_field=SearchVectorField(),
                )
                # Unique (product, language) keeps the left join one-to-one.
                # Draft translations must never affect matching or rank.
                queryset = queryset.alias(
                    ranking_text=FilteredRelation("translations", condition=Q(
                        translations__language=active_language(), translations__status=TranslationStatus.PUBLISHED,
                    )),
                ).alias(
                    _catalog_relevance=SearchRank(vector, query)
                    + Coalesce(SearchRank(F("ranking_text__search_vector"), query), Value(0.0)),
                )
            return queryset

        if action in ("related", "add_view", "featured"):
            return queryset.filter(publicly_visible)

        if action == "retrieve":
            queryset = queryset.select_related("brand", "category").prefetch_related(*catalog_translations_prefetch())
            # Sellers need to inspect their own drafts, but not other sellers'
            # unpublished products. Product admins can moderate all statuses.
            if user.is_authenticated:
                if user.is_superuser or user_has_active_role(user, "product_admin"):
                    return queryset
                if hasattr(user, "seller") and user.seller.is_verified:
                    return queryset.filter(publicly_visible | Q(seller=user))
            return queryset.filter(publicly_visible)

        if action in ("update", "partial_update", "destroy"):
            # An approved product from another seller must never be editable.
            return queryset.filter(seller=user)

        # Moderation actions are separately protected by IsProductAdmin.
        return queryset

    def perform_create(self, serializer):
        product = serializer.save(
            seller=self.request.user,
            status=Product.StatusChoices.PENDING,
        )

        create_product_notification(
            user=product.seller,
            product=product,
            template_key="product_submitted",
            product_name=product.name,
        )

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def approve(self, request, pk=None):
        product = self.get_object()

        product.status = Product.StatusChoices.APPROVED
        product.approved_by = request.user
        product.approved_at = timezone.now()
        product.save()

        create_product_notification(
            user=product.seller,
            product=product,
            template_key="product_approved",
            product_name=product.name,
        )

        return Response({"message": _("Product approved successfully")})

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def reject(self, request, pk=None):
        product = self.get_object()
        reason = request.data.get("reason", "No reason provided")

        product.status = Product.StatusChoices.REJECTED
        product.approved_by = None
        product.approved_at = None
        product.save()

        create_product_notification(
            user=product.seller,
            product=product,
            template_key="product_rejected",
            product_name=product.name,
            reason=reason,
            metadata={
                "reason": reason,
            },
        )

        return Response({"message": _("Product rejected. Reason: %(reason)s") % {"reason": reason}})

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def feature(self, request, pk=None):
        product = self.get_object()
        product.is_featured = not product.is_featured
        product.save()
        return Response({"is_featured": product.is_featured})

    @action(detail=False, methods=["get"], permission_classes=[AllowAny])
    def featured(self, request):
        products = Product.objects.filter(
            is_featured=True,
            status=Product.StatusChoices.APPROVED,
            is_active=True,
        ).order_by("-created_at", "-pk")
        page = self.paginate_queryset(products)

        serializer = ProductListSerializer(
            page if page is not None else products,
            many=True,
            context={"request": request},
        )

        return self.get_paginated_response(serializer.data) if page is not None else Response(serializer.data)

    @action(detail=True, methods=["post"], permission_classes=[AllowAny])
    def add_view(self, request, pk=None):
        product = self.get_object()
        Product.objects.filter(pk=product.pk).update(views_count=F("views_count") + 1)
        product.refresh_from_db(fields=["views_count"])

        if request.user.is_authenticated:
            RecentlyViewed.objects.update_or_create(user=request.user, product=product, defaults={"viewed_at": timezone.now()})

            recent_count = RecentlyViewed.objects.filter(
                user=request.user,
            ).count()

            if recent_count > 20:
                oldest = (
                    RecentlyViewed.objects.filter(
                        user=request.user,
                    )
                    .order_by("viewed_at")
                    .first()
                )

                if oldest:
                    oldest.delete()

        return Response({"views_count": product.views_count})

    @action(detail=False, methods=["get"])
    def recently_viewed(self, request):
        if not request.user.is_authenticated:
            return Response({"error": _("Authentication required")}, status=401)

        recent = RecentlyViewed.objects.filter(user=request.user, product__status="approved", product__is_active=True).select_related("product").prefetch_related(
            product_images_prefetch("product__"), published_translations_prefetch(ProductTranslation, "product__translations"),
        )[:20]

        serializer = RecentlyViewedSerializer(
            recent,
            many=True,
            context={"request": request},
        )

        return Response(serializer.data)

    @action(detail=True, methods=["get"], permission_classes=[AllowAny])
    def related(self, request, pk=None):
        product = self.get_object()

        related = catalog_queryset(Product.objects.filter(
            category=product.category,
            status=Product.StatusChoices.APPROVED,
            is_active=True,
        ).exclude(id=product.id))[:10]

        serializer = ProductListSerializer(
            related,
            many=True,
            context={"request": request},
        )

        return Response(serializer.data)

    @action(detail=False, methods=["get"])
    def my_products(self, request):
        seller = getattr(request.user, "seller", None)
        if seller is None or seller.exit_cases.filter(stage="completed").exists():
            return Response({"error": _("Seller workspace access is unavailable.")}, status=403)

        products = Product.objects.filter(seller=request.user).order_by("-created_at", "-pk")
        page = self.paginate_queryset(products)

        serializer = ProductListSerializer(
            page if page is not None else products,
            many=True,
            context={"request": request, "source_content": True},
        )

        return self.get_paginated_response(serializer.data) if page is not None else Response(serializer.data)


# ==================== Product Image Views ====================


class SellerProductComponentMixin:
    """Component edits invalidate moderation just like the parent product form."""

    def check_room(self, product):
        """Called while the product is locked, before one more component is stored."""

    @catalog_write
    def perform_create(self, serializer):
        from rest_framework.exceptions import ValidationError
        try:
            raw_product_id = self.request.data.get("product")
            if isinstance(raw_product_id, bool) or isinstance(raw_product_id, float) and not raw_product_id.is_integer():
                raise ValueError
            product_id = int(raw_product_id)
            if not 0 < product_id <= 2 ** 63 - 1:
                raise ValueError
        except (TypeError, ValueError) as exc:
            raise ValidationError({"product": _("A valid product ID is required.")}) from exc
        require_commercial_access(self.request.user.pk)
        product = get_object_or_404(Product.objects.select_for_update(), pk=product_id, seller=self.request.user)
        self.check_room(product)
        serializer.save(product=product)
        requeue_product_for_review(product)

    @catalog_write
    def perform_update(self, serializer):
        require_commercial_access(self.request.user.pk)
        product = get_object_or_404(Product.objects.select_for_update(), pk=serializer.instance.product_id, seller=self.request.user)
        serializer.instance = get_object_or_404(self.get_queryset(), pk=serializer.instance.pk)
        serializer.save()
        requeue_product_for_review(product)

    @catalog_write
    def perform_destroy(self, instance):
        require_commercial_access(self.request.user.pk)
        product = get_object_or_404(Product.objects.select_for_update(), pk=instance.product_id, seller=self.request.user)
        instance = get_object_or_404(self.get_queryset(), pk=instance.pk)
        instance.delete()
        requeue_product_for_review(product)


class ProductImageViewSet(SellerProductComponentMixin, viewsets.ModelViewSet):
    serializer_class = ProductImageSerializer
    permission_classes = [IsAuthenticated, IsVendor]

    def get_queryset(self):
        return ProductImage.objects.filter(product__seller=self.request.user)

    def check_room(self, product):
        if message := too_many_images(product.images.count() + 1):
            raise serializers.ValidationError({"images": [message]})

# ==================== Product Variant Views ====================


class ProductVariantViewSet(SellerProductComponentMixin, viewsets.ModelViewSet):
    serializer_class = ProductVariantSerializer
    permission_classes = [IsAuthenticated, IsVendor]

    def get_queryset(self):
        return ProductVariant.objects.filter(product__seller=self.request.user)

# ==================== Wishlist Views ====================


class WishlistViewSet(viewsets.ModelViewSet):
    serializer_class = WishlistSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Wishlist.objects.filter(user=self.request.user, product__status=Product.StatusChoices.APPROVED, product__is_active=True).select_related("product").prefetch_related(
            product_images_prefetch("product__"), published_translations_prefetch(ProductTranslation, "product__translations"),
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=False, methods=["delete"])
    def remove(self, request):
        product_id = request.data.get("product_id")
        Wishlist.objects.filter(user=request.user, product_id=product_id).delete()
        return Response({"message": _("Removed from wishlist")})


class RecentlyViewedViewSet(viewsets.GenericViewSet, viewsets.mixins.ListModelMixin):
    """ViewSet for recently viewed products"""

    serializer_class = RecentlyViewedSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return RecentlyViewed.objects.filter(user=self.request.user, product__status="approved", product__is_active=True).select_related("product").prefetch_related(
            product_images_prefetch("product__"), published_translations_prefetch(ProductTranslation, "product__translations"),
        )[:20]


class ProductExportView(generics.GenericAPIView):
    """Export products to CSV or Excel"""

    permission_classes = [IsAuthenticated, IsProductAdmin]

    @bounded_report(export=True, pass_checkpoint=True)
    def get(self, request, *, checkpoint=None):
        format_type = request.query_params.get("export_format", "csv")
        # The file has no pictures and no translations.
        products = catalog_queryset(Product.objects.all()).prefetch_related(None).iterator(chunk_size=ROWS_PER_FETCH)

        if format_type == "csv":
            return self.export_csv(products)
        elif format_type == "excel":
            return self.export_excel(products, checkpoint=checkpoint)
        else:
            return Response({"error": _("Invalid format. Use csv or excel")}, status=400)

    def export_csv(self, products):
        headers = [
            "ID",
            "Name",
            "Price",
            "Stock",
            "Status",
            "Category",
            "Brand",
            "Created At",
        ]
        rows = (
            [
                product.id,
                product.name,
                product.price,
                product.stock,
                product.status,
                product.category.name if product.category else "-",
                product.brand.name if product.brand else "-",
                product.created_at,
            ]
            for product in products
        )
        response = StreamingHttpResponse(csv_lines(headers, rows), content_type="text/csv")
        response["Content-Disposition"] = 'attachment; filename="products.csv"'
        return response

    def export_excel(self, products, *, checkpoint=None):
        from openpyxl import Workbook

        response = HttpResponse(
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
        response["Content-Disposition"] = 'attachment; filename="products.xlsx"'

        # Rows go to a temporary file, not into a grid of cells in memory.
        wb = Workbook(write_only=True)
        ws = wb.create_sheet("Products")

        ws.append(
            [
                "ID",
                "Name",
                "Price",
                "Stock",
                "Status",
                "Category",
                "Brand",
                "Created At",
            ]
        )

        try:
            for product in products:
                ws.append(
                    [safe_spreadsheet_value(value) for value in [
                        product.id,
                        product.name,
                        product.price,
                        product.stock,
                        product.status,
                        product.category.name if product.category else "-",
                        product.brand.name if product.brand else "-",
                        product.created_at.strftime("%Y-%m-%d %H:%M:%S"),
                    ]]
                )
                if checkpoint:
                    checkpoint()
            if checkpoint:
                checkpoint()  # The final fetch may have exhausted the budget.
        except BaseException:
            # Close the query before rollback and discard the unfinished worksheet.
            try:
                products.close()
                ws.close()
            finally:
                ws._writer.cleanup()
            raise

        wb.save(response)
        return response


class BulkProductUploadView(generics.CreateAPIView):
    """Upload multiple products via CSV/Excel"""

    permission_classes = [IsAuthenticated, IsVendor]
    parser_classes = [MultiPartParser]
    throttle_classes = [ImportThrottle]

    def post(self, request):
        file = request.FILES.get("file")
        if not file:
            return Response({"error": _("No file provided")}, status=400)

        if file.size > 8 * 1024 * 1024:
            return Response({"error": _("Maximum import size is 8 MB.")}, status=400)
        # Resolving the API routes should not initialize a spreadsheet reader.
        import pandas as pd

        try:
            if file.name.lower().endswith(".csv"):
                df = pd.read_csv(file, nrows=1001)
            elif file.name.lower().endswith(".xlsx"):
                with zipfile.ZipFile(file) as archive:
                    if sum(entry.file_size for entry in archive.infolist()) > 64 * 1024 * 1024:
                        return Response({"error": _("Expanded XLSX size exceeds 64 MB.")}, status=400)
                file.seek(0)
                df = pd.read_excel(file, nrows=1001)
            else:
                return Response({"error": _("Invalid file format. Use CSV or XLSX.")}, status=400)
        except Exception:
            return Response({"error": _("Unable to read the import file.")}, status=400)
        if len(df) > 1000:
            return Response({"error": _("Maximum import size is 1000 products.")}, status=400)

        results = {"created": 0, "errors": []}

        for index, row in df.iterrows():
            data = {}
            for column, field in (("name", "name"), ("description", "description"), ("price", "price"), ("sku", "sku"), ("category_id", "category"), ("brand_id", "brand")):
                value = row.get(column)
                if pd.notna(value):
                    data[field] = int(value) if isinstance(value, float) and value.is_integer() else value
            serializer = ProductCreateUpdateSerializer(data=data, context={"request": request})
            if not serializer.is_valid():
                results["errors"].append({"row": index + 2, "error": serializer.errors})
                continue
            try:
                serializer.save(seller=request.user, status=Product.StatusChoices.PENDING)
                results["created"] += 1
            except Exception as exc:
                from rest_framework.exceptions import ValidationError
                if not isinstance(exc, ValidationError):
                    raise
                results["errors"].append({"row": index + 2, "error": exc.detail})

        return Response(results, status=201)


class ProductComparisonView(generics.GenericAPIView):
    """Compare multiple products"""

    permission_classes = [AllowAny]

    def get(self, request):
        raw_ids = request.query_params.get("ids", "").split(",")
        try:
            if not 1 <= len(raw_ids) <= 20:
                raise ValueError
            product_ids = [int(value.strip()) for value in raw_ids]
            if any(not 0 < value <= 2 ** 63 - 1 for value in product_ids) or len(product_ids) != len(set(product_ids)):
                raise ValueError
        except ValueError:
            return Response({"error": _("Provide 1 to 20 distinct positive product IDs.")}, status=400)

        products = list(catalog_queryset(Product.objects.filter(
            id__in=product_ids, status="approved", is_active=True,
        )).prefetch_related(Prefetch(
            "product_attributes", queryset=ProductAttribute.objects.select_related("attribute_value__attribute"),
        )))
        if len(products) != len(product_ids):
            return Response({"error": _("Some products not found")}, status=404)

        comparison_data = {"products": [], "attributes": {}}

        for product in products:
            product_data = {
                "id": product.id,
                "name": product.name,
                "price": product.price,
                "final_price": product.final_price,
                "stock": product.stock,
                "image": ProductListSerializer().get_main_image(product),
                "attributes": {},
            }

            for attr in product.product_attributes.all():
                attr_name = attr.attribute_value.attribute.name
                attr_value = attr.attribute_value.value
                product_data["attributes"][attr_name] = attr_value

            comparison_data["products"].append(product_data)

        return Response(comparison_data)


class ProductQRCodeView(generics.GenericAPIView):
    permission_classes = [AllowAny]

    def get(self, request, product_id):
        try:
            product = Product.objects.get(id=product_id, status="approved", is_active=True)
        except Product.DoesNotExist:
            return Response(
                {"error": _("Product not found")}, status=status.HTTP_404_NOT_FOUND
            )

        if not product.qr_code:
            return Response(
                {"error": _("QR code not found")}, status=status.HTTP_404_NOT_FOUND
            )

        return FileResponse(product.qr_code.open("rb"), content_type="image/png")


class ProductLabelsView(generics.GenericAPIView):
    """Get list of available product labels"""

    permission_classes = [AllowAny]

    def get(self, request):
        labels = [
            {"value": "new", "display": " " + _("New"), "icon": "🆕"},
            {"value": "bestseller", "display": _("Bestseller"), "icon": "⭐"},
            {"value": "discounted", "display": _("Discounted"), "icon": "💰"},
            {"value": "limited", "display": _("Limited Edition"), "icon": "🔒"},
            {"value": "preorder", "display": _("Pre-order"), "icon": "📦"},
        ]
        return Response(labels)
