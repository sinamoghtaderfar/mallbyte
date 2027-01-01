---
name: mallbyte-frontend
description: Next.js and React implementation rules for the Mallbyte web app in frontend/. Use when building or changing a route, page, feature module, server or client component, Zustand store, form, API call, session behavior, locale switching, translation message, hydration problem or theme preference. Use mallbyte-ui-ux for visual, accessibility and responsive quality.
---

# Mallbyte frontend

Scope: `frontend/src/`, `frontend/messages/`. Visual and interaction quality is in `mallbyte-ui-ux`; test commands are in `mallbyte-testing`; token and permission rules in `mallbyte-security`.

## Verified stack (from `frontend/package.json`)

Next.js 16 App Router (`output: "standalone"`), React 19, TypeScript strict, Tailwind CSS 4, next-intl 4, Axios, Zustand 5, React Hook Form with Zod, Recharts, lucide-react. Import alias `@/*` → `src/*`.

**Not used:** MUI or any other component library. Do not add MUI. The design system is the in-repo Ink & Ember kit in `src/components/ui/` with tokens in `src/app/globals.css`, documented in `frontend/docs/design-system.md`.

## Structure

- Routes: `src/app/[locale]/` with groups `(auth)`, `(customer)`, `(seller)`, `(admin)`, `(operations)` and public `products/`, `pages/`, `faq/`. Route files stay thin and render a feature component.
- Use `src/features/auth/admin-area-guards.ts` for admin presentation gates. Keep authorization on the API. Preserve the localized verification route and English selector names from `LOCALE_DEFINITIONS` in the compact preference group.
- Feature modules: `src/features/<domain>/` with `api.ts`, `types.ts`, helpers, `components/`, `__tests__/`.
- Shells and navigation: `src/components/layout/` (`shell-frame.tsx`, `workspace-shell.tsx`, `workspace-nav.ts`).
- API: `src/lib/api/client.ts` (bearer token, single refresh-on-401 retry), `endpoints.ts`, `errors.ts` (`getApiErrorMessage`).
- Global state uses Zustand stores named `<feature>-store.ts` inside feature modules (for example `src/features/cart/cart-store.ts`); list them with `grep -rl 'from "zustand"' frontend/src`. Screen data stays in component state. Add a store only for state shared across routes.

## Server and client components

- Pages and layouts are server components by default: they resolve params, set metadata and render a feature component. Put `"use client"` on the smallest component that needs state, effects or browser APIs.
- Private data loads in the browser, because the access token exists only in browser memory (ADR-0006). Server rendering reads public content: CMS pages, product metadata and catalog headings.
- `INTERNAL_API_BASE_URL` and other server-only values stay in server code. Props that cross into a client component are serialized and visible to the visitor.

## Hydration

- The first client render must match the server HTML. Storage, `window`, media queries, the clock and random values are read after mount, or through `useSyncExternalStore` with a server snapshot as in `src/features/appearance/appearance-selector.tsx`.
- `suppressHydrationWarning` belongs only on `<html>`, where `public/appearance-v1.js` sets the theme attributes before React starts. A mismatch anywhere else is a bug to fix.
- A server-rendered control can receive input before React attaches its handler. Make early input work or keep the control disabled until it does, and cover it with a browser test.

## Theme preference

`data-appearance` holds the choice (light, dark, system) and `data-theme` the resolved palette. The bootstrap script and the React selector must agree. Read colours from tokens, so components do not branch on the theme.

## Mandatory rules

- Reuse `src/components/ui` (Button, Input, Card, Badge/StatusBadge, PageHeader, Pagination, `useServerPage` for lists that the API pages, `TableScroll` for wide tables, AccessibleDialog, ConfirmDialog, states, Price, Ltr) before writing new primitives.
- Consequential actions (reject, suspend, cancel, delete, decide) confirm through `ConfirmDialog`.
- Every screen has loading (skeleton), empty (with next action) and inline error (with retry) states.
- Stores that fetch must respect the session generation in `src/lib/auth/session-storage.ts` so responses arriving after logout or account switch are discarded (see `cart-store.ts`).
- Branch on HTTP status, error codes and field names from the API, never on message text.
- The API calculates money. Show its amounts through `Price` or `useFormat()`, with a currency only where the API returns one. Never derive a charged, refunded or settled amount in the browser.
- Never put a secret in a `NEXT_PUBLIC_*` variable; `NEXT_PUBLIC_API_BASE_URL` is compiled into the browser bundle.

## Internationalization and RTL (summary; full rules in `docs/i18n/conventions.md`)

- Locales come only from `src/i18n/locales.ts` (`en`, `fa` RTL, `de`, `tr`). English in `messages/en/` is the source; add every key to every other locale in the same change.
- `useTranslations("<namespace>")` with a literal namespace; format numbers, money and dates only through `useFormat()` from `@/i18n/use-format`.
- Navigation imports come from `@/i18n/navigation`, with unprefixed paths.
- Logical Tailwind utilities only (`ms-*`, `pe-*`, `start-*`, `text-start`, `border-s`). Wrap identifiers, emails, URLs and codes in `<Ltr>`. Chart containers use `dir="ltr"`.
- Storefront routes receive the public namespaces, `(customer)` routes also the customer ones, workspaces all of them (`src/i18n/namespaces.ts`). `src/i18n/__tests__/route-namespaces.test.ts` enforces it.

## Accessibility and responsive design

- Labelled controls, visible focus, `aria-current` in navigation, `role="alert"`/`role="status"` for async results, 44px minimum touch targets on primary controls, reduced-motion support, status never conveyed by colour alone.
- Content screens work at 390, 834 and 1440 px without page-level horizontal scroll (`frontend/e2e/deep-screens.spec.ts`); wide tables scroll inside their own frame. Header, navigation and appearance work is also checked at 375, 768, 1024 and 1920 px. `mallbyte-ui-ux` has the full matrix.

## Common failure patterns

- Hard-coded English, `toLocaleString`, `new Intl.*` or `locale === "fa"` branches inside components.
- Physical `left`/`right`/`ml-*`/`pr-*` classes that break Persian layout.
- Rendering CMS content as HTML; it is rendered as text only.
- Showing English API `*_display` values instead of translating canonical enum values.
- Hiding a control client-side and assuming that secures the action.
- `"use client"` on a page or layout, which moves the whole subtree and its data into the browser bundle.

## Prohibited

- Changing token or session storage (owned by `mallbyte-security`).
- `dangerouslySetInnerHTML` for API or CMS content.
- New UI libraries, CSS frameworks or state libraries without an explicit request.

## Validation

From `frontend/`: the affected feature's tests, `npx vitest run src/i18n` when messages change, then `npm run lint`, `npm run build` and `npm run typecheck`. Check a changed journey in a browser and say whether the API was mocked or real.
