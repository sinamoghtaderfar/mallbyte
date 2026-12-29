# Dimensional model · Event and balance contracts

**Status** — Proposed logical model. The first two diagrams summarize selected Django relationships. Every F-number, reporting key and dimension below is a design name. No physical fact table, view or Power BI model is delivered. Use [Source dictionary](../data-engineering/DATA_DICTIONARY.md) for exact storage and [Data lineage](DATA_LINEAGE.md) for transformations.

[Source relationships](#operational-relationships) · [Stars](#analytical-stars) · [Grains](#fact-contracts) · [Keys](#dimensions-and-history) · [Validation](#model-validation) · [Index and traceability](../../README.md)

## Operational relationships

```mermaid
erDiagram
  USER ||--o| SELLER : "profile"
  USER ||--o{ ORDER_HEADER : "places"
  USER ||--o{ PRODUCT : "currently owns"
  ORDER_HEADER ||--o{ ORDER_ITEM : "contains"
  PRODUCT ||--o{ ORDER_ITEM : "referenced by"
  ORDER_HEADER ||--o{ PAYMENT : "attempts"
  ORDER_ITEM ||--o| ITEM_ALLOCATION : "optional snapshot"
  USER ||--o{ ITEM_ALLOCATION : "seller at checkout"
  PAYMENT ||--o{ CONFIRMED_REFUND : "reversed by"
  RETURN_REQUEST ||--o{ CONFIRMED_REFUND : "supports"
  RETURN_REQUEST ||--o{ RETURN_ITEM : "contains"
  ORDER_ITEM ||--o{ RETURN_ITEM : "claimed on"
  CONFIRMED_REFUND ||--o{ REFUND_ALLOCATION : "split"
  ITEM_ALLOCATION ||--o{ REFUND_ALLOCATION : "limits"
  USER ||--o{ SELLER_LEDGER_ENTRY : "posted to"
  ITEM_ALLOCATION o|--o{ SELLER_LEDGER_ENTRY : "optional link"
  CONFIRMED_REFUND o|--o{ SELLER_LEDGER_ENTRY : "optional link"
  USER ||--o{ CONFIRMED_PAYOUT : "beneficiary"
```

```mermaid
erDiagram
  CATEGORY ||--o{ PRODUCT : "current"
  BRAND o|--o{ PRODUCT : "optional"
  PRODUCT ||--o{ STOCK : "position"
  WAREHOUSE ||--o{ STOCK : "holds"
  PRODUCT ||--o{ STOCK_MOVEMENT : "changed"
  WAREHOUSE ||--o{ STOCK_MOVEMENT : "location"
  STOCK_MOVEMENT ||--o| RETURN_RESTORATION : "evidence"
  RETURN_ITEM ||--o{ RETURN_RESTORATION : "authorized"
  ORDER_HEADER ||--o{ SELLER_FULFILMENT : "per seller"
  SELLER_FULFILMENT o|--o{ SHIPMENT : "optional assignment"
  ORDER_HEADER ||--o{ SHIPMENT : "ships"
```

`ORDER_HEADER` means [orders.Order](../../../backend/apps/orders/models.py). The seller profile has its own PK and a unique user link. Product, fulfilment, allocation and journal seller IDs reference the **account**, not the profile PK. [ConfirmedPayout](../../../backend/apps/settlements/models.py) has no direct journal FK. Verify its debit through the posting identity in [post_confirmed_payout](../../../backend/apps/settlements/services.py). A raw order-to-payment-to-item join would multiply both sides. A raw refund-to-allocation join repeats the customer refund.

## Analytical stars

Use several small stars sharing compatible dimensions. Keep natural identifiers in the restricted build layer, serving only opaque keys or approved aggregates. Each fact's surrogate primary key maps to exactly one declared natural grain within a source and version. Do not join the stars through another fact.

```mermaid
erDiagram
  DIM_DATE ||--o{ F01_ORDER : "created"
  DIM_DATE ||--o{ F02_CAPTURE : "paid"
  DIM_DATE ||--o{ F10_ATTEMPT : "created"
  DIM_DATE ||--o{ F03_REFUND : "reversed"
  DIM_DATE ||--o{ F04_MERCHANDISE : "event"
  DIM_DATE ||--o{ F05_LEDGER : "occurred"
  DIM_CURRENCY ||--o{ F02_CAPTURE : "denomination"
  DIM_CURRENCY ||--o{ F10_ATTEMPT : "denomination"
  DIM_CURRENCY ||--o{ F03_REFUND : "denomination"
  DIM_CURRENCY ||--o{ F04_MERCHANDISE : "denomination"
  DIM_CURRENCY ||--o{ F05_LEDGER : "denomination"
  DIM_PROVIDER ||--o{ F02_CAPTURE : "capture provider"
  DIM_PROVIDER ||--o{ F10_ATTEMPT : "attempt provider"
  DIM_PROVIDER ||--o{ F03_REFUND : "original provider"
  DIM_SELLER ||--o{ F04_MERCHANDISE : "snapshot"
  DIM_SELLER ||--o{ F05_LEDGER : "payee"
  DIM_PRODUCT ||--o{ F04_MERCHANDISE : "item"
  DIM_BUYER ||--o{ F02_CAPTURE : "approved cohort only"
```

```mermaid
erDiagram
  DIM_OBSERVATION ||--o{ F06_STOCK : "one cut"
  DIM_WAREHOUSE ||--o{ F06_STOCK : "location"
  DIM_PRODUCT ||--o{ F06_STOCK : "product"
  DIM_WAREHOUSE ||--o{ F09_MOVEMENT : "location"
  DIM_PRODUCT ||--o{ F09_MOVEMENT : "product"
  DIM_DATE ||--o{ F09_MOVEMENT : "recorded"
  DIM_DATE ||--o{ F07_SHIPMENT : "delivered"
  DIM_CARRIER ||--o{ F07_SHIPMENT : "service"
  DIM_SELLER ||--o{ F07_SHIPMENT : "assigned or unknown"
  DIM_AUDIT_DATE ||--o{ F08_AUDIT : "registered"
  DIM_OBSERVATION ||--o{ F11_CONTROL : "one cut"
  DIM_CONTROL ||--o{ F11_CONTROL : "control type"
```

### Filter policy

Each dimension PK filters its fact FKs one-to-many, single direction. Store an explicit unknown or inapplicable member for optional descriptive keys. Missing dates follow the date rule below. No automatic bidirectional relationships, bridge from current product to seller, fact-to-fact relationships or shared order dimension filtering every page. Use restricted order references for distinct counts and controlled reconciliation. Exclude incompatible visuals from filter interactions.

**Date decision.** A retry creates a new [Payment](../../../backend/apps/payments/models.py). Creation is mandatory and paid time is nullable. Project the same approved DD08 cut into F10 attempts and its eligible subset F02 captures. A single marked calendar filters each through one required active relationship. K24 answers “of attempts created then, how many had succeeded by this cut?” K01 answers “how much was paid then?” Never relate the facts to each other or store an amount on F10.

Two active role-playing calendars on a single payment fact would let a capture slicer silently exclude failures. A single active creation relationship with an inactive paid relationship would require [USERELATIONSHIP](https://learn.microsoft.com/en-us/power-bi/guidance/relationships-active-inactive) on every capture expression. Two narrow projections cost extra rows but avoid both filter hazards and any fictitious payment date. Use creation for F01, reversal for F03, line event for F04 and posting for F05. Inventory keeps its own observation selector. A seller selection reaches F04 and F05 only on financial pages. An external seller model must exclude unscoped facts entirely.

## Fact contracts

Unless specified, **refresh** means replace the validated, bounded batch on each supervised daily review. Keep a single promoted version per grain. P2 and P3 assume prerequisite sign-off. Source IDs refer to the dictionary. Frequencies are design targets.

P1-lite first exercises F10, F02 and F03 with date, currency and provider dimensions. Apply allocation, evidence and journal controls upstream even before F04 and F05 enter the model. The acceptance fixture verifies the line projections without requiring additional dashboard pages.

| Fact and purpose | Natural grain and source mapping | Foreign keys and measures | Refresh and reconciliation |
| --- | --- | --- | --- |
| F01 · Order · P1 | One DD06 order ID, current state at cut. DD25 is transition evidence only. | Creation date, latest order state, optional approved P3 region. Count and cancelled flag. Header money stays upstream for checks. | Replace changed headers and re-evaluate earlier creation cohorts. Count against order IDs, compare components with DD07 and DD24. Never count shipments as orders. |
| F02 · Capture · P1 | One DD08 payment ID in success or refunded state with paid_at. Order token from DD06. | Required paid date, provider, currency, P2 buyer. Capture amount and distinct captured order count. | Restate changed captures. Require one per captured order, matching DD06 amount and one corresponding F10 key. Compare with [financial.py](../../../backend/apps/analytics/financial.py). |
| F10 · Attempt · P1 | One DD08 ID across all states, including retries. | Required creation date, provider, currency, current state and CapturedByCut flag. Count attempts and outcomes. | Refresh prior cohorts on changes. Compare all IDs to DD08 and flagged keys to F02 before applying date filters. Reject missing paid time on a claimed capture. |
| F03 · Refund · P1 | One DD09 confirmation ID per economic reversal in a certified batch. A legacy parity extract is a separate diagnostic keyed by DD08 payment ID. | Confirmation date, currency, original provider and protected payment token. Positive outflow and reversal count. | Run the [refund evidence gate](TRD.md#refund-evidence-gate) on all history, reconcile DD09 to DD11 and validate caps. Rebuild on classification change. A fully refunded payment adds no F03 row. |
| F04 · Merchandise · P2 | One merchandise event on one original checkout allocation. Key (environment, event kind, source row ID) uses DD10.id for a sale and DD11.id for a reversal linked to that DD10. Multiple partial reversals remain distinct. DD07, DD08 and DD09 supply product and event context. | Event date, original seller, product, currency and event kind. Gross, discount, merchandise refund, quantity sold, gross commission, fee reversal, seller payable and seller reversal. | Rebuild for late captures and refund lines. Validate line coverage, discount, charges, event identity and seller controls. A line with no capture is excluded. No seller estimates for missing allocations. |
| F05 · Ledger · P2 | One DD12 entry ID. Its unique source key is the replay check. DD18 is independent payout evidence. | Posting date, seller, currency, kind. Signed posting amount, sale credit, reversal and payout components. | Reconcile full opening history plus period activity to closing [seller balances](../../../backend/apps/settlements/reconciliation.py). Validate payout magnitude and unique debit. Never append payout confirmations as more ledger movements. |
| F06 · Stock · P1 | One DD16 product and warehouse pair per accepted observation. DD15 and DD03 supply current context. | Observation, product, warehouse, frozen eligibility. On hand, reserved, available and zero flag. | Full simultaneous read per cut. Replace the same observation on retry. Only P2 retains multiple observations. Test physical bounds and active warehouse scope. Missing pairs remain unknown. |
| F07 · Shipment · P2 | One DD19 shipment ID with optional DD20 seller assignment. | Optional delivery date, seller or unknown, carrier, current shipment status. Delivered shipment count. | Re-read changed records. Verify assignment order and count by shipment, including separate sellers. No join to every order item. |
| F08 · Audit · P2 | One DD21 run ID, with each retry updating its record. DD22 is a current exception lookup upstream only. | Audit registration date, status, source. Findings per run, completion time and attempt count. | Select latest run by creation time and ID. Check against [audit service](../../../backend/apps/settlements/monitoring.py). No sum across repeated audits. Do not multiply by alert count. |
| F09 · Movement · P2 | One DD17 movement ID. DD23 provides optional return-restoration evidence. | Recording date, product, warehouse and type. Signed physical delta, separate inbound and outbound units. | Load new IDs with replay and historical checks. Validate sign and before/after. Reconcile physical changes over matched observations when the log is complete. Never count reservations as physical movements. |
| F11 · Settlement controls · P2 | One approved observation and control code. Compute K32–K36 from DD06–DD10, DD12 and DD13 inside the restricted boundary. | Observation key and control code, nonnegative count. Global scope. No seller keys or report-date links. | Run checks from P1-lite, expose the panel from P2. Replace the complete set on replay. Validate five distinct codes and matching source totals. Never sum across cuts or codes. |

**Why no additional financial facts?** Commission is already recorded at the sale and reversal line grains. Summing a separate fee table alongside F04 would require artificial deduplication. Payout evidence is a control on F05. A later payout-processing workload could justify an independent confirmation star, but that star must never contribute to seller balances. Request and approval amounts represent workflow limits. They do not form cash facts.

### Component rules

1. Restrict capture inputs to `success` and `refunded` with a valid `paid_at`. Keep missing times in quality counts. Do not hide duplicates using a distinct amount. [Seller service](../../../backend/apps/analytics/seller_services.py) selects the earliest eligible payment by time and PK for a snapshot. Treat multiple eligible rows as an investigation even when that comparator resolves one.
2. On F04 sale rows populate recorded gross, discount, units, commission and payable. Set nonapplicable reversal components to zero. On reversal rows populate positive merchandise, commission and seller reversal magnitudes. Other components including units sold are zero. No inference of refunded units from monetary amounts. Validate shipping and tax in the extraction layer, outside merchandise metrics.
3. [Allocation logic](../../../backend/apps/settlements/services.py) distributes each header component by gross weights with deterministic largest remainders at 0.01 precision. Use stored splits. Fee uses rounded net merchandise times the recorded percent divided by 100. Intermediate seller and fee reversals are rounded separately. The final merchandise refund consumes residual amounts. Require component caps and full exhaustion at complete reversal. Avoid assuming that two independently rounded partial components always equal the intermediate merchandise amount.
4. F05 uses posted signs unchanged. A zero seller entitlement can correctly have no credit. A shipping-only reversal can have no seller debit. Evaluate each seller balance independently before summing positive obligations. [Withdrawal policy](../../../backend/apps/settlements/settlement_policy.py) additionally considers delivery, holds and unresolved returns.

### Journal validation

**Raw control.** [seller_balance_rows](../../../backend/apps/settlements/reconciliation.py) sums every DD12.amount and counts every PK by seller and currency, with optional seller and currency filters. It has no as-of filter or reconciled flag. Capture those totals before exclusions at the identical full cut. Separately derive each historical closing from all entries with occurred_at before the exclusive end. Compare opening plus signed movement to closing. Explain later entries when bridging to a current total.

**Independent check.** [SellerLedgerEntry](../../../backend/apps/settlements/models.py) enforces a unique source key and nonzero amount. Verify both expected-to-actual and actual-to-expected matches against [posting rules](../../../backend/apps/settlements/services.py) upstream. Require the exact kind, seller, currency, sign, decimal amount, time and links.

| Expected effect | Identity and links | Signed amount and time |
| --- | --- | --- |
| Sale | `capture:{payment_id}:{allocation_id}`, allocation only | Positive DD10.seller_payable at DD08.paid_at |
| Refund | `refund:{refund_id}:{allocation_id}`, both links | Negative DD11.seller_reversal at DD09.confirmed_at |
| Payout | `payout:{payout_id}`, both optional links null | Negative DD18.amount at DD18.confirmed_at |

Require exactly one entry per nonzero effect and none for zero. Detect reused business events under different keys, unknown kinds, missing or surplus rows and broken ownership. Record counts, raw sum and expected delta per currency in the protected exception log. Never filter, net away, impute or repair a posting. Block the financial batch and K17, K18 and K25 until upstream correction and full replay. A negative balance alone is an alert, not a row to remove. A missing payout debit of 20 leaves raw 100 visible in controls versus expected 80, with certified balance withheld.

## Dimensions and history

| Dimension | Source and business key | History, missing member and use |
| --- | --- | --- |
| Date and role copies | Generated Gregorian day, integer YYYYMMDD | Continuous marked dates, year, quarter, month, day, sort key and completion flag. Base UTC until a reporting zone is approved. Use a role copy for audit dates. F10 and F02 each have a mandatory date key. For missing optional dates use a nullable fact FK with an explicit applicability flag, outside the marked calendar. |
| Observation | Manifest ID and cut instant | One immutable approved observation for inventory and control counts per cut. Preserve corrections as superseding versions. |
| Currency | Uppercase authoritative code | One code per financial row. Unknown or mismatched code blocks money. Never bucket invalid currency into an amount total. |
| Provider and carrier | DD08 provider and DD19 carrier codes | Stable canonical codes with translated display labels. Unknown new codes trigger review. |
| Seller | Source environment and DD02.user_id | Controlled surrogate. Current profile state is Type 1. For merchandise, require DD10 and consistency with DD07.checkout_seller_id when present and linked DD12. Never allocate a seller from current catalog data. An unknown legacy shipment may use key 0. Never allocate missing seller money to key 0. |
| Buyer | Approved account mapping from DD01 through DD06 | P2 only. Pseudonymous key without contact or identity fields. Suppress cohorts if identity continuity is broken. Remove the dimension from distribution copies. |
| Product | DD03.id with DD04 hierarchy and optional DD05 brand flattened | Current labels and categories are Type 1. Keep DD07 item references for checks. Missing brand uses Unknown. Do not route a current seller filter through this dimension. |
| Warehouse | DD15.id | Current code and type. Freeze eligibility on F06. A later closure must not rewrite earlier observations. |
| Status and type | Domain-qualified codes from DD06, DD08, DD12, DD17, DD19 and DD21 | Separate small dimensions or controlled fact attributes. Identical spellings across domains do not create a relationship. |
| Control | K32–K36 code | One row per code in the control dimension. Filter F11 by one approved cut, independent of transaction dates. No control rows joined to audit runs. |
| Region | Future approved coarse mapping of DD06 | P3 only. Route unresolved to Unknown. Prohibit exposure until mapping quality, minimum group size and differencing controls pass. |

Use positive surrogate integers or approved opaque tokens. Reserve key 0 for allowed unknown descriptive members, never for a missing mandatory relationship. A late optional member can be re-resolved by its protected natural key in a corrected cut. Preserve a deterministic crosswalk between refreshes. Do not assign incremental row indexes to persistent entities in Power Query.

**History.** Type 1 means overwrite the current descriptive label on refresh. Introduce Type 2 versions only after reliable, timestamped changes exist and users need an as-at classification. Keep nonoverlapping effective intervals, one current row per business key and a surrogate per version. Resolve event time to exactly one version upstream. Never fabricate prior product categories, legal identities or ownership from today's record.

## Model validation

- **Additive within one currency and compatible scope** — positive captures, positive refund magnitudes and signed posting changes. **Semi-additive** — stock at one observation, balances at one closing instant and findings on one run. **Non-additive** — distinct buyers, sellers and orders across overlapping groups, rates, retention, averages and growth. Recompute totals from components.
- **Fan-out fixture** — one order with two lines, a failed and a captured attempt, two partial confirmations and three reversal components must yield one F01, two F10, one F02, two F03 and five F04 rows when fully covered. A repeated extraction changes none of those counts. The fee and journal tie-outs in [KPI catalog](../power-bi/KPI_DEFINITIONS.md) remain independent.
- **Boundary fixture** — one failed attempt and one pending retry created on 31 January, retry paid 1 February. At the February cut January shows two F10 attempts, K24 of 50% and no F02 capture. February shows one F02 and blank K24 if no new attempts. At the January cut the retry was pending and K24 was zero. A missing paid time on success fails validation.
- **Negative cases** — remove one allocation, change an owner, inject an orphan, duplicate a capture, move a refund to another month and replay a payout. The affected control must fail or move only the appropriate period. Verify bidirectional filtering is absent and a seller slice cannot display unfiltered platform totals.
- **Growth** — forecast volume from attempt count, line count plus refund components, journal entries and observed stocked pairs per retained cut. Measure cardinality before keeping text or event-level detail. Aggregate only after testing distinct counts. Move retained history to dedicated storage when the thresholds in [Technical architecture](TRD.md) are reached.
- **Processing order** — approve the manifest, resolve dimensions, load eligible events and snapshots, evaluate controls, then process measures and report filters. A failed dependency holds its downstream measures. See [Application flows](../product/APP_FLOW.md) and [Design brief](../product/DESIGN_BRIEF.md) for operator and display behavior.
