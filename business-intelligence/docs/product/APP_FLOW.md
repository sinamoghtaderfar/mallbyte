# Application and reporting flows

**Purpose** — Show who acts, what they see and where a workflow stops. The [lineage specification](../architecture/DATA_LINEAGE.md) owns field mappings. [Technical architecture](../architecture/TRD.md) defines controls. [Design brief](DESIGN_BRIEF.md) defines page behavior. [Index and traceability](../../README.md) maps the flows to [Product requirements](PRD.md).

[Today](#existing-mallbyte) · [Refresh](#proposed-refresh) · [Navigation](#proposed-report-navigation) · [Access](#authorization-and-export) · [Recovery](#exceptions-and-recovery)

## Existing Mallbyte

```mermaid
flowchart LR
  Buyer --> Checkout[Checkout and reserve]
  Checkout --> Order[Order and items]
  Order --> Attempt[Payment attempt]
  Attempt -->|Verified or permitted mock| Capture[Capture and post sale]
  Attempt -->|Failure| Retry[Retry or release on expiry]
  Capture --> Ship[Seller fulfilment and shipment]
  Ship --> Return[Return workflow]
  Return -->|Separate evidence| Refund[Confirmed refund]
  Return -->|Separate authorization| Restore[Stock restoration]
  Capture -->|When enabled| Ledger[Seller ledger]
  Refund -->|Seller reversal| Ledger
  Payout[Confirmed payout] --> Ledger
  Ledger --> Statement[Seller statement]
```

1. The buyer submits [checkout](../../../backend/apps/orders/serializers.py). The application verifies eligibility, reserves stock, stores prices and warehouse assignments, applies the discount and conditionally builds seller snapshots. A committed checkout can still be unpaid.
2. [Payment.mark_success](../../../backend/apps/payments/models.py) validates a pending payment and its order, checks reservation expiry and records the sale. Retries are distinct attempts. Failure alone does not release a reservation. The [expiry task](../../../backend/apps/orders/tasks.py) and cancellation have separate responsibilities.
3. [Seller fulfilment](../../../backend/apps/orders/fulfillment_workflows.py) and [shipment state](../../../backend/apps/shipping/models.py) can progress separately across sellers. A return request is a case. Confirmation, status transition and [restocking](../../../backend/apps/returns/inventory_restoration.py) each require their own evidence.
4. [Posting services](../../../backend/apps/settlements/services.py) record confirmed facts. A partial refund can leave a payment successful. When cumulative verified refunds equal the payment, the service marks the payment and order refunded. The final state is not an additional refund.

The [demo builder](../../../backend/apps/analytics/marketplace_demo/fixture.py) also calls posting services directly. Always test actual evidence before interpreting the deployed reporting branch.
5. The [admin workspace](../../../frontend/src/features/insights/components/admin-analytics.tsx) and [seller workspace](../../../frontend/src/features/insights/components/seller-analytics.tsx) consume application APIs. Django also supports separate CSV and scheduled reports. No step above depends on Power BI.

### Existing report and authorization paths

| Request | Existing guard and path | Consequence for BI |
| --- | --- | --- |
| Platform dashboard and financial view | Authentication and `view_platform_analytics` in [analytics views](../../../backend/apps/analytics/views.py) and [financial view](../../../backend/apps/analytics/financial_views.py) | Use the financial response as a comparator with matching filters. Platform access does not confer file access. |
| [Settlement alerts](../../../backend/apps/settlements/views.py) | IsAuthenticated and CanViewPlatformAnalytics in SettlementAlertsView | Compare all-source controls at a matching cut. Never import response-level seller details or reuse a web session for extraction. |
| Seller dashboard, time series or products | Authentication and `view_seller_analytics`. [Seller views](../../../backend/apps/analytics/seller_views.py) pass `request.user.pk`. | Neither a supplied seller ID nor an interactive slicer confers ownership. |
| Direct analytics export | Authentication and `export_analytics` | The [sales exporter](../../../backend/apps/analytics/services/exports.py) includes customer ID and email. Exclude its raw CSV from the Desktop pipeline. |
| Scheduled reports and generated files | `manage_analytics_schedules` controls scheduling. `manage_analytics_reports` covers generation and generated report access. Download requires a successful report with an available file. | Keep private files out of the BI pipeline. Approval to create a schedule is distinct from report access. |

The [Celery workflow](../../../backend/apps/analytics/tasks.py) schedules work after commit, claims the row, processes the selected period relative to report creation and checks claim ownership before completion. A dispatcher can requeue old pending or abandoned processing rows. Its success cannot advance the proposed BI freshness clock. [Financial audit scheduling](../../../backend/apps/settlements/management/commands/install_financial_audit_schedule.py) has separate opt-in installation.

## Proposed refresh

**BI-FL-09 · Operator run.** The authorized analyst checks the data scope and source manifest, requests a bounded extraction through an approved path and refreshes a private candidate copy. P1-lite starts with a manually triggered, automatically validated synthetic batch and one private Finance page. P1 retains operator approval. No database changes, transactional calls or scheduler setup are involved.

```mermaid
sequenceDiagram
    participant O as Operator
    participant S as Approved source reader
    participant B as Restricted batch store
    participant Q as Power Query
    participant M as Desktop model
    participant F as Finance reviewer
    O->>S: Pin source, cut, effective flag and contract
    S->>S: Verify provenance and read one repeatable snapshot
    S->>B: Stage ordered CSV files and manifest under a new ID
    B->>B: Detect evidence, test coverage and compare Django separately
    alt Source controls fail
        B-->>O: Quarantine batch and retain prior cut
    else Batch passes
        O->>Q: Verify digests, pin manifest and refresh candidate
        Q->>B: Read approved batch version
        B-->>Q: Supply only approved columns
        Q->>M: Load dimensions then dependent facts
        M->>M: Process relationships and evaluate test measures
        M-->>F: Present currency and quality controls
        alt Review passes
            F-->>O: Approve version for permitted audience
        else Review fails
            F-->>O: Withhold version and log discrepancy
        end
    end
```

Batches contain canonical codes and typed values. Query dependencies must resolve the same manifest. A refresh click is only an attempt. The last successful source cut changes only after verification and promotion. Record both the source cut and approval time. In the pilot the reviewer may examine evidence with the authorized author on the managed device. No editable report is distributed.

Use the [batch contract](../architecture/TRD.md#batch-contract) for storage, checksums and expiry. Reject a mixed folder, altered CSV or unexpected schema before processing any fact. A retry of the same files keeps its batch ID. A new snapshot replaces the whole candidate.

## Proposed report navigation

```mermaid
flowchart TD
    Start[Open approved report] --> State{Current and validated?}
    State -->|No| Warning[Read warning and consult operator]
    State -->|Yes| E[Executive]
    E --> S[Sales]
    E --> F[Finance]
    E --> I[Inventory]
    S --> P[Product detail]
    S --> C[Customer cohorts]
    P --> V[Seller performance]
    F --> B[Balance and exceptions]
    I --> W[Warehouse detail]
    V --> R[Return with prior filters]
    B --> R
    C --> R
    W --> R
    R --> E
```

P1-lite opens Finance directly. The diagram shows full navigation. Only enable pages and drill destinations that have passed their phase gates. Detail destinations are proposed views inside the report. An unavailable capability must have an explanation where users would expect to find it.

| Flow | Trigger, actions and outcome | Failure or alternate route |
| --- | --- | --- |
| BI-FL-01 · Executive | Start with the latest approved cut. Select one currency and inspect capture, refund and net movement. Follow an exception to Finance. | Multiple currencies show separate rows and blank combined amounts. Stale data routes to the operator. |
| BI-FL-02 · Sales and product | Compare order creation with captured order value on labeled date bases. From P2 drill from current category to product and captured units. | Product filters affect line measures only. Withhold unallocated history. Optional regional groupings stay off until approved. |
| BI-FL-03 · Finance | Select a bounded event window and provider. Drill day to event type. Read K24 by creation day and K01 by paid day. Compare the same cut with Django, including a refund-only day. | A mismatch or failed [coverage gate](../architecture/TRD.md#refund-evidence-gate) blocks financial promotion and opens a sanitized exception with batch and reason. No adjustment is posted. |
| BI-FL-04 · Ledger review | With approved ledger evidence, compare opening balance, sale credits, refund debits, payouts and closing balance by seller and currency. | Keep a negative closing balance visible. Show the unfiltered control total separately. Withhold certified balances for journal mismatches or missing opening history. Escalate eligibility questions to the application. |
| BI-FL-05 · Customers | Choose a complete cohort and activity window. Compare distinct purchasing accounts and qualifying repeats. | If prior history is incomplete or a small group could identify a buyer, suppress affected and complementary cells. No customer drill. |
| BI-FL-06 · Seller performance | Authorized internal reviewer selects a seller surrogate. Inspect merchandise, discounts, reversals and fee effects. Drill to product mix or scoped statement totals. | If allocation ownership is missing, show coverage. Never infer the historical owner from a current product. |
| BI-FL-07 · Inventory | Select the latest complete observation and active warehouse. Inspect reserved and available units, then signed movement groups if history exists. | A missing observation is unknown. A sale and a release of reservations describe different effects. Verify actionable stock in Mallbyte. |
| BI-FL-08 · Operational exceptions | Read K32–K36 at one cut. Send approved cases to Returns, evidence gaps to Finance and negative balances to Settlements. Review K26 and K27 separately. | Changing a cash slicer must leave the global controls unchanged. Hold incompatible evidence, report the reason and route correction through BI-FL-11. No raw cases or alert samples. |

**Filter contract.** Carry period, applicable currency and authorized dimension keys into drill-through. Display exclusions in the header. Use a single active date role per measure. A provider selection filters payments and related cash reversals only. Stock cards keep their own as-of timestamp. Disable unrelated cross-highlights. Back restores prior context. Reset clears user selections, preserves authorization and restores the approved cut.

## Authorization and export

**BI-FL-10 · Access lifecycle.** In Mallbyte, OTP and privileged MFA precede guarded API use. [JWT checks](../../../backend/apps/accounts/mfa_authentication.py) and [live grants](../../../backend/apps/rbac/utils.py) remain authoritative for API calls. For BI use a separately authorized reader, protected storage and approved device. Never transfer Mallbyte cookies or tokens to Power Query.

```mermaid
flowchart LR
  Request[Access request] --> Owner{Owner approves scope?}
  Owner -->|No| Deny[Deny and record reason]
  Owner -->|Yes| Device[Check approved device and identity]
  Device --> Permit{Authorized data scope?}
  Permit -->|No| Deny
  Permit -->|Yes| View[Open restricted approved version]
  View --> Export{Separate export approval?}
  Export -->|No| Stop[Keep data in approved location]
  Export -->|Yes in future| Review[Review aggregates and recipients]
  Review --> Log[Record release and expiry]
  View --> Revoke[Remove access and contain copies]
```

- **P1 export policy.** No distribution. Test denial and the absence of accidental synced copies. Local author access includes the ability to inspect imported data. Restrict possession of the file itself.
- **Future exception.** Verify recipient authority and export settings. Reapply scope, small-group suppression and CSV formula safeguards. Inspect underlying-data and detail paths. Release only minimized aggregates through an approved channel with expiry and a release log. No unrestricted PBIX, raw rows or public links.
- **Revocation.** Disable reader and distribution grants, remove group and workspace access, end active sessions where supported and identify retained copies. Verify negative access with the former principal. A local copy cannot be recalled by changing a Django grant. Escalate uncontained copies as incidents.

## Exceptions and recovery

**BI-FL-11 · Correction loop.** Record run ID, source cut, policy version, affected measure, failure category, duration and owner in a restricted log. Keep diagnostic examples synthetic. Link the approved outcome to the superseded run.

| Detection | Immediate action | Recovery evidence |
| --- | --- | --- |
| Source or tunnel unavailable | Stop the candidate and keep the prior version labeled with its age. | Reauthorize connectivity, repeat the complete cut and prove a single manifest. |
| Invalid state, duplicate grain, missing key or cash mismatch | Quarantine. Compare eligible counts, event windows and allocation sums. | Source owner investigates. Any correction uses the approved application process. Rebuild impacted periods, compare both versions and obtain finance sign-off. |
| Query type drift, relationship failure or incorrect measure | Stop promotion and identify the first failed transformation via [Data lineage](../architecture/DATA_LINEAGE.md). | Restore the prior compatible definitions and approved batch in isolation. Revalidate filters and totals before release. |
| Unavailable optional feature | Keep unrelated validated pages usable. Hold the dependent measure and display its reason. | Demonstrate coverage or policy approval before re-enabling. |
| Suspected sensitive data exposure | Suspend distribution and restrict affected files immediately. | Record containment, access review and clean re-extraction. A stale copy is unsafe if it contains prohibited data. |

A disconnected Desktop report cannot promise live incident banners. Use the independent run record and require the operator to check it before review. No workflow writes to transactional tables.
