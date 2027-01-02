# Financial system

Verified on 1 January 2027 against the source of `main` ([`4cd0cfdc`](https://github.com/sinamoghtaderfar/mallbyte/commit/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13)) and of the [candidate](../PROJECT_STATUS.md#revisions) ([`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55)). This page explains how Mallbyte records money. It states only rules that the code implements. Where no rule exists, it says so.

**In short**

- Mallbyte **records** money and never moves it. No payment provider is connected, and nothing in the code starts a transfer to a customer or seller.
- The seller ledger is **switched off by default** (`SETTLEMENTS_LEDGER_ENABLED`). Without it there are no item allocations, no seller balances, and a refund cannot be confirmed for a new order.
- The application never edits or deletes a posted allocation, ledger entry, refund or payout. The ledger knows only sales, refunds and payouts. There is no entry for a manual correction.
- On `main` the seller of a past sale is read from the catalog in several places. [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) records the seller at checkout. **It must be merged before any financial report is trusted per seller.**
- No financial result is certified. The checks compare records inside the database, not with a bank or processor.

## What is recorded

```mermaid
flowchart LR
    C["Checkout<br/>order, lines, reserved stock"] --> P["Payment attempt<br/>pending"]
    P -->|signed capture, or mock in development| S["Captured payment"]
    C -->|ledger on| A["Item allocation<br/>immutable split of each line"]
    S -->|ledger on| L["Seller ledger<br/>sale credit"]
    A --> L
    R["Return request<br/>approved amount"] -->|signed refund confirmation| F["Confirmed refund<br/>with item lines"]
    A --> F
    F --> L2["Seller ledger<br/>refund debit"]
    L --> E["Payout eligibility"]
    L2 --> E
    E -->|signed payout confirmation| O["Confirmed payout"]
    O --> L3["Seller ledger<br/>payout debit"]
```

| Record | Model | Meaning |
| --- | --- | --- |
| Order, order line | `orders.Order`, `orders.OrderItem` | What was bought, at which price, from which warehouse. Name, number and price are copied at checkout |
| Payment, payment event | `payments.Payment`, `payments.PaymentEvent` | One attempt to pay an order, and its append-only history |
| Item allocation | `settlements.ItemAllocation` | How the order total splits into merchandise, discount, shipping, tax, commission and seller credit for one line |
| Confirmed refund, refund line | `settlements.ConfirmedRefund`, `settlements.RefundAllocation` | A refund that a trusted system confirmed, and its split by order line |
| Ledger entry | `settlements.SellerLedgerEntry` | One credit or debit of a seller: `sale`, `refund` or `payout` |
| Confirmed payout | `settlements.ConfirmedPayout` | Proof of a transfer that already happened outside Mallbyte |
| Audit run, audit alert | `settlements.FinancialAuditRun`, `settlements.FinancialAuditAlert` | Results of the automatic reconciliation |

Columns, types and constraints are in the data dictionary of the candidate: [orders](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/architecture/data/orders.md), [payments](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/architecture/data/payments.md), [returns](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/architecture/data/returns.md), [settlements](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/docs/architecture/data/settlements.md).

All amounts are decimals. Checkout creates IRR amounts only. The ledger and the reports keep currencies apart and never convert them.

## States

| Object | States and allowed changes |
| --- | --- |
| Order | `pending_payment` → `paid` → `processing` → `shipped` → `delivered`. An unpaid order can become `cancelled`. Cancelling a shipment can take the order back to `processing` or `paid`. `refunded` follows only from confirmed refunds of the full amount |
| Payment | `pending` → `success`, `failed` or `cancelled`. `failed` → `cancelled`. `success` → `refunded` |
| Return | `submitted` or `under_review` → `approved`, `rejected` or `cancelled`. `approved` → `waiting_for_item` or `item_received`. `waiting_for_item` → `item_received`. `item_received`, `inspecting` or `refund_pending` → `refunded` |

No normal workflow sets a return to `under_review`, `inspecting`, `refund_pending`, `replaced` or `closed` today. The names are kept ([ARCH-007](../architecture/FINDINGS_REGISTER.md#final-remediation-status)). Replacement, repair and store credit are wishes a customer can express, not implemented workflows. Cancelling a **paid** order is not supported. State diagrams: [domain model](../architecture/DOMAIN_MODEL.md#order).

## Checkout

Everything below happens in one database transaction. If one step fails, nothing remains.

1. Lock the cart and its lines. A repeated request with the same key returns the earlier order.
2. Lock the sellers, products and store profiles, and check again that each product may be sold.
3. Reserve stock in the first active warehouse that can serve the whole line.
4. Create the order. Shipping is `CHECKOUT_SHIPPING_COST` of the server, and tax is zero because no tax rule exists. A client cannot set prices, discounts or shipping.
5. Apply one discount code, if given, with its limits.
6. With the ledger on: write one [allocation](#item-allocations) per line.

The reservation ends after 30 minutes (`ORDER_RESERVATION_TTL_SECONDS`). A job releases expired orders every minute. Payment is refused from the moment of expiry, whether or not the job has run. Details: [checkout integrity](../../backend/docs/CHECKOUT_INTEGRITY.md).

An order can contain lines of several sellers. Each seller gets their own fulfillment record and sees only their own lines.

## Seller ownership

Who sold a line decides who sees it, who ships it and who is paid.

| | On main | Candidate, awaiting merge ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) at [`2f2776c4`](https://github.com/sinamoghtaderfar/mallbyte/commit/2f2776c4ff61f47a80eac6f28de98f7af2ceeb6b), adjusted by [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84)) |
| --- | --- | --- |
| Source for a new order | Seller order lists, returns and shipping read the product's **current** seller. Seller reports use the allocation where one exists, otherwise also the product's current seller | `OrderItem.checkout_seller`, written at checkout whether the ledger is on or off |
| Later change | Giving a product to another seller moves its past sales with it, except in reports of allocated lines | A database trigger refuses any later change of the recorded seller |
| Older lines | Current product seller | The seller of the allocation. Without one, or if two sources disagree, the line is **unresolved** |
| Unresolved line | Does not exist as a state | Hidden from everyone who acts as a seller. Statement, CSV and payout check answer 409 if such a line affects a balance. New capture and shipping are refused until it is reviewed |
| Backfill | - | None. The current catalog never proves a past sale |

No interface lets a user move a product to another seller today, so the defect needs a direct database change. It was shown on synthetic data, not in production.

How unresolved lines may be decided later is described in the [ownership plan](https://github.com/sinamoghtaderfar/mallbyte/blob/23656968cfffd9a1b81b01ef56384bd4937eb043/docs/performance/pre-pillow/remediation/ownership-plan.md). Nothing in it has been carried out. Full rules: [historical seller ownership](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/HISTORICAL_SELLER_OWNERSHIP.md).

## Item allocations

With the ledger on, checkout splits the final order total over the lines, once, in [services.py](../../backend/apps/settlements/services.py):

| Value of a line | Rule |
| --- | --- |
| `gross` | Price × quantity at checkout |
| `discount`, `shipping`, `tax` | The order's amount, shared by gross value. Leftover cents go to the lines with the largest remainder, in a fixed order |
| `merchandise_net` | `gross` − `discount` |
| `commission` | `merchandise_net` × the store's commission rate at checkout, rounded half up to 0.01. The rate is 0 to 100 %, 10 % by default |
| `seller_payable` | `merchandise_net` − `commission` |
| `charged` | `merchandise_net` + `shipping` + `tax` |

The sum of `charged` must equal the order total, otherwise checkout fails. Shipping and tax belong to the platform under the current policy.

**Example.** A line of 1,000 IRR with a discount of 100 and 10 % commission: merchandise 900, commission 90, seller credit 810.

An allocation is never changed afterwards. A later change of the commission rate affects new orders only.

## Payment and capture

A customer creates a payment attempt for an unpaid, unexpired order. A second request returns the same pending attempt. Only the provider `mock` can be chosen, because no other is connected.

| Way to confirm a payment | Where it works |
| --- | --- |
| `mark-success` | Development only. Production forces `SETTLEMENTS_ALLOW_MOCK_SUCCESS` to false |
| Demo gateway | Development only, with `SETTLEMENTS_DEMO_ENABLED` |
| Signed message to `/api/settlements/integrations/capture-confirmed/` | The intended way for an external payment adapter. **No adapter exists** |

A successful capture does all of this in one transaction: turn the reservation into a sale, mark the payment and order as paid, post the seller credits if the ledger is on, open the fulfillment of each seller, cancel other attempts, and write history and notification.

It is refused if the amount differs, the reservation has expired, the order was already paid or is no longer waiting for payment.

What happens when a signed capture arrives but cannot be completed:

| | On main | Candidate, awaiting merge ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) |
| --- | --- | --- |
| Ledger off | 503, nothing is stored | 503, but the signed receipt is stored first |
| Reservation expired, order cancelled or another conflict | 409, nothing is stored | 409. The receipt stays as `capture_received` and `capture_requires_review` |
| Amount, currency, provider or reference differ | 409 | 409 and a `capture_discrepancy` event |
| Order with a receipt under review | - | Cannot be cancelled, expire or be paid again until someone decides |

The receipt is committed on its own before stock and ledger are touched, so a real payment cannot disappear because a later step fails. For #105 see [notice delivery limits](#candidate-amendment-2-january-2027). Operators must still review [capture exceptions](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/HISTORICAL_SELLER_OWNERSHIP.md#operational-review-of-capture-exceptions).

## Signed messages

Three endpoints accept confirmations from a trusted adapter: capture, refund and payout. Each has its own secret of at least 32 characters. The signature covers the time and the whole body (HMAC-SHA256). The body is at most 64 KiB and the time may differ by at most 300 seconds. A wrong signature gives 403, a conflict 409, and a switched-off ledger 503. A user session gives no access to them.

## Returns and refunds

1. The customer asks for a return of lines that their seller has delivered. The request reserves quantity and amount, so that two requests cannot claim the same unit.
2. Staff with `manage_returns` approve an amount, at most what was requested. A smaller amount is shared over the lines in proportion. A request covers the discounted merchandise only, not shipping or tax.
3. The item is received. Stock does **not** go back on sale by itself. That is a [separate, one-time decision](../../backend/docs/RETURN_INVENTORY_RESTORATION.md).
4. A signed refund confirmation records the refund with its lines, and debits the sellers.
5. Staff mark the return as refunded. This works only if the valid confirmed refunds equal the approved amount exactly.

Rules of a confirmed refund (`post_verified_refund`):

- It needs a captured payment, a return of the same order, the payment's currency, a processor reference, a key and a time with zone.
- Its lines must add up to the amount. Merchandise, shipping and tax of a line can never exceed what was charged for it, and the line can never exceed its approved amount.
- It can be partial. Payment and order become `refunded` only when confirmed refunds reach the captured amount.
- The seller gives back a share of the merchandise only, never of shipping or tax: seller credit × refunded merchandise ÷ merchandise, rounded half up. The refund that uses up the merchandise takes the exact rest. The platform gives back its commission by the same rule.
- The original sale credit must have been posted.

**Example.** Merchandise 100, commission 10, seller credit 90. A refund of 40 debits the seller 36 and returns 4 of commission.

**With the ledger off** new orders have no allocations, so no refund can be confirmed and a return cannot be marked as refunded. This is deliberate: a status change is not proof of a payment.

A refund made outside this path, such as a payment that only carries the status `refunded`, is called a **legacy reversal**. Reports show it separately as unverified.

## Seller ledger and payouts

| Entry | Sign | Written by | Unique key |
| --- | --- | --- | --- |
| `sale` | + | Capture, one per allocation | `capture:<payment>:<allocation>` |
| `refund` | − | Confirmed refund, one per refunded line with a seller share | `refund:<refund>:<allocation>` |
| `payout` | − | Confirmed payout | `payout:<payout>` |

The balance of a seller is the sum of their entries in one currency. There is no stored running total. The fields `total_sales`, `total_orders` and `balance` of the store profile are **not** this balance. Only the demo generator fills the stored values ([observation](../DOCUMENTATION_SYNC_REPORT.md#possible-defects)). See the [replacement profile contract](#candidate-amendment-2-january-2027).

**How much can be paid out** ([settlement_policy.py](../../backend/apps/settlements/settlement_policy.py)):

- A sale counts after delivery plus `SETTLEMENTS_PAYOUT_HOLD_DAYS` (14 by default), and only while no return of that line is open.
- Refunds and payouts always count at once.
- The result is the smaller of the ledger balance and the eligible credits minus all debits, and never below zero.

The calculation only answers a question. A payout is recorded when the external system confirms a transfer. It is refused if it exceeds the eligible amount (ledger on) or the ledger balance. If the money has already left, the operator has to reconcile it by hand. The system never ignores such a message silently, but it also does not store the refused payout.

Undecided and therefore not implemented: a payout calendar, minimum amounts, bank files, reserves beyond open returns, negative balances after a payout, tax and accounting recognition.

## Repeated requests

| Operation | Key | Same request again | Same key, other content |
| --- | --- | --- | --- |
| Checkout | `Idempotency-Key` header or `idempotency_key`, 8 to 128 characters, per customer | Returns the same order | 400 |
| Payment attempt | One pending attempt per order and provider | Returns the pending attempt | - |
| Capture | Provider and reference, unique among captured payments | Accepted without a second effect | 409 |
| Refund | `idempotency_key`; the processor reference is also unique per payment | Returns the same refund | 409 |
| Payout | `idempotency_key` and external reference, both unique | Returns the same payout | 409 |
| Automatic audit | `daily:<date>` or `manual:<id>` | Returns the finished run | Refused |

The key is optional. On main the web client omits it and a second request can find an empty cart. The #106 client reuses a key for the same purchase while the form remains mounted. See [checkout replay](../../backend/docs/CHECKOUT_INTEGRITY.md#candidate-amendment-2-january-2027).

## Locks and concurrency

Every operation locks its rows in a fixed order, checks again after locking, and writes in one transaction. The database also refuses a second successful payment of an order, a negative stock and a duplicate ledger entry.

| Operation | Order of locks in the candidate | Difference on main |
| --- | --- | --- |
| Checkout | Buyer (shared), cart, cart lines, sellers (shared), products, store profiles, stock, discount | Seller accounts are locked exclusively, so a purchase waits for every open request and report of its seller ([#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53)) |
| Capture | Order, payment, claim on the provider reference, stock by product and warehouse, fulfillments | No claim on the reference ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)) |
| Cancel or expire | Order, stock, discount use, pending payments | Same |
| Refund | Sellers in ID order (shared), ledger lock per seller, order, payment, return, allocations, return lines | Order first, sellers last, exclusively ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83)) |
| Payout | Seller (shared), ledger lock | Seller exclusively ([#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83)) |

What this means in practice:

- In the candidate a purchase no longer waits for the requests and reports of its seller, and two sellers who buy from each other no longer block each other. Two purchases from one store still run one after the other, because the store profile stays locked until the first one is saved. Measured on synthetic data: [PERF-11](../performance/STATUS.md#perf-11).
- A refund and a payout of the same seller run one after the other. Each checks the balance that the other left behind. Two payouts of one seller wait for each other. On large data this takes seconds.
- Checkout no longer waits for a refund or payout of its seller ([#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83)).
- A refund that touches several sellers locks them all in the same order and cannot deadlock with another refund.

The tests use real PostgreSQL connections: [testing](../testing/README.md#concurrency).

## Reports and exports

| Report | Path below `/api/` | Permission | In the candidate |
| --- | --- | --- | --- |
| Platform cash flow | `analytics/financial/`, `dashboard/`, `timeseries/`, `breakdown/` | `view_platform_analytics` | 12 s, one slot |
| Platform export | `analytics/export/` | `export_analytics` | 45 s, one slot |
| Seller merchandise | `analytics/seller/…` | `view_seller_analytics` and an approved store | 12 s, one slot |
| Statement, payout eligibility | `settlements/seller/statement/`, `payout-eligibility/` | Same | 12 s, one slot. 409 if a row cannot be explained |
| Statement as CSV | `settlements/seller/export/` | Same | 45 s, one slot |
| Reconciliation, alerts, readiness | `settlements/admin/…` | `view_platform_analytics` | 12 s, one slot |
| Balances of all sellers | `settlements/admin/balances/` | `view_platform_analytics` | 12 s, no slot needed |
| CSV of reconciliation and balances | `settlements/admin/…/export/` | Also `export_analytics` | 45 s, one slot |
| Scheduled and generated reports | `analytics/…` report routes | `manage_analytics_reports`, `manage_analytics_schedules` | Run in the worker, outside these limits |

A seller always gets their own data. A `seller_id` in the request is never used.

**On main** these requests have no limit of their own. A large report can run until Gunicorn stops the process after 60 seconds.

**In the candidate** ([#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49), [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79), [#60](https://github.com/sinamoghtaderfar/mallbyte/pull/60), [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70), [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78), [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74), [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82)) a report that takes too long ends with 503 `report_timeout`, and a second report at the same time gets 503 `report_busy` with the advice to retry after five seconds. Both mean "not calculated", never "zero". The browser requests the reports of a page one after another and does not repeat them by itself. Settings and operation: [production runbook](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/docs/PRODUCTION_RUNBOOK.md).

What the numbers mean:

- **Cash flow** uses the time of capture and the time of the confirmed refund. Only valid confirmations count as verified. Legacy reversals appear in their own fields.
- **Seller merchandise** is order line value, discount and refunded merchandise of captured orders. It is not income, profit or payout.
- A refund confirmation that contradicts other records is **invalid evidence**. It is shown with one of 14 reasons and is not subtracted. Rules: [refund evidence](../../backend/docs/REFUND_EVIDENCE_REPORTING.md).

## Consistency of reports

Each report runs several queries. PostgreSQL gives each query its own snapshot (READ COMMITTED), so a payment that arrives in between can be counted in one figure and not in another. Statement CSV files are the exception in the candidate: they read all rows with one query.

**Financial snapshot consistency** means reading all figures of a report, or of a BI extraction, from one point in time. It is planned as its own correctness task after [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) and is not started. Making reports faster does not solve it.

## Reconciliation and audit evidence

The [reconciliation report](../../backend/apps/settlements/reconciliation.py) reads and never repairs. It counts all matching records and lists up to 100 sample IDs per check.

| Group | Findings |
| --- | --- |
| Ownership | `unresolved_item_ownership` (candidate only) |
| Allocations | `captured_items_missing_snapshot`, `order_snapshot_total_mismatch` |
| Sale credits | `captured_allocations_missing_sale_credit`, `duplicate_sale_credits_per_allocation`, `sale_credit_snapshot_mismatch` |
| Refunds | `refund_total_allocation_mismatch`, `refund_missing_or_incorrect_seller_debit`, `verified_refunds_exceed_captured_amount`, `invalid_confirmed_refund_evidence`, `refunded_payment_incomplete_verified_evidence`, `legacy_refunded_payment_without_evidence` |
| Returns | `return_refunded_without_verified_evidence`, `return_refunded_with_incomplete_verified_evidence` |
| Payouts and balances | `payout_missing_or_incorrect_seller_debit`, `negative_seller_balance` |
| Payments | `captured_payment_order_amount_mismatch` |

A daily job can store the result as an audit run with alerts. It is installed with `install_financial_audit_schedule`, allows four total attempts by default including the initial claim and can be started by hand by staff with `manage_analytics_reports`. See [recoverable audit jobs](../../backend/docs/FINANCIAL_AUDIT_RECOVERY.md).

Other evidence that is kept: payment events, order, fulfillment, shipment and return histories, stock movements, and the staff audit log. The database refuses to delete a product or account that an order, payment or ledger entry refers to.

`no_detected_mismatches` means that the records agree with each other. It does not mean that a bank or processor agrees.

## Who may do what

| Action | Who |
| --- | --- |
| Pay, cancel an unpaid order, request a return | The customer, for their own order |
| Cancel a payment attempt or mark it as failed | The customer, for their own attempt, or staff with `manage_payments` |
| See sales, statement and payout eligibility | A seller with `view_seller_analytics`, an active account and an approved store, for their own lines |
| Prepare and ship a line | The seller of the line, or staff with `manage_orders` or `manage_shipments` |
| See all payments or returns | `view_all_payments`, `view_all_returns` |
| Approve, receive or complete a return | `manage_returns`. A seller cannot decide on a return |
| Read platform reports and reconciliation | `view_platform_analytics` |
| Download them | `export_analytics` |
| Confirm a capture, refund or payout | Nobody through a user account. Only a signed message, and in development a [mock payment](#payment-and-capture) |
| Change a posted financial record | Nobody through the application |

All staff permissions require MFA. `is_staff` alone grants none of them. No screen or API changes the commission rate of a store: it stays at the default of 10 % unless someone changes it in the database. See [commerce permissions](../../backend/docs/COMMERCE_AUTHORIZATION.md) and [security](../security/README.md#authorization).

Before a store is closed for good, the system checks open fulfillment, shipments, returns, tickets, unsettled balances, unconfirmed payments and reconciliation findings. The records stay. See [seller offboarding](../seller-offboarding.md).

## What is still missing

| Dependency | Why it matters | State |
| --- | --- | --- |
| [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), seller of each line | Without it a per-seller figure can follow the catalog | Implemented, approved, awaiting merge. Merge with [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84), [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83), [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78) and [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79) in the [documented order](../PR_INTEGRATION_REGISTER.md#dependency-order-and-merge-plan) |
| PERF-02 | One report checks all refund evidence up to seven times. Reports of large sellers and the reconciliation of a large shop do not finish within 12 s | Not started, needs [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36). [Details](../performance/STATUS.md#perf-02) |
| PERF-03 | The payments export searches all refunds once per payment | Not started, needs [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) and PERF-02. [Details](../performance/STATUS.md#perf-03) |
| PERF-06 | Seller reports add up rows in Python | Not started. Needed as far as reports are still too slow after PERF-02. [Details](../performance/STATUS.md#perf-06) |
| Financial snapshot consistency | Figures of one report can come from different moments | Not started, needs [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) |
| Historical ownership | Older lines may have no provable seller. Production is **unknown**, because nobody has counted there | Plan written, nothing decided. Undecided lines must be quarantined, not guessed |
| Final reconciliation | All totals compared on the merged revision and signed off | Not started |
| Payment provider | Real captures, refunds and payouts | Deferred by decision ([ARCH-001](../architecture/FINDINGS_REGISTER.md), [ADR-0103](../architecture/adr/0103-payment-gateway-port.md)) |
| Policies | Tax, shipping tariffs, payout calendar, accounting recognition, recovery point | Owner decisions |

These are also the conditions for [Power BI](../../business-intelligence/docs/READINESS_CHECKLIST.md).

## Sources

| Topic | Source |
| --- | --- |
| Allocation, capture, refund and payout | [services.py](../../backend/apps/settlements/services.py) |
| Signed messages | [gateway_bridge.py](../../backend/apps/settlements/gateway_bridge.py) |
| Refund evidence | [refund_evidence.py](../../backend/apps/settlements/refund_evidence.py), [record](../../backend/docs/REFUND_EVIDENCE_REPORTING.md) |
| Ownership (candidate) | [orders/ownership.py](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/orders/ownership.py), [settlements/ownership.py](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/settlements/ownership.py) |
| Report limits (candidate) | [report_deadlines.py](https://github.com/sinamoghtaderfar/mallbyte/blob/f5994ce7fb83383e61c39940e284111ade819e55/backend/apps/common/report_deadlines.py) |
| Returns | [customer workflows](../../backend/docs/CUSTOMER_RETURN_WORKFLOWS.md), [refund consistency](../../backend/docs/REFUND_CONSISTENCY.md) |
| Decisions | [ADR-0005](../architecture/adr/0005-ledger-flag-and-signed-bridge.md), [ADR-0103](../architecture/adr/0103-payment-gateway-port.md) |

## Candidate amendment, 2 January 2027

The proposed seller profile counts distinct orders containing at least one attributable line, including cancelled and pending orders as in the demo. This is a count of recorded participation. Unknown or contradictory lines grant no attribution. One grouped read covers a seller page. The profile's old scalar sales and balance fields return null. The store record has no currency, verified financial cut-off or approved single sales measure. See the seller analytics and statement routes above for authorized merchandise and checked ledger balances by currency. An unavailable balance must never be formatted as zero. Store settings expose no such figures.

The existing finance clearance already rechecks each currency, missing allocations for captured sales, payment evidence and reconciliation under final locks. A nonzero legacy figure is a conservative veto only. A zero legacy figure cannot authorize closure. Payouts use checked entries and eligibility independently. Review unknown ownership platform-wide before closing accounts. Never assign unknown lines from catalog ownership.

Each new signed capture review event schedules one in-app alert after commit. Recipients are active, undeleted staff with live payment management rights or active superusers. The alert contains no transaction identifiers or payment data. The in-app channel and payment preferences can suppress delivery. Missing qualified staff, callback interruption or a delivery failure can also leave a receipt without a notice. Inspect the event history directly, including receipts from before this change. Check for subsequent capture success before acting. Delivery errors log a generic warning signal. No automatic decision or movement of funds follows a notice.
