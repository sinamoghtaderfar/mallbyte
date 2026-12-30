---
name: mallbyte-frontend
description: "Use when implementing Mallbyte App Router pages, server or client components, API clients, auth or cart state, locale switching, hydration fixes or message bundles. Use ui-ux for visual and keyboard interaction work."
---

# Mallbyte Storefront Engineering

Start at the [localized route tree](../../../frontend/src/app/%5Blocale%5D) and follow its screen into `frontend/src/features/`. Reuse feature API modules, typed responses and existing state owners. Keep server-only origins and secrets out of client code.

1. Keep route files as server components for metadata and messages, and put interaction in a client feature component. Add `"use client"` at the lowest component that needs it.
2. Trace the relevant [Axios client](../../../frontend/src/lib/api/client.ts), endpoint and error mapping. Keep credentials, route-derived `Accept-Language` and session generation checks. Refresh and logout use the separate session client to avoid recursive retries. Preserve in-memory access, HttpOnly refresh and the [account store](../../../frontend/src/features/auth/auth-store.ts). Add a Zustand store only for state that several routes share.
3. The first client render must equal the server HTML. Read storage, media queries, the clock and random values after mount or through `useSyncExternalStore` with a server snapshot. Fix a mismatch at its source. `suppressHydrationWarning` belongs only on `<html>`.
4. Use [localized navigation](../../../frontend/src/i18n/navigation.ts) and follow the [language selector](../../../frontend/src/features/language/language-selector.tsx). Preserve the logical path, query, fragment, cart and sign-in state. Keep English option names from `LOCALE_DEFINITIONS` and the localized field label. Respect the [device preference](../../../frontend/src/features/language/locale-preference.ts). A failed account preference update must not block a local switch.
5. Follow [i18n conventions](../../../docs/i18n/conventions.md). Add equivalent ICU keys and placeholders in `frontend/messages/` for en, de, fa and tr, then check [namespace loading](../../../frontend/src/i18n/namespaces.ts). Keep enum codes stable, use locale formatters and isolate LTR identifiers in Persian.
6. Check bootstrap, empty, loading, success, denied, expired and retry states. [Admin guards](../../../frontend/src/features/auth/admin-area-guards.ts) help navigation. The API must enforce access independently.

## Evidence

From `frontend/` select the feature tests plus the relevant shared checks.

```sh
npm run test:run -- src/i18n src/features/language src/lib/api/client.test.ts
npm run lint
npm run build
npm run typecheck
```

Verify a locale round trip, reload and failed request in a browser when applicable. Distinguish mocked and connected evidence. Report any route or translation branch left unverified.
