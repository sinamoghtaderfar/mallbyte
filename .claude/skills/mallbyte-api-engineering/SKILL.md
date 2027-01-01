---
name: mallbyte-api-engineering
description: The client-visible contract of the Mallbyte REST API. Use when adding or changing an endpoint's URL, method, request or response fields, status codes, error codes, pagination, filtering, idempotency, authentication requirement, OpenAPI schema or TypeScript types, or when frontend and backend disagree about a payload. Use mallbyte-backend for internal services and tasks.
---

# Mallbyte API contracts

Scope: what a client sends and receives. Internal services, tasks and transactions are in `mallbyte-backend`, authentication and object access in `mallbyte-security`, commerce rules in `mallbyte-business-logic`.

## Write the contract first

Fill one row per method and actor before editing:

| Element | Decide |
| --- | --- |
| Path and method | Full path from `/api/`, with the trailing slash |
| Actor | Anonymous, customer, seller, or the permission a staff user needs |
| Request | Required and optional fields. Identity, role, price and status fields come from the server |
| Success | Status and body, including money as strings and nullable fields |
| Failures | Status, machine code or field name, and the stored state afterwards |
| List behavior | Scope, filters, stable ordering, page size |
| Repeat | What a second identical request does |
| Consumers | Frontend caller, types, mock, and any older client |

## How a request resolves

1. `backend/config/urls.py` mounts an app under `/api/<app>/`, and the app's router adds its own segment. Checkout is therefore `/api/orders/orders/checkout/`. Resolve the path with `reverse()` or the schema instead of guessing.
2. Defaults apply unless the view overrides them: `MFAGuardedJWTAuthentication`, `IsAuthenticated`, 20 rows per page with `page_size` up to 100. The default throttle, `apps.mediaopt.limits.UploadThrottle`, counts uploads only, and only while its switch is on. A sensitive or expensive endpoint declares its own scope.
3. The queryset is limited to the actor before filtering and pagination. An object outside that scope returns the same status as its neighbouring endpoints.
4. The Bearer transaction rolls back a 5xx and a mapped exception. A 4xx response that the view builds itself keeps earlier writes.

## Status and error contract

| Situation | Response |
| --- | --- |
| Invalid input | 400 with field keys or `non_field_errors`. Django and DRF `ValidationError` give the same shape |
| Missing, expired or revoked credentials, or a privileged token without MFA | 401 with `detail` only |
| Known actor without the permission | 403 |
| Object outside the actor's scope | 404 when the queryset is scoped |
| Record still referenced, or a domain conflict | 409. A protected delete has `code: protected` |
| Throttled | 429 |
| Report limit reached | 503 with `code: report_busy` and `Retry-After`, or `code: report_timeout` |
| Unexpected failure | 5xx without internals. The response carries `X-Request-ID` |

Clients branch on the status, the field name and the machine code. `detail` and other messages are translated through `Accept-Language`, so their text is no contract.

## Rules

- **Compatibility.** Adding an optional response field is compatible. Removing, renaming or retyping a field, adding a required input or changing a status is not: list the consumers, and change every one in this repository in the same pull request. A metric payload also raises its `metric_contract_version`.
- **Idempotency.** A write that a client may retry accepts an `Idempotency-Key` header (checkout: 8–128 characters). The same key with the same content returns the first result. The same key with different content is rejected.
- **Money and time.** Decimals travel as strings and timestamps as ISO 8601 with an offset. Pair an amount with its currency where the payload can hold more than one.
- **Headers.** Browser code reads a response header across origins only when `CORS_EXPOSE_HEADERS` lists it. `Link`, `X-Total-Count` and `Retry-After` are listed, `X-Request-ID` is not.
- **Pagination.** Paginate every list, and end the ordering with a unique column so that pages do not repeat or skip rows.
- **Validation.** Shape checks belong in the serializer. State checks run again on locked rows in the service.
- **Schema.** Annotate the view, or extend `backend/config/openapi.py`, `openapi_commerce.py`, `openapi_finance.py`, `openapi_returns.py` or `openapi_fields.py`. Describe every status the endpoint returns. Fix a generator warning instead of silencing it.
- **Frontend.** Update `frontend/src/lib/api/endpoints.ts` or the feature's `api.ts`, its types, its error branch and `frontend/e2e/helpers/mock-api.ts`.

## Common failure patterns

- A schema that validates but documents a body the view never returns.
- A related ID in the payload that belongs to another customer or seller and is accepted.
- A 200 with an error message in the body.
- A filter applied after pagination, or a count that reveals rows the actor cannot open.
- A mock that keeps the old field, so browser tests stay green after a breaking change.

## Validation

In an isolated environment (`mallbyte-testing`), run the affected endpoint tests with:

```sh
python manage.py test config.tests.test_exception_handler config.tests.test_openapi_auth config.tests.test_openapi_commerce config.tests.test_openapi_finance --noinput
python manage.py spectacular --validate --fail-on-warn --file /tmp/schema.yaml
```

Then run `npm run typecheck` and the feature's tests in `frontend/`. Show one allowed response, one denied or invalid response with unchanged data, and the consumer's behavior for both.

## Deeper references

`backend/docs/OPENAPI_CONTRACTS.md`, `backend/docs/COMMERCE_PAGINATION_AND_QUERIES.md`, `docs/architecture/API_ARCHITECTURE.md` (baseline evidence), `backend/apps/common/api_errors.py`, `docs/i18n/README.md#backend`.
