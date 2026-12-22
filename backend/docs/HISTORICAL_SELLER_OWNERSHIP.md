# Seller access to historical transactions

## Incident and trust boundary

At `4cd0cfdc` the seller merchandise report joined an unallocated order item to its current product owner. Seller order queries, fulfillment, return evidence and shipment selection also relied on that mutable relationship. The financial ledger can be disabled, so missing allocations include ordinary checkouts. On synthetic PostgreSQL data a direct reassignment took B's gross from 1,020 to 1,200 and removed A's 180 from A's report. No ordinary product transfer endpoint was established. Product creation sets the actor and the edit serializer does not accept a replacement seller. There is no evidence here of a production incident.

A current catalog association still governs listing changes, images, variants, stock alerts, active-product counts and catalog exports. An order, fulfillment or catalog association alone cannot identify the seller of one historical line. In particular, [orders 0003](../apps/orders/migrations/0003_backfill_seller_fulfillments.py) could derive order-level rows from the catalog. Keep it as migration history.

## Decision per order item

[Checkout](../apps/orders/serializers.py) revalidates the account and approved store against the locked product. It records `checkout_seller_id` in the same transaction as the reservation, order and fulfillment, irrespective of the ledger flag. A transfer waiting on that product lock can proceed after commit. If the owner changed before locking and eligibility cannot be established, checkout aborts. Replaying a checkout key returns the saved order.

[The shared query](../apps/orders/ownership.py) resolves a user ID, never a store profile ID. It runs before pagination, aggregation and object lookup. A ledger entry can contradict an allocation but cannot grant access on its own.

| Evidence | Seller access |
| --- | --- |
| Allocation and checkout agree, or legacy allocation only | Use the allocation seller unless a linked ledger entry names another seller. |
| Checkout only | Use the checkout seller. This proves identity only. Preserve gross and whole payment reversal semantics for these lines. |
| Neither source, disagreement or contradictory linked seller | Omit the line for everyone acting as a seller. No fallback to a product, fulfillment, sibling, lone store or payment. |
| Mixed order | A seller must own at least one resolved line. Only their resolved items contribute to counts and amounts. |
| Reassigned or inactive product | History stays with its recorded owner. Product deletion remains protected. |
| Disabled, deleted, suspended, missing or offboarded seller | Deny transactional seller access. Existing protected references survive. Sales restriction alone leaves approved stores able to finish obligations. |

The controls assume trusted checkout and financial writers. An administrator with database write access could forge an otherwise consistent history. Treat privileged imports, corrections and restores as reviewed changes. The new PostgreSQL trigger rejects later changes to the checkout owner, including a change from unknown to known. There is no automated backfill.

## Endpoint and service boundaries

| Area | Enforced boundary |
| --- | --- |
| Orders | `seller/`, `seller-detail/` and `seller-status/` require a live seller and the scoped order. Recheck under lock before creating or updating fulfillment. Preserve delivery fields for legitimate fulfillment. Blank the order-wide customer note and return an empty global history in the seller response. Buyer and authorized staff detail use a nullable historical `items[].seller_id`. |
| Payment and shipping | Payment APIs keep customer and explicit commerce permission checks. Payment, return and support forms scope related transaction IDs before validation. Capture initializes only attributable fulfillments. Staff shipment eligibility and creation reject any unresolved line, including on mixed orders. A genuinely itemless order retains the legacy workflow. Linked shipment transitions check the seller and order. |
| Returns | List, detail and private evidence require matching request, buyer, order, line and upload author. Sellers see only linked customer evidence and own-line refund amounts. No seller access to private labels or return decisions. Customer eligibility checks historical delivery or the existing whole-order delivered rule. |
| Reviews | Public responses keep verified purchase status and omit the purchaser name, account and order item links. The author and authorized moderators retain their view. |
| Merchandise analytics | Dashboard, time series and products use live `view_seller_analytics` and the authenticated ID. `seller_id` input never switches scope. `accounting_notes.seller_ownership_source` is `historical_line_snapshots`. `financial_coverage` is `allocated`, `limited` for any included line without allocation, or `unavailable` for no attributable events. No metadata describes excluded lines. These are coverage labels, not financial certification. |
| Statements, CSV and eligibility | Require the same seller permission. [Check ledger linkage](../apps/settlements/ownership.py) for sales and refunds, and original confirmation keys for payouts. An unresolvable posting produces a generic HTTP 409 instead of an incomplete statement. Eligibility checks the requested currency. Global ledger balances remain intact. |
| Closure | Personal case history retains decisions and reapplication. Operational totals and reconciliation findings are for authorized reviewers. Account retirement recognizes checkout evidence even if seller flags and product ownership change. |
| Other channels | Customer notices target the order or return customer. Scheduled platform reports, financial monitoring, balances and raw exports retain their separate permission checks. Private responses use `private, no-store`. Browser panels reset when the authenticated account changes. |

The merchandise contract retains its numeric fields. A zero discount on an unallocated line is a calculation convention. The UI withholds net, refund KPIs and chart CSV when coverage is limited. An empty report cannot establish zero sales. Do not equate these measures with cash, a seller balance, or independently validated reversals. [Platform refund evidence v2](REFUND_EVIDENCE_REPORTING.md) and its currency, approval, rounding and idempotency controls remain separate.

## Review and rollout

1. Rehearse [orders 0006](../apps/orders/migrations/0006_checkout_seller.py) on a disposable restore. Check lock and index build time for `orders_orderitem`, function privileges, the nullable FK and the update trigger. The default FK index supplements existing order, allocation, ledger and payment indexes.
2. Pause affected seller traffic and checkout during cutover. Apply the migration before new readers and writers, then replace old web and worker processes together. Older inserts leave the new field null and older readers may still authorize from catalog data. Do not restore vulnerable readers to service. Preserve the column and trigger on application rollback. Reversing the migration drops captured history.
3. With `view_platform_analytics` call `GET /api/settlements/admin/reconciliation/`. Investigate `unresolved_item_ownership` counts and bounded order item samples alongside missing snapshots, posting mismatches and invalid refunds. CSV also requires `export_analytics`. A missing financial allocation and an unresolved owner are distinct findings and can overlap. Use an authorized read-only review for the full population. Never expose the samples to sellers.
4. Compare original checkout records, allocation identities and linked postings. Quarantine ambiguous lines. Hold affected shipping, payout and closure decisions for review. A wholly unknown owner cannot be assigned to any specific exit case. Review global exceptions before final clearance. Obtain a separate decision and audited migration for any proposed correction. Never reconstruct seller, commission or payment evidence from current profiles. Do not edit posted entries.
5. Verify the four locales, tenant denials and platform totals against a controlled baseline. Keep dependency security, independent review and [BI controls](../../business-intelligence/docs/architecture/DATA_LINEAGE.md#l03--products-merchandise-and-seller-ownership) as separate gates.

## Regression evidence

Run the seller analytics, commerce permission, seller order, checkout concurrency, payment, multiseller shipping, multiseller returns, settlement, review and account lifecycle suites on isolated PostgreSQL with dedicated Redis, mail and media. Use a fresh test database after transaction tests flush seeded RBAC data. Tests cover legacy allocation only, absent and conflicting sources, transfer during checkout, read and write denials, scoped downloads and exports, active permissions and administrator reconciliation. The browser test `seller-history.spec.ts` checks mobile English and Persian, incomplete data and inconsistent response scopes.

The query-count tests compare small and larger pages. Review plans at representative data volumes, especially correlated posting checks, the eligibility query and the Python merchandise aggregation. Small synthetic timings cannot establish production capacity.
