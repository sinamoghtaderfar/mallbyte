import { defineRouting } from "next-intl/routing";

import { DEFAULT_LOCALE, LOCALES } from "./locales";

export const LOCALE_COOKIE = "NEXT_LOCALE";
/** One year: an explicit language choice survives browser restarts. */
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * Every page URL carries its locale (`/fa/products/12`). The proxy resolves unprefixed URLs from
 * the explicit choice cookie, then `Accept-Language`, then English, and redirects with the
 * original query string. hreflang alternates come from page metadata, never from a blanket
 * `Link` header, so private and unpublished pages never advertise translations.
 */
export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: "always",
  localeCookie: { name: LOCALE_COOKIE, maxAge: LOCALE_COOKIE_MAX_AGE, sameSite: "lax" },
  alternateLinks: false,
});
