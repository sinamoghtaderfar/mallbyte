"use client";

import { TableScroll } from "@/components/ui/table-scroll";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import type { ProductListItem } from "@/features/products/types";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";
import { ResponsiveImage } from "@/lib/media/responsive-image";
import { getImageUrl } from "@/lib/media/image-url";
import type { PaginatedResponse } from "@/types/api";

import { getSellerProducts } from "../api";

const PAGE_SIZE = 20;

export function SellerProductsList() {
  const t = useTranslations("sellerProducts");
  const format = useFormat();
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [pagination, setPagination] = useState<PaginatedResponse<ProductListItem>>({
    count: 0, next: null, previous: null, results: [],
  });
  const requestVersion = useRef(0);

  function changePage(next: number) {
    requestVersion.current += 1;
    setIsLoading(true);
    setError("");
    setPage(next);
  }

  useEffect(() => {
    let isMounted = true;
    const version = ++requestVersion.current;
    const controller = new AbortController();
    const current = () => isMounted && version === requestVersion.current;

    async function loadProducts() {
      setIsLoading(true);
      setError("");

      try {
        const data = await getSellerProducts(page, controller.signal);

        if (current()) {
          setProducts(data.results);
          setPagination(data);
        }
      } catch (productsError) {
        if (current()) {
          setError(getApiErrorMessage(productsError));
        }
      } finally {
        if (current()) {
          setIsLoading(false);
        }
      }
    }

    void loadProducts();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [page, retry]);

  const pages = Math.max(1, Math.ceil(pagination.count / PAGE_SIZE));
  const summary = t("list.summary", { count: pagination.count, page: format.number(page), pages: format.number(pages) });
  const pager = page > 1 || pagination.next ? (
    <nav aria-label={t("list.pagesLabel")} className="mt-6 flex flex-wrap items-center gap-3 text-sm text-slate-700">
      <span>{summary}</span>
      <button type="button" disabled={page <= 1} onClick={() => changePage(page - 1)} className="mb-btn mb-btn-secondary mb-btn-sm">{t("list.previous")}</button>
      <button type="button" disabled={isLoading || Boolean(error) || !pagination.next} onClick={() => changePage(page + 1)} className="mb-btn mb-btn-secondary mb-btn-sm">{t("list.next")}</button>
    </nav>
  ) : pagination.count > 0 ? <p className="mt-6 text-sm text-muted">{summary}</p> : null;

  if (isLoading) {
    return (
      <div className="mb-card p-5 sm:p-6 shadow-sm" aria-busy="true">
        <p role="status" className="text-sm text-muted">{t("list.loading")}</p>
        {pager}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-danger-line bg-danger-soft p-5 sm:p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-danger">
          {t("list.loadErrorTitle")}
        </h1>
        <p className="mt-2 text-sm text-danger">{error}</p>
        <button type="button" onClick={() => { requestVersion.current += 1; setIsLoading(true); setRetry((value) => value + 1); }} className="mt-4 rounded-xl border px-3 py-2 text-sm">{t("list.retry")}</button>
        {pager}

        <Link
          href="/seller/dashboard"
          className="mt-6 mb-btn mb-btn-primary"
        >
          {t("backToDashboard")}
        </Link>
      </div>
    );
  }

  return (
    <section className="mb-card p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="mb-eyebrow">
            {t("list.eyebrow")}
          </p>

          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
            {t("list.title")}
          </h1>

          <p className="mt-3 text-sm leading-6 text-muted">
            {t("list.description")}
          </p>
        </div>

        <Link
          href="/seller/products/new"
          className="mb-btn mb-btn-primary"
        >
          {t("list.newProduct")}
        </Link>
      </div>

      {pager}

      {!products.length ? (
        <div className="mt-8 rounded-3xl border border-dashed border-slate-300 p-5 sm:p-8">
          <h2 className="text-xl font-semibold text-foreground">
            {t("list.emptyTitle")}
          </h2>
          <p className="mt-2 text-sm text-muted">
            {t("list.emptyDescription")}
          </p>
        </div>
      ) : (
        <TableScroll label={t("list.title")} className="mt-6 rounded-xl border border-line">
          <table className="mb-table min-w-[36rem]">
            <thead>
              <tr>
                <th scope="col">{t("list.columns.product")}</th>
                <th scope="col" className="!text-end">{t("list.columns.price")}</th>
                <th scope="col">{t("list.columns.stock")}</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const img = getImageUrl(product.main_image);
                const tone = product.available_stock <= 0 ? "bg-rose-500" : product.available_stock <= 5 ? "bg-amber-500" : "bg-emerald-500";
                return (
                  <tr key={product.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-sunken ring-1 ring-inset ring-black/[0.05]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {img ? <ResponsiveImage variants={product.main_image_variants} sizes="64px" src={img} alt="" loading="lazy" className="size-full object-cover" /> : null}
                        </span>
                        <div className="min-w-0">
                          <Link
                            href={`/seller/products/${product.id}`}
                            className="text-sm font-medium text-foreground underline-offset-4 hover:underline"
                          >
                            {product.name}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted">
                            {t("list.classification", {
                              category: product.category_name || t("noCategory"),
                              brand: product.brand_name || t("noBrand"),
                            })}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="text-end font-medium text-slate-900">
                      {format.amount(product.final_price)}
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-2 text-slate-700">
                        <span className={`size-1.5 rounded-full ${tone}`} aria-hidden="true" />
                        {t("list.available", { count: product.available_stock })}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableScroll>
      )}

      <div className="mt-8">
        <Link
          href="/seller/dashboard"
          className="mb-btn mb-btn-secondary"
        >
          {t("backToDashboard")}
        </Link>
      </div>
    </section>
  );
}
