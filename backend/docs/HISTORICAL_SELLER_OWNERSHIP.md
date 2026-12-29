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
| Payment and shipping | Payment APIs keep customer and explicit commerce permission checks. Payment, return and support forms scope related transaction IDs before validation. Capture requires a resolved owner for every item and initializes the corresponding fulfillments. Staff shipment eligibility and creation reject any unresolved line, including on mixed orders. A genuinely itemless order retains the legacy workflow. Linked shipment transitions check the seller and order. |
| Returns | List, detail and private evidence require matching request, buyer, order, line and upload author. Sellers see only linked customer evidence and own-line refund amounts. No seller access to private labels or return decisions. Customer eligibility checks historical delivery or the existing whole-order delivered rule. |
| Reviews | Public responses keep verified purchase status and omit the purchaser name, account and order item links. The author and authorized moderators retain their view. |
| Merchandise analytics | Dashboard, time series and products use live `view_seller_analytics` and the authenticated ID. `seller_id` input never switches scope. `accounting_notes.seller_ownership_source` is `historical_line_snapshots`. `financial_coverage` is `allocated`, `limited` for any included line without allocation, or `unavailable` for no attributable events. No metadata describes excluded lines. See the separate [refund evidence status](#seller-merchandise-evidence). |
| Statements, CSV and eligibility | Require the same seller permission. [Check ledger linkage](../apps/settlements/ownership.py) for sales and refunds, and original confirmation keys for payouts. An unresolvable posting produces a generic HTTP 409 instead of an incomplete statement. Eligibility checks the requested currency. Global ledger balances remain intact. |
| Closure | Personal case history retains decisions and reapplication. Operational totals and reconciliation findings are for authorized reviewers. Account retirement recognizes checkout evidence even if seller flags and product ownership change. |
| Other channels | Customer notices target the order or return customer. Scheduled platform reports, financial monitoring, balances and raw exports retain their separate permission checks. Private responses use `private, no-store`. Browser panels reset when the authenticated account changes. |

## Pending orders and capture exceptions

Payment creation checks eligibility again under the order lock. [Payment completion](../apps/payments/models.py) repeats the check before releasing any reservation. Every line needs a historical owner, even with the ledger off. With the ledger enabled every line also needs a financial allocation. A consistent legacy allocation alone suffices. The itemless shipment path remains available. A stale fulfillment, incompatible fulfillment state or active dispatch outside the seller fulfillments requires review. A cancelled or returned legacy shipment does not prevent a new dispatch.

A rejected local transition leaves stock, order, postings and fulfillment untouched. Prior paid orders keep their existing status and evidence. Shipping and seller access still require their own checks. Never charge a buyer again to work around an ownership hold.

The [signed capture bridge](../apps/settlements/gateway_bridge.py) relies on an upstream adapter to verify the provider's final transaction. The bridge validates the signed request and matching payment fields. The adapter must retain the original evidence, including reports that cannot be matched to a local payment. A callback never transfers funds.

| Input or transition | Evidence and order state | Stock, accounting and response |
| --- | --- | --- |
| Missing or invalid signature, stale signature, malformed body or disabled mock provider | No trusted receipt. A bearer token cannot authorize this endpoint. | No effects. Signature errors return 403, validation errors 400 and disallowed mock captures 409. |
| Signed report with a known payment but conflicting provider, amount, currency, prior reference or confirmation details | Keep a distinct `capture_discrepancy` for authorized review when the provider is allowed. It cannot satisfy a payment, replace a receipt or establish a hold on its own. Unknown payment IDs remain upstream exceptions. | No effects. Reconciliation response 409 when enabled. |
| Matching signed capture on an unposted attempt | Commit `capture_received` under the order and payment locks. The unposted receipt itself blocks competing success, failure of that attempt, order cancellation and automated expiry. | The receipt alone consumes and releases nothing. Ledger-off callbacks retain evidence and return 503. Refund and payout bridges remain disabled in that mode. |
| Internal rejection, including expired reservation, inconsistent shipment, unresolved owner or posting failure | Keep the receipt and record `capture_requires_review`. A previously failed or cancelled attempt retains its state. | Roll back stock, ledger, fulfillment and notifications together. Business rejection returns 409. Unexpected errors propagate after review recording. |
| Successful internal transition or identical successful replay | Existing `payment_success` and payment state establish completion. An audit event remains historical after resolution. | One sale per eligible allocation, one stock mutation and the usual notification policy. A matching replay returns 200 without repeating those effects. |

Receipt intake and posting use two transactions. The first requires a durable commit. The HMAC-only route owns both transactions even when an incidental Bearer header is present. Both take the order lock before the payment lock. A transaction-scoped PostgreSQL advisory lock serializes provider and reference claims across orders. All decisions use the actual reference and stored fields. The successful-payment unique constraint stays in place. If expiry won first, the late receipt preserves the customer obligation without reopening a cancelled order or recreating a released reservation. If the receipt won first, cancellation rechecks under lock even for a previously selected expiry candidate.

### Operational review of capture exceptions

1. Authorized payment reviewers with `view_all_payments` or `manage_payments` inspect payment events and reconcile the provider, reference, amount, currency and confirmation time with the original order. Check unposted `capture_received` events even without a review marker. A process interruption can occur between the two commits. Escalate conflicting reports and unlinked payment IDs to the integration operator. Keep provider records outside application logs.
2. Prioritize outstanding holds. A pending order can retain inventory beyond its reservation deadline until operations resolves the customer obligation. Review the stock hold, shipment, historical owner and any prior postings promptly. Never request another charge as a recovery step.
3. After resolving a transient failure, the trusted adapter may sign a fresh delivery of the identical business event. It must preserve the original confirmation time and reference. Replay still requires a valid reservation, consistent evidence and enabled posting. Conflicting references on an unposted attempt prevent automatic completion.
4. Escalate expired reservations, cancelled orders and unresolved conflicts for separately authorized fulfillment or external refund reconciliation. Record the outcome and obtain explicit approval for any required inventory correction. This change has no automatic timeout for trusted holds, manual bypass, owner backfill, refund instruction or ledger rewrite. Database unavailability before the receipt commit still requires adapter retention and retry.

## Seller merchandise evidence

The v2 numeric fields retain their definitions. The [canonical validator](../apps/settlements/refund_evidence.py) checks a whole confirmation, including the return lifecycle, payment, currency, cumulative limits, proportional reversals, final remainder and seller debits. Only then can an attributable allocation contribute its merchandise reversal at confirmation time. Dashboard, time series and product reports apply the same rule. A single mixed confirmation can be invalid as a whole. Each seller sees only their own eligible lines and a generic status.

[Seller analytics](../apps/analytics/seller_services.py) checks invalid confirmations in the same half-open confirmation window as monetary reversals. It discovers them from `ConfirmedRefund` even with zero or only some `RefundAllocation` rows. The [canonical classifier](../apps/settlements/refund_evidence.py) remains the sole financial validity rule.

- Use the original return items on the return order and their historical sellers. A missing breakdown for A leaves unrelated seller B unchanged on a shared payment. A malformed allocation pointing at B cannot redirect A's exception. Invalid mixed confirmations affect each linked seller. Valid partial refunds may cover a subset of approved items.
- Without return items on that order, use attributable allocation links only where the payment and return order agree. A line with unresolved ownership grants no seller visibility. Never substitute the catalog owner or the entire payment as a line owner.
- With no usable item links on either side and matching order headers, the seller of a particular reversal cannot be established. Withhold certainty for reports covering that order using the generic `unavailable` status. Assign no reversal, reason or amount to any seller. A directly relevant invalid confirmation takes precedence as `incomplete`.
- Status applies to the whole selected report. Monetary buckets remain separate by currency. Invalid evidence cannot create a currency bucket. A report-wide hold can suppress display in another currency within the same report. Complete independent financial certification still requires the source records and a consistent reporting cut.

| `accounting_notes.refund_evidence` | Meaning for the selected period |
| --- | --- |
| `validated` | Allocated population with no relevant invalid or ambiguous confirmations in the period. A zero verified subtotal is possible. This cannot prove completeness of upstream records. |
| `incomplete` | At least one attributable confirmation lacked valid evidence, even if its entire breakdown was missing. Numeric fields contain only the supported allocated reversals and any applicable legacy convention. Never present these subtotals as complete. No seller-facing reasons, missing amounts, event counts or other sellers' details. |
| `unavailable` | Limited or absent coverage, or no usable line attribution for a relevant order-level exception. A zero discount on an unallocated line is a calculation convention. Whole-payment legacy reversals are unverified. |

The browser displays net, refunds and chart CSV only when all three reports have `financial_coverage=allocated` and `refund_evidence=validated`. Gross and units can remain available. An empty result cannot establish zero sales. These labels do not certify financial reports. [Platform cash flow v2](REFUND_EVIDENCE_REPORTING.md) retains its own event clocks and diagnostic fields.

## Statements, eligibility and consistency

[Statement checks](../apps/settlements/ownership.py) require historical ownership and [financial reconciliation](../apps/settlements/reconciliation.py). Each positive sale needs a matching capture key, paid payment, order, allocation, currency, amount, line arithmetic and a unique credit. Refunds need valid confirmation evidence and matching posting identity. Check payout reference, seller, currency and debit amount against the confirmation. Reverse checks also catch missing debits. Unexplained rows withhold the statement and CSV with a generic 409. Eligibility and a new confirmed payout check the requested currency, including direct service calls. The payout writer holds the seller's [ledger lock](CHECKOUT_INTEGRITY.md#settlement-postings-beside-checkout) and keeps existing idempotency, ledger flag and balance rules. These services never send funds. If money has moved externally, retain the receipt and reconcile any rejection before resubmission. Raw ledger balances and signed postings remain available for authorized review.

The [CSV view](../apps/settlements/views.py) authorizes under the existing bearer transaction. It checks missing debits, then evaluates line attribution and financial support with the ordered rows in one PostgreSQL cursor query. It writes batches of 1,000 into a private file that spills to temporary storage above 1 MiB. A bad row aborts the export before delivery. Only the completed file streams after the request transaction. Later writes cannot enter that file. Revocation blocks subsequent requests and cannot recall already authorized bytes. Size temporary storage for concurrent exports and protect it as financial data.

This bounds memory and avoids holding the user lock during client download. Generation still holds the lock. Separate checks, statement aggregates and independent report calls use PostgreSQL read committed snapshots. The Financial Report Snapshot Consistency task should evaluate a shared cut for these reads and authorized concurrent corrections. No cross-tenant CSV disclosure was demonstrated.

## Concurrency boundaries

Bearer reads take a shared user lock. Mutations normally take a user lock before the order and fulfillment. Capture locks the order then payment before stock and fulfillment. Confirmed payouts and refunds serialize per seller on a [ledger lock](CHECKOUT_INTEGRITY.md#settlement-postings-beside-checkout) and share the account row with checkout. Account exit locks the user and seller profile and uses bounded contention checks. Refund posting previously held the order while waiting for the seller, which could block a bearer mutation in the opposite direction.

[Refund posting](../apps/settlements/services.py) now discovers candidate allocation owners, takes the shared account locks and then the ledger locks in primary key order, then locks the order, payment, return, allocations and return lines. It validates the exact owner set and line evidence again before posting. Locking includes retired accounts so verified historical customer refunds remain possible without restoring seller access. Discovery never authorizes a refund. Failure rolls back the transaction. Existing idempotency checks remain in place. The Performance and Architecture Audit should cover callers that already hold a different actor lock, multi-account changes, implicit foreign-key locks, query plans and long exports. This fix addresses one observed inversion and makes no global deadlock guarantee.

## Review and rollout

1. Rehearse [orders 0006](../apps/orders/migrations/0006_checkout_seller.py) on a disposable restore. Check lock and index build time for `orders_orderitem`, function privileges, the nullable FK and the update trigger. The default FK index supplements existing order, allocation, ledger and payment indexes.
2. Pause affected seller traffic and checkout during cutover. Apply the migration before new readers and writers, then replace old web and worker processes together. Older inserts leave the new field null and older readers may still authorize from catalog data. Do not restore vulnerable readers to service. Preserve the column and trigger on application rollback. Reversing the migration drops captured history.
3. With `view_platform_analytics` call `GET /api/settlements/admin/reconciliation/`. Investigate `unresolved_item_ownership` counts and bounded order item samples alongside missing snapshots, posting mismatches and invalid refunds. CSV also requires `export_analytics`. A missing financial allocation and an unresolved owner are distinct findings and can overlap. Use an authorized read-only review for the full population. Never expose the samples to sellers.
4. Compare original checkout records, allocation identities and linked postings. Quarantine ambiguous lines. Hold affected shipping, payout and closure decisions for review. A wholly unknown owner cannot be assigned to any specific exit case. Review global exceptions before final clearance. Obtain a separate decision and audited migration for any proposed correction. Never reconstruct seller, commission or payment evidence from current profiles. Do not edit posted entries.
5. Verify the four locales, tenant denials and platform totals against a controlled baseline. Keep dependency security, independent review and [BI controls](../../business-intelligence/docs/architecture/DATA_LINEAGE.md#l03--products-merchandise-and-seller-ownership) as separate gates.

## Regression evidence

Run the seller analytics, commerce permission, seller order, checkout concurrency, payment, multiseller shipping, multiseller returns, settlement, review and account lifecycle suites on isolated PostgreSQL with dedicated Redis, mail and media. Use a fresh test database after transaction tests flush seeded RBAC data. Tests cover legacy allocation only, absent and conflicting sources, transfer during checkout, read and write denials, scoped downloads and exports, active permissions and administrator reconciliation. The browser test `seller-history.spec.ts` checks mobile English and Persian, incomplete data, chart export and inconsistent response scopes. `session-switch.test.tsx` switches accounts with an outstanding Axios request against the mounted finance dashboard. PostgreSQL tests cover the trigger, transfers around checkout locking, legacy payment holds, malformed postings, refunds, CSV revocation and lock ordering.

[Capture tests](../apps/settlements/tests/test_capture_receipts.py) cover durable receipt intake, a blocked expiry worker, duplicate callbacks, invalid reports, exceptions and rollback. [Seller evidence tests](../apps/analytics/tests/test_seller_refund_evidence.py) compare missing, misdirected and partial allocations against platform and export controls.

The query-count tests compare small and larger pages. Review plans at representative data volumes, especially correlated posting checks, the eligibility query and the Python merchandise aggregation. Small synthetic timings cannot establish production capacity.
