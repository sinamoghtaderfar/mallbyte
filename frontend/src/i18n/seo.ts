import type { Metadata } from "next";

import { LOCALE_DEFINITIONS, LOCALES, type AppLocale } from "./locales";

/**
 * Absolute origin used for canonical, hreflang, Open Graph and sitemap URLs.
 *
 * Set `SITE_URL` (for example `https://shop.example.com`) on the frontend server. Without it the
 * development origin is used. Request headers are never used, so a forged Host header cannot
 * change canonical links.
 */
export function siteOrigin(): URL {
  const configured = process.env.SITE_URL?.trim();
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === "https:" || url.protocol === "http:") return new URL(url.origin);
    } catch {
      /* fall through to the development origin */
    }
  }
  return new URL(`http://localhost:${process.env.PORT || 3000}`);
}

/** `pathname` without a locale prefix, always starting with "/" ("/" for the home page). */
function normalizePath(pathname: string) {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return path === "/" ? "" : path.replace(/\/+$/, "");
}

export function localizedPath(locale: AppLocale, pathname: string) {
  return `/${locale}${normalizePath(pathname)}`;
}

/**
 * Canonical and hreflang links for a public page that exists in every interface language.
 * `x-default` points to the unprefixed URL, which redirects by the visitor's explicit choice,
 * then their browser languages, then English.
 */
export function localizedAlternates(locale: AppLocale, pathname: string): NonNullable<Metadata["alternates"]> {
  const path = normalizePath(pathname);
  const languages: Record<string, string> = {};
  for (const code of LOCALES) languages[code] = localizedPath(code, path);
  languages["x-default"] = path || "/";
  return { canonical: localizedPath(locale, path), languages };
}

/** Open Graph `locale` and `alternateLocale` for the route locale. */
export function openGraphLocales(locale: AppLocale) {
  return {
    locale: LOCALE_DEFINITIONS[locale].openGraphLocale,
    alternateLocale: LOCALES.filter((code) => code !== locale).map((code) => LOCALE_DEFINITIONS[code].openGraphLocale),
  };
}

/** Metadata for routes that must never be indexed (accounts, checkout, workspaces). */
export const PRIVATE_ROUTE_METADATA: Metadata = { robots: { index: false, follow: false } };

