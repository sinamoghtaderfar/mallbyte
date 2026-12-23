# Data lineage · From Django events to report evidence

**Purpose** — Identify where each measure originates, where its meaning changes and which outputs a correction invalidates. For user actions and recovery handoffs use [Application flows](../product/APP_FLOW.md). The field key is [Source dictionary](../data-engineering/DATA_DICTIONARY.md), F-numbers identify [Dimensional model](DATA_MODEL.md) facts and K-numbers resolve in [KPI catalog](../power-bi/KPI_DEFINITIONS.md). [Index and traceability](../../README.md) links back to each product requirement.

[Stages](#stage-contract) · [Records of origin](#records-of-origin) · [Impact control](#change-and-failure-propagation)

| Route | Question | Outputs |
| --- | --- | --- |
| [L01](#l01--order-intake-and-cancellation) | Order intake and cancellation | Sales and Executive · K04 K05 |
| [L02](#l02--attempts-captures-and-refunds) | Attempts, captures and refunds | Executive, Sales and Finance · K01 K02 K03 K06 K23 K24 |
| [L03](#l03--products-merchandise-and-seller-ownership) | Products, merchandise and seller ownership | Sales and Seller · K07 K08 K09 K16 K19 |
| [L04](#l04--commission-payouts-and-obligations) | Commission, payouts and obligations | Seller and Finance · K10 K11 K17 K18 K25 |
| [L05](#l05--customer-activity-and-cohorts) | Customer activity and cohorts | Customer · K13 K14 K15 |
| [L06](#l06--stock-reservations-and-restoration) | Stock, reservations and restoration | Inventory · K20 K21 |
| [L07](#l07--shipments-audit-findings-and-operations) | Shipments, audit findings and operations | Inventory and Finance detail · K26 K27 K32 K33 K34 K35 K36 |
| [L08](#l08--coarse-geography) | Coarse geography | Sales · K28 |
| [L09](#l09--period-comparisons-and-future-planning) | Period comparisons and future planning | Executive and Sales · K29 K30 K31 |

## Stage contract

```mermaid
flowchart TD
  A[Existing Django transaction] --> B[(Existing PostgreSQL source)]
  B --> C[Existing Django analytics and reconciliation]
  B --> D[Proposed allowlisted reporting views]
  D --> E[Single-cut extraction and minimization]
  E --> F[Validated immutable batch]
  F --> G[Typed Power Query staging]
  G --> H[Semantic facts and dimensions]
  H --> I[Explicit DAX measures]
  I --> J[Proposed report visuals]
  C --> K{Comparable controls pass?}
  F --> K
  I --> K
  K -->|No| L[Withhold affected output]
  K -->|Yes| M[Approve batch and model version]
```

Only the Django sources, operational storage and current application controls exist today. In each domain diagram below, source evidence exists unless marked future. All reporting transformations, model names, KPI bindings and report destinations are proposed. L08 and L09 require new policy or history. K12 and K22 have no approved calculation path.

| Boundary | Preserved evidence | Condition for advancing |
| --- | --- | --- |
| Source to restricted view | Model revision, allowlist, native keys, event times, mode and control query version | Schema matches, access is approved and keys are unique at the intended grain. |
| View to batch | Environment, provenance, cut, currency totals, counts, rejection reasons and policy version | One consistent snapshot. Validate parent-child ownership before stripping source identifiers. |
| Batch to Power Query | Manifest, typed fields, code domains, checksums and row counts | Pinned version across queries, no unexpected columns or lossy conversions. |
| Power Query to facts | Stable key mapping, unknown-member counts, event roles and snapshot completeness | Single-direction relationships, no duplicates or hidden orphan suppression. |
| Facts to measures | Metric version, period boundaries, currency, population and validation fixtures | Totals reproduce exact control amounts and intended exclusions. No merged currencies. |
| Measures to report | Page ID, filter context, visual title, date role and exposed columns | Authorization, label, drill and export checks in [Design brief](../product/DESIGN_BRIEF.md). A test rendering is never publication approval. |

## Records of origin

- [CheckoutSerializer](../../../backend/apps/orders/serializers.py) persists the order and item evidence. [Payment.mark_success](../../../backend/apps/payments/models.py) is the capture transition. [Posting services](../../../backend/apps/settlements/services.py) own allocations, refund components and payout entries. Signed evidence is not an external transfer instruction.
- [Financial cash flow](../../../backend/apps/analytics/financial.py), [provider and daily grouping](../../../backend/apps/analytics/financial_reporting.py) and [seller services](../../../backend/apps/analytics/seller_services.py) are comparators. Use comparable populations and timestamps. A fresh API call made later can legitimately disagree with a frozen extract.
- [Stock and movements](../../../backend/apps/inventory/models.py), [restoration logic](../../../backend/apps/returns/inventory_restoration.py) and [shipment state](../../../backend/apps/shipping/models.py) describe different physical events. [Reconciliation](../../../backend/apps/settlements/reconciliation.py) checks database consistency. It cannot certify bank settlement.
- [Generated report tasks](../../../backend/apps/analytics/tasks.py) and the [audit recorder](../../../backend/apps/settlements/monitoring.py) have separate clocks. A successful export or audit is never a substitute for BI batch evidence.

**Provenance before L01–L09.** The optional [demo seeder](../../../backend/apps/analytics/management/commands/seed_marketplace_demo.py) records DD30.fingerprint, as_of, rows and reused_stores. Validate the model-key inventory and related ownership upstream against the scenario. Carry only the approved class, scenario revision and check outcome into the [batch manifest](TRD.md#batch-contract). A backdated seed or cleanup invalidates all dependent periods and requires a complete new cut. Never identify synthetic facts by provider alone.

## L01 · Order intake and cancellation

**Proposed owner** — Commerce. **Report destination** — Sales and Executive.

```mermaid
flowchart LR
  A["Order and history"] --> B["Unique order cut"]
  B --> C["F01 Order"]
  C --> D["K04 K05"]
  D --> E["Sales and Executive"]
```

| Source columns or controlled inputs | Transformation and destination | Release check and correction impact |
| --- | --- | --- |
| DD06.id, created_at, status, cancelled_at and DD25.order_id, new_status | Select one current header for each order. Derive a creation-day key and latest cancellation flag. Use history to explain a revision, never to multiply an order. | Reject duplicate keys. Compare source status counts and flag inconsistent cancellation evidence. Reprocess the creation partition when an older order changes. |
| DD06.subtotal, discount_amount, shipping_cost, tax_amount, total_amount with DD07.order_id, total_price and DD24.order_id, discount_amount | Group items first. Reconcile checkout components and optional promotion use. Pass a control result, without repeating monetary values on F01. | A missing promotion link does not justify a second deduction. Escalate a component mismatch to the commerce owner. |

## L02 · Attempts, captures and refunds

**Proposed owner** — Finance and payments. **Report destination** — Executive, Sales and Finance.

```mermaid
flowchart LR
  A["Full payment and confirmation history"] --> B{"Parity and coverage pass?"}
  B -->|No| X["Hold financial batch and report gaps"]
  B -->|Yes| C["F02 Capture and F03 Refund"]
  B -->|Yes| T["F10 Attempt by creation"]
  C --> D["K01 K02 K03 K06 K23"]
  T --> U["K24 as of cut"]
  U --> E
  D --> E["Executive, Sales and Finance"]
```

| Source columns or controlled inputs | Transformation and destination | Release check and correction impact |
| --- | --- | --- |
| DD08.id, order_id, status, provider, amount, currency, created_at, paid_at and DD06.total_amount | Project F10 by created_at, all states. Project F02 by paid_at only for success and refunded. Mark F10 membership in F02 before filtering dates. Compute AOV using distinct captured order tokens. | Check missing dates, duplicate captures and charge mismatches. Compare period totals and counts with get_financial_cashflow and provider subtotals with get_reporting_financial. |
| DD09.payment_id, return_request_id, amount, confirmed_at, currency and DD08.id, status, amount, refunded_at | Inspect both histories even with the flag off. Classify via the [refund evidence gate](TRD.md#refund-evidence-gate). Use confirmations only for certified F03. Resolve provider through payment. DD13 and DD14 check approval context. DD26.payment_id and event_type can corroborate an attempt. | Compare the Django verified and legacy components separately. Reconcile DD11.customer_amount, currency, payment caps and independent controls. Keep the final header as corroboration. Hold incompatible batches and reprocess affected dates. |

## L03 · Products, merchandise and seller ownership

**Proposed owner** — Marketplace operations. **Report destination** — Sales and Seller.

```mermaid
flowchart LR
  A["Items and financial allocations"] --> B["Captured lines and reversal components"]
  B --> C["F04 Merchandise"]
  C --> D["K07 K08 K09 K16 K19"]
  D --> E["Sales and Seller"]
```

| Source columns or controlled inputs | Transformation and destination | Release check and correction impact |
| --- | --- | --- |
| DD07.checkout_seller_id, product_id, product_sku, quantity, total_price with DD10.order_item_id, seller_id, currency, gross, discount, merchandise_net and DD08.paid_at | Qualify one capture before joining snapshots. Require DD10 for financial attribution. Reject conflicts with DD07.checkout_seller_id or linked DD12 seller. Group by original seller and product. Resolve reviewed labels with DD03.category_id and brand_id, DD04.parent_id and DD05.id. Keep current classification distinct from sale evidence. | Check snapshot completeness, recorded quantities and subtotal sums. DD02.user_id must match the checkout account, independent of DD03.seller_id. Compare to the covered seller service population. |
| DD11.allocation_id, refund_id, customer_merchandise with DD09.confirmed_at and DD10.seller_id | Validate the complete DD09 confirmation and its lifecycle, cumulative limits, proportional reversals and debits before projecting DD11 by original seller and product. Subtract only merchandise from discounted sales. Keep refunded shipping and tax in financial controls. | Cross-check operational series only at allocated coverage with validated refund evidence. Independently validate the full cut. A partial amount carries no inferred unit count. Missing snapshots suspend complete seller rankings. Never join a new owner to a historical refund. |

## L04 · Commission, payouts and obligations

**Proposed owner** — Settlement controller. **Report destination** — Seller and Finance.

```mermaid
flowchart LR
  A["Allocated fees and journal"] --> B["Posting and component checks"]
  B --> C["F04 Merchandise and F05 Ledger"]
  C --> D["K10 K11 K17 K18 K25"]
  D --> E["Seller and Finance"]
```

| Source columns or controlled inputs | Transformation and destination | Release check and correction impact |
| --- | --- | --- |
| DD10.commission_rate, commission, merchandise_net, seller_payable and DD11.commission_reversal, seller_reversal | Read recorded commission at capture and positive fee reversal at confirmation. Use gross, discount and recorded rate only to test computation. Compare nonzero seller amounts to postings. | Bound cumulative reversal by allocated fee and credit. Match final residuals on full reversal. Missing fee evidence blocks K10 and K11, including any claim of revenue recognition. |
| DD12.seller_id, currency, kind, amount, occurred_at, allocation_id, refund_id, source_key with DD18.seller_id, amount, currency, confirmed_at | Verify source identity, order linkage, currency and signed amount before stripping identifiers. A withheld operational statement or payment under capture review requires investigation. Preserve the raw ledger and keep pending receipts outside confirmed cash. Map payout posting identity to the confirmation ID upstream. Group all signed entries by seller and currency before [journal validation](DATA_MODEL.md#journal-validation). Preserve counts, raw sums and exception deltas. Block certification on any missing or unexpected effect. Sum positive closings separately. | Match each confirmation to one negative payout entry. Reconcile seller_balance_rows and review negative balances. A correction can affect every subsequent closing cut. |

## L05 · Customer activity and cohorts

**Proposed owner** — Data steward. **Report destination** — Customer.

```mermaid
flowchart LR
  A["Approved order accounts"] --> B["Scoped buyer history"]
  B --> C["F02 Capture and DimBuyer"]
  C --> D["K13 K14 K15"]
  D --> E["Customer"]
```

| Source columns or controlled inputs | Transformation and destination | Release check and correction impact |
| --- | --- | --- |
| DD01.id, is_deleted and DD06.user_id matched through DD08.order_id, status, paid_at | Apply population and erasure policy in protected staging. Resolve a stable pseudonymous key. Compute minimum eligible purchase and distinct buyers by period. | Reconcile distinct sets upstream. Exclude direct identifiers. Missing continuity or inadequate history blocks prior-purchase classification. |
| DD08.paid_at and derived first eligible month | Join cohort membership to qualifying next-month activity once per buyer. Aggregate before distribution. Suppress small cells and complementary breakdowns. | Verify denominator maturity. Rebuild the cohort and its follow-up after late captures or approved identity correction. |

## L06 · Stock, reservations and restoration

**Proposed owner** — Inventory operations. **Report destination** — Inventory.

```mermaid
flowchart LR
  A["Warehouse positions and deltas"] --> B["Observe pairs and check movement signs"]
  B --> C["F06 Stock and F09 Movement"]
  C --> D["K20 K21"]
  D --> E["Inventory"]
```

| Source columns or controlled inputs | Transformation and destination | Release check and correction impact |
| --- | --- | --- |
| DD16.product_id, warehouse_id, quantity, reserved_quantity, low_stock_threshold with DD15.is_active and DD03.id | Freeze eligibility and observation time per pair. Derive availability and low-stock flags before aggregation. Separate zero available from positive availability at or below threshold. | Require unique pairs and bounded reservations. Never use last_updated as evidence that all locations were observed together. A missing position cannot be counted as zero. |
| DD17.id, movement_type, quantity, before_quantity, after_quantity, created_at with DD23.movement_id, quantity, warehouse_id and return_item_id | Keep one signed movement. Validate each restoration against the movement and DD14.id. Compare product and warehouse. Keep both transfer legs scoped by location. | Check before plus delta equals after. Reservations do not imply movements. A late movement can prompt a historical review but cannot reconstruct an earlier reservation snapshot. |

## L07 · Shipments, audit findings and operations

**Proposed owner** — Fulfilment and controls. **Report destination** — Inventory and Finance detail.

```mermaid
flowchart LR
  A["Shipment and control runs"] --> B["Separate shipment and audit grains"]
  B --> C["F07 Shipment and F08 Audit"]
  S["Cases, payments, snapshots and journal"] --> T["Full-cut checks before slicers"]
  T --> U["F11 controls from P2"]
  U --> V["K32 K33 K34 K35 K36"]
  V --> E
  C --> D["K26 K27"]
  D --> E["Inventory and Finance detail"]
```

| Source columns or controlled inputs | Transformation and destination | Release check and correction impact |
| --- | --- | --- |
| DD19.id, order_id, seller_fulfillment_id, carrier, status, delivered_at with DD20.id, order_id, seller_id | Count delivered shipments on delivery date, keeping legacy unassigned records separate. Resolve only the assigned seller token. | Check order agreement and timestamps. Do not equate shipment count with delivered order count. Reprocess prior delivery date on a later state change. |
| DD21.id, status, findings_count, created_at, finished_at with DD22.last_run_id, code, is_open | Identify latest registered run. Show outcome and completion. Use alert categories only for permitted grouped checks. DD27–DD29 explain application context only. | Do not sum alert history or disclose samples. Unfinished runs or old observations carry a visible warning. BI refresh failures are tracked independently. |
| DD13.id, status and DD08.id, status against DD09.return_request_id and payment_id | Test absence by each respective key. Produce approved backlog K32, refunded case gaps K33 and unverified payment reversals K34. | Compare [settlement controls](../power-bi/KPI_DEFINITIONS.md#settlement-controls) at identical scope. Rebuild the whole observation after late confirmations. |
| DD06.payment_status, DD07.order_id, DD10.order_item_id and DD12.seller_id, currency, amount | Count distinct paid headers with missing snapshots for K35. Independently count negative signed balance groups for K36. | Recompute both from complete inputs. The API list is capped. Never join these aggregates to DD21 or DD22. |

## L08 · Coarse geography

**Proposed owner** — Privacy reviewer. **Report destination** — Sales.

```mermaid
flowchart LR
  A["Restricted order location"] --> B["Future approved mapping"]
  B --> C["F01 Order and DimRegion"]
  C --> D["K28"]
  D --> E["Sales"]
```

| Source columns or controlled inputs | Transformation and destination | Release check and correction impact |
| --- | --- | --- |
| DD06.id, province, city, created_at | Only after approval normalize in private staging to a versioned broad region. Retain one mapping or Unknown per order and discard raw text. | Review unmatched and ambiguous rates. Protect small cells and prevent inference through linked filters, tooltips and exports. |
| Derived RegionGroup and F01 order key | Group eligible orders at permitted granularity. No coordinates, receiver information or customer address joins. | Reconcile before suppression. A changed mapping requires a version decision and review of all affected historical buckets. |

## L09 · Period comparisons and future planning

**Proposed owner** — Planning and finance. **Report destination** — Executive and Sales.

```mermaid
flowchart LR
  A["Calendar and validated history"] --> B["Coverage and comparability review"]
  B --> C["F02 Capture plus future training inputs"]
  C --> D["K29 K30 K31"]
  D --> E["Executive and Sales"]
```

| Source columns or controlled inputs | Transformation and destination | Release check and correction impact |
| --- | --- | --- |
| DD08.amount, currency, paid_at, status with approved Gregorian date spine | Derive K01 for complete contiguous calendar months. Resolve previous and prior-year month with identical filters and mode. | Check year rollover, leap day, zero denominator and incomplete source coverage. A corrected month invalidates both adjacent and year-later comparisons. |
| Candidate F04 units from DD10.quantity, F06 observation from DD16 and future availability evidence | A possible future forecast must account for unavailable inventory and changes in assortment. No demand target or training pipeline currently exists. | K31 remains blocked. Never treat observed sales in a stockout as unconstrained demand. Require a leakage-free holdout and signed evaluation criteria. |

## Change and failure propagation

| Change | First check | Affected outputs and correction |
| --- | --- | --- |
| Payment status, event clock or ledger flag | Compare DD08 and DD09 eligibility on both versions. | Invalidate L02 and dependents L03–L05 and L09. Reconcile a complete version before promotion. Never silently splice two modes. |
| Seller transfer or new snapshot evidence | Compare DD07 and DD10 line ownership and linked DD12 postings. Quarantine contradictions. | Keep historical owners. Rebuild L03 and L04 only for verified corrections. Re-evaluate distribution entitlements separately. |
| New movement code or warehouse closure | Compare signs, scope and observation cut. | Hold affected L06 series. Preserve frozen old eligibility. Never invent missing cuts. |
| New credential-bearing or sensitive column | Reject the view shape and inspect the allowlist. | Deny refresh and distribution until the field is excluded. Treat any already exposed copy as a privacy incident. |
| Status or timestamp disappears | Compare Django model, migration state, typed query and active relationships. | Version the contract. Disable dependent visuals and test old and new fixtures. No silent null substitution. |
| Revenue or valuation requested | K12 lacks recognition policy. K22 lacks cost history and valuation. | Leave both unavailable. Require finance-owned evidence and a new lineage review before adding either fact source. |

For a correction keep the superseded batch ID, change category, source owner, affected grain, windows, control deltas and approving reviewer. Recompute from approved source evidence and repeat the dependency checks in [Technical architecture](TRD.md). A report-only override destroys traceability. [Product requirements](../product/PRD.md) defines when an unresolved discrepancy blocks release.
