# Internationalization, localization and RTL

Mallbyte is available in four interface languages:

| Code | Native name | Direction | Notes |
| --- | --- | --- | --- |
| `en` | English | LTR | Default and fallback language; source of all messages |
| `fa` | فارسی | RTL | Vazirmatn font, Persian digits in prose, Gregorian dates |
| `de` | Deutsch | LTR | Formal *Sie* |
| `tr` | Türkçe | LTR | Formal *siz*, Turkish case rules |

Language is independent of country, currency, appearance (light/dark) and payment.
Amounts stay in IRR; this work changes no financial calculation and adds no
currency conversion.

Related documents:

- [conventions.md](conventions.md): rules for writing interface code;
- [glossary.md](glossary.md): terminology in every language;
- [implementation-status.md](implementation-status.md): historical branch record (merged as PR #13) and verification resources.
- [verification/README.md](verification/README.md): full-stack browser verification, results and screenshots.

## Architecture at a glance

```text
Browser ──/fa/products?page=2──▶ Next.js proxy (next-intl)
                                   │  /products → 307 to cookie > Accept-Language > en
                                   ▼
                   app/[locale]/… layouts: <html lang dir>, fonts, message bundle
                                   │  every API call sends Accept-Language: <route locale>
                                   ▼
Django RequestLanguageMiddleware ── ?lang > Accept-Language > account language > en
   │  gettext catalogs (apps/<app>/locale)      Content-Language + Vary: Accept-Language
   │  LocalizedContentMixin: published translation > original text
   ▼
PostgreSQL: original columns + <Model>Translation tables + folded search
```

## Frontend

**Library.** next-intl 4 on the Next.js App Router. Configuration lives in
`frontend/src/i18n/`:

| File | Purpose |
| --- | --- |
| `locales.ts` | Supported locales, native names, direction, default locale |
| `routing.ts` | `localePrefix: "always"`, `NEXT_LOCALE` cookie, no automatic alternate links |
| `request.ts` | Loads the message bundle for the request |
| `namespaces.ts` | Public and workspace namespaces |
| `messages.ts`, `workspace-messages.tsx` | Bundle loading; workspace namespaces only on admin, seller and operations routes |
| `navigation.ts` | Locale-aware `Link`, `useRouter`, `usePathname` |
| `format.ts`, `use-format.ts` | All number, amount, date, relative time, list, duration and file size formatting |
| `content-language.ts` | `lang`/`dir` for text whose language differs from the page |
| `api-locale-bridge.tsx` | Sends `Accept-Language: <route locale>` with every API request |
| `seo.ts` | Canonical URLs, hreflang alternates, Open Graph locales, private-route metadata |

**Routing.** Every page has a locale prefix: `/en/...`, `/fa/...`, `/de/...`, `/tr/...`.
`src/proxy.ts` handles unprefixed URLs with a 307 to the explicit choice in the
`NEXT_LOCALE` cookie, else the best `Accept-Language` match, else English. The
path and query string are kept. Redirect targets are always same-origin relative
paths. Unsupported prefixes (`/xx/...`) never select a locale and end on the
localized not-found page. Static files, `_next`, `api` and `healthz` are never
redirected.

**Language precedence.** URL locale > explicit choice (`NEXT_LOCALE`, written
by the selector or when adopting a different saved language at sign-in) > browser language > English. Opening a shared
`/de/...` link does not replace a stored choice. A signed-in account's saved
`preferred_language` is adopted at sign-in only when the device has no explicit
choice yet. Choosing a language while signed in attempts a profile update without blocking navigation.

**Language selector.** A native `<select>` with a translated accessible label, available in the
header and the mobile menu. It shows `LOCALE_DEFINITIONS[code].englishName` (English, Persian, German or Turkish) with
`lang="en"` and `dir="ltr"`, preserves the path, query and fragment, and remembers the choice. It is
keyboard and screen-reader accessible.

**Messages.** `frontend/messages/<locale>/<namespace>.json`, one file per
feature namespace. English is the source; key types are generated from it, so
a missing key is a compile error. `src/i18n/__tests__/messages.test.ts` fails on
missing or extra keys, ICU syntax errors, placeholder mismatches and Arabic
letter forms in Persian. `route-namespaces.test.ts` follows the import graph
and fails when a storefront or account route renders a workspace-only
namespace. Public routes therefore ship only public messages.

**RTL.** `<html dir="rtl" lang="fa">` comes from the route. Layouts use logical
utilities (`ms-*`, `ps-*`, `start-*`, `text-start`, `border-s`, ...).
Directional icons mirror through `globals.css` unless marked
`data-keep-direction`. Technical values (order numbers, SKUs, emails, codes,
URLs) are wrapped in `<Ltr>` and keep Latin digits. Charts keep
left-to-right time axes inside `dir="ltr"` with translated titles, legends and
tooltips. Marketplace text whose language differs from the page (for example
an English product name on `/fa`) gets its own `lang` and `dir` from
`content_language`.

**Fonts.** `src/app/fonts.ts` self-hosts Vazirmatn for Persian with
`unicode-range` limited to Arabic-script code points. Latin text keeps the
existing font, and pages in other languages never download Vazirmatn.
`next/font` options must be literal values.

**Formatting.** Use `useFormat()` and nothing else. Amounts are IRR with the
existing rules. Persian uses Persian digits in prose and Gregorian dates (no
solar calendar). German and Turkish use their separators. Technical values
are never localized.

## Backend

**Request language** (`apps/localization/middleware.py`): `?lang=` on `/api/`
requests > `Accept-Language` > signed-in account's `preferred_language` > `en`.
Only validated codes are activated. Every response carries `Content-Language`
and `Vary: Accept-Language`, so shared caches keep languages apart.

**Account language.** `User.preferred_language` (`accounts 0024`; blank means
not chosen) is part of the profile API. Choosing a language in the web app
while signed in attempts to update it. A failed PATCH leaves the device choice intact.

**Messages.** API messages, validation errors, choice labels and email text go
through Django gettext. Catalogs live in `apps/<app>/locale/<lang>/LC_MESSAGES/`.
Error codes and machine-readable fields (`code`, enum values, field names) are
stable and never translated. Only the human-readable `detail` changes with the
language. Clients must branch on codes and status, never on text.

GNU gettext is not required. Extraction and compilation are pure Python:

```bash
cd backend
python manage.py localization_catalogs            # extract new strings into every .po and compile .mo
python manage.py localization_catalogs --check    # CI: fails when catalogs are stale, incomplete or uncompiled
python manage.py localization_catalogs --app orders
```

**OpenAPI.** `drf-spectacular` documents `lang`, `content`, `Accept-Language`,
`Content-Language`, `content_language` and the translation endpoints, with
stable `operationId`s. The schema is generated without warnings
(`spectacular --validate --fail-on-warn`).

**Notifications** (`notifications 0005`). Each notification stores its
`template_key`, the template context and the language it was created in. The
API renders title and message in the reader's language at read time. If a
template or context value is missing, the stored text is shown instead
(`strict=False`). Display values in the context are stored in English and
translated when rendered.

**Emails.**
- Sign-in codes and email verification use the language of the page that
  asked for them (`?lang`/`Accept-Language`), else the account language, else
  English. The verification link points to `/<language>/verify-email`.
- Security notices store the recipient's language when they are queued
  (`accounts 0025`) and render in it later.
- Emails set `Content-Language`; HTML parts carry `lang` and `dir`.
- Codes and times are isolated with FSI/PDI and shown left to right in RTL
  text, and prose uses Persian digits for `fa`.
- A custom `OTP_EMAIL_SUBJECT` is sent as written.

## Database-managed content

Translatable records keep their original text in their own columns.
`original_language` records the language of that text; it is blank for records
created before this change. Each record type gets one dedicated translation
table with one row per additional language:

| Record | Table | Translated fields |
| --- | --- | --- |
| Product | `products_producttranslation` | name, short_description, description, meta_title, meta_description |
| Category | `products_categorytranslation` | name, description |
| Brand | `products_brandtranslation` | name, description |
| Seller store | `accounts_sellertranslation` | description |
| CMS page | `content_contentpagetranslation` | title, excerpt, content, meta_title, meta_description, meta_keywords |
| Banner | `content_bannertranslation` | title, subtitle, cta_text |
| FAQ category / item | `content_faqcategorytranslation`, `content_faqitemtranslation` | name, description / question, answer |
| Announcement | `content_announcementtranslation` | title, message, link_text |
| Navigation item | `content_navigationitemtranslation` | label |

Each row has a `status` (`draft` or `published`), `published_at`, timestamps,
the editor and a unique `(record, language)` constraint.

**Fallback** (`apps/localization/content.py`). For the requested language, the
public text is:
1. the record's own text, if it is written in that language;
2. otherwise the published translation, where empty optional fields fall back
   to the original field by field;
3. otherwise the original text.

Drafts are never served publicly. Responses include `content_language`, the
language of the text actually returned, and the frontend uses it for `lang`
and `dir`. Translations are loaded with one prefetch per relation, so query
counts stay constant.

**Editing.** `GET|PUT|DELETE <record>/translations/<language>/` and
`GET <record>/translations/` (`apps/localization/translation_api.py`). Each
record type plugs in a `TranslationPolicy` that reuses its existing rules:
- the same permissions as editing the record (owner seller, CMS `EDIT`;
  publishing needs CMS `PUBLISH`);
- the required fields must be present before publishing;
- every change writes an `AuditLog` entry;
- a seller changing published text of an approved product sends the product
  back to moderation, as editing the original does;
- responses are `private, no-store`.

Management screens read originals with `?content=source`, so an editor never
saves translated text over the original. In the web app, the translation
manager (`src/features/translations`) appears in the seller product editor,
the category editor, the seller store settings and the CMS library.

**Security.** Translated text is plain text, validated by the same validators
as the original fields (CMS sanitizing included), and rendered by React without
`dangerouslySetInnerHTML`. Language codes are validated against the registry
before they reach SQL, cache keys, file paths or headers.

## Multilingual search

Product search matches the original text and published translations in every
language, so a shopper can find a product by any of its names. Search uses
language-aware folding (`apps/localization/search.py`), applied to the stored
text in SQL (`SearchFold`) and to the term in Python (`fold_search_text`):
- Arabic ي/ك become Persian ی/ک; letter variants, diacritics and the
  zero-width non-joiner are removed;
- Persian and Arabic-Indic digits become ASCII digits;
- Turkish İ/I/ı fold to `i`;
- German umlauts and ß are folded;
- all text is lower-cased.

Migration `products 0014` stores a folded copy of product and translation
descriptions (`description_folded`, a generated column) and adds `pg_trgm` GIN
indexes on it and on the folded names, SKUs and brand names when the extension
can be created. Without the extension, search still works, only without the
indexes. Migration `0015` also stores folded short fields and weighted vectors.
See [catalog query behavior](../../backend/docs/CATALOG_QUERIES.md) for the
current plans and [Search measurements](#search-measurements) for historical results.

## SEO

- Public pages have a canonical URL, `hreflang` alternates for all four
  languages, `x-default` (the unprefixed URL that negotiates a language),
  localized titles and descriptions, and `og:locale` with
  `og:locale:alternate`.
- Private routes (account, cart, checkout, orders, seller, admin, operations)
  are `noindex`.
- `sitemap.xml` lists static, CMS and product URLs in every language with
  alternates; `robots.txt` points to it.
- Absolute URLs use `SITE_URL` (http/https origin). In development it falls
  back to `http://localhost:<PORT>`.

## Caching and performance

- API responses vary by `Accept-Language`, and there are no shared caches
  keyed without the language.
- Message bundles are split by route: public pages ship only public namespaces.
- Vazirmatn is downloaded only for Arabic-script text.
- Translation lookups add one prefetch per translated relation. List
  endpoints therefore run a fixed number of queries, whatever the page size.
  The test query bounds were raised by exactly those prefetches.

## Migrations, deployment and rollback

All schema changes are additive:

| Migration | Change |
| --- | --- |
| `accounts 0024` | `User.preferred_language`, `Seller.original_language`, `SellerTranslation` |
| `accounts 0025` | `SecurityNotice.language` |
| `products 0013` | `original_language` + translation tables for products, categories, brands |
| `products 0014` | stored generated `description_folded` columns (rewrites `products_product` and `products_producttranslation` once); `pg_trgm` GIN indexes (skipped without the extension) |
| `products 0015` | Generated short search fields and weighted vectors. See [migration and rollback](../../backend/docs/CATALOG_QUERIES.md#stored-search-fields-perf-05). |
| `content 0005` | `original_language` + translation tables for CMS records |
| `notifications 0005` | `language`, `template_key`, `template_context` |

- New columns have database defaults (`db_default=""` or `{}`) or are generated
  by PostgreSQL, so code from before this change can still insert rows after a
  code-only rollback.
- Historical i18n rehearsal against the then-current `main`, before later inventory and OTP migrations
  1. The upgrade leaves the data unchanged.
  2. Legacy content is served unchanged in all four languages.
  3. `main`'s code writes on the upgraded schema.
  4. The historical schema rollback succeeded, and `main`'s code writes again.
  5. The re-upgrade applies cleanly.
- These localization additions preserve existing source strings. Later migrations have independent data effects.
- Existing records keep their text and show it in every language until
  someone adds translations.

**Deploy.** No new services or settings are required.
`python3 -B scripts/mallbyte-server.py deploy --environment development` runs
the migrations as before. Set `SITE_URL` to the public site origin and `FRONTEND_URL` for backend-generated links. Only the [managed remote overlay](../../deploy/compose.remote.yaml) supplies that fallback.

**Rollback planning.** The historical pre-i18n targets were notifications 0004, content 0004, products 0012 and accounts 0023. They are unsafe as a general rollback recipe. Reversing products can also reverse inventory 0006 and remove history protection. Reversing accounts crosses [0026](../architecture/CURRENT.md#identity-and-request-ordering), which retires outstanding OTPs. Older code may require columns that have since been dropped. Removing translation tables loses translations and pre-locale routes may fail for shared links.

Before a release, back up data and media, verify restore in isolation and review the exact image and migration graph. In a disposable copy using the source that contains all applied migrations, inspect each proposed target with `python manage.py migrate --plan` and the app and target, for example `python manage.py migrate products 0012 --plan`. Review dependencies again after each planned step. Prefer a compatible code rollback or a tested forward correction. Never infer compatibility with today's schema from the historical rehearsal.

## Adding a language

1. Add the code, `englishName` and native name to `frontend/src/i18n/locales.ts`.
   Add the code and native name to `backend/apps/localization/languages.py`. Mark RTL languages in both.
2. Copy `frontend/messages/en/` to the new code and translate. The message
   tests list every gap.
3. Run `python manage.py localization_catalogs` and translate the new `.po`
   files. `--check` must pass.
4. Add the language's terms to the glossary and its fonts to `fonts.ts` if
   the script needs one.
5. Add the language to the e2e matrix and the verification screenshots.

Language choices can be serialized in Django migration state. Check field length and constraints, run `python manage.py makemigrations --check --dry-run` and review any required migrations. Recompile catalogs after translation.

## Testing

Isolate PostgreSQL, cache, result storage and broker from shared workers. For browser tests use the [separate runner](../../frontend/docs/PLAYWRIGHT_E2E.md).

| Layer | Command | Covers |
| --- | --- | --- |
| Messages | `npx vitest run src/i18n` (frontend) | completeness, ICU, placeholders, Persian letter forms, route bundles, proxy, formatting, SEO helpers |
| Components | `npx vitest run` | every screen renders with real messages; translation manager |
| Types | `npx tsc --noEmit -p .` | message keys are typed |
| Browser types | `npx tsc --noEmit -p e2e/tsconfig.json` (with the Playwright runner linked, as in the e2e workflow) | browser tests and Playwright configs, kept out of the application build |
| Browser | `.playwright-runner/node_modules/.bin/playwright test e2e/i18n.spec.ts` | redirects and query strings, cookie precedence, Persian RTL and `Accept-Language`, fallback text `lang`/`dir`, language selector, hreflang/canonical/OG, noindex |
| Backend | `python manage.py test apps.localization` and the full suite | language resolution, fallback, drafts never public, permissions, moderation, audit, search folding, notifications and emails, catalogs, migrations |
| Catalogs | `python manage.py localization_catalogs --check` | backend catalogs complete and compiled |
| Schema | `python manage.py spectacular --validate --fail-on-warn` | OpenAPI documentation |

Locally on Node 26, set `NODE_OPTIONS=--no-experimental-webstorage` for
Vitest. When Playwright's bundled browser is unavailable,
`PLAYWRIGHT_CHANNEL=chrome` (or `msedge`) runs the installed browser.
`PLAYWRIGHT_PORT` moves the test server off port 3000.

## Search measurements

Measured on 7 December 2026 on synthetic data in an isolated PostgreSQL 17
cluster: 20,000 approved products (a quarter each in English, Persian, German
and Turkish, 40-word descriptions drawn from small vocabularies, 10% of Persian
text typed with Arabic letters), 50 brands, 20 categories and, on the branch,
6,051 published translations. Requests went through the real
`GET /api/products/products/?search=…&page_size=20` view with Django's test
client: one warm-up request, then 7 timed requests. The table shows the median
and the slowest of the 7 runs ("max"), plus the result count. The script is
`perf_search.py` (kept with the verification resources, not in the repository).

| Term (page language) | `main` | Branch, no trigram indexes | Branch, expression indexes only | Branch, final (stored folded descriptions) |
| --- | --- | --- | --- | --- |
| کتاب (en) | 4,747 · 225 ms · max 236 | 6,538 · 3,908 ms · max 4,264 | 6,538 · 4,023 ms · max 4,206 | 6,538 · **398 ms** · max 407 |
| كتاب, Arabic letters (fa) | 544 · 78 ms · max 84 | 6,538 · 3,960 ms · max 4,128 | 6,538 · 4,026 ms · max 4,073 | 6,538 · **412 ms** · max 418 |
| strasse (en) | 0 · 27 ms · max 28 | 6,567 · 4,718 ms · max 5,261 | 6,567 · 2,086 ms · max 2,117 | 6,567 · **201 ms** · max 208 |
| istanbul (fa) | 0 · 25 ms · max 27 | 6,415 · 3,932 ms · max 4,175 | 6,415 · 2,068 ms · max 2,813 | 6,415 · **196 ms** · max 202 |
| ÇAY (en) | 0 · 28 ms · max 31 | 6,732 · 5,339 ms · max 5,524 | 6,732 · 2,236 ms · max 2,394 | 6,732 · **167 ms** · max 173 |
| notebook (en) | 4,924 · 252 ms · max 264 | 6,454 · 4,093 ms · max 4,612 | 6,454 · 2,283 ms · max 2,321 | 6,454 · **202 ms** · max 210 |
| no match (en) | 0 · 24 ms · max 27 | 0 · 1,490 ms · max 1,535 | 0 · 12 ms · max 13 | 0 · **10 ms** · max 10 |

What the numbers show:

- **Matching.** `main` misses Arabic-letter spellings (544 results instead of
  4,747), `strasse` for *Straße*, `istanbul` for *İstanbul* and `ÇAY` for
  *çay*, and never finds translated text. The branch finds all of them; that
  is why its counts are higher.
- **First implementation.** Folding with expression indexes only was 8 to 20
  times slower than `main`. The indexes find candidate rows, but PostgreSQL
  rechecks each candidate by folding its whole description again. The
  relevance score also folded every matched description, and the page count
  computed that score without using it.
- **Final implementation.**
  - `description_folded` is a stored generated column on products and
    product translations, so rechecks compare text that was folded once, on
    write.
  - Ranking uses only the short fields (name, SKU, brand and the translated
    name). Description-only matches still match; they just rank after name
    matches and then by date.
  - The page count no longer computes the relevance score.
  - Result: Latin-script searches are faster than `main` while returning
    more results, a search with no matches is 2.5× faster, and the Persian
    term costs about 1.8× `main` while returning 38% more results.
- **Persian terms.** On this data the Persian term matches about a third of
  all products, so the planner prefers one sequential scan over the trigram
  index. Real catalogs with more varied text match far fewer rows.
- **Storage.** The stored column roughly doubles the size of description
  text in `products_product` and `products_producttranslation`.
- **Migration cost.** Adding the column rewrites both tables once during
  `products 0014`.

## Known limitations

- Dates use the Gregorian calendar in every language (a product decision for
  this release).
- Prices are IRR in every language; there is no currency conversion.
- Brands have a translation API but no translation editor in the interface yet.
- Navigation menus (the containers) are not translatable; their items are.
- Machine translation is out of scope: every translation is entered by people.
- Stored history and audit text (order history notes, shipment and incident
  events, payment events, audit log descriptions, admin-only messages) stays in
  English, because it is recorded once and read by many people.
- A review rejected without a reason uses the English fallback
  "No reason provided." inside otherwise translated notifications.
- The fa, de and tr translations were drafted for this change and checked by
  automated tests. They have not been reviewed by native-speaker translators.
  (see the glossary).
