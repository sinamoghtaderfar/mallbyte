---
name: mallbyte-backend
description: "Use when implementing or changing Django views, services, signals, admin actions, management commands, Celery tasks or after-commit effects in Mallbyte. Use api-engineering for wire compatibility and business-logic for commerce transitions."
---

# Mallbyte Django Backend

Find the nearest working path in [Django apps](../../../backend/apps) and its tests. Follow [URL wiring](../../../backend/config/urls.py) to the view, permission, scoped queryset, serializer, domain method and any deferred work.

1. Keep input shape in serializers. Derive actor and seller from the authenticated scope. Put a multi-step mutation in the owning service or workflow module, and reuse it when an admin action, API and worker share it. Check permissions at each entry. Revalidate mutable preconditions inside the write transaction.
2. Inspect [BearerTransactionMiddleware](../../../backend/apps/accounts/mfa_authentication.py) before moving locks. Within the wrapper, 5xx responses and mapped exceptions trigger rollback. A 4xx response that a view returns itself keeps earlier writes, so validate first or raise. Guarded JWT authentication uses PostgreSQL `FOR SHARE` on GET, HEAD and OPTIONS, and `FOR NO KEY UPDATE` on writes. Those locks can outlive a service. Tasks and anonymous calls need their own transaction guarantees. See [request ordering](../../../docs/architecture/adr/0003-request-scoped-transaction.md).
3. Keep `otp_request`, `password_reset_request` and `email_verify_request` outside the long Bearer wrapper. `settlement-capture-confirmed` stays outside as well, because the receipt of a capture commits before anything is posted. Preserve the verification request's short actor recheck and commit before SMTP. Check invalidation and 503 handling on delivery failure.
4. Give a repeatable operation an idempotency key or a uniqueness constraint. A replay returns the first result. [post_verified_refund](../../../backend/apps/settlements/services.py) is a complete example.
5. For post-commit effects, pass identifiers, reread state and handle retries or loss. [Product signals](../../../backend/apps/products/signals.py) schedule missing QR work on commit, then lock again in the callback. A callback can run synchronously. A failed callback cannot undo a commit. For durable redelivery compare [analytics tasks](../../../backend/apps/analytics/tasks.py). All tasks share one queue and a 30-minute limit.
6. Preserve localized errors and stable task names. Use `Decimal` for money and `timezone.now()` for time. Avoid swallowing exceptions inside atomic blocks or returning a success response before checking the persisted outcome.

## Evidence

Use isolated `backend/` services. Select the affected app suite as well as the relevant boundary examples.

```sh
python manage.py check
python manage.py test apps.products.tests.test_qr_routing apps.accounts.tests.test_mail_outside_transaction --noinput
```

Show the stored result on success, unchanged state on denial or rollback, and when each external effect is allowed to run. Document any untested retry path.
