import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { GlobalBanner } from "@/features/content/components/storefront-banners";
import { getCatalogHeader } from "@/features/products/catalog-header";
import { ProductList } from "@/features/products/components/product-list";
import { routing } from "@/i18n/routing";
import { localizedAlternates } from "@/i18n/seo";

/* Filtered and paginated views share the catalog's canonical URL. */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "products.list" });
  return { title: t("title"), description: t("description"), alternates: localizedAlternates(locale, "/products") };
}

export default async function ProductsPage({ params: route, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await route;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
    else if (value?.length) params.set(key, value[0]);
  }
  const header = await getCatalogHeader(params.get("category") ?? "", hasLocale(routing.locales, locale) ? locale : routing.defaultLocale);
  return (
    <>
      <GlobalBanner banners={header?.globalBanners} />
      <main className="mb-container pb-24 pt-10 sm:pt-14">
        <ProductList key={header?.target} initialSearch={params.size ? "?" + params.toString() : ""} header={header} />
      </main>
    </>
  );
}
