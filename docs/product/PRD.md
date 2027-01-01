# Mallbyte product requirements

**Product baseline** · [main at 4cd0cfdc](https://github.com/sinamoghtaderfar/mallbyte/tree/4cd0cfdc0ad24e6bad92b383d18b398289ff1a13) · 24 December 2026

Mallbyte is a multi-seller marketplace engineering laboratory. A buyer places one order across stores. Sellers prepare their share, staff coordinate delivery and returns, and finance can follow the recorded consideration from checkout to reversal or payout. The product goal is to preserve that chain when people, permissions, inventory or payment state change.

Start with [journeys](APP_FLOW.md) for screens and state changes, the [design brief](DESIGN_BRIEF.md) for interaction rules, the [technical requirements](../architecture/TRD.md) for system guarantees and the [traceability matrix](../engineering/TRACEABILITY.md) for owners and verification.

## Objectives and boundaries

- Help a visitor discover eligible products in a supported language and complete a purchase at the server's price. Resolve a competing sale or expired reservation without silently substituting stock.
- Let a store run its own business through approval, fulfilment and exit. Protect the other stores on a shared order. Treat disputed attribution as a reconciliation problem.
- Give buyers a traceable route from delivery to a return, support case and recorded resolution. Keep private evidence out of public media.
- Let operators distinguish sales activity, captured cash, refunds and amounts owed. Require independent decisions for sensitive operations and preserve the evidence behind them.

The intended commercial product would need an authorized provider, settlement agreements, shipping and tax rules, measured capacity and recovery evidence. These remain launch decisions. This baseline supports guarded simulations and ingestion of externally verified facts. It makes no claim of commercial operation, regulatory certification or transfer of funds. Banking, carrier booking, general accounting, automated tax filing and a live analytical warehouse are outside this release.

## Reading status

**IMPLEMENTED** means present in the baseline, including features conditional on configuration or grants. **PENDING PR** identifies an open proposal. **PLANNED** covers documented future work without a delivery commitment. **UNDECIDED** requires a decision by the owner. Acceptance criteria describe observable checks. A linked test is evidence for its stated scope only.

### Pending changes

Checked on 1 January 2027. The pull requests are drafts, and none of them is part of this baseline. The [register](../PR_INTEGRATION_REGISTER.md) lists every one with its commit, review and order. The [project status](../PROJECT_STATUS.md) compares both states by area.

| Status | Proposals | What must remain explicit on this baseline |
| --- | --- | --- |
| PENDING PR | [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36) and [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) · Historical seller ownership and financial security | Some historical attribution still depends on current product ownership. Do not promise universal seller snapshots or the proposed privacy guarantees. |
| PENDING PR | [#37](https://github.com/sinamoghtaderfar/mallbyte/pull/37), [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40), [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) and [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98) · Dependency security | The backend pin remains at sqlparse 0.6.0, and npm packages with published advisories remain installed. The dependency gate here audits Python only. |
| PENDING PR | [#38](https://github.com/sinamoghtaderfar/mallbyte/pull/38) · Upload hardening | Stronger JPEG complexity, metadata and bounded re-encoding controls cannot be assumed on main. |
| PENDING PR, off by default | [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65) and [#71](https://github.com/sinamoghtaderfar/mallbyte/pull/71) · Upload limits. [#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64) and [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77) · Retention of the task log | Nothing limits uploads per account and no job deletes old task rows. A merge does not change that. Switching either on needs the owner's approval. |
| PENDING PR | [#44](https://github.com/sinamoghtaderfar/mallbyte/pull/44) to [#62](https://github.com/sinamoghtaderfar/mallbyte/pull/62), [#66](https://github.com/sinamoghtaderfar/mallbyte/pull/66) to [#70](https://github.com/sinamoghtaderfar/mallbyte/pull/70), [#72](https://github.com/sinamoghtaderfar/mallbyte/pull/72) to [#74](https://github.com/sinamoghtaderfar/mallbyte/pull/74), [#76](https://github.com/sinamoghtaderfar/mallbyte/pull/76), [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78) to [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) · Performance and its corrections | Report deadlines, stored search text, paged staff lists and own limits for session renewal exist only there. The [performance status](../performance/STATUS.md) names the targets that were missed. |
| PENDING PR | [#39](https://github.com/sinamoghtaderfar/mallbyte/pull/39) · Appearance reliability. [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) to [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100) · Storefront, accounts and workspaces | Baseline theme choices exist. Recovery after errors, keyboard access to wide tables and stable loading require verification after integration. |
| PENDING PR | [#41](https://github.com/sinamoghtaderfar/mallbyte/pull/41) · Engineering skills. [#42](https://github.com/sinamoghtaderfar/mallbyte/pull/42) · This document set. [#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43), [#63](https://github.com/sinamoghtaderfar/mallbyte/pull/63), [#75](https://github.com/sinamoghtaderfar/mallbyte/pull/75), [#85](https://github.com/sinamoghtaderfar/mallbyte/pull/85), [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87), [#97](https://github.com/sinamoghtaderfar/mallbyte/pull/97) and [#101](https://github.com/sinamoghtaderfar/mallbyte/pull/101) · Reports and reviews | Use the instructions present in the checked-out revision. |
| PENDING PR | [#86](https://github.com/sinamoghtaderfar/mallbyte/pull/86) · Time limit of the backend job | The job stops after 20 minutes here. |

## People and authority

These are responsibilities. One person may have several grants. Check the [live RBAC rules](../../backend/apps/rbac/utils.py), [commerce permissions](../../backend/apps/rbac/commerce.py), [account permissions](../../backend/apps/accounts/permissions.py) and the target view. Staff status alone is insufficient. A superuser override in a permission helper leaves workflow-specific restrictions in force.

| Actor and goal | Authority and boundary |
| --- | --- |
| Visitor and customer | Public listings and published content, then authenticated access to personal addresses, purchases, reviews, claims and tickets. |
| Seller and seller reviewer | Approval and seller identity gate store work. Reviewers use `view_sellers`, `approve_seller` or `reject_seller` as applicable. Store ownership does not confer moderation authority. |
| Product and review moderators | The product path recognizes the active `product_admin` role. Category actions also support `manage_categories`. [Review moderation](../../backend/apps/reviews/permissions.py) checks `moderate_reviews` or the Django change permission. |
| Warehouse and inventory staff | `view_inventory` and `manage_inventory` serve different tasks. Transfer actions have distinct create, approve, ship and receive grants and location checks. |
| Order, shipment and return operators | `view_all_orders`, `manage_orders`, `manage_shipments`, `manage_returns` and `restock_returns` apply to separate actions. Receipt and restock are independent decisions. |
| Support agent | `view_all_support_tickets`, `reply_support_tickets` and `resolve_support_tickets` cover different needs. Check internal note visibility and creation separately. |
| Content manager | `view_content_drafts`, `manage_content` and `publish_content` separate editorial work from release. |
| Analytics user | [Analytics grants](../../backend/apps/analytics/permissions.py) distinguish `view_platform_analytics`, `export_analytics`, `manage_analytics_reports` and `manage_analytics_schedules`. Seller analytics additionally requires an approved seller identity with `view_seller_analytics`. |
| Financial administrator | Platform analytics permits reconciliation reads. Exports and audit execution need their own checks. `clear_seller_finances` authorizes exit review. None of these initiates a bank transfer. |
| Platform administrator | Delegated powers such as `delete_user`, `manage_seller_exit` or `manage_observability_incidents` apply only in the relevant domain. |
| Super administrator | Privileged MFA, protected targets and separation of duties still apply to console and final closure decisions. |
| Workers, host runner and integration adapters | Act on scheduled, claimed or authenticated input. No interactive customer authority is inferred from possession of a job or reference. |

## Commercial policies

| Decision | IMPLEMENTED boundary | UNDECIDED for commercial use |
| --- | --- | --- |
| Returns | Delivered goods, quantities and remaining consideration constrain claims. | Deadline, exceptions and dispute escalation timetable. |
| Cancellation | The buyer can cancel a pending unpaid order. Capture changes the available path. | Paid cancellation, compensation and any right to intercept dispatch. |
| Shipping and tax refunds | [Refund rules](../../backend/docs/REFUND_CONSISTENCY.md) default to merchandise. Explicit components need supporting evidence. | Who bears freight and tax per return reason and jurisdiction. |
| Delivery | [Server charge](../../backend/apps/orders/checkout_policy.py) defaults to zero. Staff record tracking and delivery. | Zones, tariffs, carrier contracts, pickup and delivery guarantees. |
| Payments | Mock capture is guarded. The signed bridge records verified external outcomes. | Provider, verification, chargebacks and recovery of late captures. |
| Currency and tax | Amounts retain their currency. Order fields can represent tax. | Conversion source and rounding, applicable rates, invoicing and remittance. |
| Commission and payout | Optional allocations apply stored rates. Delivery, holds and unresolved claims affect eligibility. | Commercial rates, reserve policy, settlement calendar, payout authority and dispute liability. |
| Retention | Account closure preserves necessary history. | Jurisdiction-specific deletion, retention and evidence schedules. |

**PLANNED** work is listed in the [roadmap](../ROADMAP.md): the financial corrections that follow [#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36), the first release and a separately gated [BI specification](../../business-intelligence/docs/product/PRD.md). The [engineering assessment](../architecture/ARCHITECTURE_ROADMAP.md#next-assessment) was carried out in December 2026 ([#43](https://github.com/sinamoghtaderfar/mallbyte/pull/43)). None of this supplies an operating commitment.

## Functional requirements

Identifiers survive changes of title or section. Each link leads to the corresponding workflow and its API or service boundary. Use the same identifier in the [verification matrix](../engineering/TRACEABILITY.md).

### Identity and account access

#### PRD-AUTH-001

**Register an account** · IMPLEMENTED · [FLOW-AUTH](APP_FLOW.md#flow-auth)

- **Actor** · Visitor · **Requires** · New identity.
- **Rule** · Request registration and prove email possession.
- **Failure or limit** · Invalid or conflicting identity.
- **Accept when** · Registration returns a verification requirement without issuing a session.

#### PRD-OTP-001

**Sign in by email** · IMPLEMENTED · [FLOW-OTP](APP_FLOW.md#flow-otp)

- **Actor** · Account holder · **Requires** · Deliverable address.
- **Rule** · Request and redeem a short-lived code once.
- **Failure or limit** · Expired, used or incorrect code.
- **Accept when** · A replay cannot obtain another login from that code.

#### PRD-LOGIN-001

**Sign in with a password** · IMPLEMENTED · [FLOW-LOGIN](APP_FLOW.md#flow-login)

- **Actor** · Ordinary account holder · **Requires** · Active verified identity with a usable password.
- **Rule** · Exchange verified credentials for a session.
- **Failure or limit** · Incorrect credentials, unverified identity or privileged account.
- **Accept when** · A privileged user cannot skip the OTP and MFA path with a password.

#### PRD-MFA-001

**Complete privileged login** · IMPLEMENTED · [FLOW-MFA](APP_FLOW.md#flow-mfa)

- **Actor** · Privileged operator · **Requires** · Valid primary proof.
- **Rule** · Enrol with approval when required, then complete MFA.
- **Failure or limit** · Expired challenge or revoked authority.
- **Accept when** · Primary proof alone cannot open a privileged session.

#### PRD-SESSION-001

**Maintain a session** · IMPLEMENTED · [FLOW-SESSION](APP_FLOW.md#flow-session)

- **Actor** · Signed-in user · **Requires** · Valid account and refresh context.
- **Rule** · Restore or terminate the session.
- **Failure or limit** · Revoked version or invalid refresh.
- **Accept when** · A terminal refresh failure removes protected UI state.

#### PRD-VERIFY-001

**Verify contact email** · IMPLEMENTED · [FLOW-VERIFY](APP_FLOW.md#flow-verify)

- **Actor** · Account holder · **Requires** · Authenticated and current email.
- **Rule** · Request and confirm a scoped verification link.
- **Failure or limit** · Invalidated, expired or mismatched proof.
- **Accept when** · A stale link cannot verify a replacement address.

#### PRD-RESET-001

**Recover credentials** · IMPLEMENTED · [FLOW-RESET](APP_FLOW.md#flow-reset)

- **Actor** · Account holder · **Requires** · Access to the registered address.
- **Rule** · Request password recovery and prove control before changing credentials.
- **Failure or limit** · Invalid or expired proof.
- **Accept when** · An invalid code cannot set a password.

#### PRD-PROFILE-001

**Maintain account details** · IMPLEMENTED · [FLOW-PROFILE](APP_FLOW.md#flow-profile)

- **Actor** · Account holder · **Requires** · Authenticated.
- **Rule** · Edit own profile and manage password.
- **Failure or limit** · Invalid fields or incorrect proof.
- **Accept when** · A profile write targets only the current account.

#### PRD-ADDRESS-001

**Manage delivery addresses** · IMPLEMENTED · [FLOW-ADDRESS](APP_FLOW.md#flow-address)

- **Actor** · Buyer · **Requires** · Own address book.
- **Rule** · Create addresses and select a default.
- **Failure or limit** · Unknown or foreign address.
- **Accept when** · At most one default survives for the user.

#### PRD-CLOSE-001

**Close an account** · IMPLEMENTED · [FLOW-CLOSE](APP_FLOW.md#flow-close)

- **Actor** · Account holder · **Requires** · Authenticated and eligible for closure.
- **Rule** · Request retirement under lifecycle rules.
- **Failure or limit** · Seller history or privileged authority.
- **Accept when** · Retirement blocks future access while retaining required history.

### Customer shopping and after-sales

#### PRD-BROWSE-001

**Find products** · IMPLEMENTED · [FLOW-BROWSE](APP_FLOW.md#flow-browse)

- **Actor** · Visitor · **Requires** · Public catalog.
- **Rule** · Search, filter by category and sort eligible products.
- **Failure or limit** · Invalid filters or no visible matches.
- **Accept when** · A hidden listing never enters a public result because it matches a search.

#### PRD-DETAIL-001

**Inspect a listing** · IMPLEMENTED · [FLOW-DETAIL](APP_FLOW.md#flow-detail)

- **Actor** · Visitor · **Requires** · Visible product.
- **Rule** · Show current details, imagery and saleability.
- **Failure or limit** · Missing or hidden product.
- **Accept when** · An unavailable product cannot be purchased from its detail view.

#### PRD-SAVED-001

**Revisit items** · IMPLEMENTED · [FLOW-SAVED](APP_FLOW.md#flow-saved)

- **Actor** · Customer · **Requires** · Signed in.
- **Rule** · Save a listing or return to browsing history.
- **Failure or limit** · Unauthenticated or unavailable item.
- **Accept when** · Users cannot browse another account's saved collection.

#### PRD-CART-001

**Maintain a basket** · IMPLEMENTED · [FLOW-CART](APP_FLOW.md#flow-cart)

- **Actor** · Buyer · **Requires** · Eligible listing.
- **Rule** · Add or change lines and inspect the subtotal.
- **Failure or limit** · Invalid quantity or foreign line.
- **Accept when** · A rejected change leaves other baskets untouched.

#### PRD-PROMO-001

**Apply a promotion** · IMPLEMENTED · [FLOW-PROMO](APP_FLOW.md#flow-promo)

- **Actor** · Buyer · **Requires** · Candidate code and cart.
- **Rule** · Check scope, validity and redemption limits.
- **Failure or limit** · Expired, exhausted or inapplicable promotion.
- **Accept when** · The order reflects only a discount still valid at commit.

#### PRD-ORDER-001

**Place an order** · IMPLEMENTED · [FLOW-ORDER](APP_FLOW.md#flow-order)

- **Actor** · Buyer · **Requires** · Nonempty eligible cart and delivery details.
- **Rule** · Reprice locked lines, reserve stock and persist the order.
- **Failure or limit** · Unavailable seller, insufficient stock or conflicting retry key.
- **Accept when** · A matching keyed replay returns the same order after cart clearance.

#### PRD-CANCEL-001

**Cancel an unpaid order** · IMPLEMENTED · [FLOW-CANCEL](APP_FLOW.md#flow-cancel)

- **Actor** · Buyer · **Requires** · Own pending order.
- **Rule** · Cancel before capture and release held stock.
- **Failure or limit** · Payment won the race or state is terminal.
- **Accept when** · Available stock recovers once without a sale movement.

#### PRD-PAY-001

**Pay or retry** · IMPLEMENTED · [FLOW-PAY](APP_FLOW.md#flow-pay)

- **Actor** · Buyer · **Requires** · Payable own order and live reservation.
- **Rule** · Create an attempt and inspect success or failure.
- **Failure or limit** · Wrong amount, expired order or disabled mock action.
- **Accept when** · One successful capture consumes stock once and records a customer event.

#### PRD-HISTORY-001

**Track a purchase** · IMPLEMENTED · [FLOW-HISTORY](APP_FLOW.md#flow-history)

- **Actor** · Buyer · **Requires** · Own order.
- **Rule** · Read order and shipment progress.
- **Failure or limit** · Other buyer's record.
- **Accept when** · Partial dispatch does not imply full delivery.

#### PRD-RETURN-001

**Request a return** · IMPLEMENTED · [FLOW-RETURN](APP_FLOW.md#flow-return)

- **Actor** · Buyer · **Requires** · Paid eligible delivered lines.
- **Rule** · Submit items, reason and requested resolution.
- **Failure or limit** · Foreign line, duplicate committed units or excessive amount.
- **Accept when** · A valid submission creates a case with attributable line quantities.

#### PRD-EVIDENCE-001

**Supply return evidence** · IMPLEMENTED · [FLOW-EVIDENCE](APP_FLOW.md#flow-evidence)

- **Actor** · Claim owner · **Requires** · Own open case.
- **Rule** · Attach evidence or submit tracking for an approved case.
- **Failure or limit** · Foreign item, forbidden file or invalid stage.
- **Accept when** · Only permitted readers can retrieve the stored attachment.

#### PRD-TRACK-001

**Track a refund** · IMPLEMENTED · [FLOW-TRACK](APP_FLOW.md#flow-track)

- **Actor** · Buyer · **Requires** · Own claim.
- **Rule** · Distinguish approval, receipt and recorded refund.
- **Failure or limit** · Insufficient confirmation for completion.
- **Accept when** · Approving a return alone cannot mark it refunded.

#### PRD-REVIEW-001

**Review a purchase** · IMPLEMENTED · [FLOW-REVIEW](APP_FLOW.md#flow-review)

- **Actor** · Customer · **Requires** · Eligible product and author.
- **Rule** · Submit feedback or vote on a review.
- **Failure or limit** · Invalid rating or disallowed review change.
- **Accept when** · Public readers see only permitted review content.

#### PRD-HELP-001

**Open a support case** · IMPLEMENTED · [FLOW-HELP](APP_FLOW.md#flow-help)

- **Actor** · Customer · **Requires** · Signed-in customer and permitted related records.
- **Rule** · Open a ticket, reply and attach private evidence.
- **Failure or limit** · Foreign ticket, unrelated record or forbidden attachment.
- **Accept when** · Customer conversation excludes internal notes.

#### PRD-INBOX-001

**Manage notifications** · IMPLEMENTED · [FLOW-INBOX](APP_FLOW.md#flow-inbox)

- **Actor** · Account holder · **Requires** · Authenticated recipient.
- **Rule** · Read, mark and filter inbox items and update preferences.
- **Failure or limit** · Foreign ID or invalid preference.
- **Accept when** · Bulk operations remain within one inbox.

### Seller and supply operations

#### PRD-APPLY-001

**Apply for a store** · IMPLEMENTED · [FLOW-APPLY](APP_FLOW.md#flow-apply)

- **Actor** · Account holder · **Requires** · Eligible account and store details.
- **Rule** · Submit a seller application and track the decision.
- **Failure or limit** · Duplicate or ineligible application.
- **Accept when** · Pending applications cannot use approved seller operations.

#### PRD-APPROVE-001

**Review a seller** · IMPLEMENTED · [FLOW-APPROVE](APP_FLOW.md#flow-approve)

- **Actor** · Seller reviewer · **Requires** · Pending seller and decision authority.
- **Rule** · Verify the application or record a rejection.
- **Failure or limit** · Missing approval or rejection authority.
- **Accept when** · Only a successful decision confers the corresponding seller status.

#### PRD-STORE-001

**Manage a storefront** · IMPLEMENTED · [FLOW-STORE](APP_FLOW.md#flow-store)

- **Actor** · Verified seller · **Requires** · Own approved store.
- **Rule** · Maintain public details and localized copy.
- **Failure or limit** · Ineligible owner or invalid content.
- **Accept when** · A seller update cannot edit another store.

#### PRD-LIST-001

**Submit a listing** · IMPLEMENTED · [FLOW-LIST](APP_FLOW.md#flow-list)

- **Actor** · Seller · **Requires** · Store permitted to sell.
- **Rule** · Create a product with images and maintain owned variants.
- **Failure or limit** · Foreign object or protected moderation fields.
- **Accept when** · Seller input cannot confer publication approval.

#### PRD-MOD-001

**Moderate products** · IMPLEMENTED · [FLOW-MOD](APP_FLOW.md#flow-mod)

- **Actor** · Product moderator · **Requires** · Authorized review of a submitted listing.
- **Rule** · Approve or reject publication.
- **Failure or limit** · Seller self-elevation or insufficient role.
- **Accept when** · Only an eligible approved listing becomes publicly discoverable.

#### PRD-TAXON-001

**Organize the catalog** · IMPLEMENTED · [FLOW-TAXON](APP_FLOW.md#flow-taxon)

- **Actor** · Catalog manager · **Requires** · Product administrator or specific category grant where allowed.
- **Rule** · Maintain category hierarchy, brands and filterable attributes.
- **Failure or limit** · Unprivileged write or invalid relation.
- **Accept when** · Category changes preserve valid references and discovery filters.

#### PRD-STOCK-001

**Maintain saleable stock** · IMPLEMENTED · [FLOW-STOCK](APP_FLOW.md#flow-stock)

- **Actor** · Inventory operator · **Requires** · Inventory grant and eligible location.
- **Rule** · Record stock for a product and warehouse and inspect movements.
- **Failure or limit** · Insufficient authority or invalid quantity.
- **Accept when** · Committed stock changes respect reserved units.

#### PRD-TRANSFER-001

**Transfer inventory** · IMPLEMENTED · [FLOW-TRANSFER](APP_FLOW.md#flow-transfer)

- **Actor** · Warehouse operator · **Requires** · Two valid locations and action-specific grants.
- **Rule** · Request, approve, ship and receive goods.
- **Failure or limit** · Ineligible location, short stock or stale transition.
- **Accept when** · Receipt cannot add the same transfer twice.

#### PRD-FULFIL-001

**Prepare seller orders** · IMPLEMENTED · [FLOW-FULFIL](APP_FLOW.md#flow-fulfil)

- **Actor** · Seller · **Requires** · Permitted paid seller lines.
- **Rule** · Read the seller slice and advance preparation.
- **Failure or limit** · Foreign order or invalid status.
- **Accept when** · One seller cannot advance another seller's fulfilment row.

#### PRD-SHIP-001

**Dispatch and deliver** · IMPLEMENTED · [FLOW-SHIP](APP_FLOW.md#flow-ship)

- **Actor** · Shipment operator · **Requires** · Shipment management authority and eligible paid order.
- **Rule** · Choose a seller shipment, mark dispatch and record delivery.
- **Failure or limit** · Wrong seller, duplicate active shipment or terminal order.
- **Accept when** · The aggregate reaches delivered only when all required fulfilments qualify.

#### PRD-SELLRETURN-001

**Inspect seller returns** · IMPLEMENTED · [FLOW-SELLRETURN](APP_FLOW.md#flow-sellreturn)

- **Actor** · Seller · **Requires** · Case containing eligible store lines.
- **Rule** · Read the scoped claim and coordinate a dispute through support.
- **Failure or limit** · Unrelated claim.
- **Accept when** · The seller view cannot authorize approval or move money.

#### PRD-SALES-001

**Analyze seller merchandise** · IMPLEMENTED · [FLOW-SALES](APP_FLOW.md#flow-sales)

- **Actor** · Approved seller · **Requires** · Seller analytics grant.
- **Rule** · View own currencies, trend and product results.
- **Failure or limit** · Missing grant or inactive store.
- **Accept when** · Changing the period cannot substitute a different seller.

#### PRD-LEDGER-001

**Read a settlement statement** · IMPLEMENTED · [FLOW-LEDGER](APP_FLOW.md#flow-ledger)

- **Actor** · Approved seller · **Requires** · Seller analytics authority.
- **Rule** · Inspect entries and export the seller statement with per-currency balances.
- **Failure or limit** · Foreign scope or missing authority.
- **Accept when** · A statement can be reconciled to signed ledger entries.

#### PRD-HOLD-001

**Determine payout eligibility** · IMPLEMENTED · [FLOW-HOLD](APP_FLOW.md#flow-hold)

- **Actor** · Approved seller · **Requires** · Seller analytics access and a requested currency.
- **Rule** · Separate held credit from available credit.
- **Failure or limit** · Missing delivery evidence, hold period or pending return.
- **Accept when** · A debit reduces eligibility even when the related sale is held.

#### PRD-EXIT-001

**Close a store** · IMPLEMENTED · [FLOW-EXIT](APP_FLOW.md#flow-exit)

- **Actor** · Seller and independent reviewers · **Requires** · Eligible store or staff-initiated case.
- **Rule** · Restrict sales and resolve outstanding work before closure.
- **Failure or limit** · Open blockers, repeated reviewer or self-approval.
- **Accept when** · Finalization requires independent operational, financial and superuser decisions.

### Staff decisions and reporting

#### PRD-ADMIN-001

**Retire an account administratively** · IMPLEMENTED · [FLOW-ADMIN](APP_FLOW.md#flow-admin)

- **Actor** · Account administrator · **Requires** · Authorized independent actor and eligible target.
- **Rule** · Confirm the selected identity and record a reason.
- **Failure or limit** · Self-action, protected identity or seller history.
- **Accept when** · A refusal leaves the target active and preserves records.

#### PRD-ROLE-001

**Govern delegated authority** · IMPLEMENTED · [FLOW-ROLE](APP_FLOW.md#flow-role)

- **Actor** · Super administrator · **Requires** · Verified privileged session.
- **Rule** · Review users, roles and effective permissions.
- **Failure or limit** · Ineligible assignment or prohibited escalation.
- **Accept when** · Revoked authority cannot persist through a cached decision.

#### PRD-ADMINLOG-001

**Review administrative actions** · IMPLEMENTED · [FLOW-ADMINLOG](APP_FLOW.md#flow-adminlog)

- **Actor** · Super administrator · **Requires** · Authenticated superuser with MFA.
- **Rule** · Filter the administrative log by actor, target or action and inspect a record.
- **Failure or limit** · Missing superuser authority or malformed filter.
- **Accept when** · Valid filters narrow results and invalid identifiers are rejected.

#### PRD-WARE-001

**Manage warehouse access** · IMPLEMENTED · [FLOW-WARE](APP_FLOW.md#flow-ware)

- **Actor** · Inventory manager · **Requires** · Inventory authority.
- **Rule** · Maintain locations and inspect assignments.
- **Failure or limit** · Unauthorized write or inactive location.
- **Accept when** · An assignment cannot independently confer all transfer rights.

#### PRD-STAFFORDER-001

**Start order preparation** · IMPLEMENTED · [FLOW-STAFFORDER](APP_FLOW.md#flow-stafforder)

- **Actor** · Order administrator · **Requires** · Paid order and management grant.
- **Rule** · Move an eligible paid order into processing.
- **Failure or limit** · Stale, cancelled or unpaid order.
- **Accept when** · The status transition has one matching history entry.

#### PRD-INSPECT-001

**Review and receive a return** · IMPLEMENTED · [FLOW-INSPECT](APP_FLOW.md#flow-inspect)

- **Actor** · Returns operator · **Requires** · Submitted claim and management grant.
- **Rule** · Decide quantities and amounts, then confirm physical receipt.
- **Failure or limit** · Over-approval or invalid stage.
- **Accept when** · Rejection and receipt are distinct recorded outcomes.

#### PRD-RESTOCK-001

**Restore sellable units** · IMPLEMENTED · [FLOW-RESTOCK](APP_FLOW.md#flow-restock)

- **Actor** · Returns inventory operator · **Requires** · Recorded physical receipt and restoration grant.
- **Rule** · Confirm sellable quantity and destination.
- **Failure or limit** · Inactive location, excess quantity or conflicting replay.
- **Accept when** · A matching key cannot duplicate an inbound movement.

#### PRD-REFUND-001

**Close a monetary return** · IMPLEMENTED · [FLOW-REFUND](APP_FLOW.md#flow-refund)

- **Actor** · Returns operator · **Requires** · Received eligible case and validated financial evidence.
- **Rule** · Match the confirmed total to the approved amount.
- **Failure or limit** · Missing, invalid or insufficient evidence.
- **Accept when** · Changing return status alone cannot create a refund.

#### PRD-MODREVIEW-001

**Moderate customer feedback** · IMPLEMENTED · [FLOW-MODREVIEW](APP_FLOW.md#flow-modreview)

- **Actor** · Review moderator · **Requires** · Review moderation authority.
- **Rule** · Approve, reject or hide a review.
- **Failure or limit** · Insufficient authority or invalid decision.
- **Accept when** · Visible review statistics follow the publication decision.

#### PRD-AGENT-001

**Resolve a ticket** · IMPLEMENTED · [FLOW-AGENT](APP_FLOW.md#flow-agent)

- **Actor** · Support agent · **Requires** · Appropriate access to the case.
- **Rule** · Assign, reply and resolve under separate grants.
- **Failure or limit** · Missing action permission or invalid transition.
- **Accept when** · Customers cannot see private agent notes through message history.

#### PRD-CMS-001

**Publish localized content** · IMPLEMENTED · [FLOW-CMS](APP_FLOW.md#flow-cms)

- **Actor** · Editor and publisher · **Requires** · Draft access and relevant write grant.
- **Rule** · Manage pages, placements, FAQs and navigation.
- **Failure or limit** · Unauthorized publishing or inactive content window.
- **Accept when** · Unpublished pages stay out of public reads.

#### PRD-CASH-001

**Interpret platform cash flow** · IMPLEMENTED · [FLOW-CASH](APP_FLOW.md#flow-cash)

- **Actor** · Analytics reader · **Requires** · Platform analytics authority.
- **Rule** · Inspect captures, refund classes and net cash per currency.
- **Failure or limit** · Invalid period or missing grant.
- **Accept when** · Invalid refund evidence appears separately and cannot inflate net outflows.

#### PRD-EXPORT-001

**Export an authorized report** · IMPLEMENTED · [FLOW-EXPORT](APP_FLOW.md#flow-export)

- **Actor** · Report exporter · **Requires** · Live export grant or report management for generated files.
- **Rule** · Request a scoped CSV and retain its period.
- **Failure or limit** · Forbidden export or unknown report.
- **Accept when** · Rows use the documented cutoff and sensitive report downloads stay private.

#### PRD-SCHEDULE-001

**Schedule a report** · IMPLEMENTED · [FLOW-SCHEDULE](APP_FLOW.md#flow-schedule)

- **Actor** · Report manager · **Requires** · Schedule or execution authority for the action.
- **Rule** · Configure a recurring report or trigger an authorized run.
- **Failure or limit** · Invalid schedule or insufficient grant.
- **Accept when** · A job records a recoverable status before publication.

#### PRD-RECON-001

**Reconcile financial obligations** · IMPLEMENTED · [FLOW-RECON](APP_FLOW.md#flow-recon)

- **Actor** · Finance reviewer · **Requires** · Platform analytics access.
- **Rule** · Compare balances, control totals and unresolved findings.
- **Failure or limit** · Missing evidence or export grant.
- **Accept when** · A discrepancy stays visible without a balancing write.

#### PRD-AUDIT-001

**Manage financial checks** · IMPLEMENTED · [FLOW-AUDIT](APP_FLOW.md#flow-audit)

- **Actor** · Financial audit operator · **Requires** · Authorized run request or installed schedule.
- **Rule** · Run reconciliation and track open findings.
- **Failure or limit** · Duplicate active claim, worker failure or missing grant.
- **Accept when** · A failed attempt remains discoverable for controlled recovery.

#### PRD-INCIDENT-001

**Investigate an incident** · IMPLEMENTED · [FLOW-INCIDENT](APP_FLOW.md#flow-incident)

- **Actor** · Operations analyst · **Requires** · Monitoring read or incident action grant.
- **Rule** · Review logs and alerts, assign an incident and record resolution.
- **Failure or limit** · Missing action authority or diagnosis consent.
- **Accept when** · Recorded incident transitions preserve actor and context.

#### PRD-OPS-001

**Authorize a controlled operation** · IMPLEMENTED · [FLOW-OPS](APP_FLOW.md#flow-ops)

- **Actor** · Requester and independent approver · **Requires** · Allowed target and current grants.
- **Rule** · Request, independently approve and inspect execution.
- **Failure or limit** · Self-approval, expiry or revoked authority.
- **Accept when** · A worker cannot claim an unauthorized action.

### System events and cross-cutting journeys

#### PRD-ALLOC-001

**Allocate seller consideration** · IMPLEMENTED · [FLOW-ALLOC](APP_FLOW.md#flow-alloc)

- **Actor** · Checkout service · **Requires** · Enabled ledger and reconciled order totals.
- **Rule** · Snapshot seller, currency, rate and amounts per line.
- **Failure or limit** · Missing commission profile, invalid rate or inconsistent totals.
- **Accept when** · Allocated charges sum to the order total.

#### PRD-CAPTURE-001

**Accept a capture confirmation** · IMPLEMENTED · [FLOW-CAPTURE](APP_FLOW.md#flow-capture)

- **Actor** · Trusted adapter · **Requires** · Enabled bridge and externally verified event.
- **Rule** · Match provider, amount and live payment state.
- **Failure or limit** · Bad signature, mismatched facts or conflicting reference.
- **Accept when** · A replay cannot post a second sale.

#### PRD-REVERSAL-001

**Record a confirmed refund** · IMPLEMENTED · [FLOW-REVERSAL](APP_FLOW.md#flow-reversal)

- **Actor** · Trusted adapter · **Requires** · Enabled bridge, eligible return and allocations.
- **Rule** · Record confirmed amount and apportioned reversals.
- **Failure or limit** · Reference conflict, wrong currency or exceeded component.
- **Accept when** · A full verified reversal can update payment and order once without duplicating entries.

#### PRD-PAYOUT-001

**Record an external payout** · IMPLEMENTED · [FLOW-PAYOUT](APP_FLOW.md#flow-payout)

- **Actor** · Trusted adapter · **Requires** · Enabled bridge and confirmed external fact.
- **Rule** · Record eligible seller debit by currency and reference.
- **Failure or limit** · Invalid confirmation, conflict or insufficient eligibility.
- **Accept when** · Matching replay does not duplicate the debit.

#### PRD-EXPIRY-001

**Expire reservations** · IMPLEMENTED · [FLOW-EXPIRY](APP_FLOW.md#flow-expiry)

- **Actor** · Scheduled worker · **Requires** · Unpaid pending order past its deadline.
- **Rule** · Release holds for stale orders.
- **Failure or limit** · Captured or already cancelled order.
- **Accept when** · Repeated cleanup cannot release a reservation twice.

#### PRD-MEDIA-001

**Optimize public images** · IMPLEMENTED · [FLOW-MEDIA](APP_FLOW.md#flow-media)

- **Actor** · Uploader and media worker · **Requires** · Eligible public model field and processing enabled.
- **Rule** · Validate the source and build smaller responsive derivatives.
- **Failure or limit** · Format mismatch, stale source or invalid dimensions.
- **Accept when** · An obsolete job cannot replace the current image manifest.

#### PRD-REPORT-001

**Deliver scheduled reports** · IMPLEMENTED · [FLOW-REPORT](APP_FLOW.md#flow-report)

- **Actor** · Report worker · **Requires** · Due schedule or recoverable run.
- **Rule** · Claim a durable request and generate a private file.
- **Failure or limit** · Existing live claim, invalid period or storage failure.
- **Accept when** · A late worker cannot overwrite a newer completed run.

#### PRD-DELIVERY-001

**Deliver an inbox event** · IMPLEMENTED · [FLOW-DELIVERY](APP_FLOW.md#flow-delivery)

- **Actor** · Domain service · **Requires** · Recipient and event context.
- **Rule** · Respect preferences and localize the message.
- **Failure or limit** · Muted type or channel.
- **Accept when** · A muted event does not create an unwanted inbox entry.

#### PRD-RUNTIME-001

**Recover scheduled work** · IMPLEMENTED · [FLOW-RUNTIME](APP_FLOW.md#flow-runtime)

- **Actor** · Platform operator · **Requires** · Initialized deployment.
- **Rule** · Check task registration, worker delivery and failed claims.
- **Failure or limit** · Missing job, duplicate dispatcher or unresolved prior effect.
- **Accept when** · An installed schedule alone cannot certify a successful run.

#### PRD-LANG-001

**Change language** · IMPLEMENTED · [FLOW-LANG](APP_FLOW.md#flow-lang)

- **Actor** · Visitor or account holder · **Requires** · Supported locale.
- **Rule** · Preserve route and session through language changes.
- **Failure or limit** · Invalid preference or missing translation.
- **Accept when** · Persian uses RTL and product identifiers remain legible.

#### PRD-THEME-001

**Choose appearance** · IMPLEMENTED · [FLOW-THEME](APP_FLOW.md#flow-theme)

- **Actor** · Visitor or account holder · **Requires** · Browser supports the interface.
- **Rule** · Choose light, dark or system appearance.
- **Failure or limit** · Missing or invalid saved preference.
- **Accept when** · With working storage an explicit choice survives reload and system follows the device.
