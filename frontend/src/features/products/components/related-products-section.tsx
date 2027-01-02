"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { getApiErrorMessage } from "@/lib/api/errors";

import { getRelatedProducts } from "../api";
import type { ProductListItem } from "../types";
import { ProductCard, ProductCardSkeleton } from "./product-card";

type RelatedProductsSectionProps = {
  productId: number | string;
};

export function RelatedProductsSection({
  productId,
}: RelatedProductsSectionProps) {
  const t = useTranslations("products.related");
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    async function loadRelatedProducts() {
      setIsLoading(true);
      setError("");

      try {
        const data = await getRelatedProducts(String(productId), controller.signal);

        if (isMounted) {
          setProducts(data);
        }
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

    void loadRelatedProducts();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [productId]);

  return (
    <section aria-labelledby="related-products-heading">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-eyebrow">
            {t("eyebrow")}
          </p>

          <h2 id="related-products-heading" className="mb-display mt-3 text-[2.25rem] text-ink">
            {t.rich("title", { em: (chunks) => <span className="italic">{chunks}</span> })}
          </h2>
        </div>
      </div>

      {isLoading ? (
        <div role="status" className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
          <span className="sr-only">{t("loading")}</span>
          {Array.from({ length: 4 }, (_, index) => <ProductCardSkeleton key={index} />)}
        </div>
      ) : null}

      {!isLoading && error ? (
        <div className="mt-6 rounded-xl border border-warning-line bg-warning-soft px-4 py-3 text-sm text-warning">
          {error}
        </div>
      ) : null}

      {!isLoading && !error && !products.length ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line-strong p-8 text-center">
          <h3 className="text-lg font-semibold text-slate-950">
            {t("emptyTitle")}
          </h3>
          <p className="mt-2 text-sm text-slate-500">
            {t("emptyDescription")}
          </p>
        </div>
      ) : null}

      {!isLoading && !error && products.length ? (
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : null}
    </section>
  );
}
