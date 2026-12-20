# Refund evidence in financial reporting

Platform cash-flow reporting recognises refunds from the evidence stored in the database. The value of `SETTLEMENTS_LEDGER_ENABLED` no longer changes how recorded history is reported.

## Problem

Before this change, [`get_financial_cashflow`](../apps/analytics/financial.py) and the grouped series in [`financial_reporting.py`](../apps/analytics/financial_reporting.py) chose the refund source from the flag:

| Flag | Refund source | Defect |
| --- | --- | --- |
| Off | `Payment.status = refunded`, full amount on `refunded_at` | Confirmed partial refunds were omitted. A payment of 100 with a confirmed refund of 25 reported refunded 0 and net 100. Two partials (25, 75) were reported as one 100 outflow on the date of the second. |
| On | `ConfirmedRefund`, amount on `confirmed_at` | Legacy full reversals without a confirmation were omitted. |

`ConfirmedRefund` rows exist independently of the flag. [`post_verified_refund`](../apps/settlements/services.py) does not check it, records created while the flag was enabled remain after it is disabled, and the [demo fixture](../apps/analytics/marketplace_demo/fixture.py) posts verified partial refunds with the flag at its default. On the default demo dataset, 34,734,500 IRR of verified refunds were missing from platform cash flow.

The flag gates the *production* of evidence: checkout snapshots ([`orders/serializers.py`](../apps/orders/serializers.py)), seller ledger posting on capture ([`Payment.mark_success`](../apps/payments/models.py)), the signed confirmation bridge ([`gateway_bridge.py`](../apps/settlements/gateway_bridge.py)), the demo gateway and payout eligibility. Those uses are unchanged.

## Recognition rules

| Evidence | Recognised as | Date |
| --- | --- | --- |
| Each `ConfirmedRefund` (partial or full) | Its confirmed amount, once | `confirmed_at` |
| `Payment.status = refunded` with **no** `ConfirmedRefund` | Legacy full reversal of the payment amount, labelled unverified | `refunded_at` |
| `Payment.status = refunded` **with** confirmations | Confirmations only; the header is corroboration and is never added | — |

A refund is therefore never counted twice, and no amount is inferred: when a refunded header has confirmations covering only part of the payment, only the confirmed amount is reported and the payment is flagged.

## Response contract (additive)

Every currency row of the financial response (`/api/analytics/financial/` and the `financial` block of the dashboard, time-series and breakdown endpoints), every daily `series` point and every `by_provider` row has the same fields. `refunded_amount` is the sum of verified and legacy outflows.

| Field | Meaning | Additive across rows |
| --- | --- | --- |
| `refunded_payments_count` | Distinct payments with qualifying refund evidence in the row: payments with a confirmation in the row plus legacy reversals in the row | No |
| `refund_events_count` | Confirmations plus legacy reversals in the row | Yes |
| `verified_refunded_amount`, `verified_refund_events_count`, `verified_refunded_payments_count` | Confirmed refunds in the row: amount, confirmations and distinct payments | Amount and events yes, payments no |
| `legacy_refunded_amount`, `legacy_refunded_payments_count` | Unconfirmed full reversals in the row; one event per payment | Yes |
| `refund_evidence` | `none`, `verified`, `legacy` or `mixed` for the row | — |

A payment never appears in both the verified and the legacy set, because a legacy reversal is a refunded payment without any confirmation. So `refunded_payments_count = verified_refunded_payments_count + legacy_refunded_payments_count` and `refund_events_count = verified_refund_events_count + legacy_refunded_payments_count` in every row.

Distinct payment counts are scoped to their row. A payment refunded by confirmations on two days is one payment in each daily point and one payment for the month. Daily or provider payment counts therefore cannot be summed to the period count; sum `refund_events_count` or the amounts instead.

### Count semantics and contract version

`refunded_payments_count` already existed in version 1. With the ledger flag off it counted distinct refunded payments; with the flag on it counted confirmation rows, so one payment with two partial refunds was reported as two payments. The first revision of this change kept the event meaning for both flag values. The field now has the meaning its name and the default configuration always gave it, for both flag values, and the event count has its own field. No field was removed or retyped and every addition is optional for existing clients, so `metric_contract_version` stays 1. A client that relied on the flag-on event count should read `refund_events_count`.

`data_quality` (all-time) adds `refunded_payments_without_verified_refund`, `refunded_payments_with_incomplete_verified_refund`, `payments_with_verified_refunds_exceeding_capture` and `confirmed_refunds_with_inconsistent_linkage`; each sets `has_warnings`. `accounting_notes` now reports `refund_date_field = confirmed_refund.confirmed_at`, `legacy_refund_date_field = payment.refunded_at`, `legacy_refunds_verified = false`, `partial_refunds_supported = true` and the effective `settlement_ledger_enabled`. Daily series and provider rows use the same sources and reconcile with the currency totals.

### Evidence linkage

