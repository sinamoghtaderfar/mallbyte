# Source data dictionary

**Source contract.** The allowlist from `4fe90a54` now includes a checkout identity addition in [orders 0006](../../../backend/apps/orders/migrations/0006_checkout_seller.py), bringing the inventory to 261 fields across 30 Django models. It describes expected PostgreSQL storage from ORM metadata and the offline migration graph. Live catalog, row values, constraint installation and environment settings were not inspected. A field listed here may be required for a control yet forbidden in a report.

[Reading the entries](#reading-the-entries) · [Entity directory](#entity-directory) · [Derived fields](#proposed-reporting-fields) · [Dimensional model](../architecture/DATA_MODEL.md) · [Data lineage](../architecture/DATA_LINEAGE.md) · [KPI catalog](../power-bi/KPI_DEFINITIONS.md) · [Index and traceability](../../README.md)

## Reading the entries

- Combine the entity's exact table name with the column after the arrow. The link identifies the Django model source. A field reference such as `DD08.paid_at` is stable within this specification. IDs are local to one source environment. Never combine environments by primary key.
- **PK**, **U** and **FK** mean primary key, single-field uniqueness and foreign key. FK targets are fully qualified. CASCADE, PROTECT and SET_NULL describe Django deletion behavior. Cross-column and conditional constraints appear in the entity note. Constraints that apply to omitted operational fields remain in the model. A domain lists choices or the expected analytical type. Choices alone do not prove a database enum. Reject unknown codes until reviewed.
- **Null** concerns SQL NULL. Empty strings can still occur. An empty preference or optional content language means unspecified. Never count that sentinel as an additional supported locale. **Default** records explicit Django defaults and automatic insert/save behavior. A dash means no explicit field default. An identity is generated, `now` is evaluated at creation and `uuid4` is generated per instance. These annotations do not imply server defaults. Verify save-time fields against bulk updates before using them as watermarks.
- **I** internal operational values. Review labels, exclude free text and publish only approved groupings. **K** linkable keys or identity context. Check relationships upstream, replace keys with controlled surrogates and remove raw identifiers before serving. **F** confidential financial or control data. Limit by audience, preserve exact units and reconcile. **R** restricted evidence. Use only in protected source checks, never in the Power BI model. Apply the strictest class when combining fields. Omitted credentials, contact details, account documents, audit samples, payment payloads, notes and file paths are denied by default. Restricted evidence checks execute inside the controlled source boundary. Only pass or fail results may cross it.
- All source instants are timezone-aware under the [base settings](../../../backend/config/settings/base.py). Start with UTC, derive the approved reporting day in the active business zone and retain the interval definition. Local schedule clocks have no independent offset. Use Gregorian source dates regardless of UI language.
- Currency amounts are decimal quantities in the named currency, never implicit cents. Orders and catalog prices use whole IRR in the current flow. Confirm currency through payment and allocation before monetary joins. Return requests carry no independent currency. Treat request amounts as case evidence only. Keep tax, shipping and merchandise distinct. Apply [KPI catalog](../power-bi/KPI_DEFINITIONS.md) for recognition, rounding and sign rules.
- **Quality checks for every field.** Verify type and scale before conversion, require non-null keys and declared mandatory values, check enum membership, FK coverage, uniqueness and bounds. Quarantine invalid rows before publication. Missing optional attributes use the unknown-member rules in [Dimensional model](../architecture/DATA_MODEL.md). A null economic date on an eligible transaction is a failed control, never a creation-date fallback.

**Migration evidence.** Compared the selected fields, relation targets, defaults, choices, table names and declared constraints against local migration state. Constraint order differs for `orders.Order` while the definitions agree. These are the inspected application graph leaves, not claims about which migration originally introduced each field.

**1 January 2027.** The 261 documented fields were compared with the models of the combined drafts at `f5994ce7`, and all of them match. Main has 260 of them, because `OrderItem.checkout_seller` belongs to [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36). The leaves below are those of the original comparison. In the combined drafts these have moved: accounts 0027, analytics 0005, discounts 0002, inventory 0007, orders 0006, payments 0004, products 0015, returns 0005 and shipping 0003. Six of the nine only remove duplicate indexes ([#59](https://github.com/sinamoghtaderfar/mallbyte/pull/59)). analytics 0005 adds a counter and products 0015 stored search text, and neither belongs to the allowlist. orders 0006 adds the field named above.

[accounts 0026](../../../backend/apps/accounts/migrations/0026_otp_code_hash.py) · [analytics 0003](../../../backend/apps/analytics/migrations/0003_marketplacedemorun.py) · [discounts 0001](../../../backend/apps/discounts/migrations/0001_initial.py) · [inventory 0006](../../../backend/apps/inventory/migrations/0006_protect_product_history.py) · [orders 0005](../../../backend/apps/orders/migrations/0005_checkout_integrity.py) · [payments 0003](../../../backend/apps/payments/migrations/0003_verified_gateway_reference_unique.py) · [products 0014](../../../backend/apps/products/migrations/0014_catalog_search_indexes.py) · [rbac 0015](../../../backend/apps/rbac/migrations/0015_seller_exit_permissions.py) · [returns 0004](../../../backend/apps/returns/migrations/0004_return_inventory_restoration.py) · [settlements 0003](../../../backend/apps/settlements/migrations/0003_financial_audit_leases.py) · [shipping 0002](../../../backend/apps/shipping/migrations/0002_shipment_seller_fulfillment.py)

## Entity directory

| Entry | Business entity | Physical table | Fields |
| --- | --- | --- | ---: |
| [DD01](#dd01--purchasing-account) | Purchasing account | `accounts_user` | 8 |
| [DD02](#dd02--seller-profile) | Seller profile | `accounts_seller` | 10 |
| [DD03](#dd03--catalog-item) | Catalog item | `products_product` | 14 |
| [DD04](#dd04--category) | Category | `products_category` | 5 |
| [DD05](#dd05--brand) | Brand | `products_brand` | 4 |
| [DD06](#dd06--checkout-header) | Checkout header | `orders_order` | 17 |
| [DD07](#dd07--checkout-line) | Checkout line | `orders_orderitem` | 11 |
| [DD08](#dd08--payment-attempt) | Payment attempt | `payments_payment` | 13 |
| [DD09](#dd09--confirmed-customer-refund) | Confirmed customer refund | `settlements_confirmedrefund` | 9 |
| [DD10](#dd10--checkout-financial-snapshot) | Checkout financial snapshot | `settlements_itemallocation` | 15 |
| [DD11](#dd11--refund-component) | Refund component | `settlements_refundallocation` | 9 |
| [DD12](#dd12--seller-journal-posting) | Seller journal posting | `settlements_sellerledgerentry` | 10 |
| [DD13](#dd13--return-case) | Return case | `returns_returnrequest` | 13 |
| [DD14](#dd14--return-line) | Return line | `returns_returnitem` | 11 |
| [DD15](#dd15--stock-location) | Stock location | `inventory_warehouse` | 5 |
| [DD16](#dd16--current-stock-position) | Current stock position | `inventory_stock` | 7 |
| [DD17](#dd17--physical-movement) | Physical movement | `inventory_stockmovement` | 8 |
| [DD18](#dd18--confirmed-seller-payout) | Confirmed seller payout | `settlements_confirmedpayout` | 8 |
| [DD19](#dd19--shipment) | Shipment | `shipping_shipment` | 11 |
| [DD20](#dd20--seller-fulfilment) | Seller fulfilment | `orders_sellerorderfulfillment` | 6 |
| [DD21](#dd21--financial-control-run) | Financial control run | `settlements_financialauditrun` | 10 |
| [DD22](#dd22--financial-control-alert) | Financial control alert | `settlements_financialauditalert` | 8 |
| [DD23](#dd23--physical-return-evidence) | Physical return evidence | `returns_returnstockrestoration` | 7 |
| [DD24](#dd24--promotion-use) | Promotion use | `discounts_discountusage` | 5 |
| [DD25](#dd25--order-transition) | Order transition | `orders_orderstatushistory` | 5 |
| [DD26](#dd26--payment-audit-event) | Payment audit event | `payments_paymentevent` | 6 |
| [DD27](#dd27--existing-report-schedule) | Existing report schedule | `analytics_analyticsreportschedule` | 7 |
| [DD28](#dd28--existing-generated-report) | Existing generated report | `analytics_analyticsgeneratedreport` | 9 |
| [DD29](#dd29--administrative-evidence) | Administrative evidence | `rbac_adminlog` | 3 |
| [DD30](#dd30--demo-provenance) | Demo provenance | `analytics_marketplacedemorun` | 7 |

### DD01 · Purchasing account

[accounts.User](../../../backend/apps/accounts/models.py) → `accounts_user`. Use the user referenced by the order. Staff, seller and deletion flags are current properties. Confirm population and erasure policy before counting. Never infer a purchase from registration.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Purchasing account ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Date joined | `date_joined` → `date_joined` | timestamptz | No | now | — | UTC instant | K | Registration instant for acquisition context only |
| Is active | `is_active` → `is_active` | boolean | No | True | — | true / false | K | Current account enabled flag, independent of purchase activity |
| Is deleted | `is_deleted` → `is_deleted` | boolean | No | False | — | true / false | K | Soft deletion marker for privacy review and restatement |
| Deleted at | `deleted_at` → `deleted_at` | timestamptz | Yes | — | — | UTC instant | K | Deletion time, flag inconsistencies with deletion state |
| Is seller | `is_seller` → `is_seller` | boolean | No | False | — | true / false | K | Current selling capability, not a buyer exclusion rule |
| Is staff | `is_staff` → `is_staff` | boolean | No | False | — | true / false | K | Staff flag for approved population checks only |
| Preferred language | `preferred_language` → `preferred_language` | varchar(8) | No | empty text | — | `en`, `fa`, `de`, `tr` | K | Optional UI preference, never infer location or currency |

### DD02 · Seller profile

[accounts.Seller](../../../backend/apps/accounts/models.py) → `accounts_seller`. Join seller references to user_id, never to the profile primary key. Use a neutral seller label. Profile totals and balance are diagnostic only.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Seller profile ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| User | `user` → `user_id` | bigint | No | — | U · FK accounts_user.id CASCADE | identifier | K | Unique operating account used by products and allocations |
| Status | `status` → `status` | varchar(20) | No | pending | — | `pending`, `approved`, `rejected`, `suspended`, `offboarded` | K | Current lifecycle state, retain offboarded history |
| Commission rate | `commission_rate` → `commission_rate` | numeric(5, 2) | No | 10.0 | — | percent | F | Current percentage, constrained to 0–100 at allocation, never reprice earlier lines |
| Verified at | `verified_at` → `verified_at` | timestamptz | Yes | — | — | UTC instant | K | Verification time when recorded |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | K | Profile creation, independent of first capture |
| Updated at | `updated_at` → `updated_at` | timestamptz | No | save time | — | UTC instant | K | Last profile save, not a version history |
| Total sales | `total_sales` → `total_sales` | numeric(12, 0) | No | 0 | — | IRR | F | Profile summary excluded from certified sales |
| Total orders | `total_orders` → `total_orders` | integer | No | 0 | — | count ≥ 0 | K | Profile counter excluded from order counts |
| Balance | `balance` → `balance` | numeric(12, 0) | No | 0 | — | IRR | F | Profile balance excluded from settlement amounts |

### DD03 · Catalog item

[products.Product](../../../backend/apps/products/models.py) → `products_product`. Current attributes can change. Order item text and allocation ownership take precedence for historical work. Price is nonnegative. Current cost cannot supply historical COGS.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Catalog item ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Seller | `seller` → `seller_id` | bigint | No | — | FK accounts_user.id CASCADE | identifier | K | Current owner account, for catalog context only |
| Category | `category` → `category_id` | bigint | No | — | FK products_category.id CASCADE | identifier | K | Current taxonomy parent for grouping |
| Brand | `brand` → `brand_id` | bigint | Yes | — | FK products_brand.id SET_NULL | identifier | K | Optional current manufacturer grouping |
| Name | `name` → `name` | varchar(255) | No | — | — | text | I | Current display label after content review |
| SKU | `sku` → `sku` | varchar(100) | No | — | U | text | I | Current unique stock code, not the historical join key |
| Price | `price` → `price` | numeric(12, 0) | No | — | — | IRR | F | Current listing amount before checkout |
| Cost per item | `cost_per_item` → `cost_per_item` | numeric(12, 0) | Yes | — | — | IRR | R | Restricted optional current cost, exclude from model |
| Status | `status` → `status` | varchar(20) | No | pending | — | `pending`, `approved`, `rejected`, `draft` | I | Current moderation stage |
| Is active | `is_active` → `is_active` | boolean | No | True | — | true / false | I | Current listing enabled flag, insufficient alone for purchase eligibility |
| Low stock threshold | `low_stock_threshold` → `low_stock_threshold` | integer | No | 5 | — | units ≥ 0 | I | Catalog warning setting, distinct from location threshold |
| Original language | `original_language` → `original_language` | varchar(8) | No | empty text | — | `en`, `fa`, `de`, `tr` | I | Content locale when specified |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Catalog insertion instant |
| Updated at | `updated_at` → `updated_at` | timestamptz | No | save time | — | UTC instant | I | Last product save, changes may restate current labels |

### DD04 · Category

[products.Category](../../../backend/apps/products/models.py) → `products_category`. Resolve the current hierarchy once per product at the cut. Reject loops, route a null parent to root and retain an unknown reporting member for missing classification.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Category ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Name | `name` → `name` | varchar(100) | No | — | — | text | I | Reviewed category display label |
| Parent | `parent` → `parent_id` | bigint | Yes | — | FK products_category.id CASCADE | identifier | K | Optional self-reference for hierarchy |
| Is active | `is_active` → `is_active` | boolean | No | True | — | true / false | I | Current category switch |
| Updated at | `updated_at` → `updated_at` | timestamptz | No | save time | — | UTC instant | I | Latest category save |

### DD05 · Brand

[products.Brand](../../../backend/apps/products/models.py) → `products_brand`. Attach through the nullable product reference. Preserve unknown brands. Compare complete extracts because this entity has no update timestamp.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Brand ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Name | `name` → `name` | varchar(100) | No | — | U | text | I | Reviewed brand label |
| Is active | `is_active` → `is_active` | boolean | No | True | — | true / false | I | Current brand switch |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Brand creation time |

### DD06 · Checkout header

[orders.Order](../../../backend/apps/orders/models.py) → `orders_order`. Count one row per order. A nonempty checkout key is unique per user. Reconcile subtotal less discount plus shipping and tax to total. These components cannot be negative. No currency column exists on this header.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Checkout header ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| User | `user` → `user_id` | bigint | No | — | FK accounts_user.id PROTECT | identifier | K | Ordering account, pseudonymize for cohorts |
| Status | `status` → `status` | varchar(30) | No | pending_payment | — | `pending_payment`, `paid`, `processing`, `shipped`, `delivered`, `cancelled`, `refunded` | I | Latest fulfilment or terminal state |
| Payment status | `payment_status` → `payment_status` | varchar(20) | No | unpaid | — | `unpaid`, `paid`, `failed`, `refunded` | I | Current payment rollup, not the capture event |
| Subtotal | `subtotal` → `subtotal` | numeric(12, 0) | No | 0 | — | IRR | F | Sum of saved line gross before order discount |
| Discount amount | `discount_amount` → `discount_amount` | numeric(12, 0) | No | 0 | — | IRR | F | Order discount, subtract once |
| Shipping cost | `shipping_cost` → `shipping_cost` | numeric(12, 0) | No | 0 | — | IRR | F | Checkout delivery charge |
| Tax amount | `tax_amount` → `tax_amount` | numeric(12, 0) | No | 0 | — | IRR | F | Checkout tax charge |
| Total amount | `total_amount` → `total_amount` | numeric(12, 0) | No | 0 | — | IRR | F | Expected customer charge for capture comparison |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Order intake and cancellation cohort date |
| Paid at | `paid_at` → `paid_at` | timestamptz | Yes | — | — | UTC instant | I | Header payment timestamp for comparison only |
| Cancelled at | `cancelled_at` → `cancelled_at` | timestamptz | Yes | — | — | UTC instant | I | Cancellation timestamp when recorded |
| Delivered at | `delivered_at` → `delivered_at` | timestamptz | Yes | — | — | UTC instant | I | Order-level delivery milestone |
| Reservation expires at | `reservation_expires_at` → `reservation_expires_at` | timestamptz | Yes | — | — | UTC instant | I | Reservation deadline, compare with capture eligibility |
| Updated at | `updated_at` → `updated_at` | timestamptz | No | save time | — | UTC instant | I | Header change marker, also scan child changes |
| Province | `province` → `province` | varchar(80) | No | — | — | text | R | Restricted destination label for future coarse mapping only |
| City | `city` → `city` | varchar(80) | No | — | — | text | R | Restricted locality for disambiguation upstream only |

### DD07 · Checkout line

[orders.OrderItem](../../../backend/apps/orders/models.py) → `orders_orderitem`. Use saved quantity and unit price. Quantity is positive. Prices are nonnegative. Reject differences between total and quantity times unit price. Do not copy header money to every line.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Historical seller | `checkout_seller` → `checkout_seller_id` | bigint | Yes | — | FK accounts_user.id PROTECT | user ID | K | Fixed at checkout. Compare with DD10 and linked DD12 seller before attribution. Never expose the raw key. |
| Checkout line ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Order | `order` → `order_id` | bigint | No | — | FK orders_order.id CASCADE | identifier | K | Parent order for fulfilment and amount checks |
| Product | `product` → `product_id` | bigint | No | — | FK products_product.id PROTECT | identifier | K | Protected catalog identity |
| Warehouse | `warehouse` → `warehouse_id` | bigint | Yes | — | FK inventory_warehouse.id PROTECT | identifier | K | Recorded reservation origin, flag absent warehouse for legacy analysis |
| Product name | `product_name` → `product_name` | varchar(255) | No | — | — | text | I | Checkout label, sanitize before use |
| Product sku | `product_sku` → `product_sku` | varchar(100) | No | — | — | text | I | Checkout stock code, preserve as text |
| Quantity | `quantity` → `quantity` | integer | No | — | — | units > 0 | I | Purchased units before returns |
| Unit price | `unit_price` → `unit_price` | numeric(12, 0) | No | — | — | IRR | F | Agreed whole-unit price |
| Total price | `total_price` → `total_price` | numeric(12, 0) | No | — | — | IRR | F | Gross line amount before allocated discount |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Line insertion, not sale recognition |

### DD08 · Payment attempt

[payments.Payment](../../../backend/apps/payments/models.py) → `payments_payment`. A retry is another row. Amount is positive. Only success is covered by the per-order conditional unique constraint. Check success and refunded together for multiple captures. Nonempty verified references are conditionally unique by provider.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Payment attempt ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Order | `order` → `order_id` | bigint | No | — | FK orders_order.id PROTECT | identifier | K | Order whose charge this attempt covers |
| User | `user` → `user_id` | bigint | No | — | FK accounts_user.id PROTECT | identifier | K | Account on the attempt, compare to order owner |
| Provider | `provider` → `provider` | varchar(30) | No | mock | — | `mock`, `cash_on_delivery`, `zarinpal`, `stripe` | I | Processor code, separate mock activity |
| Status | `status` → `status` | varchar(20) | No | pending | — | `pending`, `success`, `failed`, `cancelled`, `refunded` | I | Latest attempt state, defines capture inclusion |
| Amount | `amount` → `amount` | numeric(12, 0) | No | — | — | payment units | F | Whole-unit attempted charge in payment currency |
| Currency | `currency` → `currency` | varchar(10) | No | IRR | — | currency code | I | Uppercase for grouping, require a valid approved code |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Attempt intake and retry analysis |
| Paid at | `paid_at` → `paid_at` | timestamptz | Yes | — | — | UTC instant | I | Capture event instant for success and refunded rows |
| Failed at | `failed_at` → `failed_at` | timestamptz | Yes | — | — | UTC instant | I | Failure time when recorded |
| Cancelled at | `cancelled_at` → `cancelled_at` | timestamptz | Yes | — | — | UTC instant | I | Attempt cancellation instant |
| Refunded at | `refunded_at` → `refunded_at` | timestamptz | Yes | — | — | UTC instant | I | Full reversal instant. Django uses it only for legacy reversals without DD09 |
| Updated at | `updated_at` → `updated_at` | timestamptz | No | save time | — | UTC instant | I | Last payment save for replay planning |

### DD09 · Confirmed customer refund

[settlements.ConfirmedRefund](../../../backend/apps/settlements/models.py) → `settlements_confirmedrefund`. Use one positive amount per confirmation. The reference is unique per payment and the idempotency key is unique. Validate cumulative amount against capture and approved lines. Keep reference values upstream.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Confirmed customer refund ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Payment | `payment` → `payment_id` | bigint | No | — | FK payments_payment.id PROTECT | identifier | K | Parent capture, supplies provider and order |
| Return request | `return_request` → `return_request_id` | bigint | No | — | FK returns_returnrequest.id PROTECT | identifier | K | Related return case, verify same order |
| Currency | `currency` → `currency` | varchar(10) | No | — | — | currency code | F | Refund currency, require agreement with capture |
| Amount | `amount` → `amount` | numeric(18, 2) | No | — | — | row currency | F | Confirmed outflow across merchandise, shipping and tax |
| Confirmed at | `confirmed_at` → `confirmed_at` | timestamptz | No | — | — | UTC instant | F | Confirmation time, inspect even with the ledger disabled |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | F | Recorded time for late-arrival detection |
| Gateway reference | `gateway_reference` → `gateway_reference` | varchar(255) | No | — | — | text | R | Restricted processor evidence, uniqueness check only |
| Idempotency key | `idempotency_key` → `idempotency_key` | varchar(160) | No | — | U | text | R | Restricted replay control, never project value |

### DD10 · Checkout financial snapshot

[settlements.ItemAllocation](../../../backend/apps/settlements/models.py) → `settlements_itemallocation`. One protected allocation per order item where populated, including direct fixture calls. Match quantity and gross to the checkout line. Discount, shipping and tax splits must sum to their respective headers. Do not count uncaptured snapshots.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Checkout financial snapshot ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Order item | `order_item` → `order_item_id` | bigint | No | — | U · FK orders_orderitem.id PROTECT | identifier | K | Unique checkout line |
| Seller | `seller` → `seller_id` | bigint | No | — | FK accounts_user.id PROTECT | identifier | K | Historical seller account at checkout |
| Currency | `currency` → `currency` | varchar(10) | No | IRR | — | currency code | F | Snapshot currency, compare with payment |
| Quantity | `quantity` → `quantity` | integer | No | — | — | units ≥ 0 | F | Allocated line units |
| Gross | `gross` → `gross` | numeric(18, 2) | No | — | — | row currency | F | Line amount before discount and charges |
| Discount | `discount` → `discount` | numeric(18, 2) | No | — | — | row currency | F | Allocated reduction to gross |
| Shipping | `shipping` → `shipping` | numeric(18, 2) | No | — | — | row currency | F | Allocated shipping retained outside seller credit |
| Tax | `tax` → `tax` | numeric(18, 2) | No | — | — | row currency | F | Allocated tax retained outside seller credit |
| Charged | `charged` → `charged` | numeric(18, 2) | No | — | — | row currency | F | Merchandise net plus shipping and tax |
| Merchandise net | `merchandise_net` → `merchandise_net` | numeric(18, 2) | No | — | — | row currency | F | Gross less allocated discount |
| Commission rate | `commission_rate` → `commission_rate` | numeric(5, 2) | No | — | — | 0–100 percent (service) | F | Frozen fee percentage used at checkout |
| Commission | `commission` → `commission` | numeric(18, 2) | No | — | — | row currency | F | Rounded fee on merchandise net |
| Seller payable | `seller_payable` → `seller_payable` | numeric(18, 2) | No | — | — | row currency | F | Merchandise net less commission |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | F | Allocation creation, use payment time for sale recognition |

### DD11 · Refund component

[settlements.RefundAllocation](../../../backend/apps/settlements/models.py) → `settlements_refundallocation`. Require a unique refund and allocation pair and positive customer amount. Check cumulative components against the original allocation. Compare recorded reversal amounts separately because intermediate rounding can differ.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Refund component ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Refund | `refund` → `refund_id` | bigint | No | — | FK settlements_confirmedrefund.id PROTECT | identifier | K | Confirmation providing event date and control amount |
| Allocation | `allocation` → `allocation_id` | bigint | No | — | FK settlements_itemallocation.id PROTECT | identifier | K | Original allocation providing seller, product and currency |
| Customer amount | `customer_amount` → `customer_amount` | numeric(18, 2) | No | — | — | allocation units | F | Total returned to the buyer on this line |
| Customer merchandise | `customer_merchandise` → `customer_merchandise` | numeric(18, 2) | No | — | — | allocation units | F | Merchandise portion excluding tax and shipping |
| Customer shipping | `customer_shipping` → `customer_shipping` | numeric(18, 2) | No | — | — | allocation units | F | Returned shipping component |
| Customer tax | `customer_tax` → `customer_tax` | numeric(18, 2) | No | — | — | allocation units | F | Returned tax component |
| Seller reversal | `seller_reversal` → `seller_reversal` | numeric(18, 2) | No | — | — | allocation units | F | Positive magnitude or zero deducted from seller credit |
| Commission reversal | `commission_reversal` → `commission_reversal` | numeric(18, 2) | No | — | — | allocation units | F | Positive magnitude or zero reversed from fees |

### DD12 · Seller journal posting

[settlements.SellerLedgerEntry](../../../backend/apps/settlements/models.py) → `settlements_sellerledgerentry`. Amounts are nonzero and signed. Sales credit the seller. Refunds and payouts debit the seller. Aggregate only within seller and currency. Check posting identity against the source service.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Seller journal posting ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Seller | `seller` → `seller_id` | bigint | No | — | FK accounts_user.id PROTECT | identifier | K | Seller account holding this balance |
| Currency | `currency` → `currency` | varchar(10) | No | — | — | currency code | F | Posting currency, require canonical agreement |
| Kind | `kind` → `kind` | varchar(12) | No | — | — | `sale`, `refund`, `payout` | F | Posting purpose and expected sign |
| Amount | `amount` → `amount` | numeric(18, 2) | No | — | — | row currency | F | Signed change to seller balance |
| Source key | `source_key` → `source_key` | varchar(180) | No | — | U | text | R | Unique posting identity, reconcile upstream only |
| Allocation | `allocation` → `allocation_id` | bigint | Yes | — | FK settlements_itemallocation.id PROTECT | identifier | K | Allocation for sale and related refund postings |
| Refund | `refund` → `refund_id` | bigint | Yes | — | FK settlements_confirmedrefund.id PROTECT | identifier | K | Refund parent for associated reversal |
| Occurred at | `occurred_at` → `occurred_at` | timestamptz | No | — | — | UTC instant | F | Effective posting time for opening and closing calculations |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | F | Recording time for correction detection |

### DD13 · Return case

[returns.ReturnRequest](../../../backend/apps/returns/models.py) → `returns_returnrequest`. Requested and approved totals are nonnegative. Approval cannot exceed the request. A case or status is not a payment reversal. Some declared states have no normal inbound transition.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Return case ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Customer | `customer` → `customer_id` | bigint | Yes | — | FK accounts_user.id SET_NULL | identifier | K | Requesting account, verify against order |
| Order | `order` → `order_id` | bigint | No | — | FK orders_order.id PROTECT | identifier | K | Order containing returned items |
| Status | `status` → `status` | varchar(32) | No | submitted | — | `draft`, `submitted`, `under_review`, `approved`, `rejected`, `waiting_for_item`, `item_received`, `inspecting`, `refund_pending`, `refunded`, `replaced`, `cancelled`, `closed` | I | Case stage, distinct from verified cash |
| Reason | `reason` → `reason` | varchar(32) | No | other | — | `damaged`, `wrong_item`, `defective`, `not_as_described`, `size_or_fit`, `changed_mind`, `late_delivery`, `other` | I | Categorical reason, exclude narratives |
| Requested resolution | `requested_resolution` → `requested_resolution` | varchar(32) | No | refund | — | `refund`, `replacement`, `store_credit`, `repair`, `other` | I | Desired remedy, not evidence of delivery |
| Refund method | `refund_method` → `refund_method` | varchar(32) | No | original_payment | — | `original_payment`, `store_credit`, `manual`, `none` | I | Requested channel, not confirmed movement |
| Total requested amount | `total_requested_amount` → `total_requested_amount` | numeric(18, 2) | No | 0 | — | order units | F | Requested order-currency remedy |
| Total approved amount | `total_approved_amount` → `total_approved_amount` | numeric(18, 2) | No | 0 | — | order units | F | Approved cap across return lines |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Case submission record time |
| Reviewed at | `reviewed_at` → `reviewed_at` | timestamptz | Yes | — | — | UTC instant | I | Review milestone if available |
| Closed at | `closed_at` → `closed_at` | timestamptz | Yes | — | — | UTC instant | I | Closure field, do not assume normal workflow fills it |
| Updated at | `updated_at` → `updated_at` | timestamptz | No | save time | — | UTC instant | I | Case revision time |

### DD14 · Return line

[returns.ReturnItem](../../../backend/apps/returns/models.py) → `returns_returnitem`. Unique within request and order item. Quantity must be positive. Approved amount must be nonnegative and no higher than requested. Validate the order relationship and cumulative quantities across cases.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Return line ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Return request | `return_request` → `return_request_id` | bigint | No | — | FK returns_returnrequest.id CASCADE | identifier | K | Parent case |
| Order item | `order_item` → `order_item_id` | bigint | No | — | FK orders_orderitem.id PROTECT | identifier | K | Original checkout line |
| Quantity | `quantity` → `quantity` | integer | No | 1 | — | units > 0 | I | Units requested for return, not restocked units |
| Status | `status` → `status` | varchar(32) | No | requested | — | `requested`, `approved`, `rejected`, `received`, `accepted`, `refunded`, `replaced` | I | Decision or receipt state of this line |
| Condition | `condition` → `condition` | varchar(32) | No | unknown | — | `new`, `opened`, `used`, `damaged`, `unknown` | I | Condition category, independent of sellability attestation |
| Reason | `reason` → `reason` | varchar(32) | No | other | — | `damaged`, `wrong_item`, `defective`, `not_as_described`, `size_or_fit`, `changed_mind`, `late_delivery`, `other` | I | Structured reason code |
| Requested refund amount | `requested_refund_amount` → `requested_refund_amount` | numeric(18, 2) | No | 0 | — | order units | F | Requested remedy on line |
| Approved refund amount | `approved_refund_amount` → `approved_refund_amount` | numeric(18, 2) | No | 0 | — | order units | F | Line approval ceiling |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Line entry time |
| Updated at | `updated_at` → `updated_at` | timestamptz | No | save time | — | UTC instant | I | Latest saved change |

### DD15 · Stock location

[inventory.Warehouse](../../../backend/apps/inventory/models.py) → `inventory_warehouse`. Use eligible active warehouses for availability. Exclude contact details and exact address. Keep old movement locations even when closed.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Stock location ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Code | `code` → `code` | varchar(20) | No | — | U | text | I | Operational location code for approved grouping |
| Type | `type` → `type` | varchar(20) | No | branch | — | `main`, `branch`, `third_party` | I | Warehouse classification |
| Is active | `is_active` → `is_active` | boolean | No | True | — | true / false | I | Current inclusion switch for availability |
| Updated at | `updated_at` → `updated_at` | timestamptz | No | save time | — | UTC instant | I | Last location save |

### DD16 · Current stock position

[inventory.Stock](../../../backend/apps/inventory/models.py) → `inventory_stock`. Unique product and warehouse pair. Require zero or positive reserved units no greater than on-hand units. Absence of a row is unknown. Use a common observation time for the cut.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Current stock position ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Product | `product` → `product_id` | bigint | No | — | FK products_product.id CASCADE | identifier | K | Stocked catalog item |
| Warehouse | `warehouse` → `warehouse_id` | bigint | No | — | FK inventory_warehouse.id PROTECT | identifier | K | Location holding this inventory |
| Quantity | `quantity` → `quantity` | integer | No | 0 | — | units ≥ 0 | I | Physical units on hand |
| Reserved quantity | `reserved_quantity` → `reserved_quantity` | integer | No | 0 | — | units ≥ 0 | I | Units held for pending orders |
| Low stock threshold | `low_stock_threshold` → `low_stock_threshold` | integer | No | 5 | — | units ≥ 0 | I | Location threshold compared with free units |
| Last updated | `last_updated` → `last_updated` | timestamptz | No | save time | — | UTC instant | I | Last stock save, not an observation timestamp |

### DD17 · Physical movement

[inventory.StockMovement](../../../backend/apps/inventory/models.py) → `inventory_stockmovement`. A movement is a nonzero signed change. Purchases, returns and inbound transfers increase. Sales, damage and outbound transfers decrease. Adjustments can have either sign. Check after equals before plus quantity.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Physical movement ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Product | `product` → `product_id` | bigint | No | — | FK products_product.id PROTECT | identifier | K | Product moved |
| Warehouse | `warehouse` → `warehouse_id` | bigint | No | — | FK inventory_warehouse.id PROTECT | identifier | K | Location affected |
| Movement type | `movement_type` → `movement_type` | varchar(20) | No | — | — | `purchase`, `sale`, `return`, `transfer_in`, `transfer_out`, `adjustment`, `damaged` | I | Movement cause for physical stock analysis |
| Quantity | `quantity` → `quantity` | integer | No | — | — | signed units | I | Signed units moved |
| Before quantity | `before_quantity` → `before_quantity` | integer | No | 0 | — | units ≥ 0 | I | On-hand units before applying the movement |
| After quantity | `after_quantity` → `after_quantity` | integer | No | 0 | — | units ≥ 0 | I | On-hand units after applying the movement |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Movement recording time |

### DD18 · Confirmed seller payout

[settlements.ConfirmedPayout](../../../backend/apps/settlements/models.py) → `settlements_confirmedpayout`. Positive amount per confirmation. The external reference and idempotency key are separately unique. Match one opposite signed payout posting by source key. There is no payout foreign key on the ledger.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Confirmed seller payout ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Seller | `seller` → `seller_id` | bigint | No | — | FK accounts_user.id PROTECT | identifier | K | Beneficiary account |
| Currency | `currency` → `currency` | varchar(10) | No | — | — | currency code | F | Payout currency equal to ledger code |
| Amount | `amount` → `amount` | numeric(18, 2) | No | — | — | row currency | F | Positive externally confirmed transfer amount |
| Confirmed at | `confirmed_at` → `confirmed_at` | timestamptz | No | — | — | UTC instant | F | Payout economic date |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | F | Evidence insertion date |
| External reference | `external_reference` → `external_reference` | varchar(255) | No | — | U | text | R | Restricted external confirmation identifier |
| Idempotency key | `idempotency_key` → `idempotency_key` | varchar(160) | No | — | U | text | R | Restricted replay identity |

### DD19 · Shipment

[shipping.Shipment](../../../backend/apps/shipping/models.py) → `shipping_shipment`. An order may have several shipments. At most one non-cancelled, non-returned shipment per assigned fulfilment. Null assignment may indicate a legacy record. Shipment cost is nonnegative and must not be added to order shipping.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Shipment ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Order | `order` → `order_id` | bigint | No | — | FK orders_order.id PROTECT | identifier | K | Parent order |
| Seller fulfillment | `seller_fulfillment` → `seller_fulfillment_id` | bigint | Yes | — | FK orders_sellerorderfulfillment.id PROTECT | identifier | K | Optional seller-specific fulfilment |
| Carrier | `carrier` → `carrier` | varchar(30) | No | post | — | `post`, `dhl`, `tipax`, `snapbox`, `other` | I | Delivery operator code |
| Status | `status` → `status` | varchar(30) | No | pending | — | `pending`, `ready_to_ship`, `shipped`, `in_transit`, `out_for_delivery`, `delivered`, `failed`, `returned`, `cancelled` | I | Current delivery state |
| Shipping cost | `shipping_cost` → `shipping_cost` | numeric(12, 0) | No | 0 | — | IRR | F | Shipment amount for operations comparison only |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Shipment registration |
| Shipped at | `shipped_at` → `shipped_at` | timestamptz | Yes | — | — | UTC instant | I | Dispatch milestone |
| Delivered at | `delivered_at` → `delivered_at` | timestamptz | Yes | — | — | UTC instant | I | Recorded delivery time |
| Cancelled at | `cancelled_at` → `cancelled_at` | timestamptz | Yes | — | — | UTC instant | I | Cancellation time |
| Updated at | `updated_at` → `updated_at` | timestamptz | No | save time | — | UTC instant | I | Last shipment revision |

### DD20 · Seller fulfilment

[orders.SellerOrderFulfillment](../../../backend/apps/orders/models.py) → `orders_sellerorderfulfillment`. Unique order and seller account pair. Compare to shipment assignment. Do not treat seller state as the global order state.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Seller fulfilment ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Order | `order` → `order_id` | bigint | No | — | FK orders_order.id CASCADE | identifier | K | Parent marketplace order |
| Seller | `seller` → `seller_id` | bigint | No | — | FK accounts_user.id PROTECT | identifier | K | Account fulfilling its portion |
| Status | `status` → `status` | varchar(30) | No | pending_payment | — | `pending_payment`, `paid`, `processing`, `shipped`, `delivered`, `cancelled`, `refunded` | I | Seller progress state |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Fulfilment creation |
| Updated at | `updated_at` → `updated_at` | timestamptz | No | save time | — | UTC instant | I | Last progress save |

### DD21 · Financial control run

[settlements.FinancialAuditRun](../../../backend/apps/settlements/monitoring_models.py) → `settlements_financialauditrun`. One run per unique run key. Use status and completion together. An error is not a clean result. Counts can overlap across checks. Omit summary payload and execution token.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Financial control run ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Run key | `run_key` → `run_key` | varchar(96) | No | — | U | text | R | Restricted logical run identity |
| Source | `source` → `source` | varchar(12) | No | — | — | `manual`, `scheduled` | F | Manual or scheduled origin |
| Status | `status` → `status` | varchar(12) | No | running | — | `running`, `clean`, `warnings`, `error` | F | Control execution outcome |
| Findings count | `findings_count` → `findings_count` | integer | No | 0 | — | count ≥ 0 | F | Count of findings, not distinct affected orders |
| Attempts | `attempts` → `attempts` | smallint | No | 0 | — | count ≥ 0 | F | Processing attempt counter |
| Sample limit | `sample_limit` → `sample_limit` | smallint | No | 20 | — | count ≥ 0 | F | Configured evidence sample cap |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | F | Run registration |
| Started at | `started_at` → `started_at` | timestamptz | Yes | — | — | UTC instant | F | Claim start when set |
| Finished at | `finished_at` → `finished_at` | timestamptz | Yes | — | — | UTC instant | F | Terminal recording time when present |

### DD22 · Financial control alert

[settlements.FinancialAuditAlert](../../../backend/apps/settlements/monitoring_models.py) → `settlements_financialauditalert`. One current record per unique code. Compare the latest run and active state. A reopened record cannot reconstruct every historical episode. Never expose sample payloads.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Financial control alert ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Code | `code` → `code` | varchar(100) | No | — | U | text | F | Unique controlled issue category |
| Is open | `is_open` → `is_open` | boolean | No | True | — | true / false | F | Current unresolved flag |
| Findings count | `findings_count` → `findings_count` | integer | No | 0 | — | count ≥ 0 | F | Current issue count |
| First seen at | `first_seen_at` → `first_seen_at` | timestamptz | No | — | — | UTC instant | F | Opening timestamp for the recorded episode |
| Last seen at | `last_seen_at` → `last_seen_at` | timestamptz | No | — | — | UTC instant | F | Most recent observation |
| Resolved at | `resolved_at` → `resolved_at` | timestamptz | Yes | — | — | UTC instant | F | Resolution timestamp if resolved |
| Last run | `last_run` → `last_run_id` | bigint | No | — | FK settlements_financialauditrun.id PROTECT | identifier | K | Run that most recently maintained the alert |

### DD23 · Physical return evidence

[returns.ReturnStockRestoration](../../../backend/apps/returns/models.py) → `returns_returnstockrestoration`. Unique return line and idempotency key pair. One linked stock movement per restoration. Require positive quantity and confirmed sellability. Count stock through the movement only. The field default for sellability is false. An accepted row must explicitly meet the true constraint.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Physical return evidence ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Return item | `return_item` → `return_item_id` | bigint | No | — | FK returns_returnitem.id PROTECT | identifier | K | Restored return line |
| Movement | `movement` → `movement_id` | bigint | No | — | U · FK inventory_stockmovement.id PROTECT | identifier | K | Unique physical movement to reconcile |
| Warehouse | `warehouse` → `warehouse_id` | bigint | No | — | FK inventory_warehouse.id PROTECT | identifier | K | Receiving location |
| Quantity | `quantity` → `quantity` | integer | No | — | — | units > 0 | I | Restored units, compare to movement delta |
| Sellable confirmed | `sellable_confirmed` → `sellable_confirmed` | boolean | No | False | — | true / false | I | Required positive attestation |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Restoration time |

### DD24 · Promotion use

[discounts.DiscountUsage](../../../backend/apps/discounts/models.py) → `discounts_discountusage`. Nonnegative amount and at most one linked use per order. A null order cannot establish a checkout discount. Do not add usage to the header discount.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Promotion use ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Order | `order` → `order_id` | bigint | Yes | — | U · FK orders_order.id PROTECT | identifier | K | Optional checkout link |
| Discount | `discount` → `discount_id` | bigint | No | — | FK discounts_discount.id PROTECT | identifier | K | Promotion definition for restricted controls |
| Discount amount | `discount_amount` → `discount_amount` | numeric(12, 0) | No | — | — | IRR | F | Applied whole-unit reduction |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Usage recording time |

### DD25 · Order transition

[orders.OrderStatusHistory](../../../backend/apps/orders/models.py) → `orders_orderstatushistory`. Evidence for investigating a change. Several entries can describe one order. Exclude actors and notes from reporting.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Order transition ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Order | `order` → `order_id` | bigint | No | — | FK orders_order.id CASCADE | identifier | K | Parent order |
| Old status | `old_status` → `old_status` | varchar(30) | No | — | — | parent states | I | Previous order state, empty for initial creation |
| New status | `new_status` → `new_status` | varchar(30) | No | — | — | parent states | I | Resulting order state |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | History insertion instant |

### DD26 · Payment audit event

[payments.PaymentEvent](../../../backend/apps/payments/models.py) → `payments_paymentevent`. An event log can contain several events for a single attempt. Do not count it as a financial fact. Exclude data, messages and actor details.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Payment audit event ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Payment | `payment` → `payment_id` | bigint | No | — | FK payments_payment.id CASCADE | identifier | K | Parent attempt |
| Event type | `event_type` → `event_type` | varchar(50) | No | — | — | text | I | Application event code, compare against emitters |
| Old status | `old_status` → `old_status` | varchar(20) | No | — | — | parent states | I | Prior attempt state where set |
| New status | `new_status` → `new_status` | varchar(20) | No | — | — | parent states | I | Resulting attempt state where set |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Event insertion instant |

### DD27 · Existing report schedule

[analytics.AnalyticsReportSchedule](../../../backend/apps/analytics/models.py) → `analytics_analyticsreportschedule`. Administrative context only. A cadence does not prove execution. Validate configured period and active state before interpreting due times.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Existing report schedule ID | `id` → `id` | bigint | No | identity | PK | identifier | K | Source row identity for uniqueness and lineage |
| Period | `period` → `period` | varchar(30) | No | yesterday | — | `yesterday`, `last_7_days`, `last_30_days`, `this_month`, `previous_month`, `all` | I | Window choice for scheduled export |
| Frequency | `frequency` → `frequency` | varchar(30) | No | daily | — | `daily`, `weekly`, `monthly`, `every_n_days` | I | Dispatcher recurrence |
| Time of day | `time_of_day` → `time_of_day` | time | No | 02:00 | — | local clock | I | Local scheduled clock time |
| Is active | `is_active` → `is_active` | boolean | No | True | — | true / false | I | Schedule active flag |
| Last run at | `last_run_at` → `last_run_at` | timestamptz | Yes | — | — | UTC instant | I | Prior dispatch time |
| Next run at | `next_run_at` → `next_run_at` | timestamptz | Yes | — | — | UTC instant | I | Next expected dispatch |

### DD28 · Existing generated report

[analytics.AnalyticsGeneratedReport](../../../backend/apps/analytics/models.py) → `analytics_analyticsgeneratedreport`. Job status is separate from BI freshness. Exclude file path, error text and requester. A claim can be retried.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Existing generated report ID | `id` → `id` | uuid | No | uuid4 | PK | identifier | K | Source row identity for uniqueness and lineage |
| Schedule | `schedule` → `schedule_id` | bigint | Yes | — | FK analytics_analyticsreportschedule.id SET_NULL | identifier | K | Optional schedule reference |
| Report type | `report_type` → `report_type` | varchar(30) | No | — | — | `sales`, `orders`, `payments`, `products`, `support`, `returns`, `reviews` | I | Existing export family |
| Period | `period` → `period` | varchar(30) | No | yesterday | — | `yesterday`, `last_7_days`, `last_30_days`, `this_month`, `previous_month`, `all` | I | Selected export window |
| Status | `status` → `status` | varchar(30) | No | pending | — | `pending`, `processing`, `success`, `failed` | I | Report lifecycle |
| Rows count | `rows_count` → `rows_count` | integer | No | 0 | — | count ≥ 0 | I | Recorded output rows, not financial events |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | I | Anchor for scheduled period semantics |
| Started at | `started_at` → `started_at` | timestamptz | Yes | — | — | UTC instant | I | Claim time used for retry ownership |
| Completed at | `completed_at` → `completed_at` | timestamptz | Yes | — | — | UTC instant | I | Job completion when recorded |

### DD29 · Administrative evidence

[rbac.AdminLog](../../../backend/apps/rbac/models.py) → `rbac_adminlog`. Current grant changes need independent authorization checks. This log is for restricted investigation only and cannot certify BI access. Exclude IP, agent string and details.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Administrative evidence ID | `id` → `id` | bigint | No | identity | PK | identifier | R | Source row identity for uniqueness and lineage |
| Action | `action` → `action` | varchar(50) | No | — | — | `assign_role`, `remove_role`, `approve_seller`, `reject_seller`, `suspend_user`, `activate_user`, `change_permission`, `create_role`, `delete_role`, `delete_user`, `update_role` | R | Recorded administrative operation |
| Created at | `created_at` → `created_at` | timestamptz | No | insert time | — | UTC instant | R | Action recording time |

### DD30 · Demo provenance

[analytics.MarketplaceDemoRun](../../../backend/apps/analytics/models.py) → `analytics_marketplacedemorun`. Restricted control context only. The [seed command](../../../backend/apps/analytics/management/commands/seed_marketplace_demo.py) uses PK 1 by convention. The table does not enforce a singleton or a unique fingerprint. Validate the [ownership inventory](../../../backend/apps/analytics/marketplace_demo/ownership.py) inside the source boundary. No raw fields enter Desktop.

| Business field | Django → column | PostgreSQL | Null | Default | Keys and deletion | Domain or unit | Class | Meaning and analytical use |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Run ID | `id` → `id` | bigint | No | identity | PK | identifier | R | Locate the expected installation record |
| Fixture specification | `fingerprint` → `fingerprint` | varchar(64) | No | — | — | SHA-256 hex | R | Compare expected seed parameters upstream. This cannot verify row contents. |
| Scenario reference date | `as_of` → `as_of` | date | No | — | — | local calendar day | R | Anchor for simulated history, independent of extraction time |
| Created objects | `rows` → `rows` | jsonb | No | dict | — | model label to key list | R | Verify owned rows exist by model and typed PK, including string UUIDs. Empty inventory can indicate incomplete cleanup. |
| Generated media | `files` → `files` | jsonb | No | list | — | file list | R | Installation integrity only. Exclude paths. |
| Existing profiles | `reused_stores` → `reused_stores` | jsonb | No | list | — | reuse records | R | Identify pre-existing sellers, changed fields and summary deltas. Reuse does not transfer ownership. |
| Installation summary | `report` → `report` | jsonb | No | dict | — | run summary | R | Cross-check expected counts and reuse, never derive financial amounts |

DD27–DD29 provide context for scheduling, existing exports and access investigations only. They supply no analytical fact or KPI.

## Proposed reporting fields

These are logical outputs only. No operational field or physical database object is implied. Derived columns have no automatic defaults. A missing required derivation fails the applicable release gate. Model keys and date roles are defined in [Dimensional model](../architecture/DATA_MODEL.md).

| Field | Type and null rule | Derivation and quality rule | Use and class |
| --- | --- | --- | --- |
| BatchKey | text, required | One immutable approved manifest per version, distinct from a Celery task ID | Reproducibility · I |
| ProvenanceClass | controlled text, required | Synthetic, operational, mixed or unknown from approved source checks. Mixed and unknown block promotion. | Batch scope · I |
| CutAtUTC | aware timestamp, required | Consistent observation time, never the latest row update | Age and quality · I |
| EventDateKey | integer, required on recognized events | Gregorian YYYYMMDD derived after timezone conversion, matching the date dimension | Event filtering · I |
| CurrencyKey | controlled text, required for amounts | Uppercase authoritative code with explicit agreement across related sources | Currency partition · F |
| AccountKey | opaque text, nullable only outside cohort analysis | Approved identity mapping with a deletion policy, never a raw account identifier | Distinct customers · K |
| SellerKey | surrogate, required on attributed rows | Resolve the DD07 checkout or DD10 allocation account against DD02.user_id. Require agreement where both exist. Reconcile linked DD12 postings independently. Never substitute profile ID. | Checkout scope · K |
| LedgerEnabled | Boolean, required | Effective Django configuration at the cut, recorded separately from history | Comparator selection · F |
| RefundMode | controlled text, required | Confirmed, verified empty, legacy-only, mixed or incomplete from the [coverage gate](../architecture/TRD.md#refund-evidence-gate) | Observed evidence · F |
| FinancialGate | controlled text, required | Pass only with complete compatible evidence and exact parity. Preserve both outcomes and reason counts. | Promotion guard · F |
| AttributionState | controlled text, required | Complete, missing or rejected, based on line and capture conservation | Suppress incomplete claims · F |
| AvailableUnits | integer, required for observed positions | DD16.quantity less DD16.reserved_quantity, require a nonnegative result | Stock planning · I |
| RegionGroup | reviewed code, optional P3 | Map restricted DD06 fields upstream and remove raw location. Unknown unless reliable. | Aggregate geography · K |
| ControlDelta | exact decimal per currency, nullable if incomparable | Candidate minus independently calculated approved control for the same scope | Block unexplained variance · F |

See [Technical architecture](../architecture/TRD.md) for the boundary between upstream evidence and allowed report data. [Data lineage](../architecture/DATA_LINEAGE.md) traces the released outputs through that boundary.
