---
name: frontend-experience
description: Builds Mallbyte Next.js and React interfaces with accessible, localized UX. Use when changing frontend routes, components, feature APIs, forms, design-system use, RTL or translations.
---

# Frontend experience

Scope: `frontend/src/` and `frontend/messages/`. The app uses Next.js 16 App Router, React 19, strict TypeScript, Tailwind CSS 4 and next-intl. Follow the in-repository Ink & Ember UI kit; do not add another UI framework.

## Workflow

1. Find the route in `src/app/[locale]/`, the owning feature in `src/features/<domain>/`, and existing UI primitives in `src/components/ui/`.
2. Keep route files thin. Use the existing API client/endpoints and types; handle loading, empty, retryable and error states.
3. Use `@/i18n/navigation` for locale-aware navigation and literal translation namespaces. English is the source; add every key to `messages/en`, `fa`, `de` and `tr`.
4. Use logical CSS utilities, `useFormat()` for localized values and `<Ltr>` for identifiers. Preserve keyboard access, visible focus, announced async states, touch targets and narrow-screen layouts.
5. Treat route guards as presentation; never use them instead of API authorization. Keep tokens out of URLs, logs and browser storage.

## References and validation

Read `frontend/README.md`, `frontend/docs/design-system.md`, `docs/i18n/README.md` and `docs/i18n/conventions.md`.

From `frontend/`:

```sh
npm run test:run
npx vitest run src/features/auth
npx vitest run src/i18n
npm run lint
npm run typecheck
npm run build
```

Replace `src/features/auth` with the changed feature directory for a focused run. Run the production build when route or rendering behavior changes.
