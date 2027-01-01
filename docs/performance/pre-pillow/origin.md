## P3 · Browser and API on one origin

The [audit on #43](https://github.com/sinamoghtaderfar/mallbyte/blob/d9cb9fa14080ddc1157f4c3f1928b8782f90e592/docs/performance/results/pages.json) records 4 desktop preflights for cart, 5 for checkout, 6 for profile and orders, 5 for seller dashboard and Persian seller orders, and 7 for seller analytics. The visitor routes recorded zero. `scripts/benchmark/pages.cjs:121,170` counts OPTIONS separately. These are first-load network requests. Their number alone does not establish a wall-clock saving.

**Feasibility.** Existing build inputs already allow equal canonical HTTPS origins. See `.github/workflows/deploy.yml:94–101,109–116`, `deploy/compose.remote.yaml:18–25` and `frontend/src/lib/api/origin.ts:1–3`. Set both public origins to the storefront origin without an extra path. Rebuild the frontend. The browser already requests `/api/…`. The locale matcher at `frontend/src/proxy.ts:41–43` excludes API paths but supplies no API proxy. The TLS edge belongs to the operator. Switching the build input alone can send requests to Next.js instead of the API.

**Staging requirements before adoption**

1. Route `/api/`, `/healthz/`, public `/media/` and backend `/static/` through the private gateway. Keep the storefront, `/auth`, locale paths and `/_next/` on Next.js. Retain the private media denials, sandbox and nosniff headers, upload limits, auth compression exclusion and trusted header replacement from #55. Preserve the deployment health probes at `.github/workflows/deploy.yml:145–163`.
2. Keep exact host, CSRF and CORS allowlists, HTTPS, secure cookies and an SSR-reachable API origin. Preserve the HttpOnly refresh cookie scope `/api/auth/` and account isolation. Check login, MFA, refresh, logout across tabs, API denials, localized media and protected downloads. A hostname change may require signing in again. Avoid broadening the cookie domain. Keep identity-specific responses out of shared caches.
3. Compare fresh browser contexts and warm navigation separately with identical synthetic users, data and locale. Require zero API preflights on the single-origin route and equivalent responses. Keep the previous host routes available for existing bundles during a transition. Roll back with the previous frontend digest and matching route map.

The change requires operator approval and a staging rehearsal. No shared proxy, deployment settings or production origins were changed.