[`post_verified_refund`](../apps/settlements/services.py) rejects a confirmation in another currency than its payment, for a return of another order, or on a payment that is not captured. Such a row can still arrive through a direct write, restore or import. [`confirmed_refunds_with_consistent_linkage`](../apps/settlements/reconciliation.py) defines the consistent set. Only consistent confirmations are compared with a payment amount (incomplete and excessive evidence), with an approved return amount (refund backlog) or summed into the payments CSV. Inconsistent rows are counted by `confirmed_refunds_with_inconsistent_linkage` and the reconciliation finding of the same name. Cash flow still reports them in their recorded currency, because they are recorded events; the warning is raised instead of silently dropping or re-assigning them. A refunded header whose only confirmations are inconsistent is reported as incomplete evidence, not as a legacy reversal, so its amount is never counted twice.

## Payments CSV refund columns

The payments export (live and scheduled) keeps its existing columns in their existing order and its payment creation cohort: rows are payments with `created_at` inside the export range. Two columns are appended:

| Column | Meaning |
| --- | --- |
| `cumulative_confirmed_refund_amount` | Sum of consistent confirmations of the payment with `confirmed_at` strictly before the cutoff, whether they fall before, inside or after the cohort range |
| `confirmed_refund_cutoff_exclusive_at` | The exclusive cutoff, the same for every row of the file |

Recognition date: `confirmed_at`. Grain: one row per payment. Cutoff: the instant after the inclusive end of the cohort range. For a calendar range or scheduled period that is the next local midnight; for a rolling range it is the instant after the range was resolved; for a scheduled `all` export it is the instant after the report's creation time; for a live `all` export it is the generation time. A confirmation exactly at the cutoff is excluded.

The column is a per-payment cumulative balance, not refund cash flow of the selected period: a refund confirmed after the cohort range but before the cutoff is included, and a refund of a payment created before the range is in no row. Use the financial cash-flow endpoints for period outflows. A rerun with the same cutoff can still differ when confirmations are created later with an earlier `confirmed_at`, or when records are restored or imported, so the file is reproducible only for an unchanged source.

## Settlement alerts

[`SettlementAlertsView`](../apps/settlements/views.py) (`/api/settlements/admin/alerts/`) keeps every existing key and adds:

| Field | Meaning |
| --- | --- |
| `seller_balances_below_zero_count` | All negative seller/currency groups |
| `seller_balances_below_zero_limit`, `seller_balances_below_zero_truncated` | Detail rows are capped at 100; the list is now ordered most negative first |
| `returns_awaiting_verified_refund`, `returns_awaiting_verified_refund_by_status` | Returns in `approved`, `waiting_for_item`, `item_received`, `inspecting` or `refund_pending` whose confirmations are below the approved amount |
| `refunded_payments_with_incomplete_verified_refund` | Refunded headers with partial confirmed evidence |

`approved_returns_waiting_for_confirmed_refund` keeps its documented narrow meaning: status `approved` and no linked confirmation. It does not include received items awaiting refund, which is the state `mark_return_refunded` acts on; use the complete backlog for that. `refund_pending` currently has no inbound transition and is included only so rows in that state are not missed.

The [reconciliation report](../apps/settlements/reconciliation.py) and persisted financial audits add `refunded_payment_incomplete_verified_evidence`, `verified_refunds_exceed_captured_amount` and `confirmed_refunds_with_inconsistent_linkage`. All three are part of the documented OpenAPI response. The finance contract tests in [`test_openapi_finance.py`](../config/tests/test_openapi_finance.py) validate real responses against both the maintained contracts and the generated OpenAPI document and reject undocumented keys, so a new response field must be documented in the same change.

## Admin analytics screen

The admin analytics page shows a refund evidence panel for the selected currency: the evidence class, verified and legacy amounts, refund events and distinct refunded payments. The data-quality notice names each refund diagnostic with its count. Both are labelled as operational diagnostics from the platform's records, not certified financial results.

## Compatibility and operations

No migration, backfill or data change is required. Clients that ignore unknown keys are unaffected. Reported refunds change only where evidence was previously omitted: partial confirmations with the flag off and legacy full reversals with the flag on. Investigate any new `has_warnings` result instead of suppressing it.

Regression coverage: [`test_refund_evidence_reconciliation.py`](../apps/analytics/tests/test_refund_evidence_reconciliation.py), [`test_refund_count_and_export_contract.py`](../apps/analytics/tests/test_refund_count_and_export_contract.py), [`test_financial_reconciliation_integrity.py`](../apps/settlements/tests/test_financial_reconciliation_integrity.py), [`test_refund_evidence_linkage.py`](../apps/settlements/tests/test_refund_evidence_linkage.py), the demo dataset assertion in [`test_marketplace_demo.py`](../apps/analytics/tests/test_marketplace_demo.py) and the frontend [`refund-evidence.test.tsx`](../../frontend/src/features/insights/components/__tests__/refund-evidence.test.tsx).

## Remaining limitations

- The payment summary in [`services/summaries.py`](../apps/analytics/services/summaries.py) remains a status summary of payments created in the window; its `refunded_amount` is the amount of payments currently in status `refunded`, not a cash outflow.
- Seller analytics still uses current product ownership for legacy order items without snapshots (documented in its `accounting_notes`). If a product's owner changed, the new owner would see the earlier owner's unsnapshotted sales. No current code path changes `Product.seller`; this is tracked as a separate security remediation, not part of this change. A snapshotted order whose payment was refunded without confirmations would show no seller refund; no current code path produces that state, and the reconciliation report flags the header.
- Legacy reversals cannot reveal partial amounts, components or timing. They remain unverified until trusted evidence is reconciled.
