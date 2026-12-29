import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { GlobalBanner } from "@/features/content/components/storefront-banners";
import { ProductDetail } from "@/features/products/components/product-detail";
import type { ProductDetail as Product } from "@/features/products/types";
import { routing } from "@/i18n/routing";
import { localizedAlternates } from "@/i18n/seo";
import { getPublicApiBaseUrl } from "@/lib/api/origin";

type Props = { params: Promise<{ locale: string; id: string }> };

/**
 * Public product in the route language (published translation, else the original text), or `null`
 * when the API answers 404: the product does not exist or is not public. Throws when the API gives
 * no usable answer, because that says nothing about the product.
 */
async function getPublicProduct(id: string, locale: string): Promise<Product | null> {
  if (!/^[1-9]\d{0,18}$/.test(id)) return null;
  const root = process.env.INTERNAL_API_BASE_URL?.replace(/\/$/, "") || getPublicApiBaseUrl();
  const response = await fetch(`${root}/api/products/products/${id}/`, {
    cache: "no-store",
    headers: { "Accept-Language": locale },
    redirect: "error",
    signal: AbortSignal.timeout(3000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The product service answered ${response.status}`);
  const product = (await response.json()) as Product | null;
  if (!product?.name) throw new Error("The product service sent no product");
  return product;
}

/* The root layout's title template appends the brand (`storefront.meta.titleTemplate`). */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const alternates = localizedAlternates(locale, `/products/${id}`);
  let product: Product | null;
  try {
    product = await getPublicProduct(id, locale);
  } catch {
    // The product may well exist: keep the layout's general title and never answer `noindex`.
    return { alternates };
  }
  if (!product) {
    const t = await getTranslations({ locale, namespace: "errors" });
    return { title: t("notFound.title"), robots: { index: false } };
  }
  const image = product.images?.find((item) => item.is_main) ?? product.images?.[0];
  const description = product.meta_description || product.short_description || undefined;
  return {
    title: product.meta_title || product.name,
    description,
    alternates,
    openGraph: {
      title: product.meta_title || product.name,
      description,
      images: image ? [{ url: image.image, alt: image.alt_text || product.name }] : undefined,
    },
  };
}

export default async function ProductDetailPage({ params }: Props) {
  // A valid ID may identify a draft visible only to its seller or a moderator.
  // An anonymous 404 is authoritative for indexing, not authenticated access.
  const { id } = await params;
  if (!/^[1-9]\d{0,18}$/.test(id)) notFound();
  return (
    <>
      <GlobalBanner />
      <main className="mb-container min-h-svh pb-24 pt-8 sm:pt-10">
        <ProductDetail />
      </main>
    </>
  );
}
