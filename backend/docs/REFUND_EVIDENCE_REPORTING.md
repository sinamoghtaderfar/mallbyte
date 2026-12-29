# Refund evidence in financial reporting

Platform cash-flow reporting recognises refunds from the evidence stored in the database. The value of `SETTLEMENTS_LEDGER_ENABLED` no longer changes how recorded history is reported.

## Problem

Before this change, [`get_financial_cashflow`](../apps/analytics/financial.py) and the grouped series in [`financial_reporting.py`](../apps/analytics/financial_reporting.py) chose the refund source from the flag:

| Flag | Refund source | Defect |
| --- | --- | --- |
| Off | `Payment.status = refunded`, full amount on `refunded_at` | Confirmed partial refunds were omitted. A payment of 100 with a confirmed refund of 25 reported refunded 0 and net 100. Two partials (25, 75) were reported as one 100 outflow on the date of the second. |
| On | `ConfirmedRefund`, amount on `confirmed_at` | Legacy full reversals without a confirmation were omitted. |

`ConfirmedRefund` rows exist independently of the flag. [`post_verified_refund`](../apps/settlements/services.py) does not check it, records created while the flag was enabled remain after it is disabled, and the [demo fixture](../apps/analytics/marketplace_demo/fixture.py) posts verified partial refunds with the flag at its default. On the default demo dataset, 34,734,500 IRR of verified refunds were missing from platform cash flow.

