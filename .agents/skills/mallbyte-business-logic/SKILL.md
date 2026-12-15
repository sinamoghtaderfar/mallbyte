---
name: mallbyte-business-logic
description: "Change or verify Mallbyte checkout, reservations, payment capture, seller fulfilment, shipping, returns, refunds and settlement invariants. Use business-intelligence for read-side metrics."
---

# Mallbyte Commerce Rules

Write a transition table for the requested action with actor, current state, target, locked rows, money, stock, history and notifications. Include rejection, replay and competing operations.

1. Follow [checkout](../../../backend/docs/CHECKOUT_INTEGRITY.md) from cart and eligibility to locked warehouse stock, discounts, reservation expiry and whole-IRR snapshots. Cancellation and expiry release reservations without posting a sale.
2. Inspect [mock access](../../../backend/apps/payments/views.py) and [Payment.mark_success](../../../backend/apps/payments/models.py). Direct mock success needs DEBUG and `SETTLEMENTS_ALLOW_MOCK_SUCCESS`. [Production settings](../../../backend/config/settings/production.py) disable it. Lock the order before the payment. Check pending state, amount and live reservation, then stock, movement, history, event and notification in the same commit. A second attempt must not duplicate effects.
3. Keep mock, demo and [signed confirmation](../../../backend/apps/settlements/gateway_bridge.py) paths distinct. Signed events confirm external facts. They do not execute transfers. Ledger postings are feature-gated. Preserve decimal precision. Real gateway integration remains deferred.
4. For sellers use [fulfilment workflows](../../../backend/apps/orders/fulfillment_workflows.py), locking order before seller fulfilment. Separate seller progress from aggregate shipment and terminal order rules. Check [refund confirmation](../../../backend/docs/REFUND_CONSISTENCY.md) and [authorized restocking](../../../backend/docs/RETURN_INVENTORY_RESTORATION.md) independently.
5. [Transition checks](../../../backend/apps/common/state_machine.py) cover payment, shipment and return requests. Inserts and bulk updates bypass these checks. A status equal to `_loaded_status` skips the database lookup, even on a stale object. A partial save can refresh that marker without writing status. Recheck locked state. Never infer a reachable action from an enum value or in-memory assignment.

## Evidence

Run the relevant suites from isolated `backend/`.

```sh
python manage.py test apps.orders.tests.test_checkout_integrity apps.payments.tests.test_payment_integrity apps.orders.tests.test_order_status_integrity --noinput
python manage.py test apps.shipping.tests.test_terminal_order_cancellation apps.returns.tests.test_refund_integrity apps.returns.tests.test_inventory_restoration --noinput
```

Reconcile per-seller and overall amounts, reservations, sale movements and event counts. Include denial, expiry and retry outcomes plus any concurrency case still untested.
