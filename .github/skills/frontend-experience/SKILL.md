---
name: frontend-experience
description: Builds Mallbyte Next.js and React interfaces with accessible, localized UX. Use when changing frontend routes, server or client components, state, feature APIs, forms, hydration, design-system use, layout, themes, responsive behavior, RTL or translations.
---

# Frontend experience

Scope: `frontend/src/` and `frontend/messages/`. The app uses Next.js 16 App Router, React 19, strict TypeScript, Tailwind CSS 4 and next-intl. Follow the in-repository Ink & Ember UI kit; do not add another UI framework.

## Implementation

1. Find the route in `src/app/[locale]/`, the owning feature in `src/features/<domain>/`, and existing UI primitives in `src/components/ui/`.
2. Keep route files thin and server-rendered. Put `"use client"` on the smallest component that needs state or browser APIs. Private data loads in the browser, because the access token lives only in memory.
3. The first client render must equal the server HTML. Read storage, media queries, the clock and random values after mount or through `useSyncExternalStore`. `suppressHydrationWarning` belongs only on `<html>`.
4. Use the existing API client/endpoints and types. Add a Zustand store only for state several routes share, and discard responses that arrive after a session change.
5. Use `@/i18n/navigation` for locale-aware navigation and literal translation namespaces. English is the source; add every key to `messages/en`, `fa`, `de` and `tr`.
6. Treat route guards as presentation; never use them instead of API authorization. Keep tokens out of URLs, logs and browser storage.

## Interface quality

1. `src/app/globals.css` and `docs/design-system.md` in `frontend/` are current. The root `design/` folder is an archive of an older revision: use it for intent, report differences and do not change the product to match it.
2. Use semantic tokens such as `bg-surface`, `text-muted` and `bg-ink text-on-action`, the documented type roles and the spacing of neighbouring screens. Reuse shared components instead of adding a variant.
3. Give every view loading, empty, error and denied states with a next step. Confirm consequential actions. Show a currency only where the API returns one.
4. Use logical CSS utilities, `useFormat()` for localized values and `<Ltr>` for identifiers. Preserve keyboard access, visible focus, announced async states, 44 px targets, contrast in both palettes and reduced motion.
5. Check 390, 834 and 1440 px, plus 375, 768, 1024 and 1920 px for the shared header and preferences, in English and Persian, light and dark. The page never scrolls sideways.

## References and validation

Read `frontend/README.md`, `frontend/docs/design-system.md`, `docs/architecture/adr/0006-client-rendered-frontend.md`, `docs/i18n/README.md` and `docs/i18n/conventions.md`.

From `frontend/`:

```sh
npm run test:run
npx vitest run src/features/auth
npx vitest run src/i18n
npm run lint
npm run typecheck
npm run build
```

Replace `src/features/auth` with the changed feature directory for a focused run. Run the production build when route or rendering behavior changes. State which widths, languages and themes you looked at.
