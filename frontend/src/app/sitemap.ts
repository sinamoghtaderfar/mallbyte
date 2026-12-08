import type { MetadataRoute } from "next";

import { LOCALES } from "@/i18n/locales";
import { localizedAlternates, siteOrigin } from "@/i18n/seo";
import { getPublicApiBaseUrl } from "@/lib/api/origin";

/** Rebuilt at most hourly; the catalog part is bounded so a large store never stalls it. */
export const revalidate = 3600;

const STATIC_PATHS = ["/", "/products", "/faq"];
const MAX_PAGES = 10;

type Page<T> = { results?: T[]; next?: string | null } | T[];

/** Anonymous reads only: the sitemap never lists drafts, private or unapproved records. */
async function collect<T>(path: string): Promise<T[]> {
  const root = process.env.INTERNAL_API_BASE_URL?.replace(/\/$/, "") || getPublicApiBaseUrl();
  const rows: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    try {
      const separator = path.includes("?") ? "&" : "?";
      const response = await fetch(`${root}${path}${separator}page=${page}`, {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) break;
      const data = (await response.json()) as Page<T>;
      if (Array.isArray(data)) return rows.concat(data);
      rows.push(...(data.results ?? []));
      if (!data.next) break;
    } catch {
      break;
    }
  }
  return rows;
}

function entries(path: string, origin: URL, extra: Partial<MetadataRoute.Sitemap[number]> = {}): MetadataRoute.Sitemap {
  return LOCALES.map((locale) => {
    const alternates = localizedAlternates(locale, path);
    const languages = Object.fromEntries(
      Object.entries(alternates.languages ?? {}).map(([code, href]) => [code, new URL(String(href), origin).href]),
    );
    return {
      url: new URL(String(alternates.canonical), origin).href,
      alternates: { languages },
      ...extra,
    };
  });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  const [pages, products] = await Promise.all([
    collect<{ slug: string; updated_at?: string }>("/api/content/pages/"),
    collect<{ id: number }>("/api/products/products/?ordering=-created_at"),
  ]);
  return [
    ...STATIC_PATHS.flatMap((path) => entries(path, origin)),
    ...pages.map((page) => entries(`/pages/${encodeURIComponent(page.slug)}`, origin, page.updated_at ? { lastModified: page.updated_at } : {})).flat(),
    ...products.map((product) => entries(`/products/${product.id}`, origin)).flat(),
  ];
}
