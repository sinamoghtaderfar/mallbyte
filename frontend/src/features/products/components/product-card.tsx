/* eslint-disable @next/next/no-img-element */
import { ResponsiveImage } from "@/lib/media/responsive-image";
import { Link } from "@/i18n/navigation";
import { ImageOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Skeleton } from "@/components/ui/states";
import { discountPercent, Price } from "@/components/ui/price";
import { contentLanguageProps } from "@/i18n/content-language";
import { useFormat } from "@/i18n/use-format";
import { getImageUrl } from "@/lib/media/image-url";

import { useProductLabels } from "../product-labels";

import type { ProductListItem } from "../types";

type ProductCardProps = {
  product: ProductListItem;
  /** Above-the-fold cards load eagerly; the rest stay lazy. */
  priority?: boolean;
};

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const t = useTranslations("products");
  const locale = useLocale();
  const format = useFormat();
  const { labelsOf } = useProductLabels();
  const imageUrl = getImageUrl(product.main_image);
  const price = product.final_price || product.price;
  const off = discountPercent(price, product.compare_price);
  const available = product.available_stock;
  const stock = available <= 0
    ? { text: t("availability.soldOut"), tone: "text-danger" }
    : available <= 5
      ? { text: t("availability.onlyLeft", { count: available }), tone: "text-warning" }
      : { text: t("availability.inStock"), tone: "text-success" };
  // Sale labels repeat the discount badge; compare canonical codes, never display text.
  const shownLabels = labelsOf(product).filter(({ code }) => !(off > 0 && /^(sale|discount(ed)?)$/i.test(code))).slice(0, 2);

  return (
    <article className="group relative min-w-0">
      <Link prefetch={false} href={`/products/${product.id}`} className="block rounded-2xl focus-visible:outline-offset-4">
        <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-sunken ring-1 ring-inset ring-black/[0.04]">
          {imageUrl ? (
            <ResponsiveImage variants={product.main_image_variants} sizes="(max-width: 639px) 48vw, (max-width: 1023px) 32vw, 300px"
              src={imageUrl}
              alt=""
              width={600}
              height={750}
              loading={priority ? "eager" : "lazy"}
              decoding="async"
              className="size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
            />
          ) : (
            <span className="flex size-full flex-col items-center justify-center gap-2 text-sm font-medium text-slate-500">
              <ImageOff size={22} strokeWidth={1.5} aria-hidden="true" />
              {t("noImage")}
            </span>
          )}
          <div className="absolute inset-x-3 top-3 flex flex-wrap items-start gap-1.5">
            {off > 0 ? (
              <span dir="ltr" className="rounded-full bg-brand px-2.5 py-1 text-xs font-semibold text-on-brand">−{format.percent(off / 100)}</span>
            ) : null}
            {product.is_featured ? (
              <span className="rounded-full bg-ink px-2.5 py-1 text-xs font-medium text-on-action">
                {t("featured")}
              </span>
            ) : null}
            {shownLabels.map(({ code, text }) => (
              <span
                key={code}
                className="rounded-full bg-raised/95 px-2.5 py-1 text-xs font-medium text-slate-800 shadow-xs backdrop-blur"
              >
                {text}
              </span>
            ))}
          </div>
          {product.available_stock <= 0 ? (
            <span className="absolute inset-x-3 bottom-3 rounded-xl bg-raised/95 py-2 text-center text-xs font-semibold text-slate-800 backdrop-blur">{t("availability.unavailable")}</span>
          ) : null}
        </div>

        <div className="px-0.5 pt-3.5">
          <p className="truncate text-xs font-medium text-muted">
            {product.category_name
              ? t("brandAndCategory", { brand: product.brand_name || t("unknownBrand"), category: product.category_name })
              : product.brand_name || t("unknownBrand")}
          </p>
          <h2 className="mt-1 line-clamp-2 text-[0.9375rem] font-medium leading-snug tracking-[-0.01em] text-foreground decoration-slate-300 underline-offset-4 group-hover:underline" {...contentLanguageProps(product.content_language, locale)}>
            {product.name}
          </h2>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
            <Price showDiscount={false} value={price} compare={product.compare_price} />
            <p className={`text-xs font-medium ${stock.tone}`}>{stock.text}</p>
          </div>
        </div>
      </Link>
    </article>
  );
}

export function ProductCardSkeleton() {
  return <div aria-hidden="true" className="min-w-0">
    <Skeleton still className="aspect-[4/5] rounded-2xl" />
    <Skeleton still className="mt-4 h-3 w-1/3" />
    <Skeleton still className="mt-2.5 h-4 w-4/5" />
    <Skeleton still className="mt-3 h-4 w-1/4" />
  </div>;
}
