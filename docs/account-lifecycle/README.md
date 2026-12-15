# Administrative account deletion

> Historical evidence from the recorded exercise. The original images and any measurements are preserved. For current header and appearance behavior see the [design guide](../../frontend/docs/design-system.md).

Open **Super Admin → Users** or **User management** in the admin workspace. Search by email or name and inspect **View user**. To retire an eligible account, choose **Delete user**, check the identity and roles, enter its email and record a business reason (5–500 characters). Keep credentials and sensitive case evidence out of the reason. Submit **Delete Account**. The list refreshes and the overview reads updated counts the next time it opens.

| Actor with a current verified session | Permitted actions |
| --- | --- |
| Super Admin | Read all accounts, perform existing role and status actions subject to their existing restrictions, and retire eligible accounts including delegated administrators. Self, other Super Admins and seller offboarding cases are protected. |
| Explicit active `delete_user` grant | Read and retire in-scope nonprivileged customer accounts. The list excludes the operator, privileged accounts and sellers. Delegates have no access to phone numbers, deletion reasons, role administration, status mutations or other console operations through this grant. |
| Staff without this grant, ordinary sellers and customers | No access to administrative user deletion or its directory. Customers retain eligible self-service closure. |

The server evaluates actual grants and privileged JWT verification on every request. Scope is marketplace-wide for eligible customers because the existing permission has no tenant or region dimension. Role level alone grants no authority. This feature adds no role or permission assignment.

## Lifecycle and audit

The existing endpoint takes a JSON body with `DELETE /api/auth/admin/users/{id}/delete/`.

```json
{"confirm_email":"buyer@example.invalid","reason":"Verified customer closure request"}
```

A successful request returns HTTP 200. Validation and protected-target errors return 400, expired authentication 401, missing authority 403 and unknown users 404. A competing change, seller hold or already-deleted account returns 409. Refresh the directory before retrying. For 429 wait before retrying. For a server error check the account's current status before resubmission.

The database locks the target and validates the confirmation and scope against current state. A busy target returns a conflict. Changing the account's security version invalidates access, refresh and native Django sessions and email-verification proofs. Outstanding email OTPs and pending MFA challenges are consumed. A deleted email remains reserved. The existing MFA device and recovery material stay attached to its inaccessible account. The public OTP endpoint may acknowledge a request, but verification cannot restore the account or issue a session.

The existing audit row records actor, target, timestamp, previous and resulting status, reason, authority and the request ID. A failed audit rolls back deletion. The administrative list accepts `status=active|suspended|deleted|all`. Without the parameter it retains its previous nondeleted default. The UI defaults to All. Deleted rows offer view-only details and show their deletion date. The Super Admin can see the recorded reason for a deletion through this endpoint. Older or self-service deletions may have no administrative reason.

Seller closure requires a separate marketplace offboarding review. The hold includes seller flags and applications, seller-owned products, fulfillment records, settlement allocations, ledger entries and confirmed payouts. Orders and returns can still require action after listings are withdrawn. A zero balance alone cannot establish that fulfillment and refunds are final. The hold also covers historical sellers and applies to self-service. No records are cascaded or reassigned. Customer order, payment, invoice, review and support history keeps its original foreign keys. Soft deletion retires access. Permanent personal-data erasure, seller offboarding and account restoration each require a separate reviewed process.

## Rollout and rollback

No database migration or secret change is needed. Verify the existing privileged-MFA rollout, deploy the backend first and then the matching frontend through the approved release workflow. The older request without a reason and target email will be rejected. Verify one eligible and one protected account using synthetic data before enabling operator use. See the [MFA operator guide](../privileged-role-onboarding.md).

For rollback, withdraw access to the deletion endpoint before reverting the backend. A frontend rollback alone removes the new controls. Reverting the API would restore its previous validation rules. Existing soft-deleted accounts and audit rows remain in the database across either rollback. Never reverse deletion by toggling a status field.

## Browser evidence

The synthetic exercise used separate customer and administrator browser sessions, local mail, the real Django API and isolated PostgreSQL. It verified the old session and a new OTP login were denied, the audit identified the correct actor and target, and the order and payment still belonged to the customer.

| View | Screenshot |
| --- | --- |
| Desktop confirmation | [1360 px](confirm-desktop.png) |
| Tablet confirmation | [768 px](confirm-tablet.png) |
| Mobile confirmation | [390 px](confirm-mobile.png) |
| Deleted account details and permitted audit reason | [View user](deleted-account.png) |
