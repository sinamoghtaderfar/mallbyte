# Checkout integrity and deployment

> **Historical backend change record.** Capture side effects now run in the shared payment transition. Order status services own seller and staff preparation. See the [merged implementation](../../docs/architecture/CURRENT.md) as of 15 December 2026.

This change depends on `fix/p0-stock-concurrency` (inventory history protection).
Apply the order migrations before deploying the API and workers.

- The checkout action takes a shared buyer lock. It then locks the cart, cart
  items, seller accounts, products, seller profiles and stock. See the
  [current PostgreSQL lock protocol](#checkout-lock-protocol-perf-11).
  Capture and cancellation retain their product/warehouse stock order.
- All cart mutations and checkout use the same cart row lock. Checkout reads its
  item snapshot, sale eligibility and totals after acquiring that lock.
- Clients should send a unique `Idempotency-Key` header (8–128 characters) per
  checkout intent. The optional `idempotency_key` body field is equivalent. A
  replay with the same details returns the original order, even after its cart
  was cleared; a different payload with the same key is rejected. Generate a
  new key when intentionally creating another order.
- `CHECKOUT_SHIPPING_COST` is a trusted nonnegative integer amount in the
  existing order currency. Its default is zero, preserving the existing default
  tariff. Omit `shipping_cost` from client requests; an explicit amount must
  equal the server amount. Configuring zones, carrier quotes and tax rules
  requires a separate product decision.
- Products and their seller account/profile must still be active and approved
  at checkout. Existing inconsistent seller/profile data must be reviewed; the
  change does not automatically approve accounts or alter historical ownership.
- `ORDER_RESERVATION_TTL_SECONDS` defaults to 1800 (minimum 60). Celery Beat runs
  `apps.orders.tasks.expire_pending_orders` every minute and releases up to 100
  expired pending orders per invocation through locked cancellation. Monitor
  worker/Beat availability and tune the batch/schedule to backlog size. Payment
  creation and capture refuse an expired hold even before the cleanup job runs.
  Order detail responses expose `reservation_expires_at` for the client countdown.
- If evidence of an actual money capture arrives after the reservation expired,
  do not retry capture against the released stock or silently recreate the order.
  The capture guard rejects the expired hold to prevent overselling. An operator
  must reconcile the recorded transfer and arrange a refund or a separately
  authorized new order; expiry itself does not reverse a real money transfer.
- Historical orders with a NULL reservation deadline are intentionally left
  untouched: an operator must review and explicitly cancel stale unpaid orders
  rather than infer which stock is reserved from legacy data.

Return windows, paid-order cancellation, replacement/store credit, returned-item
quarantine/disposition, variants and split-warehouse fulfillment remain explicit
product decisions. This change does not invent these policies or a payment
gateway integration.

## Checkout lock protocol (PERF-11)

The bearer transaction surrounds authentication, validation and the response.
Only the [checkout action](../apps/orders/views.py) selects the shared mode of
the existing MFA-guarded authenticator for a write. It rechecks the buyer's
identity, security version and MFA under the lock. Other mutations retain their
normal actor locks. Never add a user-row write or an upgrade to an exclusive
account lock in this path without reviewing the order again.

1. Hold the buyer account `FOR SHARE`. Serialize concurrent submissions on
   the cart `FOR UPDATE`. Recheck the checkout key and fingerprint there,
   before treating an empty cart as a failed checkout. Lock lines by product
   and line ID. Cart writes share the same cart lock.
2. Discover seller IDs for those items. Lock eligible account rows in primary
   key order `FOR SHARE`, retaining the user manager's scope. Lock products
   in primary key order `FOR NO KEY UPDATE`, then seller profiles in user
   order `FOR UPDATE`. Validate the actual locked product's owner, live
   account, store approval and exit state. A missing owner fails closed.
3. Reserve stock in item order, then by stock ID. Keep the existing warehouse
   filter, row locks and availability checks. [Reservation](../apps/inventory/models.py)
   repeats the commercial-access check in shared mode. The former second
   exclusive account lock here could deadlock even after changing both
   earlier account locks. Non-reservation commercial changes retain
   `FOR NO KEY UPDATE`.
4. Keep reservation, fulfillment, any allocations, status history, notification
   and cart clearing inside the existing atomic boundary. A failure rolls them
   back together. No automatic retry is introduced.

[PostgreSQL 16 row lock compatibility](https://www.postgresql.org/docs/16/explicit-locking.html#LOCKING-ROWS)
allows simultaneous shared account reads and foreign-key key-share checks.
A shared account lock conflicts with account changes, deletion, suspension,
role revocation and the user lock taken before seller exit. Refunds and
payouts share it and serialize on a [ledger lock](#settlement-postings-beside-checkout).
A profile-only lock would miss account-only suspensions. A key-share
lock alone would allow non-key state changes. The same buyer can still read
during checkout. Parallel purchases involving that buyer as seller no longer
need mutually incompatible user locks.

### Financial integration

Keep #36's historical seller snapshot on each line, including ledger-off
checkouts. Test owner transfers both before and after the product lock. Keep
the order-before-payment capture path, durable receipt transaction and
post-receipt checks. Fulfillment still locks the order before fulfillment.
Retain #36's refund protocol of sorted candidate owner locks followed by
order, payment, return, allocations and lines, with the exact owner set
checked under lock. A waiting refund must not hold the order. The checkout
change introduces no ledger or payment transition. Other workflows with
multiple actors can still contend. This is a scoped result for reciprocal
checkout and seller reports, without a general deadlock guarantee.

### Settlement postings beside checkout

[Refund and payout posting](../apps/settlements/services.py) check the whole
statement of a seller before they write. With an exclusive lock on the
seller's account every purchase from that store waited for this check, and a
refund for two stores could end in a deadlock (`40P01`) with a purchase by
one of their owners. `lock_seller_ledgers` therefore takes two locks through
commit, both in primary key order and before any order, payment or return:

1. The accounts `FOR SHARE`, as checkout does. Suspension, deletion and the
   closing decision still exclude the posting.
2. One advisory transaction lock per seller, `seller-ledger:<user id>`. It
   serializes the refunds and payouts of a seller, so two payouts cannot
   spend one balance and a confirmation that arrives twice is posted once.
   Commit, rollback or the loss of the session releases it.

Checkout and capture do not take the ledger lock. A checkout writes no ledger
entry. A capture that commits during the check only adds a sale that is not
delivered yet, which `payout_eligibility` never releases. With the ledger
switch off, the balance check counts it like any earlier sale. Take the lock
in every new operation that writes a refund or payout entry, and never update
an account row while holding the shared lock.

### Evidence and rollback

Use isolated PostgreSQL with `apps.orders.tests.test_bearer_checkout`,
`apps.orders.tests.test_checkout_integrity`, the bearer lock and seller exit
suites. The regression uses independent authenticated connections and
synchronizes reciprocal buyers after both cart locks. It failed on the old
account locks. The new cases cover last-unit contention, replay, session
revocation, MFA, seller suspension and restriction in either order, a seller
report reader, and a failure after allocation followed by a successful retry.

On the synthetic M copy with JIT on, #43's mutual HTTP probe returned 40
HTTP 201 responses in 20 rounds, zero PostgreSQL deadlocks and median/p95
140.9/222.3 ms. The original harness posts to a DELETE-only cart-clear
endpoint. One pre-existing cart line remained in that run. On a separate
copy with #36 at `2f2776c4ff61f47a80eac6f28de98f7af2ceeb6b`, apply orders
0006 and use DELETE for cart clearing. Check each add succeeds. All 40
checkouts succeeded with zero deadlocks and median/p95 124.5/152.2 ms.
All 40 lines retained their correct seller and fulfillment. After cancellation
total stock and reservations, payments and ledger counts matched the start.

For the #43 seller workload on L with three sync workers, JIT on and 20 s
per group, warm median checkout with two buyers was 138.1 ms alone,
169.7 ms beside the same shop's annual analytics and 142.6 ms for other
shops. There were 85 successful checkouts beside the same shop's report.
Lock waits still appeared in 9% of those samples. This does not resolve the
cost of generating reports. The separate shared-reader test holds the
seller's account lock until after checkout completes.

`apps.settlements.tests.test_ledger_locks` covers settlement postings with
the ledger switch on and off. On the synthetic L copy a purchase beside a
payout confirmation took 11.86 s for the largest seller (28,700 ledger
entries) and 5.39 s for a median one (288 entries) with the exclusive lock,
and 0.47 s and 0.20 s with the two locks (one run each, 2026-12-29). The
confirmation itself did not get faster.

No schema change is required for PERF-11. Roll back the checkout action,
reservation check, ledger lock and shared account helper together if
necessary. Processes with the old and the new posting code still exclude each
other, because `FOR UPDATE` conflicts with the shared account lock. Keep
#36's ownership evidence intact. Reverting the locking change restores
the original contention risk. Monitor deadlocks, blocked sessions,
reservation counts, duplicate keys and authorization errors.

## Candidate amendment, 2 January 2027

The browser submits the existing optional idempotency_key in the POST body. A random UUID has no customer or cart data. One mounted form holds the last attempt in memory. An explicit retry with identical details and cart lines in the same session reuses it. Changes to items, quantity, unit price, form, account or session start a different attempt. No personal information or credentials are written to browser storage. A reload or leaving checkout loses the attempt. Check order history before purchasing again.

If the server consumed the cart but its response was lost, cart reconciliation shows a confirmation button and a link to orders. Only a user action can resend the original request. The server checks the user-scoped key and detail fingerprint under the cart lock before rejecting an empty cart. A matching replay returns the original order while its key exists, without another reservation, allocation or payment. A different payload under that key is rejected. There is no separate key expiry. Cart mutations retain their existing serialized queue and session checks. The browser navigates only on server confirmation.
