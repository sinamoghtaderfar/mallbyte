# Localization conventions for interface code

These rules apply to every component under `frontend/src`. The architecture, routing and backend behavior are described in [README.md](README.md); terminology is in [glossary.md](glossary.md).

## Messages

- The language selector uses `LOCALE_DEFINITIONS[code].englishName` for the displayed selection and options with English LTR semantics. Translate the control label. Keep native names available to other consumers.
- Every ordinary user-visible interface string comes from `frontend/messages/<locale>/<namespace>.json`: labels, headings, placeholders, `aria-label`, `title`, `alt`, empty states, toasts, confirmation dialogs, validation and fallback error text, document titles and metadata. Brand names, product data from the API and technical identifiers are not messages.
- English (`messages/en`) is the source. Keep an existing English string byte-for-byte when moving it into a message, so tests and screenshots stay comparable. Add the same key to `fa`, `de` and `tr` in the same change; CI fails on missing or extra keys and on placeholder mismatches.
- Nest keys by screen or component, then by purpose: `orders.detail.cancelDialog.title`. Keys are camelCase English identifiers that describe meaning, not wording (`emptyTitle`, not `noOrdersYet`).
- Use ICU syntax. Interpolate values with named arguments (`"Order {number}"`), plurals with `{count, plural, one {# item} other {# items}}` (Persian and Turkish still need both branches; German uses `one`/`other`), and alternatives with `select`. Never concatenate translated fragments or build sentences from separate messages.
- Rich text: `t.rich("key", { strong: (chunks) => <strong>{chunks}</strong> })` with `<strong>…</strong>` in the message. Do not split a sentence around links or emphasis.
- Enum values from the API (order status, roles, permission codes, notification types) stay canonical. Map them to labels with a message per value (`orders.status.pending`) and guard unknown values: `t.has(\`status.${value}\`) ? t(\`status.${value}\`) : value`.
- Do not branch on the locale to choose ordinary strings (`locale === "fa" ? … : …`). Locale checks belong only in `src/i18n`.
- Never derive frontend behavior from translated text. Error handling must use HTTP status, error codes or field names.

## Hooks

- Client components: `const t = useTranslations("orders")`. Server components: `const t = await getTranslations("orders")` (or `{ locale, namespace }` in metadata functions).
- Formatting: `const format = useFormat()` from `@/i18n/use-format`, then `format.amount(value)`, `format.number()`, `format.percent(ratio)`, `format.date()`, `format.dateTime()`, `format.relativeTime()`, `format.dateRange()`, `format.duration(seconds)`, `format.fileSize(bytes)`, `format.list([...])`. Do not call `toLocaleString`, `toLocaleDateString` or `new Intl.*` in components. Amounts stay plain IRR numbers; never add or convert currencies.
- Navigation: import `Link`, `useRouter`, `usePathname` from `@/i18n/navigation`. Paths stay unprefixed (`/orders/12`); the locale prefix is added automatically.

## Direction and technical values

- Use logical Tailwind utilities: `ms-*`/`me-*`, `ps-*`/`pe-*`, `start-*`/`end-*`, `text-start`/`text-end`, `border-s`/`border-e`, `rounded-s-*`/`rounded-e-*`. Physical `left`/`right` classes are only allowed for direction-neutral centering (`left-1/2 -translate-x-1/2`).
- Directional lucide icons (arrows, chevrons, send, reply, log-out) mirror automatically in RTL through `globals.css`. Add `data-keep-direction` to an icon that must not mirror.
- Wrap order numbers, SKUs, barcodes, tracking numbers, UUIDs, emails, phone numbers, URLs, IP addresses and security codes in `<Ltr>` from `@/components/ui/ltr` when they appear in text. These values keep Latin digits; do not pass them through `format.number`.
- Put marketplace or user content (product names, reviews, ticket messages) in `<ContentText lang={…}>` when the API reports its language, otherwise let it inherit and use `dir="auto"` on multi-line user text.
- Charts keep chronological left-to-right axes: wrap chart containers in `dir="ltr"` and translate titles, legends, tooltips and accessible descriptions.

## Shared building blocks

- `StatusBadge` translates canonical API values through `common.status.<value>` when no `label` is passed; unknown values are humanized. Do not pass English `*_display` strings from the API as labels. Pass a label from your own namespace only for screen-specific wording.
- `ConfirmDialog` and `Pagination` default their cancel/previous/next labels to `common`; pass specific labels (for example "Previous audit actions") from your namespace when several controls share a page.
- `Price`, `Rating` and `getApiErrorMessage` are already localized. Transport errors and common API field names come from the `errors` namespace.
- `common`, `navigation`, `errors` and `validation` are shared. Feature code reads them but adds feature wording to its own namespace.
- Do not use ICU `{value, date}`/`{value, time}` arguments or next-intl's `useFormatter`: for `fa` they would follow the Persian solar calendar, while MallByte shows Gregorian dates. Format dates and numbers with `useFormat()` and pass the result as a plain argument. ICU `plural` and `{value, number}` are fine.
- Always pass a namespace literal: `useTranslations("orders")`, never `useTranslations()`.

## Message bundles per route

Each area receives one bundle. The lists live in [`src/i18n/namespaces.ts`](../../frontend/src/i18n/namespaces.ts).

| Area | Bundle | Namespaces |
| --- | --- | --- |
| Home, products, content pages, FAQ, sign-in, email verification | `public` | `common`, `navigation`, `errors`, `validation`, `authentication`, `storefront`, `products`, `reviews`, `cart`, `rbac`, `account`, `notifications` |
| `(customer)` | `customer` | The public ones and `checkout`, `orders`, `payments`, `shipping`, `returns`, `support`, `sellerOnboarding` |
| `(admin)`, `(seller)`, `(operations)` | `workspace` | All |

A component may use only namespaces that every area rendering it receives; `src/i18n/__tests__/route-namespaces.test.ts` fails otherwise. The customer bundle comes from [#91](https://github.com/sinamoghtaderfar/mallbyte/pull/91), which is not merged. On `main` the public bundle also holds the seven customer namespaces and account routes receive that bundle.

## Checks

From `frontend/`:

- `npx tsc --noEmit -p .` — message keys are typed from the English files.
- `npx vitest run src/i18n` — completeness, ICU syntax, placeholder parity, Persian letter forms and route bundles.
- `npx vitest run` — component tests render with the English messages and fail on missing keys. On Node 26 or newer set `NODE_OPTIONS=--no-experimental-webstorage` so jsdom's `localStorage` is used (CI runs Node 22).
