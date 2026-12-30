# MallByte design system — "Ink & Ember"

MallByte reads as an editorial marketplace: warm paper surfaces, near-black ink for structure and primary actions, and a single ember accent for brand moments, discounts and the active indicator. Product imagery carries colour; the interface stays quiet around it. Published CMS content remains authoritative; presentation must not invent currencies, delivery promises, testimonials, or operational capabilities.

## Appearance

Choose **Light**, **Dark** or **System** from Appearance in the desktop header, the mobile menu or the sign-in page. The shared header also serves customer accounts, seller workspaces, administration and the Super Admin Console. System is the default and follows the operating system while the page is open.

The root layout loads `public/appearance-v1.js` from the same origin before the body is parsed. This small, synchronous script reads `mallbyte.appearance` from local storage, sets `data-appearance` to the selection and `data-theme` to the resolved light or dark palette, and maintains the browser's theme-color metadata. It works before the React bundle loads. Keep this asset in the standalone image when packaging the frontend. The standard Dockerfile already copies public assets. A future incompatible bootstrap can use a new versioned filename.

The selection is local to the browser profile and origin, survives login and logout, and synchronizes through browser storage events. Clearing site storage restores System. Blocked storage lets the current document retain its selection until reload. Without JavaScript, the CSS follows the browser's preferred color scheme. The React selector subscribes to preference changes with `useSyncExternalStore`. The rest of the page responds through CSS. Static routes retain their existing render and cache behavior. Normal deployment installs the feature without migrations, environment flags, changes to CSP or manual configuration.

## Tokens

`src/app/globals.css` defines both palettes using CSS `light-dark()` and `color-scheme`. Tailwind 4 exposes semantic utilities through `@theme inline`. Prefer semantic pairs for new controls and surfaces.

| Purpose | Utility or token | Light | Dark |
| --- | --- | --- | --- |
| Canvas and primary text | `bg-background text-foreground` | #f7f5f0 / #1c1b19 | #141312 / #f5f1eb |
| Card, elevated panel, image well | `bg-surface`, `bg-raised`, `bg-sunken` | #ffffff / #ffffff / #f1efea | #1d1b19 / #282420 / #23201d |
| Supporting and muted text | `text-secondary`, `text-muted` | #504c45 / #6b675f | #d1c9bf / #b8b0a6 |
| Primary action | `bg-ink text-on-action` | #121211 / #ffffff | #f5f1eb / #201913 |
| Brand action | `bg-brand text-on-brand` | #c93d0b / #ffffff | #f58a5b / #231811 |
| Input boundary and focus | `border-control-line`, `outline-focus` | #837e75 / #a8340d | #898073 / #ffa877 |

Use the status foreground with its matching soft background and a visible status label. Use the shared input, button, badge, table and skeleton recipes for validation, active, selected, loading and disabled states. Decorative dividers can use the quieter line tokens. Give focus indicators and essential control boundaries at least 3:1 contrast, large text at least 3:1 and normal text at least 4.5:1 on its actual surface.

Legacy neutral and ember utilities have coordinated ramps for each palette. For a permanent ink panel or inverse brand mark, use the fixed `editorial-ink`, `editorial-detail`, `editorial-muted` and `editorial-accent` colors. In the production CSS, an inherited token can already be resolved at the document root before a nested color scheme applies. Keep product photography, image variants and responsive source selection intact. Check authored CMS colors against the panel behind the text. Recharts labels, axes, series, grid and tooltips use CSS variables from the same palette. Keep labels and accessible data tables when adding series.

Use logical start/end alignment for new controls, keep selector geometry stable, and test keyboard focus, native controls, reduced motion and narrow layouts in both palettes. The design uses the existing 12px control radius, 14px card radius and low-contrast layered shadows.

## Typography

Fonts are self-hosted via `next/font/local` (SIL OFL, see `src/app/fonts/LICENSE-fonts.txt`); no runtime font CDN.

- **Geist** (variable) — all UI text. Body 14–16px, workspace headings semibold with tight tracking.
- **Vazirmatn** covers Persian body and display text. Preserve RTL alignment and isolate English language names in LTR.
- **Instrument Serif** — editorial display only: storefront section titles, hero, product names, customer account titles (`.mb-display`, `font-display`). Use the italic for a single emphasised word, not whole sentences.
- **Geist Mono** — order numbers and codes.

