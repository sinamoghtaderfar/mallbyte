---
name: mallbyte-business-logic
description: Mallbyte marketplace and money rules on the write side. Use when changing or checking product approval, cart, checkout, stock reservation, payment capture, order cancellation or expiry, seller fulfilment, shipment, return, refund, restocking, commission, seller balance, payout or seller offboarding, or when someone asks what a marketplace policy is. Use mallbyte-business-intelligence for metrics and reports.
---

# Mallbyte marketplace rules

Scope: every write that moves a product, an order, stock or money from one state to another. Metrics and reports are in `mallbyte-business-intelligence`, locks and constraints in `mallbyte-database`, and service structure in `mallbyte-backend`.

## Find the rule before you change it

1. Locate the rule in code and the test that pins it. Cite both.
2. When a document disagrees, the code is the current behavior. Report the mismatch.
3. When neither defines the policy, ask the owner. [Undecided policies](#undecided-policies) lists the known ones.

Write the transition down before you edit:

| Field | Content |
| --- | --- |
| Actor | Who may trigger it through the API, an admin action, a task or a signed event |
| From and to | Stored states, checked on the locked row |
| Money and stock | Amounts, reservations, movements and ledger entries it writes |
| History | Status history, events and audit rows in the same transaction |
| Rejections | Wrong actor, wrong state, wrong amount, expired |
| Replay and race | The same request again, and a competing operation on the same rows |

## Actors

- **Customer:** owns a cart, orders, payments and return requests.
- **Seller:** needs an active account and an approved `Seller` profile. An exit case in stage `restricted` or `completed` stops new commercial activity (`backend/apps/accounts/commercial_access.py`). Existing fulfilment, refunds and payouts continue.
- **Staff:** acts through `manage_orders`, `manage_payments`, `manage_shipments`, `manage_returns` or `restock_returns`. `is_staff` alone grants nothing in commerce.
- **Product moderator:** a superuser or an active `product_admin` role approves and rejects products. A seller edit returns the product to `pending`.
- **System:** Beat expires reservations, and a signed event records a provider fact.

## Where each rule lives

| Transition | Entry point in `backend/apps/` | Rule to preserve |
| --- | --- | --- |
| Checkout | `CheckoutSerializer.create` in `orders/serializers.py` | Rechecks eligibility under lock, reserves each line from one active warehouse, takes the unit price from the cart item, and replays an `Idempotency-Key` |
| Capture | `Payment.mark_success` in `payments/models.py` | Pending payment, order awaiting payment, equal amount, live reservation. Turns the reservation into a sale movement and cancels other attempts |
| Cancel, expire | `Order.cancel`, `orders/tasks.py` | Unpaid orders only. Releases reservations and discount use |
| Seller fulfilment | `orders/fulfillment_workflows.py` | Each seller advances its own part. The first start moves a paid order to processing |
| Shipment | `Shipment` in `shipping/models.py` | Paid order, one seller per shipment in a multi-seller order. The order is shipped or delivered only when every seller's part is |
| Return | `returns/services.py` | Delivered items only, amounts from the order snapshot |
| Restock | `returns/inventory_restoration.py` | Recorded physical receipt and an explicit sellable confirmation. Moves no money |
| Refund | `post_verified_refund` in `settlements/services.py` | Trusted confirmation only, capped by the approved and the captured amount |
| Payout | `post_confirmed_payout`, `settlements/settlement_policy.py` | Delivered, 14-day hold by default, no open return |
| Offboarding | `accounts/offboarding.py` | Independent operations and finance review, history retained |

`backend/apps/common/state_machine.py` guards payment, shipment and return transitions: a save that writes the status compares it with the stored row. Inserts and bulk updates bypass it, and it does not replace a lock. An enum value does not prove that a transition exists: search for the code that writes it.

## Money rules

- Order amounts are whole IRR (`DecimalField(12, 0)`). Settlement amounts keep two decimals. Round only with `money()` and split only with `allocate()` from `settlements/services.py`.
- Commission is (gross − discount) × the seller's rate at checkout, stored on `ItemAllocation`. Shipping and tax stay with the platform.
- `refund_line_reversals` is the only reversal rule. `settlements/refund_evidence.py` checks it again in SQL, so change both together.
- The seller ledger is append-only and off by default (`SETTLEMENTS_LEDGER_ENABLED`). Enabling it is a rollout decision. It is not a fix for a report.
- Mock, demo and signed paths stay separate. Mock success needs `DEBUG` and `SETTLEMENTS_ALLOW_MOCK_SUCCESS`. A signed event records an external fact and moves no funds.

## When evidence is missing

Stop the operation and leave the state unchanged. Report the affected IDs and the missing fact.

- A return without status history proves no eligibility. Its current status is not a substitute.
- A refunded header without a `ConfirmedRefund` stays a legacy, unverified reversal. `post_verified_refund` refuses to build on it.
- A payout above the ledger balance is rejected for manual reconciliation.
- Never create a missing allocation, confirmation or ledger entry from current data.

**Seller attribution.** Checkout records the seller on every order line (`OrderItem.checkout_seller`), with the ledger on or off, and a database trigger refuses a later change. Older lines take the seller of their allocation. Without one, or when two sources disagree, the line is unresolved and hidden from everyone who acts as a seller. Never derive a past owner from the current product. The rules are in `backend/docs/HISTORICAL_SELLER_OWNERSHIP.md`.

## Undecided policies

The code may reject these cases, but no source defines the marketplace policy. Ask before you implement or describe one: return time limits, cancelling a paid order, replacement, repair or store credit, disposing of returned goods, when shipping and tax are refunded, delivery zones, carrier quotes and tax rules, splitting a line across warehouses, closing a zero-value return, and money captured after the reservation expired.

## Common failure patterns

- State checked on the object from the request instead of the locked row.
- A second capture, refund or restock that repeats stock or ledger effects because no key or constraint stops it.
- An admin action or task that repeats the rule instead of calling the service.
- A refund or commission computed from the current price, rate or product.
- An aggregate order status set directly while seller fulfilments disagree.

## Validation

Run the suites for the transition in an isolated environment (`mallbyte-testing`):

```sh
python manage.py test apps.orders.tests.test_checkout_integrity apps.orders.tests.test_order_status_integrity apps.payments.tests.test_payment_integrity apps.shipping.tests.test_terminal_order_cancellation --noinput
python manage.py test apps.returns.tests.test_refund_integrity apps.returns.tests.test_inventory_restoration apps.settlements.tests.test_settlement_services --noinput
```

Reconcile one worked example by hand: order total, per-seller allocation, stock movement and ledger entries. Cover denial, replay and one competing operation, and state which of them you did not test.

## Deeper references

`docs/architecture/CURRENT.md`, `docs/architecture/DOMAIN_MODEL.md`, `docs/architecture/adr/0005-ledger-flag-and-signed-bridge.md`, `backend/docs/CHECKOUT_INTEGRITY.md`, `backend/docs/REFUND_CONSISTENCY.md`, `backend/docs/RETURN_INVENTORY_RESTORATION.md`, `docs/seller-offboarding.md`.
