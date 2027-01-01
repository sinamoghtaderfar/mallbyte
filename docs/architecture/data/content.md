# Editorial content data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [content](../../../backend/apps/content) · [Migration leaf 0006](../../../backend/apps/content/migrations/0006_remove_duplicate_indexes.py)

Storage contract of the combined drafts at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55), compared with `main` on 1 January 2027. `main` still has 4 indexes that repeat another index ([#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59)): `content_con_slug_06b9a6_idx` on ContentPage; `content_faq_slug_5ca6ff_idx` on FAQCategory; `content_nav_page_id_73805a_idx` on NavigationItem; `content_nav_slug_e4c949_idx` on NavigationMenu. Everything else is **IMPLEMENTED** at `4cd0cfdc`. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## Announcement

`content.Announcement` → `content_announcement` · Internal · [Source](../../../backend/apps/content/models.py)

Time-bounded editorial notice with placement and destination.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `status` | `status` | `CharField` / `varchar(20)` | no / no | `PublishableModel.StatusChoices.DRAFT` | index · max 20 · choices `'draft'`, `'published'`, `'archived'` | row |
| `published_at` | `published_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `starts_at` | `starts_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `ends_at` | `ends_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `title` | `title` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `message` | `message` | `TextField` / `text` | no / no | `—` | — | row |
| `level` | `level` | `CharField` / `varchar(20)` | no / no | `Announcement.LevelChoices.INFO` | index · max 20 · choices `'info'`, `'success'`, `'warning'`, `'danger'` | row |
| `placement` | `placement` | `CharField` / `varchar(30)` | no / no | `Announcement.PlacementChoices.GLOBAL` | index · max 30 · choices `'global'`, `'home'`, `'product'`, `'checkout'`, `'account'` | row |
| `link_text` | `link_text` | `CharField` / `varchar(100)` | no / yes | `—` | max 100 | row |
| `original_language` | `original_language` | `CharField` / `varchar(8)` | no / yes | `''` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` · DB default `` | row |
| `link_url` | `link_url` | `CharField` / `varchar(500)` | no / yes | `—` | max 500 | row |
| `is_dismissible` | `is_dismissible` | `BooleanField` / `boolean` | no / no | `True` | — | row |
| `order` | `order` | `PositiveIntegerField` / `integer` | no / no | `0` | `"order" >= 0` | row |

- Index `Index: fields=['status', 'placement'] name='content_ann_status_5a5d70_idx'`
- Index `Index: fields=['level', 'status'] name='content_ann_level_471424_idx'`
- Index `Index: fields=['starts_at', 'ends_at'] name='content_ann_starts__08d9b1_idx'`

## AnnouncementTranslation

`content.AnnouncementTranslation` → `content_announcementtranslation` · Internal · [Source](../../../backend/apps/content/translation_models.py)

Language-specific copy and publication decision for one announcement. Source changes and publication can affect fallback.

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
| `announcement` | `announcement_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `content_announcement.id` CASCADE | row |
| `title` | `title` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `message` | `message` | `TextField` / `text` | no / yes | `—` | — | row |
| `link_text` | `link_text` | `CharField` / `varchar(100)` | no / yes | `—` | max 100 | row |

- Constraint `UniqueConstraint: fields=('announcement', 'language') name='content_announcementtranslation_one_per_language'`
- Index `Index: fields=['language', 'status', 'announcement'] name='announce_tr_lang_status'`

## Banner

`content.Banner` → `content_banner` · Internal · [Source](../../../backend/apps/content/models.py)

Promotional placement with device-specific images and optional catalog targets.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `status` | `status` | `CharField` / `varchar(20)` | no / no | `PublishableModel.StatusChoices.DRAFT` | index · max 20 · choices `'draft'`, `'published'`, `'archived'` | row |
| `published_at` | `published_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `starts_at` | `starts_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `ends_at` | `ends_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `media_manifest` | `media_manifest` | `MediaManifestField` / `jsonb` | no / no | `builtins.dict` | DB default `{}` | row |
| `category` | `category_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `products_category.id` PROTECT | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `products_product.id` PROTECT | row |
| `title` | `title` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `subtitle` | `subtitle` | `TextField` / `text` | no / yes | `—` | — | row |
| `image` | `image` | `ImageField` / `varchar(100)` | no / no | `—` | max 100 | row |
| `mobile_image` | `mobile_image` | `ImageField` / `varchar(100)` | yes / yes | `—` | max 100 | row |
| `placement` | `placement` | `CharField` / `varchar(40)` | no / no | `Banner.PlacementChoices.HOME_HERO` | index · max 40 · choices `'home_hero'`, `'home_top'`, `'home_middle'`, `'category_top'`, `'product_detail'`, `'checkout'`, `'global'` | row |
| `cta_text` | `cta_text` | `CharField` / `varchar(100)` | no / yes | `—` | max 100 | row |
| `original_language` | `original_language` | `CharField` / `varchar(8)` | no / yes | `''` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` · DB default `` | row |
| `link_url` | `link_url` | `CharField` / `varchar(500)` | no / yes | `—` | max 500 | row |
| `background_color` | `background_color` | `CharField` / `varchar(20)` | no / yes | `—` | max 20 | row |
| `text_color` | `text_color` | `CharField` / `varchar(20)` | no / yes | `—` | max 20 | row |
| `order` | `order` | `PositiveIntegerField` / `integer` | no / no | `0` | `"order" >= 0` | row |
| `is_clickable` | `is_clickable` | `BooleanField` / `boolean` | no / no | `True` | — | row |

- Index `Index: fields=['placement', 'status'] name='content_ban_placeme_50dc03_idx'`
- Index `Index: fields=['order'] name='content_ban_order_3e297b_idx'`
- Index `Index: fields=['starts_at', 'ends_at'] name='content_ban_starts__484de8_idx'`

## BannerTranslation

`content.BannerTranslation` → `content_bannertranslation` · Internal · [Source](../../../backend/apps/content/translation_models.py)

Language-specific copy and publication decision for one banner. Source changes and publication can affect fallback.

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
| `banner` | `banner_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `content_banner.id` CASCADE | row |
| `title` | `title` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `subtitle` | `subtitle` | `TextField` / `text` | no / yes | `—` | — | row |
| `cta_text` | `cta_text` | `CharField` / `varchar(100)` | no / yes | `—` | max 100 | row |

- Constraint `UniqueConstraint: fields=('banner', 'language') name='content_bannertranslation_one_per_language'`
- Index `Index: fields=['language', 'status', 'banner'] name='banner_tr_lang_status'`

## ContentPage

`content.ContentPage` → `content_contentpage` · Internal · [Source](../../../backend/apps/content/models.py)

Editorial source body and search metadata at a stable slug.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `status` | `status` | `CharField` / `varchar(20)` | no / no | `PublishableModel.StatusChoices.DRAFT` | index · max 20 · choices `'draft'`, `'published'`, `'archived'` | row |
| `published_at` | `published_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `starts_at` | `starts_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `ends_at` | `ends_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `meta_title` | `meta_title` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `meta_description` | `meta_description` | `TextField` / `text` | no / yes | `—` | max 500 | row |
| `meta_keywords` | `meta_keywords` | `CharField` / `varchar(500)` | no / yes | `—` | max 500 | row |
| `title` | `title` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `slug` | `slug` | `SlugField` / `varchar(255)` | no / no | `—` | unique · max 255 | row |
| `page_type` | `page_type` | `CharField` / `varchar(30)` | no / no | `ContentPage.PageTypeChoices.CUSTOM` | index · max 30 · choices `'about'`, `'terms'`, `'privacy'`, `'help'`, `'landing'`, `'custom'` | row |
| `excerpt` | `excerpt` | `TextField` / `text` | no / yes | `—` | — | row |
| `content` | `content` | `TextField` / `text` | no / no | `—` | — | row |
| `original_language` | `original_language` | `CharField` / `varchar(8)` | no / yes | `''` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` · DB default `` | row |
| `is_featured` | `is_featured` | `BooleanField` / `boolean` | no / no | `False` | index | row |
| `order` | `order` | `PositiveIntegerField` / `integer` | no / no | `0` | `"order" >= 0` | row |
| `created_by` | `created_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `updated_by` | `updated_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |

- Index `Index: fields=['status', 'page_type'] name='content_con_status_435103_idx'`
- Index `Index: fields=['is_featured', 'status'] name='content_con_is_feat_9ee2c2_idx'`
- Index `Index: fields=['published_at'] name='content_con_publish_62c17c_idx'`

## ContentPageTranslation

`content.ContentPageTranslation` → `content_contentpagetranslation` · Internal · [Source](../../../backend/apps/content/translation_models.py)

Language-specific copy and publication decision for one content page. Source changes and publication can affect fallback.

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
| `page` | `page_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `content_contentpage.id` CASCADE | row |
| `title` | `title` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `excerpt` | `excerpt` | `TextField` / `text` | no / yes | `—` | — | row |
| `content` | `content` | `TextField` / `text` | no / yes | `—` | — | row |
| `meta_title` | `meta_title` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `meta_description` | `meta_description` | `TextField` / `text` | no / yes | `—` | max 500 | row |
| `meta_keywords` | `meta_keywords` | `CharField` / `varchar(500)` | no / yes | `—` | max 500 | row |

- Constraint `UniqueConstraint: fields=('page', 'language') name='content_contentpagetranslation_one_per_language'`
- Index `Index: fields=['language', 'status', 'page'] name='page_tr_lang_status'`

## FAQCategory

`content.FAQCategory` → `content_faqcategory` · Internal · [Source](../../../backend/apps/content/models.py)

Grouping and display order for help topics.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `name` | `name` | `CharField` / `varchar(120)` | no / no | `—` | unique · max 120 | row |
| `slug` | `slug` | `SlugField` / `varchar(140)` | no / no | `—` | unique · max 140 | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | — | row |
| `original_language` | `original_language` | `CharField` / `varchar(8)` | no / yes | `''` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` · DB default `` | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | index | row |
| `order` | `order` | `PositiveIntegerField` / `integer` | no / no | `0` | `"order" >= 0` | row |

- Index `Index: fields=['is_active', 'order'] name='content_faq_is_acti_44a9b8_idx'`

## FAQCategoryTranslation

`content.FAQCategoryTranslation` → `content_faqcategorytranslation` · Internal · [Source](../../../backend/apps/content/translation_models.py)

Language-specific copy and publication decision for one faqcategory. Source changes and publication can affect fallback.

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
| `category` | `category_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `content_faqcategory.id` CASCADE | row |
| `name` | `name` | `CharField` / `varchar(120)` | no / yes | `—` | max 120 | row |
| `description` | `description` | `TextField` / `text` | no / yes | `—` | — | row |

- Constraint `UniqueConstraint: fields=('category', 'language') name='content_faqcategorytranslation_one_per_language'`
- Index `Index: fields=['language', 'status', 'category'] name='faqcat_tr_lang_status'`

## FAQItem

`content.FAQItem` → `content_faqitem` · Internal · [Source](../../../backend/apps/content/models.py)

Question, answer and visibility within a help category.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `category` | `category_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `content_faqcategory.id` CASCADE | row |
| `question` | `question` | `CharField` / `varchar(255)` | no / no | `—` | max 255 | row |
| `answer` | `answer` | `TextField` / `text` | no / no | `—` | — | row |
| `original_language` | `original_language` | `CharField` / `varchar(8)` | no / yes | `''` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` · DB default `` | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | index | row |
| `is_featured` | `is_featured` | `BooleanField` / `boolean` | no / no | `False` | index | row |
| `order` | `order` | `PositiveIntegerField` / `integer` | no / no | `0` | `"order" >= 0` | row |

- Index `Index: fields=['category', 'is_active'] name='content_faq_categor_0053f9_idx'`
- Index `Index: fields=['is_featured', 'is_active'] name='content_faq_is_feat_5114ee_idx'`
- Index `Index: fields=['order'] name='content_faq_order_626cf3_idx'`

## FAQItemTranslation

`content.FAQItemTranslation` → `content_faqitemtranslation` · Internal · [Source](../../../backend/apps/content/translation_models.py)

Language-specific copy and publication decision for one faqitem. Source changes and publication can affect fallback.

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
| `item` | `item_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `content_faqitem.id` CASCADE | row |
| `question` | `question` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `answer` | `answer` | `TextField` / `text` | no / yes | `—` | — | row |

- Constraint `UniqueConstraint: fields=('item', 'language') name='content_faqitemtranslation_one_per_language'`
- Index `Index: fields=['language', 'status', 'item'] name='faqitem_tr_lang_status'`

## NavigationItem

`content.NavigationItem` → `content_navigationitem` · Internal · [Source](../../../backend/apps/content/models.py)

Ordered link with an optional parent or page and a visibility rule.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `menu` | `menu_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `content_navigationmenu.id` CASCADE | row |
| `parent` | `parent_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `content_navigationitem.id` CASCADE | row |
| `page` | `page_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `content_contentpage.id` SET_NULL | row |
| `label` | `label` | `CharField` / `varchar(120)` | no / no | `—` | max 120 | row |
| `original_language` | `original_language` | `CharField` / `varchar(8)` | no / yes | `''` | max 8 · choices `'en'`, `'fa'`, `'de'`, `'tr'` · DB default `` | row |
| `link_url` | `link_url` | `CharField` / `varchar(500)` | no / yes | `—` | max 500 | row |
| `icon` | `icon` | `CharField` / `varchar(80)` | no / yes | `—` | max 80 | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | index | row |
| `requires_auth` | `requires_auth` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `open_in_new_tab` | `open_in_new_tab` | `BooleanField` / `boolean` | no / no | `False` | — | row |
| `order` | `order` | `PositiveIntegerField` / `integer` | no / no | `0` | `"order" >= 0` | row |

- Index `Index: fields=['menu', 'is_active'] name='content_nav_menu_id_477d71_idx'`
- Index `Index: fields=['parent', 'order'] name='content_nav_parent__e73986_idx'`
- Index `Index: fields=['order'] name='content_nav_order_f78308_idx'`

## NavigationItemTranslation

`content.NavigationItemTranslation` → `content_navigationitemtranslation` · Internal · [Source](../../../backend/apps/content/translation_models.py)

Language-specific copy and publication decision for one navigation item. Source changes and publication can affect fallback.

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
| `item` | `item_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `content_navigationitem.id` CASCADE | row |
| `label` | `label` | `CharField` / `varchar(120)` | no / yes | `—` | max 120 | row |

- Constraint `UniqueConstraint: fields=('item', 'language') name='content_navigationitemtranslation_one_per_language'`
- Index `Index: fields=['language', 'status', 'item'] name='navitem_tr_lang_status'`

## NavigationMenu

`content.NavigationMenu` → `content_navigationmenu` · Internal · [Source](../../../backend/apps/content/models.py)

Publication container for links at a named placement.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |
| `name` | `name` | `CharField` / `varchar(120)` | no / no | `—` | max 120 | row |
| `slug` | `slug` | `SlugField` / `varchar(140)` | no / no | `—` | unique · max 140 | row |
| `placement` | `placement` | `CharField` / `varchar(30)` | no / no | `NavigationMenu.PlacementChoices.HEADER` | index · max 30 · choices `'header'`, `'footer'`, `'mobile'`, `'help'`, `'account'` | row |
| `is_active` | `is_active` | `BooleanField` / `boolean` | no / no | `True` | index | row |
| `order` | `order` | `PositiveIntegerField` / `integer` | no / no | `0` | `"order" >= 0` | row |

- Index `Index: fields=['placement', 'is_active'] name='content_nav_placeme_62b271_idx'`
- Index `Index: fields=['order'] name='content_nav_order_a1f3b7_idx'`