Numbers in tables and stats use tabular figures (`data-numeric` or any `table`).

## Components

`src/components/ui`:

- `Button` / `buttonStyles` — `primary` (ink), `accent` (ember), `secondary`, `quiet`, `danger`, `inverse`; sizes `default`, `small`, `large`, `icon`. All ≥44px high except `mb-btn-sm` (36px). `loading` keeps the label and sets `aria-busy`.
- `Input`, `Select`, `Textarea`, `Field` — shared control recipe (`controlStyles`), visible focus ring, `aria-invalid` styling.
- `Badge`, `StatusBadge`, `statusTone` — maps API lifecycle values (order, payment, shipment, return, seller, CMS) to tones, label from the API's display text.
- `Card`, `CardHeader`, `StatCard`, `PageHeader`, `Breadcrumbs`.
- `Skeleton`, `PagePlaceholder` (a page while a route guard waits), `EmptyState`, `Notice` (danger → `role="alert"`, others → `role="status"`).
- `Price`, `Rating`, `formatAmount`, `discountPercent` — amounts are shown as plain numbers because catalog endpoints return no currency; currencies appear only where the API supplies them (payments, finance).
- `Pagination` — server-paginated list footer: polite summary plus previous/next buttons whose text is caller-provided, so each list keeps a specific accessible name (`Next audit actions`, `Previous returns`).
- `DetailList`, `TableFrame`, `Timeline`, `MetricInline` (`data-display.tsx`) — description lists for facts (empty values render an em dash), a card-framed horizontally scrolling table, a vertical event history with tone dots, and a compact metric strip.
- Use [TableScroll](../src/components/ui/table-scroll.tsx) around a wide native table. Pass its translated title as `label`. `TableFrame` accepts the same label and adds the card. Only an overflowing table adds a keyboard stop and a localized hint. Keep the table, caption and column headers intact.
- `SegmentedNav` uses `aria-current="page"`. It reveals the active link inside the horizontal scroller without moving keyboard focus or the document. Account and workspace navigation follow the same rule.
- `ConfirmDialog`, `dialogOverlayClass`, `dialogPanelClass` — confirmation built on `AccessibleDialog`; bottom sheet on phones, centred on larger screens. With `reasonLabel` + `reasonMinLength` the confirm action stays disabled until a reason is long enough.

Legacy markup uses the CSS recipes `.mb-control`, `.mb-select`, `.mb-btn` (`-primary`, `-secondary`, `-danger`, `-success`, `-sm`), `.mb-card`, `.mb-eyebrow`, `.mb-table`, `.mb-skeleton`, `.mb-container`. New code should prefer the React components.

## Layout and frames

- Storefront pages use `.mb-container` (88rem max, 16/24/32px gutters).
- `SiteShell` renders the header, the menus and the footer. The areas `(customer)`, `(seller)`, `(admin)/admin` and `products` render it once, in their layout, so it stays in place while their pages change. A page of these areas must not render its own; `src/components/layout/__tests__/area-frames.test.ts` checks this. Every other page with a frame renders `SiteShell` itself. The seller layout also keeps its pages rendered on request, because the browser fetches prerendered pages in advance with all their scripts.
- State in the frame outlives a page. Menus use `useOpenOnPage`, which closes them on the next page. Effects that load frame data depend on `useFrameVersion`, which changes with the first page after five minutes. The cart and the unread notifications are also read again when the visitor returns to the tab, and the unread notifications with the first page after a change made in this tab. The header skips cart refreshes during a queued write or checkout. A late refresh cannot replace a page result, a newer refresh or a failed write’s recovery state.
- `GlobalBanner` is the first element of every page that shows announcements.
- `ShellFrame` (inside `SiteShell`) chooses the frame from the route: customer account routes get the account sidebar (horizontal rail below `lg`); seller workspace routes and admin/warehouse routes get `WorkspaceShell` with grouped navigation from `workspace-nav.ts`. Chrome is only shown to identities whose role matches; route guards and the API still make every access decision.
- Inside frames, the frame owns spacing; legacy page `<main>` padding is neutralised in CSS.
- Wide tables scroll inside their own container. Use the minimum width the columns need. Check the first and last actions in both directions.
- Workspaces use a quiet utility footer; the storefront uses the full ink footer.

