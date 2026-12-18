# Implementation and handoff

## Source boundary

[Repository snapshot](https://github.com/sinamoghtaderfar/mallbyte/tree/58adaeb05dacc14afcb036221efe6a3eee746db3) · frontend tree cf0ac1c40924f5e73f49a8c7b2ff4429d57e5630 · backend tree 451c424d883b75a3c0bd211fe2c013e33f63cab1.

The source of the page inventory is frontend/src/app/[locale]/**/page.tsx. Remove route groups and the locale for a logical path. Substitute sample identifiers only in the demo URL. A dynamic product ID, slug or order number represents a template. The same template can have multiple states. Framework metadata, robots and sitemap handlers are outside the interactive route count. The localized catch-all is MB02. The outer file-like 404, locale error boundary and article loading/error boundaries are framework fallbacks without separate route IDs. The browser set includes representative failure and loading examples. It does not enumerate every failure branch or data combination.

## Frontend layers

| Code area under frontend/src | Responsibility | Design evidence |
|---|---|---|
| app/layout.tsx and app/[locale]/layout.tsx | Next.js App Router, shared styles, locale, font and provider context | Document language, direction, theme and route groups |
| components/layout | Shared header, account links, workspace navigation and content width | Header, Preferences, Search, Workspace sidebar and Section navigation patterns |
| components/ui | Controls, feedback, dialogs and data presentation | State specimens, alert, table and modal contexts |
| features | React views and domain operations | Route modules keyed by frame in the matrices |
| i18n | next-intl navigation, language names, routing and formatting | English language options, Persian direction and per-locale catalog |
| features/auth and features/rbac | Session state, route guards, account roles and permissions | Protected views and capability-filtered links |
| lib/api | API transport and endpoint contracts | Local response fixtures populate the production frontend |

The package was assembled against a matching production build of Next.js 16 and React 19. Tailwind utility classes and globals.css supply layout, theme and interaction rules. Lucide supplies icons, Recharts powers charts, Zustand holds client state and Axios connects to API endpoints. Form implementations vary by feature. Component and route mappings are based on the source tree, with the running frontend used for geometry and visuals.

## Navigation and access

[Role diagram](../07_Information_Architecture/navigation.svg) · [capability values](../07_Information_Architecture/workspace-permissions.json) · [route coverage](../07_Information_Architecture/route-coverage.csv)

- Guest access covers the store, catalog, product, FAQ, CMS article and email sign-in. Header links may lead to guarded pages. A visible link alone is not evidence that an action will succeed.
- Authenticated customers have profile, addresses, cart, checkout, orders, payment, returns, wishlist, recently viewed, notification, seller application and support surfaces. The support examples include a seeded ticket context.
- Seller status is independent of admin identity. The seller workspace exposes store, catalog, orders, returns, reporting, finance and offboarding. Application approval is a separate decision.
- Staff status, superuser status or capabilities can expose admin tools. The workspace helper grants superusers all workspace links and otherwise checks whether **any** listed capability matches. Check the relevant route wrapper and action-level permission independently. Super Admin uses additional restrictions. Roles, product review and audit are console panels. MB57 is a user-management entry to the same console architecture.
- The finance workspace and platform finance view are separate. Warehouse transfers use /warehouse/transfers. Content editors and stock adjustments are overlays. Analytics, cash flow, audit monitoring, observability and operational workflows have different information and permission scopes.

## Flow boundaries

Authentication and account creation share the email flow at MB03. The form source also handles privileged password setup, setup code, MFA challenge, recovery and saving recovery codes. No separate registration or general password-reset page was discovered. Only safe email and code examples appear in the gallery. No real authentication challenge, QR seed or recovery codes are shipped.

Search, category, filters and sort are states of MB06. Product moderation, permissions, audit and operations include console states. Do not add a route just because a panel has its own heading. See [flow diagrams](../06_User_Flows/index.html). Every diagram denotes a walkthrough with example states. Notes in the flow index identify decisions, alternatives and distinct records.

## Traceability workflow

1. Find MB06 in [route-coverage.csv](../07_Information_Architecture/route-coverage.csv). Inspect the route entry point, direct modules, PNG, alternate IDs and HTML. The [screen inventory](screen-inventory.json) includes resolved dimensions and headings.
2. Follow the [static import graph](route-imports.json) and [React module inventory](react-coverage.csv). The latter covers 205 non-test TSX modules, including framework boundaries. The graph follows local imports and layouts. Indirect dynamic references and conditionally rendered content need manual confirmation.
3. Filter [component families](components-to-code.csv) by Language, Appearance, Preferences and Header. Use [Figma mapping](figma-to-code.csv) for the corresponding variant or measured pattern. A measured object's original screen and all consuming frames are separate fields. A generic section or panel maps to its closest implementation family. Native fields and one-off constructions may be inline rather than separate React components.
4. Inspect the palette in [tokens.json](../12_Design_Tokens/tokens.json). Light precedes Dark in each pair. The [state library](../03_Components/index.html) is a normalized specification. Measured frame examples preserve feature-specific details. A specimen does not assert that every role, state or combination occurs on every screen.
5. The supplied test paths are review pointers based on file, feature or shared shell. Static reachability and a related test are not proof of test coverage. For header work inspect shared-navigation.spec.ts, i18n.spec.ts and appearance.spec.ts. For dialogs inspect dialog-keyboard.spec.ts. For protected entry and account behavior inspect auth-session.spec.ts and auth-mfa.spec.ts. This design review ran independent browser checks. It did not rerun the application's entire regression suite.

## Capture method

The browser loaded the production frontend with local demo data. A separate disposable PostgreSQL database and Django test request adapter supplied reads. The sample marketplace included 4 studios, 12 buyers, 36 products, 160 orders, 8 returns and 125 reviews. Auth context, OTP requests, notification examples, delayed or failed catalog responses and mock payment interactions were staged. The no-application seller-status response for a customer is expected. No real transaction, live communication or account change was performed.

Browser screenshots preserve the viewport. The offline DOM is stripped of the application runtime, forms cannot submit to production and shared resources use relative paths. Shape extraction records rendered positions, text runs, icon vectors, product images and visual relationships. Recurring sections become component masters when geometry and content match. Wireframes simplify hierarchy and cap repeated detail. Full SVG reconstructions share the same geometry model as the importer. Desktop font availability and rendering engines can affect the result.
