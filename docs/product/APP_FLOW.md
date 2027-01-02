# Mallbyte application flows

**IMPLEMENTED** at [4cd0cfdc](PRD.md). The open pull requests change the details of some flows, and the [table below](#changes-in-the-combined-drafts) lists them. Follow one role or trace the same business event across sections. The [matrix](../engineering/TRACEABILITY.md) links each flow to code, data and tests. The [design brief](DESIGN_BRIEF.md) describes the workspaces.

## Reading a journey

Start with the actor and required state. The action paragraph describes the normal outcome, persisted changes and any separate delivery step. A read has no intended commercial mutation. Treat actions as request work unless a worker, delivery or integration is identified. A refusal stops the requested transition. Refresh the authorized record after an uncertain result before retrying. Notification and audit records may still reflect attempts.

Browser paths omit the leading locale segment. Brackets denote App Router parameters. Braces denote OpenAPI path parameters. Screens are starting points for the journey. The associated operations include related server actions, some available only through the API. A worker or internal service can have no public route. An API path alone grants no authority. Apply the [actor boundaries](PRD.md#people-and-authority) and the [technical checks](../architecture/TRD.md) to each step.

## End-to-end paths

- **Customer** · [Register](#flow-auth) and [verify by OTP](#flow-otp) or use [ordinary password login](#flow-login) → [find a listing](#flow-browse) → [basket](#flow-cart) → [checkout](#flow-order) → [attempt payment](#flow-pay). On failure try again while payable or let the [reservation expire](#flow-expiry). After [delivery](#flow-ship), [review](#flow-review) or [raise a claim](#flow-return) and [track it](#flow-track). [Support](#flow-help) handles exceptions. [Closure](#flow-close) has its own eligibility check.
- **Store** · [Apply](#flow-apply) → [decision](#flow-approve) → [list](#flow-list) → [moderation](#flow-mod) → [available stock](#flow-stock) → [prepare](#flow-fulfil) → [dispatch](#flow-ship). Follow [seller claims](#flow-sellreturn), [statements](#flow-ledger) and [holds](#flow-hold). Use the [exit state machine](../seller-offboarding.md#lifecycle) for closure and potential re-entry.
- **Operations** · [Grant scope](#flow-role) before [moving stock](#flow-transfer), [handling cases](#flow-agent) or [publishing](#flow-cms). [Inspect a return](#flow-inspect) before separate [restocking](#flow-restock) and [financial closure](#flow-refund). [Reconcile](#flow-recon) independently and open an [incident](#flow-incident) for unresolved failures.
- **System** · [Initialize and dispatch](#flow-runtime), [process images](#flow-media), [generate reports](#flow-report) and [deliver messages](#flow-delivery). [Capture](#flow-capture), [reversal](#flow-reversal) and [payout](#flow-payout) take verified external facts. A real gateway and bank execution remain outside the application.

### Ownership boundary

Order lines carry product and financial facts. An allocation can preserve seller attribution. Some legacy and operational lookups use the current product owner. A seller-specific fulfilment row alone cannot attribute every historical line. Investigate gaps before certifying a statement. See [domain evidence](../architecture/DOMAIN_MODEL.md#ownership-and-evidence) and [pending changes](PRD.md#pending-changes). The flows below do not rely on open proposals.

### Sequence and state references

Use the [diagram index](../architecture/diagrams/README.md) for revision notes. Follow [authentication](../architecture/diagrams/seq-authentication.mmd) and [authorization](../architecture/diagrams/seq-authorization-request.mmd), [checkout](../architecture/diagrams/seq-checkout.mmd) and [reservation](../architecture/diagrams/flow-inventory-reservation.mmd), [capture](../architecture/diagrams/seq-payment-capture.mmd), [refund](../architecture/diagrams/seq-refund.mmd) and [worker dispatch](../architecture/diagrams/flow-celery-processing.mmd). The [order](../architecture/diagrams/state-order.mmd), [payment](../architecture/diagrams/state-payment.mmd), [shipment](../architecture/diagrams/state-shipment.mmd) and [return](../architecture/diagrams/state-return.mmd) machines have distinct terminal states. A stored choice need not have an inbound API action.

### From refund evidence to platform cash

This read path implements the [version 2 contract](../../backend/docs/REFUND_EVIDENCE_REPORTING.md). Check the full history for the payment before applying the reporting period to events. Confirmation coverage gaps remain visible. Reporting performs no settlement.

```mermaid
flowchart TD
    P{"Any confirmation for this payment?"}
    P -->|Yes| V{"Validate each confirmation"}
    V -->|Valid| C["Recognize that amount once at confirmed_at"]
    V -->|Invalid| D["Report diagnostic only"]
    P -->|No| L{"Refunded payment with dated reversal?"}
    L -->|Yes| H["Unverified full reversal at refunded_at"]
    L -->|No| Z["No dated refund to recognize"]
    C --> R["Group recognized cash by currency and period"]
    H --> R
    D --> X["Investigate without adding the header"]
```

A successful provider operation with a rejected local event needs reconciliation before replay. Preserve the reference and the verified facts. Never manufacture a matching history entry. The [engineering assessment](../architecture/ARCHITECTURE_ROADMAP.md#next-assessment) includes late capture handling and report snapshots.

### Changes in the combined drafts

**PENDING PR.** Compared on 1 January 2027 at `f5994ce7`, which combines [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) to [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74), [#76](https://github.com/sinamoghtaderfar/mallbyte/pull/76) to [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) and [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) to [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101). Steps, routes and roles of the flows stay the same. Nothing in this table is on main.

| Flow | Difference | Source |
| --- | --- | --- |
| [Session](#flow-session) | Renewal has its own limits and no longer uses up the sign-in limit. Only 401 and 403 end a session. After a limit or a server failure the screen waits and offers a retry | [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46) |
| [Find](#flow-browse) and [inspect](#flow-detail) | Active filters can be removed one by one. A malformed product number answers 404 | [#90](https://github.com/sinamoghtaderfar/mallbyte/pull/90) |
| [Place an order](#flow-order) | Every line records its seller. A purchase no longer waits for requests and reports of that seller | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), [#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53), [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) |
| [Cancel](#flow-cancel), [pay](#flow-pay) and [expiry](#flow-expiry) | Refused or skipped while a signed capture of the order waits for a decision | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) |
| [Customer returns](#flow-return), [stock](#flow-stock), [transfers](#flow-transfer) and [shipments](#flow-ship) | Lists are read page by page, and the server filters and sums | [#52](https://github.com/sinamoghtaderfar/mallbyte/pull/52) |
| [Staff orders](#flow-stafforder) | All orders in pages, newest first, filtered by status on the server | [#45](https://github.com/sinamoghtaderfar/mallbyte/pull/45) |
| Pictures in [profile](#flow-profile), [store](#flow-store), [listing](#flow-list) and [content](#flow-cms) | Decoded completely, written again without metadata and stored under a generated name | [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) |
| Files in [return evidence](#flow-evidence) and [support](#flow-help) | Pictures pass the same structural checks. The original bytes are kept | [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) |
| Every upload | 429 or 400 above a limit, but only after the limits are switched on. **Off by default** | [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65), [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) |
| [Seller orders](#flow-fulfil), [returns](#flow-sellreturn) and [sales](#flow-sales) | The recorded seller decides. A line without a proven seller stays hidden from every seller | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) |
| [Statement](#flow-ledger) and [payout eligibility](#flow-hold) | 409 with `statement_unavailable` when a posting has no proven seller | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) |
| [Cash flow](#flow-cash), [export](#flow-export), [sales](#flow-sales), [statement](#flow-ledger), [eligibility](#flow-hold) and [reconciliation](#flow-recon) | At most 12 seconds, 45 for an export, and by default one at a time. Otherwise 503 with `report_busy` or `report_timeout`, which means not calculated and never zero | [#49](https://github.com/sinamoghtaderfar/mallbyte/pull/49), [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74), [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78), [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79), [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) |
| [Scheduled reports](#flow-report) | A report that ends its worker each time is started three times at most | [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62), [#68](https://github.com/sinamoghtaderfar/mallbyte/pull/68) |
| [Capture](#flow-capture) | The signed receipt is stored before anything is posted. If posting is refused, it stays for review | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) |
| [Store closure](#flow-exit) | The check follows the recorded seller. Lines without a proven seller need a separate review before the decision | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) |

Rules, limits and reasons are in [finance](../finance/README.md), [security](../security/README.md), [file uploads](../security/FILE_UPLOADS.md) and the [frontend guide](../architecture/FRONTEND_GUIDE.md).

## Identity and account access

### FLOW-AUTH

**Register an account** · [PRD-AUTH-001](PRD.md#prd-auth-001)

Visitor · New identity. Start unregistered. Save the account and return verification_required. Continue through OTP. A registration response alone gives no authenticated session.

- API entry
- `POST /api/auth/register/`
- **Exception** · Invalid or conflicting identity.

### FLOW-OTP

**Sign in by email** · [PRD-OTP-001](PRD.md#prd-otp-001)

Account holder · Deliverable address. Issue a digest and commit before sending mail. Redeem the code once. Verification can create a new account or sign in an existing user. Continue into an ordinary session or a privileged challenge. Delivery failure retires the affected code.

- Browser · `/auth`
- `POST /api/auth/otp/request/` · `POST /api/auth/otp/verify/`
- **Exception** · Expired, used or incorrect code.

### FLOW-LOGIN

**Sign in with a password** · [PRD-LOGIN-001](PRD.md#prd-login-001)

Ordinary account holder · Active verified identity with a usable password. Validate the email and password. For an eligible ordinary account return access and set the refresh cookie. Direct privileged users to OTP and MFA. Refusal issues no session.

- API entry
- `POST /api/auth/token/`
- **Exception** · Incorrect credentials, unverified identity or privileged account.

### FLOW-MFA

**Complete privileged login** · [PRD-MFA-001](PRD.md#prd-mfa-001)

Privileged operator · Valid primary proof. A new device needs setup and verification. An existing device answers the challenge. Record counter or recovery use and issue credentials only on completion. Provisioning can waive enrolment approval only.

- Browser · `/auth`
- `POST /api/auth/mfa/setup/` · `POST /api/auth/mfa/verify/` · `POST /api/auth/mfa/complete/`
- **Exception** · Expired challenge or revoked authority.

### FLOW-SESSION

**Maintain a session** · [PRD-SESSION-001](PRD.md#prd-session-001)

Signed-in user · Valid account and refresh context. Restore access into browser memory from the refresh cookie. Clear local state at logout and block stale refresh responses. On failure return to sign-in. Cookie removal and server revocation are distinct controls.

- Browser · `/auth` · `/profile`
- `POST /api/auth/token/refresh/` · `POST /api/auth/logout/`
- **Exception** · Revoked version or invalid refresh.

### FLOW-VERIFY

**Verify contact email** · [PRD-VERIFY-001](PRD.md#prd-verify-001)

Account holder · Authenticated and current email. Recheck the user before sending. Store pending verification and mail the link. Confirm against current state, then record verification. On delivery failure retire only the matching pending request.

- Browser · `/profile` · `/verify-email`
- `POST /api/auth/email/verify-request/` · `POST /api/auth/email/verify-confirm/`
- **Exception** · Invalidated, expired or mismatched proof.

### FLOW-RESET

**Recover credentials** · [PRD-RESET-001](PRD.md#prd-reset-001)

Account holder · Access to the registered address. Request recovery mail, then submit the issued proof and replacement password. Validate the proof before changing account security state. Resolve delivery failure with a new request.

- API entry
- `POST /api/auth/password-reset/request/` · `POST /api/auth/password-reset/verify/`
- **Exception** · Invalid or expired proof.

### FLOW-PROFILE

**Maintain account details** · [PRD-PROFILE-001](PRD.md#prd-profile-001)

Account holder · Authenticated. Load or create the linked profile. Submit changed fields or use the separate password action. Security changes can invalidate sessions. Keep form errors visible without applying another user's changes.

- Browser · `/profile`
- `GET /api/auth/profile/` · `PATCH /api/auth/profile/` · `POST /api/auth/change-password/`
- **Exception** · Invalid fields or incorrect proof.

### FLOW-ADDRESS

**Manage delivery addresses** · [PRD-ADDRESS-001](PRD.md#prd-address-001)

Buyer · Own address book. An authenticated buyer saves delivery details and selects a row in their own collection. Change the default transactionally. Existing order snapshots retain their earlier details.

- Browser · `/addresses`
- `POST /api/auth/addresses/` · `PATCH /api/auth/addresses/{id}/set_default/`
- **Exception** · Unknown or foreign address.

### FLOW-CLOSE

**Close an account** · [PRD-CLOSE-001](PRD.md#prd-close-001)

Account holder · Authenticated and eligible for closure. Submit the required confirmation. The lifecycle service rechecks blockers before changing account flags and invalidating access. A refusal leaves the account available for resolution.

- API entry
- `DELETE /api/auth/delete-account/`
- **Exception** · Seller history or privileged authority.

## Customer shopping and after-sales

### FLOW-BROWSE

**Find products** · [PRD-BROWSE-001](PRD.md#prd-browse-001)

Visitor · Public catalog. Enter a query, apply filters and traverse paginated results. The API scopes listings before returning localized cards. No stock or price is committed. Clear filters on an empty page.

- Browser · `/products`
- `GET /api/products/products/` · `GET /api/products/categories/`
- **Exception** · Invalid filters or no visible matches.

### FLOW-DETAIL

**Inspect a listing** · [PRD-DETAIL-001](PRD.md#prd-detail-001)

Visitor · Visible product. Read a scoped listing and related items. Treat displayed availability as advisory until checkout. A missing record ends the journey without an order.

- Browser · `/products/[id]`
- `GET /api/products/products/{id}/` · `GET /api/products/products/{id}/related/`
- **Exception** · Missing or hidden product.

### FLOW-SAVED

**Revisit items** · [PRD-SAVED-001](PRD.md#prd-saved-001)

Customer · Signed in. Record the buyer and product association. Read saved items or recent views in that account's scope. These lists reserve no inventory.

- Browser · `/wishlist` · `/recently-viewed`
- `POST /api/products/wishlist/` · `GET /api/products/recently-viewed/`
- **Exception** · Unauthenticated or unavailable item.

### FLOW-CART

**Maintain a basket** · [PRD-CART-001](PRD.md#prd-cart-001)

Buyer · Eligible listing. Read and lock the buyer's cart on mutation, apply the quantity and display the returned lines. The basket remains provisional until checkout.

- Browser · `/cart`
- `POST /api/orders/cart/add/` · `PATCH /api/orders/cart/items/{item_id}/` · `GET /api/orders/cart/`
- **Exception** · Invalid quantity or foreign line.

### FLOW-PROMO

**Apply a promotion** · [PRD-PROMO-001](PRD.md#prd-promo-001)

Buyer · Candidate code and cart. Preview the reduction, then recheck on checkout. Persist usage and the order discount with checkout. A preview never consumes a redemption by itself.

- Browser · `/checkout`
- `POST /api/discounts/validate/` · `POST /api/orders/orders/checkout/`
- **Exception** · Expired, exhausted or inapplicable promotion.

### FLOW-ORDER

**Place an order** · [PRD-ORDER-001](PRD.md#prd-order-001)

Buyer · Nonempty eligible cart and delivery details. Submit the cart intent. The browser omits the optional replay key. A keyed API caller can repeat the same intent safely. Create a pending_payment order, lines, reservation deadline and any enabled allocations. Clear the cart only on success. A rejected checkout rolls back the writes.

- Browser · `/checkout`
- `POST /api/orders/orders/checkout/`
- **Exception** · Unavailable seller, insufficient stock or conflicting retry key.

### FLOW-CANCEL

**Cancel an unpaid order** · [PRD-CANCEL-001](PRD.md#prd-cancel-001)

Buyer · Own pending order. Lock the order, recheck payment and cancel eligible attempts. Record the cancellation and release reservations. A competing capture requires a fresh read.

- Browser · `/orders/[id]`
- `POST /api/orders/orders/{id}/cancel/`
- **Exception** · Payment won the race or state is terminal.

### FLOW-PAY

**Pay or retry** · [PRD-PAY-001](PRD.md#prd-pay-001)

Buyer · Payable own order and live reservation. A pending attempt may fail or be cancelled without cancelling the order. Retry only while the order remains payable. In guarded mock mode success marks the order paid and records stock movement, history and notification. No funds move.

- Browser · `/orders/[id]/payment`
- `POST /api/payments/payments/` · `POST /api/payments/payments/{id}/mark-success/` · `POST /api/payments/payments/{id}/mark-failed/` · `POST /api/payments/payments/{id}/cancel/`
- **Exception** · Wrong amount, expired order or disabled mock action.

### FLOW-HISTORY

**Track a purchase** · [PRD-HISTORY-001](PRD.md#prd-history-001)

Buyer · Own order. Follow the order number to line snapshots and permitted shipment updates. Read the aggregate separately from each seller's progress. Reading cannot advance delivery.

- Browser · `/orders` · `/orders/[id]`
- `GET /api/orders/orders/` · `GET /api/orders/orders/{id}/` · `GET /api/shipping/shipments/`
- **Exception** · Other buyer's record.

### FLOW-RETURN

**Request a return** · [PRD-RETURN-001](PRD.md#prd-return-001)

Buyer · Paid eligible delivered lines. Select delivered seller lines or a delivered legacy order. Lock eligibility and create a submitted request, items and history. Cancel only in an eligible early state. No stock or cash changes here.

- Browser · `/orders/[id]/return` · `/returns`
- `POST /api/returns/requests/` · `POST /api/returns/requests/{id}/cancel/`
- **Exception** · Foreign line, duplicate committed units or excessive amount.

### FLOW-EVIDENCE

**Supply return evidence** · [PRD-EVIDENCE-001](PRD.md#prd-evidence-001)

Claim owner · Own open case. Link evidence to the case in private storage. Tracking can move approved to waiting_for_item. Refused uploads cannot substitute another case's item. Receipt requires a separate staff action.

- Browser · `/returns/[id]`
- `POST /api/returns/requests/{id}/attachments/` · `POST /api/returns/requests/{id}/shipment/` · `GET /api/returns/attachments/{id}/download/`
- **Exception** · Foreign item, forbidden file or invalid stage.

### FLOW-TRACK

**Track a refund** · [PRD-TRACK-001](PRD.md#prd-track-001)

Buyer · Own claim. Read permitted case history and the separate order payment state. A partial confirmation can leave the payment in its paid state. Escalate unresolved discrepancies through support.

- Browser · `/returns/[id]` · `/orders/[id]`
- `GET /api/returns/requests/{id}/` · `GET /api/orders/orders/{id}/`
- **Exception** · Insufficient confirmation for completion.

### FLOW-REVIEW

**Review a purchase** · [PRD-REVIEW-001](PRD.md#prd-review-001)

Customer · Eligible product and author. Save feedback and any eligible purchase association. Editorial moderation governs publication. Votes record the account's choice. Rejected edits must not publish unreviewed content.

- Browser · `/products/[id]`
- `POST /api/reviews/product-reviews/` · `POST /api/reviews/product-reviews/{id}/helpful/`
- **Exception** · Invalid rating or disallowed review change.

### FLOW-HELP

**Open a support case** · [PRD-HELP-001](PRD.md#prd-help-001)

Customer · Signed-in customer and permitted related records. Create the ticket, exchange messages and follow resolution. Attachment metadata refers to private storage. Status changes can generate notifications. A customer cannot use an attachment ID to bypass ticket scope.

- Browser · `/support` · `/support/tickets/[id]`
- `POST /api/support/tickets/` · `POST /api/support/tickets/{id}/reply/` · `POST /api/support/tickets/{id}/attachments/`
- **Exception** · Foreign ticket, unrelated record or forbidden attachment.

### FLOW-INBOX

**Manage notifications** · [PRD-INBOX-001](PRD.md#prd-inbox-001)

Account holder · Authenticated recipient. Read localized entries. Save read state or channel choices. Preference changes affect eligible future notifications and do not rewrite business events.

- Browser · `/notifications`
- `GET /api/notifications/` · `POST /api/notifications/{id}/mark-read/` · `POST /api/notifications/preferences/`
- **Exception** · Foreign ID or invalid preference.

## Seller and supply operations

### FLOW-APPLY

**Apply for a store** · [PRD-APPLY-001](PRD.md#prd-apply-001)

Account holder · Eligible account and store details. Provide store information and create a pending Seller. Wait for an independent decision. A rejection is visible to the applicant and does not create an approved store.

- Browser · `/seller/apply` · `/seller/status`
- `POST /api/auth/seller/apply/` · `GET /api/auth/seller/status/`
- **Exception** · Duplicate or ineligible application.

### FLOW-APPROVE

**Review a seller** · [PRD-APPROVE-001](PRD.md#prd-approve-001)

Seller reviewer · Pending seller and decision authority. Read the pending record. Apply the decision with its reviewer and update seller status. Rejection records a reason. A former seller follows the additional readmission process.

- Browser · `/admin/sellers` · `/admin/sellers/[id]`
- `POST /api/auth/admin/sellers/{id}/verify/` · `POST /api/auth/admin/sellers/{id}/reject/`
- **Exception** · Missing approval or rejection authority.

### FLOW-STORE

**Manage a storefront** · [PRD-STORE-001](PRD.md#prd-store-001)

Verified seller · Own approved store. Resolve the store from the authenticated user. Save the original or a language-specific translation. Publication state determines what a visitor can read.

- Browser · `/seller/store`
- `PATCH /api/auth/seller/store/` · `PUT /api/auth/seller/store/translations/{language}/`
- **Exception** · Ineligible owner or invalid content.

### FLOW-LIST

**Submit a listing** · [PRD-LIST-001](PRD.md#prd-list-001)

Seller · Store permitted to sell. Save a seller-owned listing and linked media. Submit to moderation. Revalidate linked product ownership on further writes. Eligible images enter the public media workflow.

- Browser · `/seller/products/new` · `/seller/products/[id]/edit`
- `POST /api/products/products/` · `PATCH /api/products/products/{id}/` · `POST /api/products/product-images/`
- **Exception** · Foreign object or protected moderation fields.

### FLOW-MOD

**Moderate products** · [PRD-MOD-001](PRD.md#prd-mod-001)

Product moderator · Authorized review of a submitted listing. Review submitted fields and change the moderation decision. Recheck public visibility separately from approval. Seller feedback can arrive through the notification service.

- API entry
- `POST /api/products/products/{id}/approve/` · `POST /api/products/products/{id}/reject/`
- **Exception** · Seller self-elevation or insufficient role.

### FLOW-TAXON

**Organize the catalog** · [PRD-TAXON-001](PRD.md#prd-taxon-001)

Catalog manager · Product administrator or specific category grant where allowed. Choose taxonomy records, validate parent and option relationships, then save. Brands and attributes have their own API checks. Re-read public filters to verify the result.

- Browser · `/admin/categories`
- `GET /api/products/categories/manage/` · `POST /api/products/categories/` · `POST /api/products/brands/` · `POST /api/products/attributes/`
- **Exception** · Unprivileged write or invalid relation.

### FLOW-STOCK

**Maintain saleable stock** · [PRD-STOCK-001](PRD.md#prd-stock-001)

Inventory operator · Inventory grant and eligible location. Inspect location, current quantity and holds. Apply authorized stock changes and inspect the movement trail. Rejected changes cannot satisfy checkout. Selling a product alone grants no global warehouse authority.

- Browser · `/admin/inventory`
- `GET /api/inventory/stocks/` · `GET /api/inventory/stock-movements/` · `POST /api/inventory/stocks/`
- **Exception** · Insufficient authority or invalid quantity.

### FLOW-TRANSFER

**Transfer inventory** · [PRD-TRANSFER-001](PRD.md#prd-transfer-001)

Warehouse operator · Two valid locations and action-specific grants. Create a pending transfer. Approval permits departure, departure records outgoing movement and receipt records incoming movement. Check location scope on the relevant action. A rejected handoff leaves the last committed status.

- Browser · `/warehouse/transfers`
- `POST /api/inventory/stock-transfers/` · `POST /api/inventory/stock-transfers/{id}/approve/` · `POST /api/inventory/stock-transfers/{id}/ship/` · `POST /api/inventory/stock-transfers/{id}/receive/`
- **Exception** · Ineligible location, short stock or stale transition.

### FLOW-FULFIL

**Prepare seller orders** · [PRD-FULFIL-001](PRD.md#prd-fulfil-001)

Seller · Permitted paid seller lines. Lock order before seller fulfilment. Record seller progress and history. First preparation can change paid to processing. Hand dispatch over to shipment operations. Ownership on main has the historical limitation described in the ownership boundary.

- Browser · `/seller/orders` · `/seller/orders/[id]`
- `GET /api/orders/orders/seller/` · `GET /api/orders/orders/{id}/seller-detail/` · `POST /api/orders/orders/{id}/seller-status/`
- **Exception** · Foreign order or invalid status.

### FLOW-SHIP

**Dispatch and deliver** · [PRD-SHIP-001](PRD.md#prd-ship-001)

Shipment operator · Shipment management authority and eligible paid order. Create the pending shipment, optionally mark ready, then record shipped and delivered events. Synchronize fulfilment and order status. Permitted cancellation recomputes progress. The application records tracking without booking a carrier.

- Browser · `/admin/shipments` · `/admin/shipments/[id]`
- `GET /api/shipping/shipments/eligible-orders/` · `POST /api/shipping/shipments/` · `POST /api/shipping/shipments/{id}/mark-shipped/` · `POST /api/shipping/shipments/{id}/mark-delivered/`
- **Exception** · Wrong seller, duplicate active shipment or terminal order.

### FLOW-SELLRETURN

**Inspect seller returns** · [PRD-SELLRETURN-001](PRD.md#prd-sellreturn-001)

Seller · Case containing eligible store lines. Open the seller list and read scoped item details. Escalate disputes to authorized staff through the support process. Reading leaves the claim unchanged. No independent seller adjudication workflow is assumed.

- Browser · `/seller/returns` · `/seller/returns/[id]`
- `GET /api/returns/requests/seller/` · `GET /api/returns/requests/{id}/seller-detail/`
- **Exception** · Unrelated claim.

### FLOW-SALES

**Analyze seller merchandise** · [PRD-SALES-001](PRD.md#prd-sales-001)

Approved seller · Seller analytics grant. Derive seller from the caller. Read captured merchandise, allocated discounts and applicable merchandise refunds. Return period and currency buckets. An amount refund does not establish a unit count. Review legacy attribution before relying on totals.

- Browser · `/seller/analytics`
- `GET /api/analytics/seller/dashboard/` · `GET /api/analytics/seller/timeseries/` · `GET /api/analytics/seller/products/`
- **Exception** · Missing grant or inactive store.

### FLOW-LEDGER

**Read a settlement statement** · [PRD-LEDGER-001](PRD.md#prd-ledger-001)

Approved seller · Seller analytics authority. Read the caller's ledger and compare like currencies. Reconcile sale credits, refund reversals and payouts. An empty or incomplete posting history cannot establish an externally settled balance.

- Browser · `/seller/finance`
- `GET /api/settlements/seller/statement/` · `GET /api/settlements/seller/export/`
- **Exception** · Foreign scope or missing authority.

### FLOW-HOLD

**Determine payout eligibility** · [PRD-HOLD-001](PRD.md#prd-hold-001)

Approved seller · Seller analytics access and a requested currency. Evaluate delivery history, the configured hold and open claims by seller and currency. Show eligible and held amounts. This read creates no payment instruction.

- Browser · `/seller/finance`
- `GET /api/settlements/seller/payout-eligibility/`
- **Exception** · Missing delivery evidence, hold period or pending return.

### FLOW-EXIT

**Close a store** · [PRD-EXIT-001](PRD.md#prd-exit-001)

Seller and independent reviewers · Eligible store or staff-initiated case. Request closure. Sales remain possible until a coordinator restricts them. Operations and finance record independent decisions. A superuser finalizes after a fresh readiness check. Record events, retain history and keep readmission a separate decision. Cancellation can end an eligible open case.

- Browser · `/seller/offboarding` · `/admin/sellers/offboarding`
- `POST /api/auth/seller/exits/` · `POST /api/auth/admin/seller-exits/{id}/`
- **Exception** · Open blockers, repeated reviewer or self-approval.

## Staff decisions and reporting

### FLOW-ADMIN

**Retire an account administratively** · [PRD-ADMIN-001](PRD.md#prd-admin-001)

Account administrator · Authorized independent actor and eligible target. Locate the user, confirm identity and reason, recheck under lock and retire the account. Invalidate prior access and retain the audit trail. Route seller accounts to reviewed offboarding.

- Browser · `/admin/users` · `/admin/super`
- `DELETE /api/auth/admin/users/{user_id}/delete/`
- **Exception** · Self-action, protected identity or seller history.

### FLOW-ROLE

**Govern delegated authority** · [PRD-ROLE-001](PRD.md#prd-role-001)

Super administrator · Verified privileged session. Inspect the catalog, change permitted grants and verify the resulting effective rights. Re-evaluate privileged session requirements on the next protected request. Inspect admin history for the change.

- Browser · `/admin/super`
- `GET /api/rbac/console/users/` · `POST /api/rbac/console/roles/{id}/permissions/` · `GET /api/rbac/my-permissions/`
- **Exception** · Ineligible assignment or prohibited escalation.

### FLOW-ADMINLOG

**Review administrative actions** · [PRD-ADMINLOG-001](PRD.md#prd-adminlog-001)

Super administrator · Authenticated superuser with MFA. Choose the actor or target and read matching audit entries. Check the recorded action before investigating the affected object. Reading this record does not reverse or repeat the action.

- API entry
- `GET /api/rbac/admin-logs/` · `GET /api/rbac/admin-logs/{id}/`
- **Exception** · Missing superuser authority or malformed filter.

### FLOW-WARE

**Manage warehouse access** · [PRD-WARE-001](PRD.md#prd-ware-001)

Inventory manager · Inventory authority. Record the warehouse and review current memberships. Apply transfer permissions separately. Restrict subsequent operational choices to permitted locations.

- Browser · `/admin/inventory` · `/warehouse/transfers`
- `POST /api/inventory/warehouses/` · `GET /api/inventory/warehouses/my-assignments/`
- **Exception** · Unauthorized write or inactive location.

### FLOW-STAFFORDER

**Start order preparation** · [PRD-STAFFORDER-001](PRD.md#prd-stafforder-001)

Order administrator · Paid order and management grant. Re-read the locked order and apply the allowed transition. Persist history and customer notification together. A stale change must not reverse progress.

- Browser · `/admin/orders`
- `POST /api/orders/orders/{id}/update-status/`
- **Exception** · Stale, cancelled or unpaid order.

### FLOW-INSPECT

**Review and receive a return** · [PRD-INSPECT-001](PRD.md#prd-inspect-001)

Returns operator · Submitted claim and management grant. Inspect requested lines and record approved or rejected items. Move approved or waiting_for_item to item_received on receipt. Preserve history. A receipt by itself neither restocks nor pays.

- Browser · `/admin/returns` · `/admin/returns/[id]`
- `POST /api/returns/requests/{id}/approve/` · `POST /api/returns/requests/{id}/reject/` · `POST /api/returns/requests/{id}/mark-received/`
- **Exception** · Over-approval or invalid stage.

### FLOW-RESTOCK

**Restore sellable units** · [PRD-RESTOCK-001](PRD.md#prd-restock-001)

Returns inventory operator · Recorded physical receipt and restoration grant. Check the received item and prior restorations under lock. Increase stock and append movement and restoration evidence atomically. No automatic financial reversal follows.

- Browser · `/admin/returns/[id]`
- `POST /api/returns/requests/{id}/items/{item_pk}/restock/`
- **Exception** · Inactive location, excess quantity or conflicting replay.

### FLOW-REFUND

**Close a monetary return** · [PRD-REFUND-001](PRD.md#prd-refund-001)

Returns operator · Received eligible case and validated financial evidence. Compare eligible confirmations with the approval. Record refunded status and history only when evidence is sufficient. A completed matching replay has no new monetary effect. Keep unresolved cases open.

- Browser · `/admin/returns/[id]`
- `POST /api/returns/requests/{id}/mark-refunded/`
- **Exception** · Missing, invalid or insufficient evidence.

### FLOW-MODREVIEW

**Moderate customer feedback** · [PRD-MODREVIEW-001](PRD.md#prd-modreview-001)

Review moderator · Review moderation authority. Review the submitted text. Record status and reviewer details. Recompute the public rating from eligible reviews. An author edit remains subject to moderation rules.

- API entry
- `POST /api/reviews/product-reviews/{id}/approve/` · `POST /api/reviews/product-reviews/{id}/reject/` · `POST /api/reviews/product-reviews/{id}/hide/`
- **Exception** · Insufficient authority or invalid decision.

### FLOW-AGENT

**Resolve a ticket** · [PRD-AGENT-001](PRD.md#prd-agent-001)

Support agent · Appropriate access to the case. Review related records, assign an agent and distinguish an internal note from a customer reply. Record the outcome and ticket audit. An eligible reopen resumes the conversation. Respect notification preferences.

- Browser · `/support` · `/support/tickets/[id]`
- `POST /api/support/tickets/{id}/assign/` · `POST /api/support/tickets/{id}/reply/` · `POST /api/support/tickets/{id}/resolve/`
- **Exception** · Missing action permission or invalid transition.

### FLOW-CMS

**Publish localized content** · [PRD-CMS-001](PRD.md#prd-cms-001)

Editor and publisher · Draft access and relevant write grant. Save copy and translations, check destination and choose publication timing. Publish with separate authority. Readers get eligible localized content. Archive or expiry removes visibility. Public CMS requests omit admin credentials.

- Browser · `/admin/content` · `/pages/[slug]` · `/faq`
- `POST /api/content/pages/` · `POST /api/content/pages/{slug}/publish/` · `GET /api/content/homepage/` · `GET /api/content/pages/{slug}/`
- **Exception** · Unauthorized publishing or inactive content window.

### FLOW-CASH

**Interpret platform cash flow** · [PRD-CASH-001](PRD.md#prd-cash-001)

Analytics reader · Platform analytics authority. Select a period. Aggregate captured payments and eligible refunds by their own event times. Read contract version 2 diagnostics and the invalid reasons before comparing charts. A GET posts no money.

- Browser · `/admin/analytics` · `/admin/financial`
- `GET /api/analytics/dashboard/` · `GET /api/analytics/timeseries/` · `GET /api/analytics/financial/`
- **Exception** · Invalid period or missing grant.

### FLOW-EXPORT

**Export an authorized report** · [PRD-EXPORT-001](PRD.md#prd-export-001)

Report exporter · Live export grant or report management for generated files. Use export_analytics for live output and manage_analytics_reports for private generated files. Check period, cash grain and currency before sharing. A download leaves source rows unchanged. Treat a financial discrepancy as a reconciliation case.

- Browser · `/admin/analytics`
- `GET /api/analytics/export/` · `GET /api/analytics/generated-reports/{id}/download/`
- **Exception** · Forbidden export or unknown report.

### FLOW-SCHEDULE

**Schedule a report** · [PRD-SCHEDULE-001](PRD.md#prd-schedule-001)

Report manager · Schedule or execution authority for the action. Choose period and cadence. Persist the schedule or request immediate generation. Dispatch after commit and inspect pending, completed or failed reports. Retrieve the private artifact only after successful delivery.

- Browser · `/admin/analytics`
- `POST /api/analytics/report-schedules/` · `POST /api/analytics/report-schedules/{id}/run-now/` · `GET /api/analytics/generated-reports/`
- **Exception** · Invalid schedule or insufficient grant.

### FLOW-RECON

**Reconcile financial obligations** · [PRD-RECON-001](PRD.md#prd-recon-001)

Finance reviewer · Platform analytics access. Inspect currency-scoped balances and sample findings. Require separate export authority. Trace mismatches to allocations and events, then investigate without changing historical records.

- Browser · `/admin/finance` · `/admin/monitoring`
- `GET /api/settlements/admin/balances/` · `GET /api/settlements/admin/reconciliation/` · `GET /api/settlements/admin/reconciliation/export/`
- **Exception** · Missing evidence or export grant.

### FLOW-AUDIT

**Manage financial checks** · [PRD-AUDIT-001](PRD.md#prd-audit-001)

Financial audit operator · Authorized run request or installed schedule. Queue a run, claim it in the worker and record a summary and alert lifecycle. Inspect stale or failed runs before recovery. A sampled finding does not quantify the full population.

- Browser · `/admin/monitoring`
- `POST /api/settlements/admin/monitoring/run-now/` · `GET /api/settlements/admin/monitoring/runs/` · `GET /api/settlements/admin/monitoring/alerts/`
- **Exception** · Duplicate active claim, worker failure or missing grant.

### FLOW-INCIDENT

**Investigate an incident** · [PRD-INCIDENT-001](PRD.md#prd-incident-001)

Operations analyst · Monitoring read or incident action grant. Correlate requests and errors, open a case and record events until resolution. Optional AI diagnosis requires an enabled provider, permission, consent and filtered input. A diagnosis cannot execute a recovery operation.

- Browser · `/admin/observability` · `/admin/observability/workflows`
- `GET /api/observability/alerts/` · `POST /api/observability/incidents/` · `POST /api/observability/incidents/{id}/transition/`
- **Exception** · Missing action authority or diagnosis consent.

### FLOW-OPS

**Authorize a controlled operation** · [PRD-OPS-001](PRD.md#prd-ops-001)

Requester and independent approver · Allowed target and current grants. Record the request and decision. The host bridge rechecks both actors at claim. A configured host runner checks its allowlist and reports the result. Inspect ambiguous execution before retry.

- Browser · `/admin/observability/workflows`
- `POST /api/observability/operations/` · `POST /api/observability/operations/{id}/approve/`
- **Exception** · Self-approval, expiry or revoked authority.

## System events and cross-cutting journeys

### FLOW-ALLOC

**Allocate seller consideration** · [PRD-ALLOC-001](PRD.md#prd-alloc-001)

Checkout service · Enabled ledger and reconciled order totals. Distribute the order discount, shipping and tax. Calculate commission on discounted merchandise using the stored seller rate. Store each allocation within checkout. A snapshot alone creates no seller credit until capture.

- Internal service
- `POST /api/orders/orders/checkout/`
- **Exception** · Missing commission profile, invalid rate or inconsistent totals.

### FLOW-CAPTURE

**Accept a capture confirmation** · [PRD-CAPTURE-001](PRD.md#prd-capture-001)

Trusted adapter · Enabled bridge and externally verified event. Verify the signed message and lock the order before payment. Reuse the capture transition, commit stock, history and applicable ledger postings together. A failed validation leaves the external fact for investigation.

- External adapter
- `POST /api/settlements/integrations/capture-confirmed/`
- **Exception** · Bad signature, mismatched facts or conflicting reference.

### FLOW-REVERSAL

**Record a confirmed refund** · [PRD-REVERSAL-001](PRD.md#prd-reversal-001)

Trusted adapter · Enabled bridge, eligible return and allocations. Lock affected rows and verify linkage and limits. Write confirmation, allocation reversals and ledger effects. An accepted write can still fail read-time history validation. Preserve the evidence and surface the discrepancy.

- External adapter
- `POST /api/settlements/integrations/refund-confirmed/`
- **Exception** · Reference conflict, wrong currency or exceeded component.

### FLOW-PAYOUT

**Record an external payout** · [PRD-PAYOUT-001](PRD.md#prd-payout-001)

Trusted adapter · Enabled bridge and confirmed external fact. Verify the signed confirmation against seller eligibility. Persist ConfirmedPayout and the ledger debit. Route any external mismatch to reconciliation. There is no bank transfer operation here.

- External adapter
- `POST /api/settlements/integrations/payout-confirmed/`
- **Exception** · Invalid confirmation, conflict or insufficient eligibility.

### FLOW-EXPIRY

**Expire reservations** · [PRD-EXPIRY-001](PRD.md#prd-expiry-001)

Scheduled worker · Unpaid pending order past its deadline. Beat dispatches expiry. Recheck locked order state and cancel eligible pending work. Release stock without a sale and preserve history. A later pass may inspect remaining candidates.

- Background processing
- **Exception** · Captured or already cancelled order.

### FLOW-MEDIA

**Optimize public images** · [PRD-MEDIA-001](PRD.md#prd-media-001)

Uploader and media worker · Eligible public model field and processing enabled. Store the permitted source. Register work for the current field, decode, orient and resize eligible stills. Publish smaller WebP variants only after rechecking ownership of the source. Keep originals available on failure. Discovery revisits missing work.

- Browser · `/seller/products/new` · `/admin/content`
- `POST /api/products/product-images/`
- **Exception** · Format mismatch, stale source or invalid dimensions.

### FLOW-REPORT

**Deliver scheduled reports** · [PRD-REPORT-001](PRD.md#prd-report-001)

Report worker · Due schedule or recoverable run. The minute dispatcher picks due or stale work. Use the creation instant to resolve the period. Claim under lock, write the artifact and verify claim ownership before completion. Retry eligible transient failures and expose exhausted failures.

- Background processing
- **Exception** · Existing live claim, invalid period or storage failure.

### FLOW-DELIVERY

**Deliver an inbox event** · [PRD-DELIVERY-001](PRD.md#prd-delivery-001)

Domain service · Recipient and event context. Resolve recipient language and preference. Save an allowed in-app message with template context. Delivery can be synchronous within the business transaction. No SMS or push provider is inferred from preference flags.

- Internal service
- **Exception** · Muted type or channel.

### FLOW-RUNTIME

**Recover scheduled work** · [PRD-RUNTIME-001](PRD.md#prd-runtime-001)

Platform operator · Initialized deployment. Initialize under the deployment lock. Start one Beat, inspect expected entries and compare actual run freshness. Recover by the domain runbook using the original business identity before replaying work.

- Background processing
- **Exception** · Missing job, duplicate dispatcher or unresolved prior effect.

### FLOW-LANG

**Change language** · [PRD-LANG-001](PRD.md#prd-lang-001)

Visitor or account holder · Supported locale. Select a locale, retain the query and send the page language to the API. Save an applicable preference. Published translations take precedence where available. Fall back according to the content and message rules.

- Browser · `/` · `/profile`
- `GET /api/content/homepage/`
- **Exception** · Invalid preference or missing translation.

### FLOW-THEME

**Choose appearance** · [PRD-THEME-001](PRD.md#prd-theme-001)

Visitor or account holder · Browser supports the interface. Read the preference before React hydration. Apply the effective palette and synchronize changes between tabs. Fall back to the system preference when needed. No account or ledger write is involved.

- Browser · `/` · `/profile`
- **Exception** · Missing or invalid saved preference.
