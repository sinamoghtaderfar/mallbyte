# Plan for order lines without a recorded seller

This plan is for the mission after the Pillow upgrade. **Nothing in it has been carried out.** No dataset was changed, no owner was entered and no production system was read.

## What is known

The seller of an order line is unresolved when neither the checkout record nor a consistent financial allocation names one ([shared query](https://github.com/sinamoghtaderfar/mallbyte/blob/2f2776c4ff61f47a80eac6f28de98f7af2ceeb6b/backend/apps/orders/ownership.py)). Counted read-only on copies of the older synthetic datasets on 29 December 2026:

| | S | M | L |
| --- | ---: | ---: | ---: |
| Unresolved lines | **47** | **2,018** | **341** |
| Orders with such lines | 46 | 1,803 | 340 |
| State of these orders | 45 cancelled, 1 pending payment | all cancelled | all cancelled |
| Payments, ledger entries, shipments and returns of these orders | 0 | 0 | 0 |

They come from load tests that placed orders with the ledger switched off, before #36 recorded the seller of each line. With #36 a new order records it regardless of the switch. The counts stay in the datasets as evidence.

**Unknown:** whether production has such lines, how many, and whether money moved on them. The synthetic result says nothing about that. In particular, "no payment involved" is a property of these test orders, not of the defect.

## Rules

1. An unknown owner stays unknown until someone authorized decides on that line, with evidence.
2. These never prove an owner: the product's current seller, the only seller of an order, a neighbouring line, a store profile, a payment, or an order-level fulfilment row alone. Migration [`orders.0003`](https://github.com/sinamoghtaderfar/mallbyte/blob/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13/backend/apps/orders/migrations/0003_backfill_seller_fulfillments.py) derived some fulfilment rows from the catalog.
3. `checkout_seller` is never filled in later. The trigger of [`orders.0006`](https://github.com/sinamoghtaderfar/mallbyte/blob/2f2776c4ff61f47a80eac6f28de98f7af2ceeb6b/backend/apps/orders/migrations/0006_checkout_seller.py) rejects it, and it must stay in place. A later decision is a different kind of evidence and gets its own record.
4. Posted allocations, ledger entries, refunds and payouts are never edited or deleted.
5. The finding `unresolved_item_ownership` keeps its total. It may be split, not hidden.
6. Sellers see no unresolved line, not even as a count.

## Evidence, strongest first

| Rank | Source | What it can show | Use |
| ---: | --- | --- | --- |
| 1 | `OrderItem.checkout_seller` | The seller locked at checkout | Already resolves the line |
| 2 | `ItemAllocation` without a contradicting ledger entry | The seller of the financial snapshot | Already resolves the line |
| 3 | A linked ledger entry | Can contradict rank 2, cannot grant access alone | Reviewer reads it |
| 4 | Signed payout statement, invoice or marketplace contract that names the order line | An outside record of who was owed the sale | Reviewer attaches a reference |
| 5 | Backup or export from before a transfer of the product | The seller at that time | Reviewer attaches a reference and the date of the backup |
| 6 | A fulfilment row written in the same transaction as the order, naming one seller | Who had to ship. On the datasets above it names exactly one seller for 45 of 47, 1,722 of 2,018 and 341 of 341 lines | **Not accepted today.** Needs an explicit owner decision, limited to rows that provably come from checkout and not from `orders.0003` |
| – | Current product, current profile | Nothing about the past | Never |

If two sources of rank 1 to 5 disagree, the line stays unresolved and goes to a second reviewer.

## Steps

Each step ends with a result that the owner approves before the next one starts.

### 1. Measure, read-only

Needs separate permission for the system in question, a restored backup rather than the live database, and an account that can only read. Record the revision, the cutoff and the time zone.

Count unresolved lines and their amount per currency in these groups. A line belongs to the first group that fits:

| Group | Condition | Why it matters |
| --- | --- | --- |
| A | Its order has a ledger entry, a confirmed refund or a payout | Money was attributed or paid out |
| B | Its order has a captured payment | A seller may be owed money |
| C | Its order has a shipment or a return | A seller or customer may still have an obligation |
| D | Its order is open and unpaid | Payment will be refused until the line has an owner |
| E | Cancelled or expired, nothing else | No obligation is visible |

Also count, for each group, how often rank 3 to 6 evidence exists and how often it disagrees. The three datasets above contain groups D (1 line) and E (all others) only.

**Done when** the groups add up exactly to `unresolved_item_ownership` of the reconciliation report on the same snapshot.

### 2. Decide the rules

The owner decides in writing:

- whether rank 6 is accepted, and for which groups;
- who may decide on a line and who confirms it. For groups A and B these are two people;
- how long unresolved lines are kept and which report shows them;
- whether group E needs decisions per line at all, or stays unresolved permanently.

### 3. Build the decision record

A small change of its own, reviewed separately, with no data in it:

- An append-only table with order line, decided seller or "cannot be established", evidence rank and reference, reason, deciding and confirming person, time, and the earlier decision it replaces. Changing or deleting a row is refused by the database, as for `checkout_seller`.
- The shared query reads the current decision only where ranks 1 and 2 give no owner. If a decision contradicts one of them, the line is unresolved again.
- Entering a decision needs a permission of its own and MFA. Sellers cannot see that a decision exists.
- A decision alone posts no money. A missing sale credit or refund debit is a separate correction with its own approval.
- The report shows decided, undecided and quarantined lines separately, and their sum.

**Tests:** a decision makes one line visible to one seller and to nobody else; a contradicting allocation removes it again; a second decision replaces the first without deleting it; missing permission, missing MFA and a single person for groups A and B are refused; reports, statements, CSV, returns, shipping and closure agree on the same line.

### 4. Decide line by line

Order: A, B, D, C, E. For each line a reviewer records the evidence or "cannot be established". Work on a restored copy first and compare all totals before and after. Only then repeat it on the real system, in small batches, with a fresh backup.

After every batch:

- Total amounts per currency on platform level are unchanged.
- The change of each seller's total equals the sum of the decided lines.
- The number of undecided lines fell by exactly the size of the batch.
- No other reconciliation finding changed.

Stop at the first unexplained difference.

### 5. Quarantine the rest

Lines without proof stay invisible to sellers. Reports carry them as a separate amount per currency, so that seller totals plus quarantine equal the platform total. Payouts and closures that such a line could affect are held for review.

### 6. Datasets for tests

S, M and L stay as they are. Financial acceptance uses new datasets generated with the integrated code. They must show zero for all 17 reconciliation findings before any traffic, and again after traffic with the ledger switch off and on.

## Rollback

- Steps 1 and 2 change nothing.
- Step 3 can be switched off by removing the reader. The table stays.
- Step 4 is undone by a new decision "cannot be established", never by deleting one. Money that was posted because of a decision needs its own reversal.

## Relation to Financial Snapshot Consistency

Snapshot Consistency is a separate deliverable with its own validation. It fixes *when* data is read, this plan fixes *whose* it is. Neither replaces the other. Reports for Power BI need both: one cutoff for all related reads, and every line either attributed with evidence or shown in quarantine.
