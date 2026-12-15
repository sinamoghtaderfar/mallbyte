---
name: mallbyte-api-engineering
description: "Design or verify Mallbyte DRF routes, payloads, pagination, status codes, OpenAPI and TypeScript compatibility. Use backend for internal service refactors."
---

# Mallbyte API Contracts

Write down the old and intended contract for each method and actor. Include the URL, trailing slash, credentials, required fields, response, error code and pagination.

1. Follow [URL includes](../../../backend/config/urls.py) to the router or action. Verify the complete path. The app include and [orders router](../../../backend/apps/orders/urls.py) combine to produce `/api/orders/orders/checkout/`. Inspect authentication overrides, permission classes, queryset visibility, object checks and serializer relations. Restrict writable fields and forged related IDs. Test both list and detail visibility.
2. Trace the transaction and [exception mapper](../../../backend/apps/common/api_errors.py). Unhandled Django validation becomes a 400 with field or non-field errors. Protected and restricted deletes map to 409 with `code=protected`. These mappings mark open atomic blocks for rollback. Inspect local handlers separately. A returned 4xx alone does not guarantee rollback.
3. Match [schema conventions](../../../backend/docs/OPENAPI_CONTRACTS.md) to actual responses, including MFA challenge versus successful sign-in. Preserve machine codes, money precision, nullability and localized messages. Scope and filter before pagination. Keep ordering stable.
4. Compare [client endpoints](../../../frontend/src/lib/api/endpoints.ts), feature types, error branches and [browser fixtures](../../../frontend/e2e/helpers/mock-api.ts). Document compatibility for old consumers before removing or renaming fields.

## Evidence

From isolated `backend/` run contract and affected endpoint tests. Review the generated schema without committing local output.

```sh
python manage.py test config.tests.test_exception_handler config.tests.test_openapi_auth config.tests.test_openapi_commerce config.tests.test_openapi_finance --noinput
python manage.py spectacular --validate --fail-on-warn
```

Show one allowed result, a denied or invalid result with unchanged data and the corresponding consumer behavior. A valid schema cannot prove that a view returns the documented payload.
