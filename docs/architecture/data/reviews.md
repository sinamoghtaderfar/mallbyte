# Customer feedback data

[Operational dictionary and column key](../DATA_DICTIONARY.md) · Owner [reviews](../../../backend/apps/reviews) · [Migration leaf 0003](../../../backend/apps/reviews/migrations/0003_remove_duplicate_index.py)

Storage contract of the combined drafts at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55), compared with `main` on 1 January 2027. `main` still has one index that repeats another index ([#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59)): `reviews_pro_is_veri_29ea6c_idx` on ProductReview. Everything else is **IMPLEMENTED** at `4cd0cfdc`. The owner is the Django app. Each row inherits the table handling class unless marked separately.

## ProductReview

`reviews.ProductReview` → `reviews_productreview` · Restricted · [Source](../../../backend/apps/reviews/models.py)

Customer assessment with moderation decision and optional purchase linkage.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `customer` | `customer_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `product` | `product_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `products_product.id` CASCADE | row |
| `order_item` | `order_item_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `orders_orderitem.id` SET_NULL | row |
| `rating` | `rating` | `PositiveSmallIntegerField` / `smallint` | no / no | `—` | `"rating" >= 0` | row |
| `title` | `title` | `CharField` / `varchar(255)` | no / yes | `—` | max 255 | row |
| `comment` | `comment` | `TextField` / `text` | no / no | `—` | — | row |
| `status` | `status` | `CharField` / `varchar(20)` | no / no | `ProductReview.StatusChoices.PENDING` | index · max 20 · choices `'pending'`, `'approved'`, `'rejected'`, `'hidden'` | row |
| `is_verified_purchase` | `is_verified_purchase` | `BooleanField` / `boolean` | no / no | `False` | index | row |
| `approved_by` | `approved_by_id` | `ForeignKey` / `bigint` | yes / yes | `—` | index · FK → `accounts_user.id` SET_NULL | row |
| `approved_at` | `approved_at` | `DateTimeField` / `timestamp with time zone` | yes / yes | `—` | — | row |
| `rejected_reason` | `rejected_reason` | `TextField` / `text` | no / yes | `—` | — | row |
| `helpful_count` | `helpful_count` | `PositiveIntegerField` / `integer` | no / no | `0` | `"helpful_count" >= 0` | row |
| `not_helpful_count` | `not_helpful_count` | `PositiveIntegerField` / `integer` | no / no | `0` | `"not_helpful_count" >= 0` | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Constraint `UniqueConstraint: fields=('customer', 'product') name='unique_review_per_customer_product'`
- Constraint `CheckConstraint: condition=(AND: ('rating__gte', 1), ('rating__lte', 5)) name='review_rating_between_1_and_5'`
- Index `Index: fields=['product', 'status', '-created_at'] name='reviews_pro_product_174dc0_idx'`
- Index `Index: fields=['customer', '-created_at'] name='reviews_pro_custome_1e3df2_idx'`
- Index `Index: fields=['rating'] name='reviews_pro_rating_eb0f2d_idx'`

## ProductReviewVote

`reviews.ProductReviewVote` → `reviews_productreviewvote` · Restricted · [Source](../../../backend/apps/reviews/models.py)

Customer helpfulness vote on a review.

| Field | Column | Django / PostgreSQL | Null / blank | Default or generation | Key, relation and rules | Handling |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `id` | `BigAutoField` / `bigint` | no / yes | `identity` | PK | row |
| `review` | `review_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `reviews_productreview.id` CASCADE | row |
| `user` | `user_id` | `ForeignKey` / `bigint` | no / no | `—` | index · FK → `accounts_user.id` CASCADE | row |
| `vote` | `vote` | `CharField` / `varchar(20)` | no / no | `—` | index · max 20 · choices `'helpful'`, `'not_helpful'` | row |
| `created_at` | `created_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on insert` | — | row |
| `updated_at` | `updated_at` | `DateTimeField` / `timestamp with time zone` | no / yes | `on save` | — | row |

- Unique together `review, user`.
- Index `Index: fields=['review', 'vote'] name='reviews_pro_review__442ab1_idx'`
- Index `Index: fields=['user', '-created_at'] name='reviews_pro_user_id_0a0162_idx'`
