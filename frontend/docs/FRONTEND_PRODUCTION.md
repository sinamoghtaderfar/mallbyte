# Frontend Staging / Production Image

This repo can build a non-root Next.js standalone image. It does not
provision DNS/TLS, reverse proxies, real services or payment integrations.

## Build

```sh
docker build -f Dockerfile.production \
  --build-arg NEXT_PUBLIC_API_BASE_URL=https://staging-api.example.com \
  -t mallbyte-web:staging .
```

`NEXT_PUBLIC_API_BASE_URL` is embedded at **build time** by Next.js.
Build a distinct image for a distinct API origin. Do not reuse the
staging image in production without rebuilding and retesting.

The standalone server fetches published CMS pages at runtime. If the server
reaches Django through a different origin, set `INTERNAL_API_BASE_URL` to an
origin reachable from the web container. The staging Compose file forwards
this optional setting. When it is empty, the server uses the public API origin
compiled into the image. Include the internal hostname in Django's
`ALLOWED_HOSTS` if you use it.

Use a trusted HTTPS reverse proxy to terminate TLS and forward traffic
to loopback-bound port 3000. If the API is on another origin, ensure
Django CORS and cookie settings match the actual browser origins.

## Staging

Run from `frontend/`. The standalone file binds loopback 3000. Set `SITE_URL` for public metadata and separately set the API's `FRONTEND_URL` for verification links and product QR images. See [environment matching](../../docs/ports-and-environments.md) for the managed overlay and [release probes](../../docs/deployment.md) for localized redirects.

```sh
export NEXT_PUBLIC_API_BASE_URL=https://staging-api.example.com
export SITE_URL=https://staging.example.com
docker compose -f compose.staging.yaml config --quiet
docker compose -f compose.staging.yaml up -d --build
```

The image runs as a non-root account with dropped container capabilities. The filesystem remains writable for Next.js image/data caching; use an isolated runtime and explicit storage policy.
It only contains the standalone server, static assets and public files.

## Gates before production

- Frontend lint, unit tests, Next build and Playwright smoke checks green
- Real staging backend integrated and OTP/MFA login manually tested
- Auth refresh cookie behavior validated through HTTPS and actual origins
- No dev API URL embedded in the final production JS bundle
- Correct staging/production CSP, CORS, TLS and CSRF settings reviewed
- Browser checks for checkout, seller permissions and private data
- Approved monitoring, rollout and rollback plan

Never expose localhost development servers publicly or include any secret
in a `NEXT_PUBLIC_*` variable.
