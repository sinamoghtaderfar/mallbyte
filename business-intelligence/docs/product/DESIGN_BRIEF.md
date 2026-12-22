# Design brief · Ink & Ember for Power BI

**Proposal.** An internal analyst should be able to explain a change, identify the evidence behind it and recognize when the evidence is insufficient. The six wireframes below specify Power BI report pages. They are separate from the existing Next.js experience. No report has been built or usability-tested.

[Visual system](#visual-system) · [Interaction](#interaction-contract) · [Executive](#executive-overview) · [Sales](#sales-dashboard) · [Financial](#financial-dashboard) · [Seller](#seller-performance) · [Customer](#customer-analytics) · [Inventory](#inventory-dashboard) · [Acceptance](#acceptance-review) · [Index and traceability](../../README.md)

## Visual system

Use the [brand foundations](../../../design/02_Design_System/FOUNDATIONS.md), [live CSS tokens](../../../frontend/src/app/globals.css) and [frontend design guide](../../../frontend/docs/design-system.md). Keep the original lowercase wordmark and square mark together in LTR order. Use warm paper for the canvas, white or charcoal cards, strong ink for numbers and restrained ember for the active page or primary action. Keep brand emphasis separate from negative financial results.

### Color pairs

Foreground first. Ratios were calculated from the opaque sRGB token pairs using the [WCAG contrast method](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). They do not measure a rendered report. Target at least 4.5 to 1 for ordinary text and 3 to 1 for large text, focus indicators and meaningful graphic boundaries.

| Purpose | Light pair | Ratio | Dark pair | Ratio |
| --- | --- | ---: | --- | ---: |
| Ink on canvas | `#1c1b19` / `#f7f5f0` | 15.80 | `#f5f1eb` / `#141312` | 16.49 |
| Secondary on surface | `#504c45` / `#ffffff` | 8.53 | `#d1c9bf` / `#1d1b19` | 10.48 |
| Brand action text on ember | `#ffffff` / `#c93d0b` | 5.05 | `#231811` / `#f58a5b` | 7.16 |
| Focus on surface | `#a8340d` / `#ffffff` | 6.64 | `#ffa877` / `#1d1b19` | 9.09 |
| Success on surface | `#146340` / `#ffffff` | 7.27 | `#8cdaad` / `#1d1b19` | 10.42 |
| Warning on surface | `#7a4800` / `#ffffff` | 7.62 | `#f2ca78` / `#1d1b19` | 11.03 |
| Danger on surface | `#a52136` / `#ffffff` | 7.32 | `#ffa5b2` / `#1d1b19` | 9.22 |
| Information on surface | `#18567d` / `#ffffff` | 7.88 | `#94ceee` / `#1d1b19` | 10.08 |

Start with one light report. Prepare a separately reviewed dark theme only when required. Recheck chart labels, selected bars, table banding and high contrast in the target client. The storefront's local storage preference and system theme event do not control Power BI. Avoid a simulated theme switch that leaves some visuals unchanged.

### Type and composition

- The marketplace uses Geist, Geist Mono, Instrument Serif and Vazirmatn. Prefer a supported UI face such as Segoe UI for dense labels and numbers. Verify Persian glyph shaping and fallback on the actual device. Reserve display typography for a cover only. Never require a custom font for meaning.
- Start at 1280 × 720 with 32 px outer margins, 12 columns, 16 px gutters and 8 px spacing increments. Use a 56 px page header, one slicer row, up to four equal KPI cards, one dominant comparison and a short exception list. Use 24 pt page titles, 26–32 pt values, 14 pt section headings and 11–12 pt labels. Inspect at actual display scaling and increase where required.
- The first row answers “What changed?”. The primary chart explains when or where. The final row answers “What needs review?”. Favor sorted bars for comparisons, lines for ordered observations and a matrix for reconciliation. Use zero-based bars, a visible zero line for net movement and explicit gaps for missing observations. Avoid 3D, dual money axes and pies with many categories.
- Use ink and information blue for primary and secondary series. Add line styles, marker shapes and direct labels. Warning and danger include a text reason and icon. Use one scale per currency. Matrix headings name the date basis and unit. Right-align numerals in LTR, keep numeric alignment consistent in RTL, repeat the unit in accessible descriptions and distinguish subtotal rows by weight.
- Start with no more than eight data visuals per page, excluding navigation and slicers. Rank limited sets with a clearly labeled remainder. Defer large detail tables to drill-through. Avoid high-cardinality slicers, redundant visuals, unrestricted exports and network-dependent custom visuals. Review query duration and interaction delay before adding density.

## Interaction contract

| Rule | Behavior to verify |
| --- | --- |
| BI-UX-07 · Scope | Persistent page title, authorized scope, period, date role, currency and reset. Synchronize only compatible slicers. Show filter chips or a readable summary. Back restores prior state. |
| BI-UX-08 · Trust | Show source cut and timezone, last successful refresh, mode, coverage and incident state. Mark cuts over 24 hours stale at review. Never imply that a static file can detect a subsequent failed refresh. Check the operator log. |
| BI-UX-09 · Accessibility | Follow [Power BI accessibility guidance](https://learn.microsoft.com/en-us/power-bi/create-reports/desktop-accessibility-creating-reports). Order focus from navigation to controls, cards, chart then detail. Remove decoration from tab order where supported. Provide meaningful titles, alt text, keyboard equivalents and a table alternative. No essential information only on hover. |
| BI-UX-10 · Language and device | Use [Mallbyte conventions](../../../docs/i18n/conventions.md) for en, de, fa and tr. Test long German and Turkish labels. Mirror reading order and grouping in Persian, keep technical codes and ISO currency codes LTR and avoid reversing time accidentally. Verify native RTL limits visual by visual. |
| BI-UX-11 · Values | Keep amounts numeric with a visible ISO code. Show source whole IRR without invented decimals where appropriate, two decimals for allocations, reversals and ledger balances. Use locale separators and explicit minus signs. A rounded card offers the exact value in detail. Never scale to toman or convert implicitly. |
| BI-UX-12 · Safety | Tooltip shows definition, event time, denominator, coverage and exclusions. Drill destinations repeat scope. Restrict detail to approved aggregates. Disable unrelated cross-filter paths and explain unavailable actions. |

**State pattern.** Display “No matching activity” for a valid empty result. A measured zero can display `0`. Show an em dash with reason for unavailable measures, “Suppressed” for disclosure controls and “Review required” for failed reconciliation. Distinguish stale accepted history from a failed candidate. Use the same state on cards, tooltips, totals, mobile and exports.

**Adaptation.** Use a desktop-first canvas. At smaller widths prioritize the question, current filters and one chart. A future [mobile layout](https://learn.microsoft.com/en-us/power-bi/create-reports/power-bi-create-mobile-optimized-report-about) should stack cards in reading order, retain scope and freshness above the fold and provide a separate matrix detail route. Test Desktop scaling, portrait phone, tablet and any licensed viewing client independently. Power BI layouts, translations and bookmarks require explicit authoring. They do not inherit Next.js breakpoints, URL locale routing, fonts or theme state.

## Executive overview

**BI-UX-01 · P1 · Owner and finance.** Decide whether a change is driven by demand, capture timing or refunds. Begin with the latest approved cut. Source groups are [Data lineage](../architecture/DATA_LINEAGE.md) L01 and L02. KPI numbers refer to [KPI catalog](../power-bi/KPI_DEFINITIONS.md).

```text
mallbyte  /  Overview                  Source cut · UTC   Quality
[Period] [Currency] [Provider for cash only]              [Reset]
[Orders created] [Captured] [Refunded] [Net cash flow]
[Daily capture and refund lines       ] [Exceptions by day      ]
[Currency reconciliation matrix · no combined monetary total   ]
```

- **Measures and dimensions.** K04 by creation date. K01–K03 by event day, provider and currency. Keep current order status off cash visuals. Do not mix provider and order denominators.
- **Interaction.** Select an event day to open Finance at that date or use Sales for the creation cohort. Explain why the two dates differ. Use a separate currency row when multiple codes are visible.
- **Acceptance.** A synthetic period with only refunds shows negative net cash. A validated empty period says so. A failed cash check withholds affected cards and points to review. A provider selection leaves the created count explicitly unfiltered.

## Sales dashboard

**BI-UX-02 · P1 core, P2 merchandise · Commercial lead.** Separate order intake from monetized demand. Use L01, L02 and L03. A future approved L08 grouping is the only geographic breakdown.

```text
Sales  /  Intake and capture                       [Reset] [Back]
[Dates] [Currency]                  [Category / Brand from P2]
[Orders created] [Cancellation rate] [Captured AOV] [P2 Units sold]
[Creation cohort by day               ] [P2 Products by units   ]
[P2 Product | Units | Gross | Discounts | Net merchandise | Scope]
```

- **Measures and dimensions.** K04–K06 cover order and capture cohorts. Only at P2, K07–K09 and K19 use attributed lines, product, current classification and event date. Merchant discounts come from snapshots. No allocation means no merchandise breakdown.
- **Interaction.** Category and brand affect only product visuals. A selected product drills to mix and refund events. Time comparisons K29–K30 require complete periods. Hide unsupported forecast actions.
- **Acceptance.** At P1 show only order and capture visuals, with no product controls or units. A two-seller order counts once. At P2 verify K19. A missing brand appears under Unknown. With no sales, show an empty ranking. Incomplete allocation coverage replaces dependent visuals with an explanation, while validated order counts remain available.

## Financial dashboard

**BI-UX-03 · P1-lite first exercise, P1 cash, P2 postings · Finance analyst.** Explain net inflow and reconcile obligations without presenting a profit statement. Use L02, L04 and audit context from L07.

```text
Finance  /  Cash events   [Flag / evidence / certification] [Source cut] [Audit age]
[Event period] [Currency] [Provider]       [Cash | Seller ledger]
[Captured] [Refunded] [Net cash flow] [Refund amount ratio]
[Daily signed change with zero line   ] [Provider breakdown     ]
[Day | Capture | Refund | Net | Control delta | Review status   ]
[P2 Controls at cut | Approved backlog | Evidence gaps | Deficits]
```

- **Measures and dimensions.** K01–K03 and K23 use cash event dates. Label K24 “Capture share by attempt creation date” and show its outcome as of the cut. Provider and currency filter both facts. The separately scoped ledger view shows K10–K11, K17–K18 and K25 with K27 as a control. Clear provider filters before entering seller balances.
- **Interaction.** Drill from a provider to daily controls and from a seller to opening, signed movements and closing. A return case links only to grouped evidence. Include approved commission components separately from platform revenue.
- **Acceptance.** For a 100 capture and 25 confirmed partial reversal, ledger-on net is 75. A refund-only period has no defined ratio. Django reports the same partial with the flag off. Flag-off coverage still withholds financial certification under the evidence gate. A failed audit shows its time and outcome even with zero findings.

**First exercise.** Start with three cards, Captured, Refunded and Net cash flow. Use a daily matrix to explain the sign and a separate K24 attempt cohort card to expose date behavior. Show the synthetic label, currency, cut and gate outcome. Add the refund ratio and provider breakdown at full P1. Keep seller and audit panels hidden until P2.

**P2 controls panel.** Show [K32–K36](../power-bi/KPI_DEFINITIONS.md#settlement-controls) with the full cut timestamp. Distinguish approved backlog from refunded cases missing proof. List the three gap counts separately. Label deficits as seller-currency pairs. Show the responsible team and last check, never case identifiers. Daily cash, seller and provider slicers must leave the panel unchanged. If inputs fail, show unavailable with a reason. No green status from an empty sample.

## Seller performance

**BI-UX-04 · P2 · Authorized internal marketplace reviewer.** Evaluate seller mix and explain why net merchandise differs from seller payable. Use L03 and L04. Future external delivery requires a separate security decision.

```text
Seller performance                           Internal scope only
[Checkout seller] [Event period] [Currency] [Product]
[Active sellers] [GMV] [Net merchandise] [Net seller credit]
[Seller comparison by currency         ] [Reversal trend        ]
[Seller | Gross | Discount | Refund | Net fee | Ledger movement ]
```

- **Measures and dimensions.** K07–K11 and K16–K18. Group by immutable seller user key, currency, captured product and event date. A product selection affects merchandise and matched fee components only. Seller ledger movements stay at seller grain.
- **Interaction.** Drill seller to products or statement controls. Explain whether each number uses payment, refund confirmation or posting time. Keep negative balances visible.
- **Acceptance.** Reassigning a catalog product must not change its historical owner. Zero activity is distinct from missing snapshots. An unverified scope denies entry. A coverage gap prevents any complete-ranking claim.

## Customer analytics

**BI-UX-05 · P2 repeat activity, P3 retention · Product analyst.** Assess repeat purchasing without browsing people. Use L05. Require privacy approval for cohort outputs.

```text
Customers  /  Purchase cohorts             History starts · Scope
[Activity month] [First capture month] [Approved segment] [Reset]
[Active accounts] [Returning accounts] [Retention when eligible]
[Monthly distinct accounts             ] [Repeat activity       ]
[First month | Eligible population | Month 1 | Month 2 | Month 3]
```

- **Measures and dimensions.** K13–K15 by purchase date, first observed month and approved population. Do not count registration as a purchase. Distinct totals must be recomputed at the selected level.
- **Interaction.** Selecting a cohort opens its aggregate trend only. Never display raw keys, personal labels or a single customer detail action. Remove filters that can reconstruct excluded cells.
- **Acceptance.** Two purchases by one account produce one active account. An unobserved follow-up month stays blank. Missing history suppresses returning and retention results. Small groups stay protected even after cross-filtering.

## Inventory dashboard

**BI-UX-06 · P1 snapshot, P2 operations · Inventory and fulfilment leads.** Decide which stock positions need investigation. Use L06 and L07.

```text
Inventory  /  Latest complete observation       As of · UTC [Back]
[Warehouse] [Product] [Current category] [Availability] [Reset]
[On hand] [Reserved] [Available] [Stockout rate]
[Available by warehouse               ] [Movement type and sign ]
[Product | Location | On hand | Reserved | Available | Threshold]
```

- **Measures and dimensions.** K20–K21 by product, active warehouse and one observation time. Derive the first three cards from the same eligible positions. The movement panel uses signed quantities in a separate event window. K26–K27 belong on an operations detail view. K22 stays off until justified.
- **Interaction.** Drill from a stock position to movement classes, then return to the same observation. Offer fulfilment context on a separate route without attributing shipments to a warehouse by assumption.
- **Acceptance.** A fully reserved position is unavailable. An inactive warehouse is excluded. No row means unknown. A failed snapshot shows the last accepted timestamp and blocks a current interpretation. Two observations of seven units never display fourteen as current stock.

## Acceptance review

Use synthetic mixed-currency, refund-only, two-seller, delayed-correction and missing-data scenarios. For each page record the build, role, locale, theme, viewport, keyboard route, visible scope and exact result. Compare totals against [Dimensional model](../architecture/DATA_MODEL.md), drill context against [Application flows](APP_FLOW.md) and access against [Technical architecture](../architecture/TRD.md). Reject leakage through visual alternatives or exports. Approve a theme or client only after rendered checks in that environment.