The ledger flag gates checkout snapshots, seller posting on capture, refund and payout bridge processing, the demo gateway and the existing payout policy. The [signed capture bridge](../apps/settlements/gateway_bridge.py) preserves a matching receipt independently of posting. With posting disabled it returns 503 without consuming inventory or recognizing a sale. See [capture exceptions](HISTORICAL_SELLER_OWNERSHIP.md#pending-orders-and-capture-exceptions).

## Recognition rules

| Evidence | Recognised as | Date |
| --- | --- | --- |
| Each valid `ConfirmedRefund` (partial or full) | Its confirmed amount, once | `confirmed_at` |
| Each invalid `ConfirmedRefund` (see [evidence validation](#evidence-validation)) | Not a refund; its recorded amount is reported in diagnostic fields | `confirmed_at` |
| `Payment.status = refunded` with **no** `ConfirmedRefund` | Legacy full reversal of the payment amount, labelled unverified | `refunded_at` |
| `Payment.status = refunded` **with** confirmations | Confirmations only; the header is corroboration and is never added | — |

A refund is therefore never counted twice, and no amount is inferred: when a refunded header has confirmations covering only part of the payment, only the confirmed amount is reported and the payment is flagged.

## Response contract (version 2)

Every currency row of the financial response (`/api/analytics/financial/` and the `financial` block of the dashboard, time-series and breakdown endpoints), every daily `series` point and every `by_provider` row has the same fields. `refunded_amount` is the sum of valid verified and legacy outflows; `net_cash_flow` is `captured_amount` minus `refunded_amount`.

| Field | Meaning | Additive across rows |
| --- | --- | --- |
| `refunded_payments_count` | Distinct payments with qualifying refund evidence in the row: payments with a valid confirmation in the row plus legacy reversals in the row | No |
| `refund_events_count` | Valid confirmations plus legacy reversals in the row | Yes |
| `verified_refunded_amount`, `verified_refund_events_count`, `verified_refunded_payments_count` | Valid confirmed refunds in the row: amount, confirmations and distinct payments | Amount and events yes, payments no |
| `legacy_refunded_amount`, `legacy_refunded_payments_count` | Unconfirmed full reversals in the row; one event per payment | Yes |
| `invalid_refund_evidence_amount`, `invalid_refund_events_count`, `invalid_refund_payments_count` | Diagnostic: recorded amount, confirmations and distinct payments of invalid confirmations in the row. Never part of `refunded_amount` or `net_cash_flow` | Amount and events yes, payments no |
| `refund_evidence` | `invalid` when the row has any invalid confirmation; otherwise `none`, `verified`, `legacy` or `mixed` | — |

A payment never appears in both the verified and the legacy set, because a legacy reversal is a refunded payment without any confirmation. So `refunded_payments_count = verified_refunded_payments_count + legacy_refunded_payments_count` and `refund_events_count = verified_refund_events_count + legacy_refunded_payments_count` in every row. A payment can have both valid and invalid confirmations, so `invalid_refund_payments_count` can overlap `verified_refunded_payments_count`.

A row of class `invalid` is incomplete: its refunded and net amounts cover only valid and legacy evidence, and nothing is substituted for the invalid records. Do not use such a row as a reliable financial result until the records are reconciled.

Distinct payment counts are scoped to their row. A payment refunded by confirmations on two days is one payment in each daily point and one payment for the month. Daily or provider payment counts therefore cannot be summed to the period count; sum `refund_events_count` or the amounts instead.

### Contract version 2 and migration from version 1

`metric_contract_version` is `2` for the platform cash-flow responses listed above. The seller analytics contract (`apps.analytics.seller_services`) and the reconciliation report version are separate and unchanged.

| Field | Version 1 | Version 2 |
| --- | --- | --- |
| `refunded_payments_count` | Ledger flag off: distinct refunded payments. Flag on: confirmation rows, so one payment with two partial refunds counted 2 | Distinct payments with valid or legacy refund evidence in the row, for both flag values. Not additive across rows |
| `refund_events_count` | Absent | Valid confirmations plus legacy reversals. Additive |
| `refunded_amount`, `net_cash_flow` | Flag-dependent source (see [Problem](#problem)) | Valid confirmations plus legacy reversals; invalid confirmations excluded |
| `verified_*`, `legacy_*`, `invalid_*`, `refund_evidence` | Absent | As in the table above |
| `data_quality` refund keys | Absent | See below |

Migration for consumers:

- A client that read `refunded_payments_count` as an event count with the ledger enabled must read `refund_events_count`.
- A client that sums `refunded_payments_count` over days or providers must stop; sum `refund_events_count` or the amounts.
- A client that stored version 1 values must not compare them directly with version 2 values for the same period: `refunded_amount` and both counts can differ where partial confirmations, legacy reversals or invalid evidence exist.
- Check `metric_contract_version` and treat an unknown version as incompatible. The version number signals the change; it does not make version 1 consumers compatible. No field was removed or retyped, so a client that ignores unknown keys keeps parsing the response, but the meaning of the fields above changed.

`data_quality` (all-time) reports `refunded_payments_without_verified_refund`, `refunded_payments_with_incomplete_verified_refund`, `payments_with_verified_refunds_exceeding_capture`, `invalid_confirmed_refund_evidence` and `invalid_refund_evidence_reasons` (count per reason; one confirmation can have several). Each nonzero count sets `has_warnings`. `accounting_notes` reports `refund_date_field = confirmed_refund.confirmed_at`, `legacy_refund_date_field = payment.refunded_at`, `legacy_refunds_verified = false`, `refund_evidence_validation = database_consistency_checks`, `independently_certified = false`, `partial_refunds_supported = true` and the effective `settlement_ledger_enabled`. Daily series and provider rows use the same sources and reconcile with the currency totals.

## Evidence validation

[`post_verified_refund`](../apps/settlements/services.py) is the only writer of `ConfirmedRefund` and checks the payment, return, amounts, item allocations and seller reversals before it writes. A record can still arrive through a direct write, restore, import or manual correction. [`apps/settlements/refund_evidence.py`](../apps/settlements/refund_evidence.py) re-checks the same invariants on read and is the single definition used by cash flow, daily series, provider rows, data quality, the reconciliation report, settlement alerts, `mark_return_refunded`, the payments CSV, allocated seller merchandise reversals and seller ledger disclosure. See [seller evidence and coverage](HISTORICAL_SELLER_OWNERSHIP.md#seller-merchandise-evidence) for the seller-facing status and legacy conventions.

Evidence classes:

1. **Recorded event**: any `ConfirmedRefund` row or refunded payment header.
2. **Valid evidence**: a confirmation with no reason below.
3. **Invalid evidence**: a confirmation with at least one reason. It is reported in diagnostic fields and never proves that a payment or return was refunded.
4. **Legacy reversal**: a refunded payment header without any confirmation. Unverified.
5. **Certified result**: not produced by the platform. Valid evidence is a database consistency result, not bank, processor or accounting certification. The BI evidence gate is planned for the BI implementation phase and is not implemented by this module.

| Reason | Invariant broken |
| --- | --- |
| `payment_not_captured` | The payment is not `success` or `refunded`, or has no `paid_at` |
| `confirmed_before_capture` | `confirmed_at` is before the payment's `paid_at` |
| `currency_mismatch` | The confirmation or one of its item allocations is in another currency than the payment |
| `order_mismatch` | The return belongs to another order than the payment |
| `return_not_eligible` | When the record was written the return was not in a status in which `post_verified_refund` writes (`approved`, `item_received`, `inspecting`, `refund_pending`), or its current status cannot follow that status through `ReturnRequest.STATUS_TRANSITIONS` (see [return lifecycle](#return-lifecycle-at-write-time)). Unknown statuses, `closed` and `replaced` are never eligible |
| `exceeds_captured_amount` | The confirmation, or all confirmations of the payment in its currency together, exceed the captured amount |
| `exceeds_approved_return_amount` | Confirmations of the return exceed its approved amount, or allocations for one return item exceed that item's approved amount |
| `missing_allocations` | The confirmation has no item allocation |
| `allocation_total_mismatch` | Item allocations do not add up to the confirmed amount |
| `allocation_component_mismatch` | An allocation's amount differs from merchandise plus shipping plus tax, or a component is negative |
| `allocation_outside_order` | An allocation belongs to an item of another order |
| `allocation_outside_return` | An allocation belongs to an item that is not part of the return |
| `allocation_exceeds_charged_component` | Refunded merchandise, shipping or tax of an item, over all confirmations, exceeds what was charged for it |
| `seller_reversal_mismatch` | A line's seller or commission reversal differs from the [canonical reversal rule](#seller-and-commission-reversals) applied to the lines recorded before it; a reversal is negative; a line without merchandise reverses seller credit or commission; reversals of an item exceed its seller credit or commission, or leave a remainder after all merchandise is refunded; a seller reversal has no matching seller ledger debit (seller, currency, amount); or a refund ledger debit has no matching allocation |

Rules that are deliberately not stricter:

- A confirmation stays valid when its return later moves along the transition table, for example `approved` → `waiting_for_item` → `item_received` → `refunded`. Only the status at write time and the reachability of the current status matter.
- Cumulative limits sum every recorded confirmation in the payment's currency, valid or not. When a set exceeds a limit, every member is invalid, because the records alone cannot show which one is wrong. Confirmations in another currency are invalid on their own and are never summed with the payment.
- Duplicate references, duplicate allocation lines and duplicate ledger debits are prevented by database constraints (`unique_verified_refund_reference`, `unique_refund_allocation_item`, unique `idempotency_key` and ledger `source_key`).

Every check is an SQL expression; one query classifies a whole queryset, and the summary is one query whatever the number of records.

### Return lifecycle at write time

`post_verified_refund` writes a new confirmation only while the return is `approved`, `item_received`, `inspecting` or `refund_pending` ([`REFUND_WRITE_RETURN_STATUSES`](../apps/settlements/services.py)). A return can move on afterwards: `approved` → `waiting_for_item` is a valid transition, so the current status alone cannot tell a legitimate refund written while `approved` from a record written while `waiting_for_item`, which the write path refuses.

The validator therefore establishes the status at the moment the confirmation row was written (`ConfirmedRefund.created_at`, not the processor's `confirmed_at`) from [`ReturnStatusHistory`](../apps/returns/models.py), which every return service writes in the same transaction as the status change (creation, approval, waiting for the item, receipt, refund, rejection and cancellation). Only a history row written at or before the confirmation attests a status; the validator assumes the status changes only where history records a change, and accepts the attested status only when the records agree:

| History around the write | Status at the write |
| --- | --- |
| No rows at all | None: nothing attests the status at the write |
| Rows only after the write | None: a later change shows where the return went next, not when it got there |
| Rows only before the write | The `new_status` of the last earlier row, if it equals the current status |
| Rows before and after | The `new_status` of the last earlier row, if it equals the `old_status` of the first later row |
| Any other combination | None: an unrecorded change happened at an unknown time |

A row at the same instant as the write counts as before it. Rows that only add a note (`old_status` equal to `new_status`) do not break the chain.

The confirmation is eligible when that status is a write status **and** the current status is reachable from it in `ReturnRequest.STATUS_TRANSITIONS` (itself included). The allowed pairs are derived from the transition table at import time (`ELIGIBLE_RETURN_LIFECYCLES`), so a table change updates the validator. Nothing is inferred beyond the recorded history and status: a return that is `refunded` today without a history row, or whose history contradicts itself around the write, cannot show that it was eligible, and its confirmations are invalid until reconciled. `closed` and `replaced` have no inbound transition (ARCH-007), so no recorded lifecycle reaches them.

**Missing history fails closed.** The current status is never substituted for the status at the write, and no exception exists for older records. Every return service has written `ReturnStatusHistory` since the initial `returns` migration, so a return without a row before its confirmation was changed outside those services; a later status change proves nothing about the time of the write. `post_verified_refund` itself checks only the locked current status, so it still accepts and records a confirmation on such a return: the record is kept, reported as invalid evidence with `return_not_eligible` and its amount shown as not counted, never discarded. While it is the only confirmation of the return, the return stays in the refund backlog and `mark_return_refunded` refuses it.

### Seller and commission reversals

[`refund_line_reversals`](../apps/settlements/services.py) is the canonical rule, used by `post_verified_refund`: reversal is proportional to refunded merchandise, never to shipping or tax, rounded half up to the cent and capped at what remains; the line that exhausts the item's merchandise takes the exact remainder. The validator re-derives each recorded line from the lines recorded before it on the same item allocation (in insertion order) and requires both the seller debit and the commission reversal to match to the cent. The rounding test uses multiplication only (`r - 0.005 ≤ A × m ÷ N < r + 0.005` rearranged), so it does not depend on division precision.

Example: merchandise 100, commission 10, seller payable 90, partial refund of 40. The rule gives 36 and 4. A record with 30 and 3 and a matching −30 seller ledger debit is invalid: the ledger copies the wrong line, so it proves nothing. A later line is judged against the recorded earlier lines, as the write path would compute it, so one wrong line does not invalidate correct later ones; the wrong line itself stays invalid and is reported.

The class is per confirmation. A seller-side reason makes the whole confirmation invalid, including its customer cash amount, and the amount appears only in the invalid diagnostics. There is no separate "customer refund valid, seller settlement invalid" class: the reason code (`seller_reversal_mismatch` versus the cash-side reasons) shows which side failed, and both sides must be corrected through a reviewed reconciliation before the amount counts. Valid evidence never implies that seller statements or payouts are correct; settlement controls remain separate.

## Payments CSV refund columns

The payments export (live and scheduled) keeps its existing columns in their existing order and its payment creation cohort: rows are payments with `created_at` inside the export range. Three columns are appended:

| Column | Meaning |
| --- | --- |
| `cumulative_confirmed_refund_amount` | Sum of valid confirmations of the payment with `confirmed_at` strictly before the cutoff, whether they fall before, inside or after the cohort range |
| `confirmed_refund_cutoff_exclusive_at` | The exclusive cutoff, the same for every row of the file |
| `invalid_refund_evidence_events` | Diagnostic: confirmations of the payment before the cutoff that failed validation. When it is not zero, the amount column is not complete evidence for that payment |

Recognition date: `confirmed_at`. Grain: one row per payment. Every export captures one generation instant. The cohort ends inclusively at `end_at` and the cutoff is `end_at` plus one microsecond, so a payment created at `end_at` and a confirmation at `end_at` are both included, and a confirmation at the cutoff is excluded.

| Export | Cohort `created_at` | Exclusive cutoff |
| --- | --- | --- |
| Custom date range | From local midnight of the first day to the last instant of the last day | Next local midnight |
| Rolling (`today`, `week`, `month`, `year`) | From the range start to the generation instant | Generation instant + 1 µs |
| Live `all` | Up to the generation instant | Generation instant + 1 µs |
| Scheduled calendar periods | Local calendar boundaries derived from the report's creation time | Instant after the period end |
| Scheduled `all` | Up to the report's creation time | Creation time + 1 µs |

Before this revision a live `all` export had no cohort end and used the generation time itself as the cutoff, so payments created while the file was built could appear without their refunds, and a confirmation at the generation instant was excluded.

The column is a per-payment cumulative balance, not refund cash flow of the selected period: a refund confirmed after the cohort range but before the cutoff is included, and a refund of a payment created before the range is in no row. Use the financial cash-flow endpoints for period outflows. A rerun with the same cutoff can still differ when confirmations are created later with an earlier `confirmed_at`, or when records are restored or imported, so the file is reproducible only for an unchanged source.

## Settlement alerts

[`SettlementAlertsView`](../apps/settlements/views.py) (`/api/settlements/admin/alerts/`) keeps every existing key and adds:

| Field | Meaning |
| --- | --- |
| `seller_balances_below_zero_count` | All negative seller/currency groups |
| `seller_balances_below_zero_limit`, `seller_balances_below_zero_truncated` | Detail rows are capped at 100; the list is now ordered most negative first |
| `returns_awaiting_verified_refund`, `returns_awaiting_verified_refund_by_status` | Returns in `approved`, `waiting_for_item`, `item_received`, `inspecting` or `refund_pending` whose confirmations are below the approved amount |
| `refunded_payments_with_incomplete_verified_refund` | Refunded headers with partial valid evidence |
| `returns_refunded_with_incomplete_verified_evidence` | Returns marked refunded that have confirmations, but whose valid confirmations differ from the approved amount |
| `invalid_confirmed_refund_events` | Recorded confirmations that failed validation |

The backlog counts only valid confirmations, so invalid evidence never clears it, and [`mark_return_refunded`](../apps/returns/services.py) requires valid evidence equal to the approved amount.

`approved_returns_waiting_for_confirmed_refund` keeps its documented narrow meaning: status `approved` and no linked confirmation of any validity. It does not include received items awaiting refund, which is the state `mark_return_refunded` acts on; use the complete backlog for that. `refund_pending` currently has no inbound transition and is included only so rows in that state are not missed.

The [reconciliation report](../apps/settlements/reconciliation.py) and persisted financial audits add `refunded_payment_incomplete_verified_evidence`, `verified_refunds_exceed_captured_amount`, `invalid_confirmed_refund_evidence` (with a `reasons` object of per-reason counts) and `return_refunded_with_incomplete_verified_evidence`. `verified_refunds_exceed_captured_amount` compares recorded confirmations in the payment's currency with the capture, because exceeding the capture is itself a reason that invalidates them. All four are part of the documented OpenAPI response. The finance contract tests in [`test_openapi_finance.py`](../config/tests/test_openapi_finance.py) validate real responses against both the maintained contracts and the generated OpenAPI document and reject undocumented keys, so a new response field must be documented in the same change.

## Admin analytics screen

The admin analytics page shows a refund evidence panel for the selected currency: the evidence class, verified and legacy amounts, refund events and distinct refunded payments, and, when present, the invalid evidence row with its recorded amount marked as not counted. The data-quality notice names each refund diagnostic with its count and lists the invalid evidence reasons that occur. The finance reconciliation screen shows the same reasons on the invalid evidence finding. Both screens label these as operational diagnostics from the platform's records, not certified financial results.

## Compatibility and operations

No database migration, backfill or data change is required, and none is made: history is never synthesised to make a confirmation valid. API consumers follow [the version 2 migration](#contract-version-2-and-migration-from-version-1). Reported refunds change where evidence was previously omitted (partial confirmations with the flag off, legacy full reversals with the flag on) and where recorded confirmations fail validation. Investigate any new `has_warnings` result or `invalid` row instead of suppressing it; correct invalid records through a reviewed reconciliation, never by editing history to fit.

Regression coverage: [`test_refund_evidence_validation.py`](../apps/settlements/tests/test_refund_evidence_validation.py), [`test_refund_evidence_lifecycle_and_reversals.py`](../apps/settlements/tests/test_refund_evidence_lifecycle_and_reversals.py), [`test_refund_evidence_reporting_v2.py`](../apps/analytics/tests/test_refund_evidence_reporting_v2.py), [`test_refund_evidence_reconciliation.py`](../apps/analytics/tests/test_refund_evidence_reconciliation.py), [`test_refund_count_and_export_contract.py`](../apps/analytics/tests/test_refund_count_and_export_contract.py), [`test_financial_reconciliation_integrity.py`](../apps/settlements/tests/test_financial_reconciliation_integrity.py), [`test_refund_evidence_linkage.py`](../apps/settlements/tests/test_refund_evidence_linkage.py), the demo dataset assertion in [`test_marketplace_demo.py`](../apps/analytics/tests/test_marketplace_demo.py) and the frontend [`refund-evidence.test.tsx`](../../frontend/src/features/insights/components/__tests__/refund-evidence.test.tsx).

## Remaining limitations

- The payment summary in [`services/summaries.py`](../apps/analytics/services/summaries.py) remains a status summary of payments created in the window; its `refunded_amount` is the amount of payments currently in status `refunded`, not a cash outflow.
- [Historical seller ownership](HISTORICAL_SELLER_OWNERSHIP.md) now gates merchandise and statement visibility separately. Its additive migration changes attribution access and leaves the platform cash-flow calculations above intact. A snapshotted order whose payment was refunded without confirmations would show no seller refund; no current code path produces that state, and the reconciliation report flags the header.
- Legacy reversals cannot reveal partial amounts, components or timing. They remain unverified until trusted evidence is reconciled.
- Validation compares records with each other, not with processor or bank statements. A fabricated record that satisfies every invariant is valid evidence; only external reconciliation can detect it.
- A captured payment whose valid confirmations cover the full amount but whose header is still `success` is not flagged; `post_verified_refund` updates the header in the same transaction, so this state needs a direct write.
- Lifecycle eligibility depends on `ReturnStatusHistory` and on `created_at` timestamps. Returns created or moved outside the return services without history rows (direct imports, admin edits, scripts, data seeded straight into the table), and restores or imports that rewrite `created_at`, make their confirmations invalid even when the refund was legitimate (fail closed). They are reported with `return_not_eligible`. Making such a record valid needs independent provenance for the status at the write, such as processor or operator records, established through a separately approved, reviewed reconciliation; generating history rows from the current status is not provenance. The write path is unchanged and does not refuse returns without history; that would be a separate, approved change. Synthetic generators must record the workflow the services would: the [marketplace demo](../apps/analytics/marketplace_demo/fixture.py) writes each return's history up to `item_received` before its confirmation, writes the confirmation at its synthetic confirmation time and marks the return refunded afterwards.
- Report consistency: the financial reporting endpoints run several queries under PostgreSQL's default READ COMMITTED isolation, so a report built while confirmations are being written can mix states between its queries (for example totals and data-quality counts). This predates this change and is not addressed here. Consistent extraction remains a BI requirement: one REPEATABLE READ, READ ONLY snapshot for every projection and control ([TRD extraction](../../business-intelligence/docs/architecture/TRD.md)).
