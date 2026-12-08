"use client";

import { useTranslations } from "next-intl";

import { getImageUrl } from "@/lib/media/image-url";

import { Link } from "@/i18n/navigation";
import { useFormat } from "@/i18n/use-format";
import { useEffect, useState } from "react";

import { getApiErrorMessage } from "@/lib/api/errors";

import { getRecentlyViewedProducts } from "@/features/products/api";
import type { RecentlyViewedProduct } from "@/features/products/types";

export function RecentlyViewedList() {
  const t = useTranslations("account.recentlyViewed");
  const format = useFormat();
  const [items, setItems] = useState<RecentlyViewedProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadRecentlyViewed() {
      setIsLoading(true);
      setError("");

      try {
        const data = await getRecentlyViewedProducts();

        if (isMounted) {
          setItems(data);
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

    void loadRecentlyViewed();

    return () => {
      isMounted = false;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm">
        <p className="text-sm text-slate-500">
          {t("loading")}
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-danger-line bg-danger-soft p-5 sm:p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-danger">
          {t("loadError")}
        </h1>
        <p className="mt-2 text-sm text-danger">{error}</p>
      </div>
    );
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm">
      <div>
        <p className="mb-eyebrow">
          {t("eyebrow")}
        </p>

        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
          {t("title")}
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-500">
          {t("description")}
        </p>
      </div>

      {!items.length ? (
        <div className="mt-8 rounded-3xl border border-dashed border-slate-300 p-5 sm:p-8">
          <h2 className="text-xl font-semibold text-slate-950">
            {t("emptyTitle")}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {t("emptyDescription")}
          </p>

          <Link
            href="/products"
            className="mt-6 mb-btn mb-btn-primary"
          >
            {t("browseProducts")}
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-4">
          {items.map((item) => {
            const imageUrl = getImageUrl(item.product_image);

            return (
              <Link
                key={item.id}
                href={`/products/${item.product}`}
                className="grid gap-4 p-4 sm:grid-cols-[120px_1fr_auto] mb-btn mb-btn-secondary"
              >
                <div
                  className="flex aspect-square items-center justify-center rounded-2xl bg-slate-100 bg-cover bg-center"
                  style={
                    imageUrl
                      ? { backgroundImage: `url(${imageUrl})` }
                      : undefined
                  }
                >
                  {!imageUrl ? (
                    <span className="text-xs text-slate-400">{t("noImage")}</span>
                  ) : null}
                </div>

                <div>
                  <h2 dir="auto" className="text-lg font-semibold text-slate-950">
                    {item.product_name}
                  </h2>

                  <p data-numeric className="mt-2 text-sm font-medium text-slate-700">
                    {format.amount(item.product_price)}
                  </p>

                  <p className="mt-2 text-sm text-slate-500">
                    {t("viewedAt", { date: format.dateTime(item.viewed_at) })}
                  </p>
                </div>

                <p className="text-sm font-medium text-slate-500 sm:text-end">
                  {t("viewProduct")}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
