# KPI definitions · Financial and operating measures

**Approval status.** This is a proposed semantic contract. No Power BI measures exist in this component. **Match** targets an existing Django result. **Derived** uses an explicitly defined analytical calculation. **Gated** requires evidence of coverage or authorization. **Blocked** lacks data or policy and must return unavailable. Phase labels indicate earliest eligibility. Finance owns monetary sign-off, operations owns physical units and the data steward owns disclosure controls.

[Common rules](#common-rules) · [Cash and sales](#cash-and-sales) · [Attribution](#merchandise-and-recognition) · [People and stock](#customers-sellers-and-stock) · [Controls](#controls-and-comparisons) · [Settlement alerts](#settlement-controls) · [Examples](#worked-reconciliation) · [Index and traceability](../../README.md)

## Common rules

Each row inherits the named contract below, including eligible states, period, aggregation scope, refund and cancellation treatment. The field codes resolve in [Source dictionary](../data-engineering/DATA_DICTIONARY.md), facts in [Dimensional model](../architecture/DATA_MODEL.md), transformations in [Data lineage](../architecture/DATA_LINEAGE.md) and audiences in [Design brief](../product/DESIGN_BRIEF.md). Dashboard names identify the primary users and report location.

1. **Time.** Evaluate against one approved cut. Use a start-inclusive, end-exclusive interval in the agreed reporting timezone, initially UTC. Financial custom ranges end at midnight following the final local day. For exact parity, use the [financial service](../../../backend/apps/analytics/financial.py) response window. Its rolling snapshot includes the current clock tick by using an exclusive bound one microsecond later. Today, week, month and year cover 1, 7, 30 and 365 local dates through that instant. Scheduled [calendar windows](../../../backend/apps/analytics/services/common.py) and complete calendar comparisons are separate.
2. **Refresh.** Recalculate all available rows on each approved daily review, flagging age over 24 hours. Historical measures require sufficient earlier cuts or complete event history. Audit and inventory show their own latest observation. Blocked measures have no operational refresh. Late events restate impacted periods with a version record.
3. **Money.** Group by uppercase authoritative currency. Return blank for a scalar amount across several currencies. No global FX total. Keep source whole IRR and two-decimal ledger precision, use exact decimal controls and half-up money formatting to two places at display. Preserve split rounding. Use integer counts, signed units and ratios computed before display rounding. Present ratios as percentages. Counts and physical quantities have no monetary unit.
4. **Missing values.** Blank for unknown scope, invalid denominator, suppressed data or incomplete evidence. Use zero only for an observed, validated scope with no qualifying events. Show an empty-state message when no records match. A known currency with refunds alone may have zero captures. Never convert missing timestamps or amounts to zero. Exclude invalid rows from computation, count exceptions and withhold affected certification.
5. **Filters.** Apply authorization before user filters. A period, provider or currency selection applies only to compatible facts. Show active restrictions. Keep mock data clearly labeled. For parity include the same providers as Django, then apply any explicit exclusion consistently on both sides. A provider label is not evidence that real funds moved.

P1-lite exercises the P1 definitions of K01, K02, K03 and K24 on synthetic data. Coverage controls run before any visual. Keep the same formulas, precision and tests on expansion.

| Code | Source fact, recognition and filters |
| --- | --- |
| O | F01 by DD06.created_at, any current order state including pending, cancelled and refunded. Status is evaluated at cut. No provider, product, seller or inferred order currency filtering. |
| C | F02 by DD08.paid_at. Only success and refunded with eligible time. Exclude pending, failed and cancelled. A refund never removes the historical capture. Filter currency and provider. |
| A | F10 by DD08.created_at, all five states. Analyze attempts independently of order status. Filter currency and provider. |
| R | Certified F03 uses DD09.confirmed_at including partials. Resolve provider through payment. Exclude requests, approvals, cancellations and header mirrors. Django adds unconfirmed DD08 full reversals at refunded_at as `legacy_refunded_amount`. Keep that diagnostic outside F03. |
| M | F04 sales from C with complete DD10 snapshots. Reversals from DD11 via DD09.confirmed_at. Require complete refund evidence for net measures. Filter by original seller, product, reporting day and currency. No current ownership reconstruction or cancelled attempts. |
| J | F05 by DD12.occurred_at. Retain every posting at its stored sign. Compute the raw full-cut control first. Apply the [journal validation](../architecture/DATA_MODEL.md#journal-validation) to the batch before serving any certified metrics. Filter only by seller, currency and the designated period or closing date. |
| B | Capture history C with approved stable buyer keys. Refunds preserve prior purchase activity. Exclude failed and cancelled attempts. Evaluate prior history across all providers and currencies for the approved population. Do not expose buyer-level filters. |
| S | F06 at one complete cut. Existing stock positions in active warehouses only. Group by product and warehouse. Orders, returns and cancellations affect this metric only through recorded stock and reservations. |
| H | F07 by DD19.delivered_at and current shipment status. Use carrier and assigned seller where verified. Payment or refund status is not a shipment filter. |
| Q | F08 latest registered run as of cut, all statuses considered. No provider, currency, seller, return or cancellation filters. |

## Cash and sales

| ID and measure | Status and audience | Contract and inputs | Proposed expression and aggregation | Acceptance and tie-out |
| --- | --- | --- | --- | --- |
| **K01** · Captured amount | P1 · match. Executive, Finance · explain processed inflow | C · DD08.amount, status, paid_at, currency | SUM amount across eligible attempts. Additive. | 100 paid yesterday then refunded today remains 100 yesterday. Match service captured_amount. |
| **K02** · Refunded amount | P1 · match. Executive, Finance · quantify customer outflow | R · DD09.amount, confirmed_at | SUM approved confirmation amounts once per event after the evidence gate. Additive. | 25 and 75 confirmed on separate dates produce 100 total, never 200. Compare verified_refunded_amount and verified_refund_events_count. In a certified batch the legacy component is zero, so refunded_amount and net_cash_flow also match K02 and K03. |
| **K03** · Net cash flow | P1 · match. Executive, Finance · explain the change after refunds | C + R · K01, K02 | K01 − K02 per currency and event window. Additive, signed. No payout subtraction. | No captures and 25 refunded gives −25 in an observed currency. Match net_cash_flow. |
| **K04** · Total orders created | P1 · derived. Executive, Sales · see intake independent of collection | O · DD06.id, created_at | COUNT DISTINCT order keys. Include all created orders. Non-additive across overlapping filters. | Three items and two attempts on one order give 1. Match distinct source IDs. |
| **K05** · Cancellation rate | P1 · derived. Sales · measure attrition in an intake cohort | O · DD06.status, created_at, cancelled_at | COUNT of currently cancelled orders in cohort / K04. As-of ratio, cancellations remain in denominator. | Two cancellations from ten created give 20%. A later cancellation restates its original cohort. Compare grouped statuses. |
| **K06** · Captured average order value | P1 · derived. Sales · compare charged basket size | C · DD08.order_id, amount, paid_at | K01 / distinct captured orders in the same currency and selection. Includes tax and shipping. No refund subtraction. | Two captured orders of 80 and 120 give 100. A failed retry changes neither component. Duplicate captures block publication. |

**Comparators.** [get_financial_cashflow](../../../backend/apps/analytics/financial.py) provides currency totals and all-time warning counts. [get_reporting_financial](../../../backend/apps/analytics/financial_reporting.py) derives provider and daily series from that same window. Refund recognition no longer depends on the flag: `refunded_amount` is `verified_refunded_amount` (valid confirmations only) plus `legacy_refunded_amount`, and `accounting_notes.refund_date_field` names confirmed_at. Compare K02 with the verified component only. Treat a nonzero legacy component or a `mixed` class as a gate input, never as certified outflow. `refunded_payments_count` is a distinct payment count within one row and must not be summed across days or providers; compare event counts with `refund_events_count`. A row of class `invalid`, a nonzero `invalid_refund_evidence_amount` or a nonzero `invalid_confirmed_refund_evidence` is a gate input that blocks certification of the affected period: the invalid amount is neither added to nor silently dropped from K02. Read the `metric_contract_version` (2) before comparing with stored figures. Investigate missing times, order mismatches and multiple eligible captures separately from the period's totals.

[get_sales_summary](../../../backend/apps/analytics/services/summaries.py) uses success-only payment creation time and a separate paid-order creation cohort for its average. Its `total_revenue` is not an accounting revenue definition or a reliable currency partition. [Sales CSV](../../../backend/apps/analytics/services/exports.py) has its own creation-time selection. Never force K01, K06 or K12 to agree with differently scoped figures.

## Merchandise and recognition

| ID and measure | Status and audience | Contract and inputs | Proposed expression and aggregation | Acceptance and tie-out |
| --- | --- | --- | --- | --- |
| **K07** · Gross merchandise value (GMV) | P2 · gated. Sales, Seller · measure gross merchandise traded | M · DD10.gross, order_item_id | SUM gross on sale rows before discount. Exclude shipping, tax and reversal rows. Additive. | Two lines 600 and 400 yield 1,000. Tie to DD07.total_price and DD06.subtotal. Gross sales before discounts is an alias only when the definition matches. |
| **K08** · Gross sales after discounts | P2 · gated. Sales, Seller · distinguish consideration before returns | M · DD10.merchandise_net, gross, discount | SUM merchandise_net on sale rows. Equals K07 less allocated discount. Additive. Always display the qualifier “after discounts, before returns”. | 1,000 gross and 100 discount give 900. Check split totals against DD06.discount_amount. |
| **K09** · Net merchandise sales | P2 · gated. Sales, Seller · assess merchandise after reversals | M · K08 and DD11.customer_merchandise | K08 − SUM merchandise reversal magnitudes recognized in window. Additive. Ignore tax and shipping. | A 100 merchandise plus 10 shipping return reduces K08 by 100. Compare covered seller net_merchandise_value. |
| **K10** · Gross commission | P2 · gated. Finance, Seller · inspect fees on captured lines | M · DD10.commission, commission_rate | SUM stored commission on sale rows only. Additive. Compare to rounded line fee, never current profile rate. | Two captured net lines 540 and 360 at 10% give 90. A later rate change leaves 90. |
| **K11** · Net commission contribution | P2 · gated. Finance, Seller · monitor fee reversals | M · K10 and DD11.commission_reversal | K10 − SUM recorded fee reversals on their event dates. Additive. Operational proxy for commission revenue only. | 90 less 9 gives 81. A full merchandise refund must exhaust its fee. No fee reversal for shipping-only refunds. |
| **K12** · Recognized platform revenue | Future · blocked. Finance · accounting sign-off | No approved accounting source. DD10 and DD11 are operational inputs only. | No formula approved. Requires principal versus agent policy, tax, shipping, fee recognition and accounting adjustments. No period or rollup before approval. | An order with 1,000 GMV and 90 fees must show unavailable. Require agreement with an approved accounting close. |

**Naming policy.** K07 describes marketplace volume. K08 is discounted merchandise before returns. K09 is net sales of merchandise. K11 measures operational commission after recorded reversals. K17 is a seller credit movement. None establishes Mallbyte profit, recognized platform revenue or a seller's accounting revenue. Do not sum these layers. If the business defines “gross sales” as pre-discount value, present K07 once and retire the ambiguous heading.

[Seller reporting](../../../backend/apps/analytics/seller_services.py) excludes unresolved lines. DD07 checkout ownership alone supports operational gross and whole payment reversal reporting with limited coverage. It cannot certify discounts, partial refunds, commissions or settlement. Compare only matched DD10 coverage with consistent DD07 and linked posting identities. For K09 require both `financial_coverage=allocated` and `refund_evidence=validated` on all compared reports. Treat incomplete or unavailable evidence as a withheld comparison, never a zero. These operational statuses cannot substitute for independent DD09, DD11 and DD12 checks over the complete cut. Keep unresolved line counts and exception detail in restricted platform controls. No seller slicer or export may disclose them. With the flag off and no snapshots, K04 and K05 remain available. K01–K03 and K06 may appear only as labeled diagnostic parity under the refund evidence gate, without financial certification.

## Customers, sellers and stock

| ID and measure | Status and audience | Contract and inputs | Proposed expression and aggregation | Acceptance and tie-out |
| --- | --- | --- | --- | --- |
| **K13** · Active purchasing accounts | P2 · gated. Customer · quantify distinct buying reach | B · DD06.user_id via DD08.order_id and paid_at | COUNT DISTINCT approved buyer keys with a capture. Non-additive across dates and currencies. | Two captured orders by one buyer give 1. A registered account without purchase gives 0. Match protected distinct keys. |
| **K14** · Returning customers | P2 · gated. Customer · separate repeat buyers from new buyers | B · K13 plus minimum historical DD08.paid_at per buyer | COUNT DISTINCT active buyers with a capture strictly before the selection start. Same-window second purchases alone do not qualify. | An earlier capture plus one today gives 1. Missing historical lookback withholds the result. Compare protected first dates. |
| **K15** · Month-one customer retention | P3 · gated. Customer · evaluate cohort continuation | B · DD06.user_id and first qualifying DD08.paid_at | Cohort buyers purchasing next calendar month / all buyers first purchasing in cohort month. Require full history, full following month and disclosure approval. | Three of ten return next month gives 30% before suppression. Future months stay blank. Reconcile both distinct sets. |
| **K16** · Active selling accounts | P2 · gated. Seller · measure selling participation | M · DD10.seller_id on captured rows | COUNT DISTINCT checkout sellers on sale rows. Exclude sellers with only refund events. Non-additive. | Two products sold by one account give 1. An owner transfer cannot change the prior seller. Check snapshot IDs. |
| **K17** · Net seller credit | P2 · gated. Seller, Finance · explain seller entitlement before payout | J · DD12.amount, kind, occurred_at | SUM signed sale and refund entries only. Payouts excluded. Additive. This measures operational credit, not recognized seller revenue. | Sale credit 810 and refund debit 81 give 729. Reconcile to DD10.seller_payable less DD11.seller_reversal at matching scope. |
| **K18** · Outstanding settlements | P2 · gated. Finance, Seller · identify positive seller balances | J · DD12.seller_id, currency, occurred_at, amount | As of period end, SUM over sellers of MAX(0, cumulative signed balance). Ignore lower date bound. Show negative balances separately. Semi-additive. | Balances 50 and −20 give 50 outstanding and −20 separately. Compare individual balances with seller_balance_rows at an identical cut. |
| **K19** · Product performance by captured units | P2 · gated. Sales, Seller · rank product demand | M · DD07.product_id, DD10.quantity | SUM sale units by product. Rank descending with stable product key tie-break. Counts additive, ranks non-additive. No subtraction for amount-only returns. | A three-unit line with a partial refund stays 3 units. Compare captured item quantities without multiplying by refund lines. |
| **K20** · Stock availability | P1 · derived. Inventory · identify free physical units | S · DD16.quantity, reserved_quantity and DD15.is_active | At one cut SUM quantity less SUM reserved_quantity. Show both inputs. Semi-additive across time. No inference of full checkout eligibility. | 10 held physically and 3 reserved give 7. An inactive warehouse contributes nothing. Compare Stock.available_quantity per eligible pair. |
| **K21** · Stockout rate | P1 · derived. Inventory · prioritize depleted observed positions | S · K20 per product and warehouse | Observed eligible pairs with zero free units / all observed eligible pairs. Missing stock pairs are outside the denominator. Ratio. | Two empty positions among eight give 25%. A negative position is an error. Recalculate from distinct pair keys. |
| **K22** · Inventory turnover | Future · blocked. Inventory, Finance · assess capital efficiency | No historical cost-of-goods or inventory valuation series. DD03.cost_per_item is current only. | Candidate period COGS / average valued inventory in the same currency and cost basis. Require approved cost layers, returns treatment and observation cadence. | Suppress for zero or unknown average inventory. An edited catalog cost must never rewrite past turnover. |

For K18 calculate the whole signed balance before applying the positive cap. [Settlement eligibility](../../../backend/apps/settlements/settlement_policy.py) uses additional restrictions. A positive balance cannot be advertised as withdrawable. For K20 and K21 the [summary](../../../backend/apps/analytics/services/summaries.py) starts from stock rows without the same explicit active-location restriction. Reconcile the excluded locations separately. Checkout also requires an individual eligible location with sufficient units.

## Controls and comparisons

| ID and measure | Status and audience | Contract and inputs | Proposed expression and aggregation | Acceptance and tie-out |
| --- | --- | --- | --- | --- |
| **K23** · Refund amount ratio | P1 · derived. Finance · compare reversal pressure to captures | C + R · K02 and K01 | K02 / K01 on event dates. Do not label as share of original orders returned. Ratio may exceed 100%. | 120 of earlier refunds against 100 captured gives 120%. A refund-only period has an undefined rate. Match both cash controls. |
| **K24** · Captured attempt share | P1 · derived. Finance · compare processing outcomes | A · DD08.id, created_at, status, paid_at | Attempts now successful or refunded with paid time / all attempts created in the window. Include failed, pending and cancelled only in denominator. | One failure and one captured retry give 50%. Recompute state at cut. Do not compare directly with K01 by date. |
| **K25** · Confirmed payout volume | P2 · gated. Finance · reconcile seller transfers | J · DD12.kind, amount and DD18.amount, confirmed_at | Negative of SUM signed payout postings. Positive volume. Validate one matching confirmation per posting. No cash refund or sale entry here. | One 200 confirmation and its −200 debit yield 200. A replay leaves the result unchanged. Compare source identities inside the control layer. |
| **K26** · Delivered shipments | P2 · derived. Operations via Inventory · monitor fulfilled parcels | H · DD19.id, delivered_at, status | COUNT DISTINCT shipments currently delivered with a delivery time in period. Exclude returned, failed, cancelled and other states. Restatable. | Two sellers' delivered parcels on one order give 2. Compare shipment records. If one later returns, current-state count becomes 1. |
| **K27** · Latest financial audit findings | P2 · derived. Operations via Finance · assess source quality | Q · DD21.status, findings_count, created_at, finished_at | Latest run at cut by creation then ID. Read findings only for clean or warnings. Show running, error or missing separately. Non-additive. | Earlier warnings plus a failed latest run show failed, never zero. Compare record_financial_audit output without exposing samples. |
| **K28** · Orders by approved region | P3 · blocked. Sales · compare coarse geographic demand | O · DD06.province, city, id after governed mapping | K04 grouped by one approved region per order. Keep Unknown. Missing mapping, small cells and complementary suppression block release pending policy. | An ambiguous city stays Unknown. Reconcile pre-suppression groups to K04 in the protected layer only. |
| **K29** · Month-over-month capture growth | P3 · gated. Executive, Sales · identify short-term change | C · K01 for adjacent complete calendar months | Current / previous − 1. Same currency, provider and policy. Non-additive. No rolling 30-day substitution. | 110 following 100 yields 10%. Missing, partial or zero baseline gives blank. Validate both month boundaries. |
| **K30** · Year-over-year capture growth | P3 · gated. Executive, Sales · assess seasonal change | C · K01 for same completed month one year earlier | Current / prior-year month − 1 under identical scope. Non-additive. Compare calendar months including leap days. | 90 against 100 gives −10%. Fewer than the required complete comparison months suppresses growth. Check leap February. |
| **K31** · Demand forecast | Future · blocked. Planning via Sales · support replenishment decisions | Candidate F04 captured units and F06 stock observations. No validated demand series or model. | No approved calculation or refresh. Require forecast horizon, stockout censoring rule, seasonality, comparable training history and return policy. | No numeric output before holdout tests, agreed error metric, bias review and comparison to a seasonal naive baseline. |

## Settlement controls

[SettlementAlertsView.get](../../../backend/apps/settlements/views.py) supplies operational comparators. Run all five checks on every complete cut from P1-lite. The proposed P2 Finance panel reads a single F11 observation per code. These are counts, with no currency conversion, amount, order-period, provider or seller slicers. Refresh with the batch. Keep counts independent, never additive across checks or cuts. Missing evidence of query completion gives blank. A complete empty result gives zero. Include all records unless the predicate below restricts them. The API uses the whole database. Compare only identical scope and time.

| ID, owner and control | Source predicate and current API key | Test and action |
| --- | --- | --- |
| **K32** · Returns · Approved refund review backlog | Count DD13 cases in `approved` with no DD09 by return_request_id. `approved_returns_waiting_for_confirmed_refund` | One approved case without evidence counts once. A linked partial removes it. Exclude refund_pending and all other states. Any requested resolution can qualify. Review with Returns. This is neither all outstanding cases nor an amount payable. |
| **K33** · Finance · Refunded cases missing confirmation | Count DD13 cases in `refunded` with no DD09 by return_request_id. `returns_marked_refunded_without_verified_payment` | A paid order alone cannot clear one such case. Block financial certification and investigate. The predicate tests confirmation existence only. |
| **K34** · Finance · Unverified full reversals | Count DD08 in `refunded` with no DD09 by payment_id. `legacy_refunded_payments_without_verified_refund` | A single partial clears this absence test but cannot validate a full reversal. Hold legacy or inconsistent coverage separately. |
| **K35** · Finance · Paid orders with snapshot gaps | Count distinct DD06 orders with payment_status `paid` and a null DD07 → DD10 allocation join. `paid_orders_missing_item_snapshots` | Two missing lines give one order. Include a paid header without items under the null join. Refunded headers fall outside this alert. Block gaps and separately validate every capture. |
| **K36** · Settlements · Negative seller balances | Group every signed DD12.amount by seller_id and currency. Count groups below zero. `seller_balances_below_zero` returns up to 100 detail groups, most negative first. `seller_balances_below_zero_count` is the complete number and `seller_balances_below_zero_truncated` marks a capped list. | 101 negative pairs give 101 from the complete aggregation. Never use API list length as population. Compare the full [seller_balance_rows](../../../backend/apps/settlements/reconciliation.py) result and investigate deficits without dropping them. |

K32 keeps its narrow predicate. `returns_awaiting_verified_refund` and its per-status breakdown count every refundable approved state, including received items, whose confirmations are below the approved amount. `refunded_payments_with_incomplete_verified_refund` counts refunded headers with only partial confirmations. Neither replaces K33–K35. Compare `confirmed_refund_events` with the full DD09 row count as an additional coverage check. It cannot prove amount completeness. Positive K32 or K36 triggers triage, with financial blocking if the underlying evidence fails. K33–K35 require investigation and prevent financial approval. Restricted diagnostics remain available even if no financial version is published.

**Shipping, tax and returns.** Use K26 for delivered parcel count and K32–K33 for case controls. Reconcile DD06.shipping_cost and tax_amount against DD10.shipping and tax. Track DD11.customer_shipping and customer_tax as reversal components at confirmation. Retain the differences as controls only. Defer recognized shipping revenue, tax liability and shipping margin pending responsibility, remittance, carrier cost and accounting rules. Defer a returned-unit rate until case eligibility, replacement and cancellation exclusions, physical receipt evidence, denominator and cohort maturity are approved. A partial amount or DD23 restock alone cannot establish returned units.

## Illustrative expressions

Proposed DAX for a model with the aliases below, a single active reporting date role for each cash fact and a successful scope gate. These examples are specifications. They have not been executed in Desktop. The report must evaluate quality and coverage before zero-filling validated components.

```dax
Captured :=
IF (
    HASONEVALUE ( DimCurrency[Code] ),
    SUM ( F02_Capture[Amount] )
)

Refunded :=
IF ( HASONEVALUE ( DimCurrency[Code] ), SUM ( F03_Refund[Outflow] ) )

Net cash flow :=
IF (
    HASONEVALUE ( DimCurrency[Code] ) &&
    ( NOT ISBLANK ( [Captured] ) || NOT ISBLANK ( [Refunded] ) ),
    COALESCE ( [Captured], 0 ) - COALESCE ( [Refunded], 0 )
)

Refund amount ratio :=
IF ( NOT ISBLANK ( [Captured] ), DIVIDE ( COALESCE ( [Refunded], 0 ), [Captured] ) )

Captured attempt share :=
DIVIDE (
    COALESCE ( CALCULATE ( COUNTROWS ( F10_Attempt ), F10_Attempt[CapturedByCut] = TRUE () ), 0 ),
    COUNTROWS ( F10_Attempt )
)
```

`CapturedByCut` is a proposed Boolean indicating membership in C at the cut, computed before calendar filtering. F10 uses created_at even when an attempt never succeeds. F02 contains only captures by paid_at. F03 uses confirmed_at. `Amount` and `Outflow` retain source precision. `DimCurrency[Code]` is the canonical code. Suppress status filters on K24. Keep hard errors outside the promoted candidate so missing data cannot become zero.

## Worked reconciliation

Synthetic ledger-on example in IRR. One failed attempt precedes one captured payment. Checkout gross lines are 600 and 400. A 100 discount, 40 shipping and 10 tax split proportionally. Both sellers have a recorded 10% fee.

| Control | Seller A | Seller B | Order |
| --- | ---: | ---: | ---: |
| Gross | 600 | 400 | 1,000 |
| Discount | 60 | 40 | 100 |
| Merchandise after discount | 540 | 360 | 900 |
| Shipping plus tax | 30 | 20 | 50 |
| Customer charge | 570 | 380 | 950 |
| Commission | 54 | 36 | 90 |
| Seller credit | 486 | 324 | 810 |

**Next period.** A verified return on A reverses 90 merchandise and 5 shipping. Cash outflow is 95. Commission reversal is 9. Seller debit is 81. With no capture that day, net cash flow is −95 and K23 is blank. Across both periods K03 is 855, K09 is 810, K11 is 81 and K17 is 729. A separately confirmed payout of 200 to A reduces its 405 balance to 205. B still has 324. K18 therefore equals 529, assuming no other postings. K03 does not change.

## Refund evidence tests

Proposed fixtures use one 100 capture unless stated. Evaluate [both gates](../architecture/TRD.md#refund-evidence-gate) before K01–K03 or any dependent financial output. A blocked candidate returns no certified value. Report counts and amount differences in restricted diagnostics.

| Flag | Observed lifecycle at cut | Django outflow | Expected result |
| --- | --- | ---: | --- |
| On | Independent zero expectation, complete capture evidence | 0 | Pass, net 100 |
| On | Successful payment with confirmed 25 on day two | 25 | Pass, net 75 |
| On | 25 then 75, matching full header on day three | 100 | Pass, daily outflows 25 and 75, two events |
| On | Full reversal header only | 100 legacy | Block missing confirmation |
| Off | No observed reversal | 0 | Parity only, no financial sign-off |
| Off | Legacy full header only | 100 | Parity only, unknown partial history |
| Off | Successful payment with confirmed 25 | 25 | Block unverified flag-off coverage even when totals agree |
| Off | Confirmed 25 then 75 plus full header | 100, daily 25 and 75 | Block incompatible evidence even when totals agree |
| Either | One confirmed partial and a separate legacy-only 100 reversal | 125: verified 25, legacy 100, `mixed` | Block mixed history, no combined 125 claim |
| Either | Missing dates, mismatched currency, missing components, excess refund, unverified refunded case or absent independent controls | Valid evidence only; invalid confirmations in `invalid_*` with class `invalid` and reason counts | Block incomplete coverage |
| Unknown | Any | Unknown | Hold until configuration and history are verified |

Repeat with a second currency, a replayed event key and a cut between confirmations. Separate currency rows, reject duplicates and derive state at the actual cut. For shipping-only refunds expect zero commission and seller reversals. Compare rounding residuals on the final line with [posting rules](../../../backend/apps/settlements/services.py).
