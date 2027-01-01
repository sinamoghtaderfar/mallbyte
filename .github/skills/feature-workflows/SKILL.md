---
name: feature-workflows
description: Implements Mallbyte business rules and end-to-end capabilities. Use when changing product approval, checkout, reservations, payments, seller fulfilment, shipping, returns, refunds, commission, payouts or seller offboarding, or when a feature spans UI, API, persistence, permissions and side effects.
---

# Business logic and feature workflows

Build the smallest complete user-to-persistence path inside existing domain boundaries. The frontend expresses intent; the owning Django app validates and authorizes it.

## Workflow

1. Read the relevant user journey, API contract, domain models, state transitions and current tests. Identify whether the capability exists or is only proposed. Cite the code or test that defines a rule.
2. Map each step to its existing owner. Keep client UI in the feature module, HTTP wiring in the API app, business transitions in the owning service/workflow, and persistence invariants in models/database constraints.
3. Define allowed and rejected transitions, ownership/role checks, concurrency, replay and rollback behavior before implementation. Keep money, inventory and audit records consistent.
4. Schedule external email/task/provider effects after commit where required. Preserve mock payments and do not claim a real provider integration.
5. Update frontend callers, all locale messages, OpenAPI and directly relevant operational documentation with API changes.
6. Add tests for the full happy path, conflict/denied paths, retries or duplicate submissions, and any relevant locale/state boundary.

## Money rules

- Order amounts are whole IRR; settlement amounts keep two decimals. Round with `money()` and split with `allocate()` in `backend/apps/settlements/services.py`.
- Commission is discounted merchandise times the seller's rate at checkout. The ledger is append-only and off by default. A payout needs delivery, the hold period and no open return.
- A refund needs a trusted confirmation. `refund_line_reversals` and `backend/apps/settlements/refund_evidence.py` state the same rule and change together.
- When evidence is missing or contradictory, stop and report it. Never create an allocation, confirmation, ledger entry or past owner from current data.
- Checkout records the seller on every order line, and a database trigger refuses a later change. Older lines without a proven seller stay hidden from sellers (`backend/docs/HISTORICAL_SELLER_OWNERSHIP.md`).
- No source defines return time limits, paid-order cancellation, replacements, disposal of returned goods, shipping and tax refunds, delivery zones, split-warehouse lines, zero-value returns or money captured after a reservation expired. Ask the owner.

## References

`docs/architecture/CURRENT.md`, `docs/architecture/DOMAIN_MODEL.md`, `docs/architecture/DATA_FLOW.md`, `docs/seller-offboarding.md`, `backend/docs/CHECKOUT_INTEGRITY.md`, `backend/docs/REFUND_CONSISTENCY.md`, and domain workflow tests. For explicit transitions use `backend/apps/common/state_machine.py`; for layer constraints use `backend/config/module_layers.py`.

## Validation

Run the owning backend test module and frontend feature tests. For contract changes also run `python manage.py spectacular --validate --fail-on-warn`; for model changes run `python manage.py makemigrations --check --dry-run`. Reconcile one worked example of amounts, stock and ledger by hand. Use only isolated backend services.
