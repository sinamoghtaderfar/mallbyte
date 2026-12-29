# Seller offboarding

Use **Vendor Management → Seller offboarding** at `/admin/sellers/offboarding` to close an approved or suspended store. A verified seller can use **Seller account status** at `/seller/offboarding` to request closure. Both paths create a reviewable case. Orders remain possible until an authorized coordinator restricts sales. Search the directory by store name or slug and filter it by stage.

## Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Requested: Owner or coordinator requests closure
    Requested --> Restricted: Coordinator restricts sales
    Requested --> Cancelled: Coordinator records reason
    Restricted --> Cancelled: Coordinator records reason
    Restricted --> Completed: Operations and finance clear, Super Admin approves
    Completed --> Completed: Owner requests new application review
    Completed --> Readmitted: Independent Super Admin approves new application
    Completed --> Completed: New application declined
```

The seller profile retains its approval or suspension status during review so an eligible seller can finish existing work. The case records whether the request was voluntary or administrative. A restricted case shows its next required review, derived from current obligations and approvals. Every decision requires a reason. The database allows one current case per seller. Completion dates and events survive cancellation of a later case or a subsequent readmission.

| Actor | Effective authority and responsibilities |
| --- | --- |
| Store owner | Request closure of their own approved store by confirming its slug. View their own checklist, outcome and public timeline. |
| Vendor coordinator | `manage_seller_exit` allows creation, restriction, monitoring and cancellation with a reason. The migration grants this to an existing `vendor_manager`. |
| Order administrator | `manage_orders` allows operational clearance when fulfillment, shipping, inventory, customer protection, support and returns are clear. |
| Support administrator | `view_all_support_tickets` allows monitoring and access to the existing support workflow. Resolve tickets there. |
| Finance reviewer | `clear_seller_finances` allows detailed financial blocker counts and a recorded financial decision. The migration grants it to an existing `analytics_manager`. Resolution links also require permission for the destination workspace. |
| Super Admin | Can coordinate or review within the same independence rules. Only a Super Admin can finalize closure or approve a former seller's new application. |

Administrative sessions must pass Mallbyte's effective-permission and MFA checks. Operations, finance and final approval require three distinct people. The seller and initiating actor cannot fill any of these three positions on their own case. An administrative initiation therefore requires at least four people, while a voluntary request allows three independent administrators. Organizations can distribute responsibilities across teams or grant scoped permissions to existing verified personnel. The case waits when an eligible reviewer is unavailable. Suspended or compromised sellers can be handled entirely by authorized staff.

## Restrictions and retained obligations

Restriction atomically makes the store's products inactive drafts and invalidates their current moderation approval. Public catalog, detail, search, recommendations and category listings use existing publication filters. Publication, seller catalog/component changes, listing deletion, store updates, stock reservations and checkout enforce the commercial restriction. An old mixed cart receives a validation error. The buyer can remove the unavailable items and retry with the other seller's products. The original checkout stays atomic.

Eligible sellers use their existing orders, shipment, returns, support and financial workspaces for outstanding obligations. Existing per-seller fulfillment and permission checks still apply. Account suspension remains an independent control. Cancellation removes the case restriction, preserves suspended status and leaves listings awaiting ordinary publication review.

The checklist uses the following database evidence.

| Group | Blocking evidence |
| --- | --- |
| Operations | Open seller fulfillments, open legacy orders without a seller fulfillment, open shipments, nonzero inventory reservations, active or pending products. |
| Customer protection | Unresolved item or order returns, related open support tickets, and deliveries within the protection period or without usable dates. Whole-order legacy evidence can affect every represented seller. |
| Finance | Pending payments or refund decisions, paid/delivered orders lacking capture evidence, any nonzero legacy balance, any positive or negative currency ledger balance, or a seller-scoped settlement reconciliation finding. |
| Human review | External chargebacks, bank disputes and unrecorded processor activity require independent investigation. Mallbyte has platform discount codes and no seller-owned promotion lifecycle. |

The ledger uses decimal amounts per currency. [Historical lines](../backend/docs/HISTORICAL_SELLER_OWNERSHIP.md) require consistent checkout or allocation evidence. Review platform-wide unresolved ownership before clearance since unknown lines cannot safely block a specific account. Personal case responses omit financial and operational diagnostics, including open fulfillment counts. Authorized staff retain the review checks. Financial reconciliation checks allocation totals, capture, commissions, refunds and confirmed payouts. A zero total across different currencies cannot clear a case. New ledger entries or allocations make an earlier finance decision stale even when the balance returns to zero. A missing capture, pending refund or another current discrepancy blocks clearance and finalization. A zero count shows a completed check. Unsupported checks appear separately. Finance must retain external evidence in its authorized system and use a case reference where appropriate.

Set `SELLER_OFFBOARDING_RETURN_HOLD_DAYS` to the marketplace's approved positive protection period in days. The longer of that period and `SETTLEMENTS_PAYOUT_HOLD_DAYS` applies. The seller's most recent delivery transition supplies the timestamp where available, with order delivery as the legacy fallback. A value of zero or an unset value holds all sellers with delivered sales pending a policy decision. The isolated rehearsal uses 30 days. Legal and finance owners must determine the applicable policy before rollout.

## API and audit

Paths are relative to the backend origin. All endpoints require a valid authenticated session and send private, non-cacheable responses.

| Method and path | Request or result |
| --- | --- |
| GET `/api/auth/admin/seller-exits/` | Paginated `results`, `count`, navigation and filtered `stage_counts`. Accepts `search`, `stage`, `page`. Rows include seller identity, type, timestamps, stage, open seller fulfillments and recorded review flags. |
| POST same path | `seller_id` (seller profile ID), `confirmation` (store slug), `reason`, optional `reference` and `notes`. Returns the case summary and HTTP 201. |
| GET `/api/auth/admin/seller-exits/{id}/` | Live checklist, current finance clearance, next review, authorized actions, reviewer IDs and up to 100 newest events. Financial details and internal coordination notes are permission scoped. |
| POST same detail path | `action` of `restrict`, `operations`, `finance`, `cancel` or `complete`, plus `reason` (5–500 characters). Returns the updated summary. |
| GET/POST `/api/auth/seller/exits/` | Owner-only history or voluntary request. Ownership is derived from the authenticated user. Internal notes are excluded. |
| GET/POST `/api/auth/seller/exits/{id}/` | Redacted own checklist and event history, or request a new application review with a reason after completion. |
| POST `/api/auth/admin/sellers/{seller_id}/verify/` or `reject/` | Existing application decision endpoints. Readmission requires an explicit owner request, a distinct Super Admin and renewed review. Rejection requires a reason. |

Validation errors return 400, an invalidated session returns 401, and insufficient or conflicting authority returns 403. Another seller's private case returns 404. Duplicate cases, terminal transitions, outstanding obligations and stale clearances return 409. Refresh before retrying. Repeating an unchanged clearance by its reviewer creates no second decision or notification.

Successful changes write a protected case event and an administrative audit entry in the same transaction. The case event stores the decision reason. General audit metadata contains IDs, action, previous/resulting state and correlation ID. Rejected administrative decisions record the status and action. The existing observability request logs capture HTTP outcomes. The directory's stage counts provide workload metrics. Use the live detail for blocker counts. There is no background job that finalizes a case. In-app notifications become visible on commit, and verified-email notices use the existing durable security outbox, after-commit delivery and retry. Pending outbox rows expose delivery backlog. Messages omit private case reasons, credentials and financial amounts.

## Completion, late claims and retention

Final approval locks the case, seller and relevant evidence, rereads both checklists, validates the reviewers' current authority and matches the financial revision. Checkout, reservation and publication serialize on the same seller account. Finalization takes row locks on scoped commercial records and their foreign-key parents. A concurrent writer holding a conflicting evidence lock causes a retryable conflict. The directory uses aggregation and a per-seller SQL subquery. Detailed reconciliation reads a seller's history on demand. Final lock work grows with history size. Shared orders can briefly contend across their participating sellers.

Plan the final approval of a large store for a quiet period. On large synthetic data (29 December 2026, two cores) the final locks and the checklist together took 13 to 14 s for a store with 288 ledger entries and 19 to 22 s for one with 28,700. The browser stops waiting after 15 s, but the server still completes the decision. Refresh the case before repeating it.

Completion records the outcome and actor, disables seller-only role assignments, suppresses seller permissions on retained mixed roles and invalidates existing sessions, outstanding OTPs and MFA challenges. Ordinary sign-in remains available to eligible customers. An already disabled account stays disabled. Historical seller identity, products, prices, media, inventory, orders, payments, reviews, documents, settlement data and MFA devices remain available to their authorized workflows.

The former seller can open closure history from their customer profile. A new review request moves the retained store profile to pending. Commercial restrictions continue until an independent Super Admin approves via the ordinary application decision workflow after checking obligations. Approval grants the standard seller role and preserves draft listings. Approval refuses a vendor role carrying platform authority. The exit case retains the original completion timestamp. A rejected request leaves the store closed.

Late refunds and customer complaints continue through normal support, returns and finance workflows using historical references. Staff resolve these obligations even after seller access ends. Closure never initiates a payout, fabricates refund evidence, adjusts a balance, deletes a user or grants the right to delete one. The Users console explains the seller-history restriction and links authorized administrators to offboarding. Account suspension, account soft deletion and restoration remain separate operations. Personal-data erasure, permanent commercial deletion and a new external dispute system are outside this workflow.

## Release and rollback

1. Rehearse on an isolated PostgreSQL copy. Run `python manage.py check`, `python manage.py migrate --plan`, then `python manage.py migrate --noinput` in the release environment after approval.
2. Accounts migrations 0021 and 0022 add case/event storage, the terminal seller choice and the current-case constraint. RBAC migration 0015 registers the two permission codes and grants them when their intended roles already exist. Existing sellers and financial records receive no default case. For roles provisioned later, assign the documented permissions through the existing RBAC workflow.
3. Deploy compatible application processes together, confirm the applicable protection period and verify the four responsibilities. Monitor the case directory, HTTP 403/409/5xx outcomes and mail outbox.
4. For rollback, pause commercial writes and lifecycle decisions before using older binaries. Keep the case tables, inactive listings, revoked grants and session versions. Pre-feature code cannot enforce open-case restrictions on future edits. Restore a compatible backend or forward-fix before reopening checkout, publication and administrative writes. Reversing migrations would remove audit evidence. A software rollback must preserve completed business decisions.

## Verification

Run the focused backend coverage with `python manage.py test apps.accounts.tests.test_seller_offboarding --noinput` in a disposable project with dedicated PostgreSQL, cache, broker and result storage, isolated from other workers. The frontend workspace tests use Vitest. The Playwright suite exercises authorized actions, rejection feedback and customer navigation on desktop, tablet and mobile. [PR #9](https://github.com/sinamoghtaderfar/mallbyte/pull/9) records the exact isolated and CI outcomes, timings and limitations.

To repeat the live rehearsal on a machine with Docker, Node.js and loopback ports 43902 and 51902 free, run from the repository root. The dedicated Compose file starts PostgreSQL and a private Mailpit receiver. The browser reads delivered mail only for its generated test addresses. It checks the test environment before creating synthetic fixtures.

```bash
export OFFBOARD_TEST_SECRET="$(openssl rand -hex 48)"
export OFFBOARD_RUNNER="$(mktemp -d)"
npm install --prefix "$OFFBOARD_RUNNER" --no-save @playwright/test@1.58.2
"$OFFBOARD_RUNNER/node_modules/.bin/playwright" install chromium
docker compose -p mallbyte-offboarding-check -f scripts/seller-offboarding/compose.yaml build
docker compose -p mallbyte-offboarding-check -f scripts/seller-offboarding/compose.yaml up -d --wait
NODE_PATH="$OFFBOARD_RUNNER/node_modules" node scripts/seller-offboarding/verify.cjs
docker compose -p mallbyte-offboarding-check -f scripts/seller-offboarding/compose.yaml stop
```

The runner writes screenshots in a new temporary directory and prints its path. Stopping the project retains its test volumes. The rehearsal is opt-in and separate from normal deployment.

In an isolated PostgreSQL 16 rehearsal, five warm authenticated Django requests each used 11 SQL statements for one case and for twelve cases. Median directory latency was 28.1 ms and 29.1 ms respectively. The completed case with a captured sale and confirmed payout used 36 statements with a 144.6 ms median. These in-process API measurements include authentication and request middleware. Network latency, large histories and production load require separate measurement.

The real Chromium rehearsal uses independently authenticated synthetic customer, seller, coordinator, operations, finance and Super Admin sessions. It checks an old mixed cart, an unaffected seller, premature finalization, real application decisions, a synthetic confirmed payout, session revocation and retained historical records. Screenshots use synthetic identities.

| Sales restriction | Seller history |
| --- | --- |
| ![Administrative sales restriction](seller-offboarding/restriction.png) | ![Seller account status on mobile](seller-offboarding/seller-mobile.png) |
| **Independent finance review** | **Completed closure** |
| ![Financial clearance on tablet](seller-offboarding/finance-tablet.png) | ![Completed offboarding](seller-offboarding/completion.png) |
