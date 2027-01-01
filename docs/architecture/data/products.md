# Catalog and discovery data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [products](../../../backend/apps/products) · [Migration leaf 0015](../../../backend/apps/products/migrations/0015_stored_catalog_search.py)

Storage contract of the combined drafts at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55), compared with `main` on 1 January 2027. `main` does not have these columns yet: `name_folded` and `search_vector` in Brand ([#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51)); `name_folded`, `sku_folded` and `search_vector` in Product ([#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51)); `name_folded` and `search_vector` in ProductTranslation ([#51](https://github.com/sinamoghtaderfar/mallbyte/pull/51)). Everything else is **IMPLEMENTED** at `4cd0cfdc`. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## Attribute

`products.Attribute` → `products_attribute` · Internal · [Source](../../../backend/apps/products/models.py)

Definition of a selectable catalog property and its filterability.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `name` | `name` | `CharField` / `varchar(100)` | no / no | `—` | unique · max 100 | row |
| `slug` | `slug` | `SlugField` / `varchar(50)` | no / no | `—` | unique · max 50 | row |
| `is_filterable` | `is_filterable` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

## AttributeValue

`products.AttributeValue` → `products_attributevalue` · Internal · [Source](../../../backend/apps/products/models.py)

Named option within a property definition.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `attribute` | `attribute_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_attribute.id` CASCADE | row |
| `value` | `value` | `CharField` / `varchar(100)` | no / no | `—` | max 100 | row |
| `slug` | `slug` | `SlugField` / `varchar(50)` | no / no | `—` | index · max 50 | row |

- Unique together `attribute, value`.

## Brand

`products.Brand` → `products_brand` · Internal · [Source](../../../backend/apps/products/models.py)

Brand identity, artwork and activation state.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `media_manifest` | `media_manifest` | `MediaManifestField` / `jsonb` | no / no | `builtins.dict` | DB default `{}` | row |
| `name` | `name` | `CharField` / `varchar(100)` | no / no | `—` | unique · max 100 | row |
| `name_folded` | `name_folded` | `GeneratedField` / `text` | no / yes | `stored SearchFold(name)` | — | row |
| `search_vector` | `search_vector` | `GeneratedField` / `tsvector` | no / yes | `stored SearchVector(SearchFold(name), weight B)` | — | row |
| `slug` | `slug` | `SlugField` / `varchar(50)` | no / no | `—` | unique · max 50 | row |
| `logo` | `logo` | `ImageField` / `varchar(100)` | yes / yes | `—` | max 100 | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | — | row |
| `original_language` | `original_language` | `CharField` / `varchar(8)` | no / yes | `''` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` · DB default `` | row |
| `website` | `website` | `URLField` / `varchar(200)` | no / yes | `—` | max 200 | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

- Conditional GIN `products_brand_name_fold_trgm` on folded `name` with `gin_trgm_ops`. See [migration 0014](../../../backend/apps/products/migrations/0014_catalog_search_indexes.py).
- Conditional GIN `products_brand_name_folded_trgm` on stored `name_folded` with `gin_trgm_ops`. See [migration 0015](../../../backend/apps/products/migrations/0015_stored_catalog_search.py).

## BrandTranslation

`products.BrandTranslation` → `products_brandtranslation` · Internal · [Source](../../../backend/apps/products/translation_models.py)

Language-specific copy and publication decision for one brand. Source changes and publication can affect fallback.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `language` | `language` | `CharField` / `varchar(8)` | no / no | `—` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` | row |
| `status` | `status` | `CharField` / `varchar(16)` | no / no | `TranslationStatus.DRAFT` | max 16 · choices `'draft'`, `'published'` | row |
| `published_at` | `published_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `updated_by` | `updated_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `brand` | `brand_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_brand.id` CASCADE | row |
| `name` | `name` | `CharField` / `varchar(100)` | no / yes | `—` | max 100 | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | — | row |

- Constraint `UniqueConstraint: fields=('brand', 'language') name='products_brandtranslation_one_per_language'`
- Index `Index: fields=['language', 'status', 'brand'] name='brand_tr_lang_status'`

## Category

`products.Category` → `products_category` · Internal · [Source](../../../backend/apps/products/models.py)

Hierarchical catalog grouping and display order.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `media_manifest` | `media_manifest` | `MediaManifestField` / `jsonb` | no / no | `builtins.dict` | DB default `{}` | row |
| `name` | `name` | `CharField` / `varchar(100)` | no / no | `—` | max 100 | row |
| `slug` | `slug` | `SlugField` / `varchar(50)` | no / no | `—` | unique · max 50 | row |
| `parent` | `parent_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `products_category.id` CASCADE | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | — | row |
| `original_language` | `original_language` | `CharField` / `varchar(8)` | no / yes | `''` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` · DB default `` | row |
| `image` | `image` | `ImageField` / `varchar(100)` | yes / yes | `—` | max 100 | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `order` | `order` | `IntegerField` / `integer` | no / no | `0` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

## CategoryTranslation

`products.CategoryTranslation` → `products_categorytranslation` · Internal · [Source](../../../backend/apps/products/translation_models.py)

Language-specific copy and publication decision for one category. Source changes and publication can affect fallback.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `language` | `language` | `CharField` / `varchar(8)` | no / no | `—` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` | row |
| `status` | `status` | `CharField` / `varchar(16)` | no / no | `TranslationStatus.DRAFT` | max 16 · choices `'draft'`, `'published'` | row |
| `published_at` | `published_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `updated_by` | `updated_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `category` | `category_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_category.id` CASCADE | row |
| `name` | `name` | `CharField` / `varchar(100)` | no / yes | `—` | max 100 | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | — | row |

- Constraint `UniqueConstraint: fields=('category', 'language') name='products_categorytranslation_one_per_language'`
- Index `Index: fields=['language', 'status', 'category'] name='cat_tr_lang_status'`

## Product

`products.Product` → `products_product` · Internal · [Source](../../../backend/apps/products/models.py)

Current seller assignment, listing, price, publication decision and discovery data. This assignment can change.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `seller` | `seller_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `category` | `category_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_category.id` CASCADE | row |
| `brand` | `brand_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `products_brand.id` SET_NULL | row |
| `barcode` | `barcode` | `CharField` / `varchar(50)` | yes / yes | `—` | unique · max 50 | row |
| `qr_code` | `qr_code` | `ImageField` / `varchar(100)` | yes / yes | `—` | max 100 | row |
| `name` | `name` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `slug` | `slug` | `SlugField` / `varchar(50)` | no / no | `—` | unique · max 50 | row |
| `description` | `description` | `TextField` / `text` | no / no | `—` | — | row |
| `short_description` | `short_description` | `TextField` / `text` | no / yes | `—` | max 500 | row |
| `avrage_rating` | `avrage_rating` | `DecimalField` / `numeric(3, 2)` | no / no | `0.0` | precision 3, scale 2 | row |
| `reviews_count` | `reviews_count` | `PositiveIntegerField` / `integer` | no / no | `0` | `"reviews_count" >= 0` | row |
| `price` | `price` | `DecimalField` / `numeric(12, 0)` | no / no | `—` | precision 12, scale 0 | row |
| `compare_price` | `compare_price` | `DecimalField` / `numeric(12, 0)` | yes / yes | `—` | precision 12, scale 0 | row |
| `cost_per_item` | `cost_per_item` | `DecimalField` / `numeric(12, 0)` | yes / yes | `—` | precision 12, scale 0 | Financial |
| `status` | `status` | `CharField` / `varchar(20)` | no / no | `Product.StatusChoices.PENDING` | max 20 · choices `'pending'`, `'approved'`, `'rejected'`, `'draft'` | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `is_featured` | `is_featured` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `sku` | `sku` | `CharField` / `varchar(100)` | no / no | `—` | unique · max 100 | row |
| `low_stock_threshold` | `low_stock_threshold` | `PositiveIntegerField` / `integer` | no / no | `5` | `"low_stock_threshold" >= 0` | row |
| `weight` | `weight` | `DecimalField` / `numeric(10, 2)` | yes / yes | `—` | precision 10, scale 2 | row |
| `length` | `length` | `DecimalField` / `numeric(10, 2)` | yes / yes | `—` | precision 10, scale 2 | row |
| `width` | `width` | `DecimalField` / `numeric(10, 2)` | yes / yes | `—` | precision 10, scale 2 | row |
| `height` | `height` | `DecimalField` / `numeric(10, 2)` | yes / yes | `—` | precision 10, scale 2 | row |
| `meta_title` | `meta_title` | `CharField` / `varchar(200)` | no / yes | `—` | max 200 | row |
| `meta_description` | `meta_description` | `TextField` / `text` | no / yes | `—` | max 500 | row |
| `original_language` | `original_language` | `CharField` / `varchar(8)` | no / yes | `''` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` · DB default `` | row |
| `name_folded` | `name_folded` | `GeneratedField` / `text` | no / yes | `stored SearchFold(name)` | — | row |
| `sku_folded` | `sku_folded` | `GeneratedField` / `text` | no / yes | `stored SearchFold(sku)` | — | row |
| `search_vector` | `search_vector` | `GeneratedField` / `tsvector` | no / yes | `stored SearchVector(SearchFold(name) + SearchFold(sku), weight A)` | — | row |
| `description_folded` | `description_folded` | `GeneratedField` / `text` | no / yes | `stored SearchFold(description)` | — | row |
| `approved_by` | `approved_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `approved_at` | `approved_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `views_count` | `views_count` | `PositiveIntegerField` / `integer` | no / no | `0` | `"views_count" >= 0` | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `labels` | `labels` | `JSONField` / `jsonb` | no / yes | `builtins.list` | — | row |

- Many-to-many `tags` → `products.Tag` via `products_product_tags`.
- Constraint `CheckConstraint: condition=(AND: ('price__gte', 0)) name='catalog_product_price_nonnegative'`
- Constraint `CheckConstraint: condition=(OR: ('compare_price__isnull', True), ('compare_price__gte', F(price))) name='catalog_product_compare_price_valid'`
- Constraint `CheckConstraint: condition=(OR: ('cost_per_item__isnull', True), ('cost_per_item__gte', 0)) name='catalog_product_cost_nonnegative'`
- Constraint `CheckConstraint: condition=(OR: ('weight__isnull', True), ('weight__gte', 0)) name='catalog_product_weight_nonnegative'`
- Constraint `CheckConstraint: condition=(OR: ('length__isnull', True), ('length__gte', 0)) name='catalog_product_length_nonnegative'`
- Constraint `CheckConstraint: condition=(OR: ('width__isnull', True), ('width__gte', 0)) name='catalog_product_width_nonnegative'`
- Constraint `CheckConstraint: condition=(OR: ('height__isnull', True), ('height__gte', 0)) name='catalog_product_height_nonnegative'`
- Index `Index: fields=['slug'] name='products_pr_slug_3edc0c_idx'`
- Index `Index: fields=['status', 'is_active'] name='products_pr_status_c4a457_idx'`
- Index `Index: fields=['-created_at'] name='products_pr_created_bce1a7_idx'`
- Conditional GIN `products_product_name_fold_trgm` on folded `name` with `gin_trgm_ops`. See [migration 0014](../../../backend/apps/products/migrations/0014_catalog_search_indexes.py).
- Conditional GIN `products_product_desc_fold_trgm` on stored `description_folded` with `gin_trgm_ops`. See [migration 0014](../../../backend/apps/products/migrations/0014_catalog_search_indexes.py).
- Conditional GIN `products_product_sku_fold_trgm` on folded `sku` with `gin_trgm_ops`. See [migration 0014](../../../backend/apps/products/migrations/0014_catalog_search_indexes.py).
- Conditional GIN `products_product_name_folded_trgm` on stored `name_folded` with `gin_trgm_ops`. See [migration 0015](../../../backend/apps/products/migrations/0015_stored_catalog_search.py).
- Conditional GIN `products_product_sku_folded_trgm` on stored `sku_folded` with `gin_trgm_ops`. See [migration 0015](../../../backend/apps/products/migrations/0015_stored_catalog_search.py).

## Product_tags

`products.Product_tags` → `products_product_tags` · Internal · [Source of implicit link](../../../backend/apps/products/models.py)

Django maintains this link for `products.Product.tags`. The two keys identify membership.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` CASCADE | row |
| `tag` | `tag_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_tag.id` CASCADE | row |

- Unique together `product, tag`.

## ProductAttribute

`products.ProductAttribute` → `products_productattribute` · Internal · [Source](../../../backend/apps/products/models.py)

Association between a listing and an attribute option with optional extra detail.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` CASCADE | row |
| `attribute_value` | `attribute_value_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_attributevalue.id` CASCADE | row |
| `extra_value` | `extra_value` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |

- Unique together `product, attribute_value`.

## ProductImage

`products.ProductImage` → `products_productimage` · Internal · [Source](../../../backend/apps/products/models.py)

Ordered public artwork and main-image selection for a listing.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `media_manifest` | `media_manifest` | `MediaManifestField` / `jsonb` | no / no | `builtins.dict` | DB default `{}` | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` CASCADE | row |
| `image` | `image` | `ImageField` / `varchar(100)` | no / no | `—` | max 100 | row |
| `alt_text` | `alt_text` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `is_main` | `is_main` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `order` | `order` | `IntegerField` / `integer` | no / no | `0` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

- Constraint `UniqueConstraint: fields=('product',) name='catalog_one_main_image' condition=(AND: ('is_main', True))`

## ProductTranslation

`products.ProductTranslation` → `products_producttranslation` · Internal · [Source](../../../backend/apps/products/translation_models.py)

Language-specific copy and publication decision for one product. Source changes and publication can affect fallback.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `language` | `language` | `CharField` / `varchar(8)` | no / no | `—` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` | row |
| `status` | `status` | `CharField` / `varchar(16)` | no / no | `TranslationStatus.DRAFT` | max 16 · choices `'draft'`, `'published'` | row |
| `published_at` | `published_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `updated_by` | `updated_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` CASCADE | row |
| `name` | `name` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `short_description` | `short_description` | `TextField` / `text` | no / yes | `—` | max 500 | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | — | row |
| `meta_title` | `meta_title` | `CharField` / `varchar(200)` | no / yes | `—` | max 200 | row |
| `meta_description` | `meta_description` | `TextField` / `text` | no / yes | `—` | max 500 | row |
| `name_folded` | `name_folded` | `GeneratedField` / `text` | no / yes | `stored SearchFold(name)` | — | row |
| `search_vector` | `search_vector` | `GeneratedField` / `tsvector` | no / yes | `stored SearchVector(SearchFold(name), weight A)` | — | row |
| `description_folded` | `description_folded` | `GeneratedField` / `text` | no / yes | `stored SearchFold(description)` | — | row |

- Constraint `UniqueConstraint: fields=('product', 'language') name='products_producttranslation_one_per_language'`
- Index `Index: fields=['language', 'status', 'product'] name='prod_tr_lang_status'`
- Conditional GIN `products_prodtr_name_fold_trgm` on folded `name` with `gin_trgm_ops`. See [migration 0014](../../../backend/apps/products/migrations/0014_catalog_search_indexes.py).
- Conditional GIN `products_prodtr_desc_fold_trgm` on stored `description_folded` with `gin_trgm_ops`. See [migration 0014](../../../backend/apps/products/migrations/0014_catalog_search_indexes.py).
- Conditional GIN `products_producttranslation_name_folded_trgm` on stored `name_folded` with `gin_trgm_ops`. See [migration 0015](../../../backend/apps/products/migrations/0015_stored_catalog_search.py).

## ProductVariant

`products.ProductVariant` → `products_productvariant` · Internal · [Source](../../../backend/apps/products/models.py)

Variant display, SKU, price and stock attribute. Checkout reserves warehouse stock by product.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` CASCADE | row |
| `name` | `name` | `CharField` / `varchar(100)` | no / no | `—` | max 100 | row |
| `sku` | `sku` | `CharField` / `varchar(100)` | no / no | `—` | unique · max 100 | row |
| `price` | `price` | `DecimalField` / `numeric(12, 0)` | no / no | `—` | precision 12, scale 0 | row |
| `compare_price` | `compare_price` | `DecimalField` / `numeric(12, 0)` | yes / yes | `—` | precision 12, scale 0 | row |
| `stock` | `stock` | `PositiveIntegerField` / `integer` | no / no | `0` | `"stock" >= 0` | row |
| `is_default` | `is_default` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

- Unique together `product, sku`.
- Constraint `CheckConstraint: condition=(AND: ('price__gte', 0)) name='catalog_variant_price_nonnegative'`
- Constraint `CheckConstraint: condition=(OR: ('compare_price__isnull', True), ('compare_price__gte', F(price))) name='catalog_variant_compare_price_valid'`
- Constraint `UniqueConstraint: fields=('product',) name='catalog_one_default_variant' condition=(AND: ('is_default', True))`

## RecentlyViewed

`products.RecentlyViewed` → `products_recentlyviewed` · Restricted · [Source](../../../backend/apps/products/models.py)

User browsing history by product.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` CASCADE | row |
| `viewed_at` | `viewed_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

- Unique together `user, product`.

## Tag

`products.Tag` → `products_tag` · Internal · [Source](../../../backend/apps/products/models.py)

Reusable catalog discovery label.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `name` | `name` | `CharField` / `varchar(100)` | no / no | `—` | unique · max 100 | row |
| `slug` | `slug` | `SlugField` / `varchar(50)` | no / no | `—` | unique · max 50 | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

## Wishlist

`products.Wishlist` → `products_wishlist` · Restricted · [Source](../../../backend/apps/products/models.py)

User's saved product association.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` CASCADE | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |

- Unique together `user, product`.
