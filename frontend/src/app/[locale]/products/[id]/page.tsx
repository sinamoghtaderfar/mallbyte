import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { GlobalBanner } from "@/features/content/components/storefront-banners";
import { ProductDetail } from "@/features/products/components/product-detail";
import type { ProductDetail as Product } from "@/features/products/types";
import { routing } from "@/i18n/routing";
import { localizedAlternates } from "@/i18n/seo";
import { getPublicApiBaseUrl } from "@/lib/api/origin";

type Props = { params: Promise<{ locale: string; id: string }> };

/** Public product in the route language (published translation, else the original text). */
async function getPublicProduct(id: string, locale: string): Promise<Product | null> {
  if (!/^[1-9]\d{0,18}$/.test(id)) return null;
  const root = process.env.INTERNAL_API_BASE_URL?.replace(/\/$/, "") || getPublicApiBaseUrl();
  try {
    const response = await fetch(`${root}/api/products/products/${id}/`, {
      cache: "no-store",
      headers: { "Accept-Language": locale },
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    });
    return response.ok ? ((await response.json()) as Product) : null;
  } catch {
    return null;
  }
}

/* The root layout's title template appends the brand (`storefront.meta.titleTemplate`). */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const product = await getPublicProduct(id, locale);
  if (!product) {
    const t = await getTranslations({ locale, namespace: "errors" });
    return { title: t("notFound.title"), robots: { index: false } };
  }
  const image = product.images?.find((item) => item.is_main) ?? product.images?.[0];
  const description = product.meta_description || product.short_description || undefined;
  return {
    title: product.meta_title || product.name,
    description,
    alternates: localizedAlternates(locale, `/products/${id}`),
    openGraph: {
      title: product.meta_title || product.name,
      description,
      images: image ? [{ url: image.image, alt: image.alt_text || product.name }] : undefined,
    },
  };
}

export default function ProductDetailPage() {
  return (
    <>
      <GlobalBanner />
      <main className="mb-container pb-24 pt-8 sm:pt-10">
        <ProductDetail />
      </main>
    </>
  );
}
