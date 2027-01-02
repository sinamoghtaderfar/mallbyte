# OpenAPI contract repair

> **15 December 2026.** This is the original branch repair record. Generate the current contract from `backend/` with `python manage.py spectacular --validate --fail-on-warn`. See [request and response rules](../../docs/architecture/API_ARCHITECTURE.md) and [email verification](../../docs/architecture/CURRENT.md#links-and-verification). The schema alone does not establish authorization or transaction behavior.

## Image uploads

Authenticated profile updates at `PATCH /api/auth/profile/` accept `avatar` for the current account. Catalog, seller and CMS image fields keep their existing routes and permissions. New public images must be static JPEG, PNG or WebP with a matching extension and media type. JPEG files must be Huffman-coded with at most 64 scans and 512 segments, which covers ordinary baseline and progressive files. An invalid image returns 400 against its field. Stored colours are sRGB. Returned URLs can change on each upload. See [limits and normalization](../../docs/media-optimization.md#admission-of-new-uploads).

For `POST /api/support/tickets/{id}/attachments/` and `POST /api/returns/requests/{id}/attachments/`, submit multipart `file`. JPEG and PNG evidence uses the same size, dimension, single-frame and JPEG structure limits, and its original bytes are kept. PDF and plain UTF-8 text remain available. A successful upload returns 201 with an authorized download link. An invalid file returns 400 against the field. No public media URL is issued. Missing credentials and unrelated records retain the endpoint's existing denials.

With the [upload limits](../../docs/media-optimization.md#upload-limits) on, every route that takes files can also return 429, with a translated `detail` and `Retry-After` in seconds. A request with more files than a limit allows returns 400 with `detail`. An image for a product that is full returns 400 with `images`. The text names the minutes. `CORS_EXPOSE_HEADERS` lists `Retry-After` since [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46), so a browser on another origin can read it as well. (Corrected on 1 January 2027: [#65](https://github.com/sinamoghtaderfar/mallbyte/pull/65) was written without [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46) and said the opposite.) Return evidence has its own limit and returns 429 with the text of the framework.

## Original schema repair

The initial schema command on the quality branch reported 514 warnings (210
unique) and 192 serializer-inference errors (45 unique). The custom JWT
authenticator was undocumented; APIViews lost response schemas, computed arrays
fell back to strings, and private cookie/MFA flows had incorrect input/output
descriptions. Client generation could therefore silently omit authentication or
send the wrong shape of credentials.

`AccountsConfig.ready()` now registers documentation extensions in
`config/openapi.py`. Domain contracts are separated into finance, commerce and
computed-field modules. Each view extension returns a subclass used only by the
schema generator; routed callbacks, permissions, authentication and domain
handlers are unchanged. Schema-only querysets avoid querying a real user/database
while inferring path types. No schema warnings are disabled or suppressed.

The generated authentication contract includes the actual Bearer JWT scheme,
OTP's ordinary-session/privileged-challenge alternatives, password/challenge/code
MFA inputs, one-time recovery codes and the refresh cookie. Refresh tokens are not
documented as JSON response fields. Registration describes provisional ownership
verification as introduced by the account-security stack.

Finance, analytics, cart, CMS homepage, product import/export, binary downloads,
discount and observability APIViews have explicit success envelopes and actual
input serializers. Computed arrays, numeric counters, seller scopes, relative
private download links and serializer-rendered money types have concrete schema
types. Stable domain choice-set names replace ambiguous `Status<hash>Enum` names.

Verification commands (use isolated test settings):

```sh
python manage.py spectacular --file /tmp/mallbyte-openapi.yaml --validate --fail-on-warn
python manage.py test config.tests.test_openapi_auth config.tests.test_openapi_commerce config.tests.test_openapi_finance
```

The finance regression suite validates 17 actual rendered endpoint responses
against their declared schemas. Schema tests check JWT, MFA/cookie payloads,
typed collections, binary/multipart media, OpenAPI validity and unchanged runtime
callbacks. Two conditional contract tests cover private return downloads, customer
evidence/tracking and explicit inventory restoration once those endpoint PRs are
present; they must run without skips on the combined release tree. Passing schema generation is not an authorization/security test; run
the domain regression suites as well.

The schema branch is based on PR #38. Its descriptions of hardened registration,
private return links and bounded collections target the combined remediation
release. Merge this documentation PR after the runtime remediation stacks; its
metadata describes that hardened release rather than the older parent branch
behavior. No warning filters are installed: `--fail-on-warn` passes with zero
generation warnings or errors.

When merging additional API endpoints or role-dependent response fields,
run schema validation on that complete tree and add their explicit metadata;
zero generator warnings alone do not prove every conditional response branch.

## Historical seller access

See [ownership rules and API compatibility](HISTORICAL_SELLER_OWNERSHIP.md#endpoint-and-service-boundaries). Account and order item references on public reviews, and seller IDs on buyer order items, can be null. Seller order detail returns an empty global history and a blank order note. Finance schemas include seller coverage, generic HTTP 409 for unavailable ledger views, and the platform-only ownership finding. Personal exit summaries omit reviewer diagnostics.

The public `ProductReview.approved_by_display` string is read-only and nullable. The three v2 seller analytics responses include [refund_evidence](HISTORICAL_SELLER_OWNERSHIP.md#seller-merchandise-evidence) in `accounting_notes`. Check it alongside `financial_coverage` before displaying refund or net totals. Treat an absent status as unavailable during rolling upgrades. A generic 409 also covers inconsistent financial postings and missing debits for statements, statement exports and eligibility.

An allocated seller report can have incomplete or unavailable refund evidence. A confirmation with a missing breakdown can change the evidence status even when every verified refund subtotal is zero. Only validated evidence with allocated coverage supports complete financial display. The v2 response shape and status values remain unchanged.

On the [signed capture endpoint](HISTORICAL_SELLER_OWNERSHIP.md#pending-orders-and-capture-exceptions), HTTP 409 or 503 can accompany durable external evidence. Check the original processor transaction and reconciliation state before any retry. Payment event data remains restricted to authorized payment reviewers.

### Candidate amendment, 2 January 2027

Only the paginated GET lists accept these #52 additions. Each flag is an optional integer with allowed values `0` and `1` and default `0`. Only the literal query value 1 enables it. The optional order ID is a positive signed 64-bit integer. Omission leaves the authorized scope unchanged.

| Path under /api/ | Parameters |
| --- | --- |
| inventory/stocks/ | available filters by positive unreserved quantity. summary includes unfiltered scoped totals |
| shipping/shipments/ | order, exact status from Shipment.StatusChoices, summary before filtering, tracking with order for current-page detail |
| returns/requests/ | order, with availability only for the purchasing account |

The optional shipment status accepts `pending`, `ready_to_ship`, `shipped`, `in_transit`, `out_for_delivery`, `delivered`, `failed`, `returned` or `cancelled`. Omit it for all visible statuses. An accepted filter value grants no permission to set that status. See [list behavior](STAFF_LIST_PAGINATION.md). Response shapes, authorization and pagination are unchanged.

### Seller identity, 2 January 2027 candidate

Seller status, dashboard, staff lists, detail and decision responses retain total_orders, total_sales and balance. The count uses distinct recorded orders. Both currency-free amount fields are nullable and unavailable on identity responses. Roll out the null-aware clients together. Existing financial report permissions and per-currency contracts remain authoritative. See [finance](../../docs/finance/README.md#candidate-amendment-2-january-2027).

### Checkout replay, 2 January 2027 candidate

`POST /api/orders/orders/checkout/` continues to accept the optional write-only `idempotency_key` body field or `Idempotency-Key` header, each 8–128 characters. If both are supplied they must match. A retained key for this buyer and the same validated request returns HTTP 201 and the original order. Conflicting details or inconsistent keys return HTTP 400. A new purchase requires a new key even with the same address. The browser now sends the body field. See [attempt lifetime](CHECKOUT_INTEGRITY.md#candidate-amendment-2-january-2027).
