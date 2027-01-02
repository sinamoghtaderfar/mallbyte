"use client";

/* eslint-disable @next/next/no-img-element */
import { ResponsiveImage } from "@/lib/media/responsive-image";
import { ImageOff, LifeBuoy, PackageCheck, RotateCcw, ShieldCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { AccessibleDialog } from "@/components/ui/accessible-dialog";
import { buttonStyles } from "@/components/ui/button";
import { Ltr } from "@/components/ui/ltr";
import { Breadcrumbs } from "@/components/ui/page-header";
import { Price, Rating } from "@/components/ui/price";
import { Skeleton } from "@/components/ui/states";
import { contentLanguageProps } from "@/i18n/content-language";
import { EMPTY_VALUE } from "@/i18n/format";
import { useFormat } from "@/i18n/use-format";
import { getImageUrl } from "@/lib/media/image-url";

import { AddToCartButton } from "@/features/cart/components/add-to-cart-button";
import { BannerSlot } from "@/features/content/components/storefront-banners";
import { ProductReviewsSection } from "@/features/reviews/components/product-reviews-section";
import { WishlistButton } from "@/features/wishlist/components/wishlist-button";
import { Link } from "@/i18n/navigation";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { getApiErrorMessage } from "@/lib/api/errors";

import { getProduct, trackProductView } from "../api";
import { useProductLabels } from "../product-labels";
import type { ProductDetail as ProductDetailType } from "../types";
import { RelatedProductsSection } from "./related-products-section";

export function ProductDetail() {
  const t = useTranslations("products");
  const locale = useLocale();
  const tc = useTranslations("common");
  const tn = useTranslations("navigation");
  const format = useFormat();
  const { labelsOf } = useProductLabels();
  const params = useParams<{ id: string }>();
  const productId = params.id;

  const [product, setProduct] = useState<ProductDetailType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [enlarged, setEnlarged] = useState(false);
  const [activeImage, setActiveImage] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    async function loadProduct() {
      setIsLoading(true);
      setError("");

      try {
        const data = await getProduct(productId, controller.signal);
        if (!isMounted) return;

        void trackProductView(productId).catch(() => undefined);

        setProduct(data);
        setActiveImage(0);
        setEnlarged(false);
      } catch (loadError) {
        if (isMounted) {
          setError(getApiErrorMessage(loadError));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadProduct();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [productId]);

  if (isLoading) {
    return (
      <div key="product-placeholder" role="status">
        <span className="sr-only">{t("detail.loading")}</span>
        <Skeleton className="mb-6 h-5 w-2/3 max-w-xs sm:mb-8" />
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16">
          <Skeleton className="aspect-square rounded-3xl" />
          <div className="space-y-4 py-4">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-12 w-4/5" />
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-danger-line bg-danger-soft p-5 sm:p-8 text-center sm:p-10">
        <h1 className="text-xl font-semibold text-danger">
          {t("detail.loadError")}
        </h1>
        <p role="alert" className="mt-2 text-sm text-danger">{error}</p>

        <Link href="/products" className={buttonStyles({ className: "mt-6" })}>
          {t("detail.backToProducts")}
        </Link>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-line bg-surface p-10 text-center">
        <h1 className="text-xl font-semibold text-slate-950">
          {t("detail.notFound")}
        </h1>

        <Link href="/products" className={buttonStyles({ className: "mt-6" })}>
          {t("detail.backToProducts")}
        </Link>
      </div>
    );
  }

  // Untranslated products fall back to their original text, which keeps its own language and direction.
  const textLanguage = contentLanguageProps(product.content_language, locale);
  const images = [...product.images].sort((a, b) => Number(b.is_main) - Number(a.is_main) || a.order - b.order);
  const current = images[Math.min(activeImage, Math.max(0, images.length - 1))];
  const imageUrl = getImageUrl(current?.image);
  const labels = labelsOf(product);
  const rating = product.average_rating === null || product.average_rating === undefined ? null : Number(product.average_rating);
  const score = rating ? format.number(rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : null;
  const reviewCount = product.reviews_count;
  const ratingSummary = score
    ? (reviewCount ? t("detail.ratingWithReviews", { rating: score, count: reviewCount }) : score)
    : (reviewCount ? t("detail.noRatingsWithReviews", { count: reviewCount }) : t("detail.noRatings"));
  const lowStock = product.is_in_stock && product.available_stock <= Math.max(1, product.low_stock_threshold);
  const measure = (value: string | null) => format.number(value, { maximumFractionDigits: 2 });
  const dimensions = [product.length, product.width, product.height].every(Boolean)
    ? t("detail.dimensionsValue", { length: measure(product.length), width: measure(product.width), height: measure(product.height) })
    : null;
  const specs: [string, string][] = [
    ...product.attributes.map((a) => [a.attribute, a.value] as [string, string]),
    ...(product.weight ? [[t("detail.weight"), measure(product.weight)] as [string, string]] : []),
    ...(dimensions ? [[t("detail.dimensions"), dimensions] as [string, string]] : []),
  ];
  const facts: { key: string; term: string; detail: ReactNode }[] = [
    { key: "seller", term: t("detail.facts.seller"), detail: product.seller_name || (product.seller_email ? <Ltr>{product.seller_email}</Ltr> : EMPTY_VALUE) },
    { key: "sku", term: t("detail.facts.sku"), detail: product.sku ? <Ltr>{product.sku}</Ltr> : EMPTY_VALUE },
    { key: "rating", term: t("detail.facts.rating"), detail: t("detail.facts.ratingValue", { rating: format.number(product.average_rating, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }) },
    { key: "reviews", term: t("detail.facts.reviews"), detail: format.number(product.reviews_count) },
    { key: "popularity", term: t("detail.facts.popularity"), detail: t("detail.facts.views", { count: product.views_count }) },
  ];

  return (
    <div>
      <Breadcrumbs className="mb-6 sm:mb-8" items={[
        { href: "/", label: tn("links.home") },
        { href: "/products", label: tn("links.products") },
        ...(product.category && product.category_name ? [{ href: `/products?category=${product.category}`, label: product.category_name }] : []),
        { label: product.name },
      ]} />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16">
        <section aria-label={t("detail.imagesLabel")} className="min-w-0 lg:sticky lg:top-36 lg:self-start">
          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            {images.length > 1 ? (
              <div className="flex gap-3 overflow-x-auto p-1 sm:max-h-[min(60vh,32rem)] sm:w-24 sm:shrink-0 sm:flex-col sm:overflow-y-auto">
                {images.map((image, index) => {
                  const thumbnailUrl = getImageUrl(image.image);
                  const selected = image.id === current?.id;
                  return (
                    <button
                      type="button"
                      key={image.id}
                      onClick={() => setActiveImage(index)}
                      aria-pressed={selected}
                      aria-label={t("detail.showImage", { index: format.number(index + 1), total: format.number(images.length) })}
                      className={`aspect-square w-20 shrink-0 overflow-hidden rounded-xl bg-sunken ring-offset-2 ring-offset-background transition ${selected ? "ring-2 ring-ink" : "opacity-75 ring-1 ring-line hover:opacity-100"}`}
                    >
                      {thumbnailUrl ? <ResponsiveImage variants={image.image_variants} sizes="80px" loading="lazy" src={thumbnailUrl} alt="" className="size-full object-cover" /> : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
            <div className="relative aspect-square w-full min-w-0 flex-none self-start overflow-hidden sm:w-auto sm:flex-1 rounded-3xl bg-sunken">
              {imageUrl ? (
                <button type="button" className="absolute inset-0 size-full cursor-zoom-in" onClick={() => setEnlarged(true)}
                  aria-label={t("detail.openImage", { name: product.name })}>
                  <ResponsiveImage variants={current?.image_variants} sizes="(max-width: 1023px) 90vw, 600px"
                    src={imageUrl} alt={current?.alt_text || product.name} fetchPriority="high" className="size-full object-cover" />
                </button>
              ) : (
                <span className="flex size-full flex-col items-center justify-center gap-2 text-sm font-medium text-slate-500">
                  <ImageOff size={28} strokeWidth={1.4} aria-hidden="true" />{t("noImage")}
                </span>
              )}
              {enlarged && imageUrl && <AccessibleDialog labelledBy="gallery-heading" closeOnBackdrop onClose={() => setEnlarged(false)}
                overlayClassName="fixed inset-0 z-[60] grid place-items-center bg-backdrop/70 p-3" className="max-w-full rounded-xl bg-surface p-3">
                <div className="flex items-center justify-between gap-4 pb-2">
                  <h2 id="gallery-heading" className="font-medium">{product.name}</h2>
                  <button type="button" className={buttonStyles({ variant: "secondary", size: "small" })} onClick={() => setEnlarged(false)}>{tc("actions.close")}</button>
                </div>
                <ResponsiveImage src={imageUrl} variants={current?.image_variants} sizes="100vw"
                  alt={current?.alt_text || product.name} className="max-h-[80dvh] max-w-full object-contain" />
              </AccessibleDialog>}
              {product.is_featured || labels.length ? (
                <div className="pointer-events-none absolute start-4 top-4 flex flex-wrap gap-1.5">
                  {product.is_featured ? (
                    <span className="rounded-full bg-ink px-3 py-1 text-xs font-medium text-on-action">
                      {t("featured")}
                    </span>
                  ) : null}
                  {labels.slice(0, 3).map(({ code, text }) => (
                    <span key={code} className="rounded-full bg-raised/95 px-3 py-1 text-xs font-medium text-slate-800 backdrop-blur">
                      {text}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <section aria-label={t("detail.summaryLabel")} className="min-w-0">
          <p className="text-sm font-medium text-muted">
            {product.category_name
              ? t("brandAndCategory", { brand: product.brand_name || t("unknownBrand"), category: product.category_name })
              : product.brand_name || t("unknownBrand")}
          </p>

          <h1 className="mb-display mt-3 text-[2.5rem] text-ink sm:text-[3.25rem]" {...textLanguage}>
            {product.name}
          </h1>

          <a href="#reviews" className="mt-4 inline-flex min-h-8 items-center gap-2 rounded-md text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
            <Rating value={rating} />
            <span>{ratingSummary}</span>
          </a>

          <div className="mt-7 border-t border-line pt-7">
            <Price value={product.final_price || product.price} compare={product.compare_price} size="xl" />
            <p className={`mt-3 inline-flex items-center gap-2 text-sm font-medium ${product.is_in_stock ? (lowStock ? "text-warning" : "text-success") : "text-danger"}`}>
              <span className={`size-2 rounded-full ${product.is_in_stock ? (lowStock ? "bg-amber-500" : "bg-emerald-500") : "bg-rose-500"}`} aria-hidden="true" />
              {product.is_in_stock
                ? t("availability.available", { count: product.available_stock })
                : t("availability.outOfStock")}
            </p>
          </div>

          {product.short_description ? (
            <p className="mt-6 text-[1.0625rem] leading-8 text-slate-600" {...textLanguage}>
              {product.short_description}
            </p>
          ) : null}

          {product.variants.length ? (
            <div className="mt-7">
              <h2 className="text-sm font-semibold text-ink">{t("detail.variants.title")}</h2>
              <p className="mt-1 text-xs text-muted">{t("detail.variants.note")}</p>
              <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {product.variants.map((variant) => {
                  const price = format.amount(variant.final_price || variant.price);
                  return (
                    <li key={variant.id} className={`rounded-xl border px-3 py-2.5 ${variant.stock > 0 ? "border-line-strong/80 bg-surface" : "border-dashed border-line bg-transparent text-slate-500"}`}>
                      <p className="text-sm font-semibold text-slate-950">{variant.name}</p>
                      <p data-numeric className="mt-0.5 text-xs text-muted">{variant.stock > 0
                        ? t("detail.variants.inStock", { price, stock: format.number(variant.stock) })
                        : t("detail.variants.soldOut", { price })}</p>
                      <p className="sr-only">{t.rich("detail.variants.sku", { sku: variant.sku, code: (chunks) => <Ltr>{chunks}</Ltr> })}</p>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          <div className="mt-8 grid gap-3 sm:grid-cols-[1fr_auto]">
            <AddToCartButton
              productId={product.id}
              disabled={!product.is_in_stock}
            />

            <WishlistButton productId={product.id} />
          </div>

          <ul className="mt-7 grid gap-3 rounded-2xl bg-sunken/70 p-5 text-sm text-slate-700 sm:grid-cols-3 sm:gap-4">
            <li className="flex items-center gap-2.5"><ShieldCheck size={17} strokeWidth={1.7} className="shrink-0 text-ink" aria-hidden="true" />{t("detail.assurances.secureCheckout")}</li>
            <li className="flex items-center gap-2.5"><PackageCheck size={17} strokeWidth={1.7} className="shrink-0 text-ink" aria-hidden="true" />{t("detail.assurances.trackedShipping")}</li>
            <li className="flex items-center gap-2.5"><RotateCcw size={17} strokeWidth={1.7} className="shrink-0 text-ink" aria-hidden="true" />{t("detail.assurances.returns")}</li>
          </ul>

          <dl className="mt-8 divide-y divide-line border-y border-line text-sm">
            {facts.map(({ key, term, detail }) => (
              <div key={key} className="flex items-center justify-between gap-4 py-3">
                <dt className="text-muted">{term}</dt>
                <dd className="min-w-0 text-end font-medium text-slate-900 [overflow-wrap:anywhere]">{detail}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <Link prefetch={false} href="/recently-viewed" className="inline-flex min-h-11 items-center text-muted underline-offset-4 hover:text-ink hover:underline">
              {t("detail.recentlyViewed")}
            </Link>
            <Link prefetch={false} href="/support" className="inline-flex min-h-11 items-center gap-1.5 text-muted underline-offset-4 hover:text-ink hover:underline">
              <LifeBuoy size={15} aria-hidden="true" />{t("detail.contactSupport")}
            </Link>
            <Link href="/products" className="inline-flex min-h-11 items-center text-muted underline-offset-4 hover:text-ink hover:underline">
              {t("detail.backToProducts")}
            </Link>
          </div>
        </section>
      </div>

      <div className="mt-20 grid gap-10 border-t border-line pt-14 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-16">
        <section>
          <h2 className="mb-display text-[2rem] text-ink">{t("detail.description")}</h2>
          <p className="mt-5 max-w-prose whitespace-pre-line text-base leading-8 text-slate-600" {...(product.description ? textLanguage : {})}>
            {product.description || t("detail.noDescription")}
          </p>
        </section>

        {specs.length ? (
          <section>
            <h2 className="mb-display text-[2rem] text-ink">{product.attributes.length ? t("detail.attributes") : t("detail.specifications")}</h2>
            <dl className="mt-5 divide-y divide-line border-y border-line text-sm">
              {specs.map(([term, detail]) => (
                <div key={`${term}-${detail}`} className="grid grid-cols-2 gap-4 py-3">
                  <dt className="text-muted">{term}</dt>
                  <dd className="font-medium text-slate-900">{detail}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}
      </div>

      <BannerSlot placement="product_detail" target={String(product.id)} className="mt-12" />
      <div id="reviews" className="mt-20 scroll-mt-36">
        <ProductReviewsSection productId={product.id} />
      </div>

      <div className="mt-20">
        <RelatedProductsSection productId={product.id} />
      </div>
    </div>
  );
}
