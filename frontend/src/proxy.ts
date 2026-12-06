import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";

import { LOCALE_COOKIE, routing } from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);

/**
 * Locale negotiation for page requests (Next.js 16 proxy convention).
 *
 * - `/fa/products/12?page=2` renders directly in Persian.
 * - `/products/12?page=2` redirects (307) to the explicit choice stored in the `NEXT_LOCALE`
 *   cookie, else the best `Accept-Language` match, else English, keeping the path and query
 *   string. Browsers keep any `#fragment` across the redirect.
 * - Unsupported prefixes such as `/xx/products` are treated as unprefixed paths, so they never
 *   select a locale and end on the localized not-found page.
 * - Next.js internals, static and metadata files (anything with a file extension) and
 *   API-style paths are excluded below and never redirected.
 * - Redirect targets are always same-origin relative paths built from the request path.
 */
export default function proxy(request: NextRequest) {
  return keepExplicitLocaleChoice(handleI18nRouting(request));
}

/*
 * next-intl stores the locale of every document request in the cookie. Here the cookie holds
 * only an explicit choice made with the language selector (written on the client), so opening
 * a shared `/de/...` link never replaces a visitor's chosen language for later unprefixed
 * visits. Reading the cookie is unchanged.
 */
function keepExplicitLocaleChoice<T extends Response>(response: T): T {
  const cookies = response.headers.getSetCookie();
  const kept = cookies.filter((cookie) => !cookie.startsWith(`${LOCALE_COOKIE}=`));
  if (kept.length !== cookies.length) {
    response.headers.delete("set-cookie");
    for (const cookie of kept) response.headers.append("set-cookie", cookie);
  }
  return response;
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|healthz|.*\\..*).*)"],
};
