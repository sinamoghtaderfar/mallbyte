import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { SiteShell } from "@/components/layout/site-shell";
import { PublicContentPage } from "@/features/content/components/public-content-page";
import { GlobalBanner } from "@/features/content/components/storefront-banners";
import type { ContentPage } from "@/features/content/types";
import { routing } from "@/i18n/routing";
import { localizedAlternates } from "@/i18n/seo";
import { getPublicApiBaseUrl } from "@/lib/api/origin";

type Props = { params: Promise<{ locale: string; slug: string }> };
function routeLocale(locale: string) {
  return hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
}
/** The route locale is sent as Accept-Language so the API can return localized content. */
async function getPage(slug: string, locale: string): Promise<ContentPage | null> {
  const root = process.env.INTERNAL_API_BASE_URL?.replace(/\/$/, "") || getPublicApiBaseUrl();
  const response = await fetch(`${root}/api/content/pages/${encodeURIComponent(slug)}/`, { cache: "no-store", headers: { "Accept-Language": locale }, signal: AbortSignal.timeout(12000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("CMS page service unavailable");
  const page = await response.json() as ContentPage;
  return page.status === "published" && page.is_visible ? page : null;
}
/* The root layout's title template appends the brand (`storefront.meta.titleTemplate`). */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: requested, slug } = await params;
  const locale = routeLocale(requested);
  const page = await getPage(slug, locale);
  if (!page) {
    const t = await getTranslations({ locale, namespace: "errors" });
    return { title: t("notFound.title"), robots: { index: false } };
  }
  return {
    title: page.meta_title || page.title,
    description: page.meta_description || page.excerpt || undefined,
    keywords: page.meta_keywords || undefined,
    alternates: localizedAlternates(locale, `/pages/${encodeURIComponent(slug)}`),
    openGraph: { type: "article", title: page.meta_title || page.title },
  };
}
export default async function CmsPage({ params }: Props) {
  const { locale, slug } = await params;
  const page = await getPage(slug, routeLocale(locale));
  if (!page) notFound();
  return <SiteShell><GlobalBanner /><PublicContentPage page={page}/></SiteShell>;
}
