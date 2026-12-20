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

Each `currencies[]` row of the financial response (`/api/analytics/financial/` and the `financial` block of the dashboard, time-series and breakdown endpoints) keeps its existing fields, where `refunded_amount` is the sum of verified and legacy outflows and `refunded_payments_count` counts refund events. It adds:

| Field | Meaning |
| --- | --- |
| `verified_refunded_amount`, `verified_refund_events_count` | Confirmed refunds in the window |
| `legacy_refunded_amount`, `legacy_refunded_payments_count` | Unconfirmed full reversals in the window |
| `refund_evidence` | `none`, `verified`, `legacy` or `mixed` for the window and currency |

`data_quality` (all-time) adds `refunded_payments_without_verified_refund`, `refunded_payments_with_incomplete_verified_refund` and `payments_with_verified_refunds_exceeding_capture`; each sets `has_warnings`. `accounting_notes` now reports `refund_date_field = confirmed_refund.confirmed_at`, `legacy_refund_date_field = payment.refunded_at`, `legacy_refunds_verified = false`, `partial_refunds_supported = true` and the effective `settlement_ledger_enabled`. Daily series and provider rows use the same sources and reconcile with the currency totals. `metric_contract_version` stays 1 because no field was removed or retyped.

The payments CSV export (live and scheduled) appends a `verified_refunded_amount` column, because a payment with a partial confirmed refund keeps status `success`.

Django totals are an operational comparator. A `legacy` or `mixed` classification, or any of the data-quality counters above, is not financial certification; see the [refund evidence gate](../../business-intelligence/docs/architecture/TRD.md#refund-evidence-gate).

## Settlement alerts

[`SettlementAlertsView`](../apps/settlements/views.py) (`/api/settlements/admin/alerts/`) keeps every existing key and adds:

| Field | Meaning |
| --- | --- |
| `seller_balances_below_zero_count` | All negative seller/currency groups |
| `seller_balances_below_zero_limit`, `seller_balances_below_zero_truncated` | Detail rows are capped at 100; the list is now ordered most negative first |
| `returns_awaiting_verified_refund`, `returns_awaiting_verified_refund_by_status` | Returns in `approved`, `waiting_for_item`, `item_received`, `inspecting` or `refund_pending` whose confirmations are below the approved amount |
| `refunded_payments_with_incomplete_verified_refund` | Refunded headers with partial confirmed evidence |

`approved_returns_waiting_for_confirmed_refund` keeps its documented narrow meaning: status `approved` and no linked confirmation. It does not include received items awaiting refund, which is the state `mark_return_refunded` acts on; use the complete backlog for that. `refund_pending` currently has no inbound transition and is included only so rows in that state are not missed.

The [reconciliation report](../apps/settlements/reconciliation.py) and persisted financial audits add `refunded_payment_incomplete_verified_evidence` and `verified_refunds_exceed_captured_amount`.

## Compatibility and operations

No migration, backfill or data change is required. Clients that ignore unknown keys are unaffected. Reported refunds change only where evidence was previously omitted: partial confirmations with the flag off and legacy full reversals with the flag on. Investigate any new `has_warnings` result instead of suppressing it.

Regression coverage: [`test_refund_evidence_reconciliation.py`](../apps/analytics/tests/test_refund_evidence_reconciliation.py), [`test_financial_reconciliation_integrity.py`](../apps/settlements/tests/test_financial_reconciliation_integrity.py) and the demo dataset assertion in [`test_marketplace_demo.py`](../apps/analytics/tests/test_marketplace_demo.py).

## Remaining limitations

- The payment summary in [`services/summaries.py`](../apps/analytics/services/summaries.py) remains a status summary of payments created in the window; its `refunded_amount` is the amount of payments currently in status `refunded`, not a cash outflow.
- Seller analytics still uses current product ownership for legacy order items without snapshots (documented in its `accounting_notes`). A snapshotted order whose payment was refunded without confirmations would show no seller refund; no current code path produces that state, and the reconciliation report flags the header.
- Legacy reversals cannot reveal partial amounts, components or timing. They remain unverified until trusted evidence is reconciled.
