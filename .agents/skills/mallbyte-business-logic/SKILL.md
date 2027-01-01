---
name: mallbyte-business-logic
description: "Use when changing or verifying Mallbyte product approval, checkout, reservations, payment capture, seller fulfilment, shipping, returns, refunds, restocking, commission, payouts or seller offboarding, or when a marketplace policy is in question. Use business-intelligence for read-side metrics."
---

# Mallbyte Commerce Rules

Find the rule in code with its test and cite both. Write a transition table for the requested action with actor, current state, target, locked rows, money, stock, history and notifications. Include rejection, replay and competing operations.

1. Follow [checkout](../../../backend/docs/CHECKOUT_INTEGRITY.md) from cart and eligibility to locked warehouse stock, discounts, reservation expiry and whole-IRR snapshots. Products need moderation approval, and an active [exit case](../../../docs/seller-offboarding.md) stops new sales. Cancellation and expiry apply to unpaid orders and release reservations without posting a sale.
2. Inspect [mock access](../../../backend/apps/payments/views.py) and [Payment.mark_success](../../../backend/apps/payments/models.py). Direct mock success needs DEBUG and `SETTLEMENTS_ALLOW_MOCK_SUCCESS`. [Production settings](../../../backend/config/settings/production.py) disable it. Lock the order before the payment. Check pending state, amount and live reservation, then stock, movement, history, event and notification in the same commit. A second attempt must not duplicate effects.
3. Keep mock, demo and [signed confirmation](../../../backend/apps/settlements/gateway_bridge.py) paths distinct. Signed events confirm external facts. They do not execute transfers. Real gateway integration remains deferred.
4. In [settlements](../../../backend/apps/settlements/services.py) the ledger is append-only and off by default. Commission is discounted merchandise times the seller's rate at checkout. Round with `money()` and split with `allocate()`. Refund reversals follow `refund_line_reversals`, which [read-side validation](../../../backend/apps/settlements/refund_evidence.py) repeats, so change both together. [Payout eligibility](../../../backend/apps/settlements/settlement_policy.py) needs delivery, the hold period and no open return.
5. For sellers use [fulfilment workflows](../../../backend/apps/orders/fulfillment_workflows.py), locking order before seller fulfilment. Separate seller progress from aggregate shipment and terminal order rules. Check [refund confirmation](../../../backend/docs/REFUND_CONSISTENCY.md) and [authorized restocking](../../../backend/docs/RETURN_INVENTORY_RESTORATION.md) independently.
6. [Transition checks](../../../backend/apps/common/state_machine.py) cover payment, shipment and return requests. Saves that write status compare it with the stored row; only `clean()` skips the lookup for an unchanged `_loaded_status`. Inserts and bulk updates bypass these checks. Recheck locked state. Never infer a reachable action from an enum value or in-memory assignment.
7. When financial evidence is missing or contradictory, stop and report it. Never build an allocation, confirmation, ledger entry or past owner from current data. Checkout records the seller on every line, and a database trigger refuses a later change. Older lines may have no proven seller. They stay hidden from sellers until the owner decides ([ownership rules](../../../backend/docs/HISTORICAL_SELLER_OWNERSHIP.md)).

No source defines the policy for return time limits, paid-order cancellation, replacements, disposal of returned goods, shipping and tax refunds, delivery zones, split-warehouse lines, zero-value returns or money captured after a reservation expired. Ask the owner.

## Evidence

Run the relevant suites from isolated `backend/`.

```sh
python manage.py test apps.orders.tests.test_checkout_integrity apps.payments.tests.test_payment_integrity apps.orders.tests.test_order_status_integrity apps.shipping.tests.test_terminal_order_cancellation --noinput
python manage.py test apps.returns.tests.test_refund_integrity apps.returns.tests.test_inventory_restoration apps.settlements.tests.test_settlement_services --noinput
```

Reconcile per-seller and overall amounts, reservations, sale movements and event counts. Include denial, expiry and retry outcomes plus any concurrency case still untested.
