# ADR-0006: Client-rendered Next.js app with in-memory access token and SSR for public content and metadata

- **Status:** Inferred, in effect
- **Date:** reconstructed 2026-12-14 from baseline `9f5f2cf`

## Context

Most screens are authenticated workspaces; the refresh token must not be readable by scripts.

## Decision (as implemented)

Route files under `frontend/src/app/[locale]/` render feature components; authenticated data is fetched in the browser through `frontend/src/lib/api/client.ts`. The access token is kept in memory and only a logout marker is persisted (`frontend/src/lib/auth/session-storage.ts`); the refresh token is an HttpOnly cookie scoped to `/api/auth/`. Server-side fetches include public CMS page bodies, product and CMS metadata and sitemap data. Zustand holds only cross-route state (auth, cart, notifications).

## Consequences

- No server-side session store or token handling in Next.js.
- Access control in the UI is presentational; the API is the authority.
- SEO-relevant metadata is server-rendered; page bodies of authenticated areas are client-rendered.
