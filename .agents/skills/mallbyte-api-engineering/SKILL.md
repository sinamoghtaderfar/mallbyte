---
name: mallbyte-api-engineering
description: "Use when adding or changing a Mallbyte DRF route, payload, status or error code, pagination, idempotent retry, OpenAPI schema or TypeScript type, or when client and server disagree about a response. Use backend for internal service refactors."
---

# Mallbyte API Contracts

Write down the old and intended contract for each method and actor. Include the URL, trailing slash, credentials, required fields, response, error code, pagination and the effect of a repeated request.

1. Follow [URL includes](../../../backend/config/urls.py) to the router or action. Verify the complete path. The app include and [orders router](../../../backend/apps/orders/urls.py) combine to produce `/api/orders/orders/checkout/`. Inspect authentication overrides, permission classes, queryset visibility, object checks and serializer relations. Restrict writable fields and forged related IDs. Test both list and detail visibility.
2. Trace the transaction and [exception mapper](../../../backend/apps/common/api_errors.py). Unhandled Django validation becomes a 400 with field or non-field errors. Protected and restricted deletes map to 409 with `code=protected`, and domain conflicts also use 409. These mappings mark open atomic blocks for rollback. Inspect local handlers separately. A returned 4xx alone does not guarantee rollback.
3. Separate a missing or revoked credential (401) from a missing permission (403), an object outside the actor's scope (404) and throttling (429). The default throttle counts uploads only, and only while its switch is on, so a sensitive or expensive endpoint declares its own scope.
4. Match [schema conventions](../../../backend/docs/OPENAPI_CONTRACTS.md) to actual responses, including MFA challenge versus successful sign-in. Preserve machine codes, money precision, nullability and localized messages. Scope and filter before pagination. Lists return 20 rows by default and [100 at most](../../../backend/config/pagination.py). End the ordering with a unique column.
5. For a write that clients may retry, compare the [checkout key](../../../backend/apps/orders/serializers.py). The same key and content return the first result. The same key with other content is rejected.
6. Compare [client endpoints](../../../frontend/src/lib/api/endpoints.ts), feature types, error branches and [browser fixtures](../../../frontend/e2e/helpers/mock-api.ts). Change every caller together with the API. Document compatibility for old consumers before removing or renaming fields.

## Evidence

From isolated `backend/` run contract and affected endpoint tests. Review the generated schema without committing local output.

```sh
python manage.py test config.tests.test_exception_handler config.tests.test_openapi_auth config.tests.test_openapi_commerce config.tests.test_openapi_finance --noinput
python manage.py spectacular --validate --fail-on-warn
```

Show one allowed result, a denied or invalid result with unchanged data and the corresponding consumer behavior. A valid schema cannot prove that a view returns the documented payload.