## Operational screen patterns

The deep workspace screens (super admin, CMS, support, notifications, seller products and orders, returns, inventory, shipping, finance and observability) share these patterns:

- **Header.** `PageHeader` with eyebrow, workspace-scale title, one-sentence description and primary actions; detail pages add breadcrumbs and show identifiers (order, return, shipment, ticket numbers) in Geist Mono next to a `StatusBadge`.
- **Summary.** A row of `StatCard`s only for figures the API already returns; a stat's label and value share one container. Tones: `ink` for the headline figure, `brand` when a queue needs attention.
- **Lists.** A filter toolbar (search, labelled selects, toggles) above a framed `mb-table`: right-aligned tabular numbers, status badges with text, a quiet secondary action per row, `Pagination` in the card footer. Filters that only apply to the loaded page say so.
- **Details.** Main column with content cards (items, timeline, conversation) and a sticky aside with the summary and an **Actions** card on `lg`; a single column on phones. Consequential transitions confirm through `ConfirmDialog`.
- **Forms.** Titled card sections with label, hint and inline error; required fields marked; the submit area lives in a sticky aside on desktop and at the end of the flow on phones.
- **Conversation.** Messages align by author (own messages right, tinted), with internal notes in amber and a composer card that explains who will see the message.
- **Charts.** Recharts colours come from `CHART_COLORS` in `features/insights/components/insight-kit.tsx` (ember, ink, neutral), series are distinguished by line style as well as colour, and every chart offers its data as a table.

## Interaction and accessibility

- Visible 2px ember focus outline on every interactive element; skip link to `#main-content`.
- `HeaderPreferences` groups the globe and English language name with the appearance icon from `sm` upward. Below `sm` the group is in the mobile menu. Native selects retain keyboard behavior and localized labels. Sun, Moon and Monitor represent Light, Dark and System.
- Escape closes the mobile header menu and restores focus. Below `lg`, the catalog waits for the filter panel before fetching reference options. Successful filter submission on phones returns focus to results. Invalid prices keep existing results and link both inputs to the error. Sorting still applies immediately for valid ranges.
- Keep featured products eager. The two lower home sections reserve their space and request items on approach or keyboard focus. A browser without intersection observation loads both immediately. Use still product skeletons to reserve each row without repainting every frame while the visitor stays above the fold.
- Repeated actions such as adjusting cart quantities, removing saved products and voting on reviews refer to their product or review with `aria-describedby`. Retain the localized action name.
- Motion is limited to short transitions and image hover scale; `prefers-reduced-motion` disables them.
- Loading, empty and error states are distinct: skeletons with `role="status"`, empty states with a next action, errors with recovery actions.
- A waiting page keeps the places of the loaded one: navigation, heading and main blocks. When the session or the data arrives, target cumulative layout shift of 0.1 or less. The waiting frame depends on the route only and names no role, link or person. Write each placeholder as its own component: React then replaces its elements instead of moving them into the loaded page.
- Placeholders that wait for the session stand still (`<Skeleton still />`). The browser paints them before it has started the page, and their moving shine delayed the session check. Placeholders that wait for the page's own data keep the shine.
- Native selects, dates and scrollbars follow the resolved document color scheme.

## Verification

See the [appearance verification report](../../docs/appearance/README.md) for reproduction commands, measured results, screenshots and browser coverage.

Deep-screen evidence from the Playwright suite (mocked API data, 390/834/1440px) lives in `docs/ui-evidence/phase4/`; `e2e/deep-screens.spec.ts` also asserts that those pages never scroll horizontally. Before/after evidence for this redesign lives in `docs/ui-evidence/redesign/` (captured against a local `mallbyte-api` on SQLite with seeded demo data and procedurally generated product illustrations — not production content). Validate unit tests, TypeScript, lint, Playwright (mocked API) and a production build before merging.
