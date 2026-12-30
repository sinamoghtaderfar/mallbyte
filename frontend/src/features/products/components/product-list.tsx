"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { ArrowLeft, ArrowRight, PackageSearch, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { controlStyles, Select } from "@/components/ui/input";
import { Notice } from "@/components/ui/states";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import { getProductFilters, getProducts } from "../api";
import { PRODUCT_LABELS, useProductLabels } from "../product-labels";
import type { ProductListItem, ProductQueryParams } from "../types";
import type { CatalogHeader } from "../catalog-header";
import { BannerGroup, BannerSlot } from "@/features/content/components/storefront-banners";
import { CategoryIntroduction } from "./category-introduction";
import { ProductCard, ProductCardSkeleton } from "./product-card";
import { ProductReferenceFields } from "./product-reference-fields";
import { getCatalogUrlSnapshot, navigateCatalog, parseCatalogUrlState, subscribeCatalogUrl } from "../url-state";

type FilterFormState = {
  search: string;
  category: string;
  brand: string;
  min_price: string;
  max_price: string;
  in_stock: boolean;
  has_discount: boolean;
  label: string;
  ordering: string;
};

const orderingOptions = [
  { value: "", labelKey: "newestFirst" },
  { value: "price", labelKey: "priceAsc" },
  { value: "-price", labelKey: "priceDesc" },
  { value: "-views_count", labelKey: "mostViewed" },
  { value: "-created_at", labelKey: "newest" },
] as const;

function buildProductQueryParams(filters: FilterFormState): ProductQueryParams {
  const params: ProductQueryParams = {};

  if (filters.search.trim()) {
    params.search = filters.search.trim();
  }

  if (filters.category) {
    params.category = filters.category;
  }

  if (filters.brand) {
    params.brand = filters.brand;
  }

  if (filters.min_price.trim()) {
    params.min_price = filters.min_price.trim();
  }

  if (filters.max_price.trim()) {
    params.max_price = filters.max_price.trim();
  }

  if (filters.in_stock) {
    params.in_stock = "true";
  }

  if (filters.has_discount) {
    params.has_discount = "true";
  }

  if (filters.label) {
    params.label = filters.label;
  }

  if (filters.ordering) {
    params.ordering = filters.ordering;
  }

  return params;
}

function toFilterForm(params: ProductQueryParams): FilterFormState {
  return {
    search: params.search ?? "", category: params.category ?? "", brand: params.brand ?? "",
    min_price: params.min_price ?? "", max_price: params.max_price ?? "",
    in_stock: params.in_stock === "true", has_discount: params.has_discount === "true",
    label: params.label ?? "", ordering: params.ordering ?? "",
  };
}

export function ProductList({ initialSearch = "", header: initialHeader }: { initialSearch?: string; header?: CatalogHeader } = {}) {
  const t = useTranslations("products");
  const storefront = useTranslations("storefront");
  const tc = useTranslations("common");
  const format = useFormat();
  const { label: productLabel } = useProductLabels();
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const urlSearch = useSyncExternalStore(subscribeCatalogUrl, getCatalogUrlSnapshot, () => initialSearch);
  const urlState = useMemo(() => parseCatalogUrlState(urlSearch), [urlSearch]);
  const { filters: appliedFilters, page, pageSize } = urlState;
  const [header, setHeader] = useState(initialHeader);
  // Returning with Back must recheck CMS publication for that category.
  if (header && header.target !== appliedFilters.category) setHeader(undefined);
  const [editedFilters, setEditedFilters] = useState<FilterFormState | null>(null);
  const draftFilters = editedFilters ?? toFilterForm(appliedFilters);
  const [resultCount, setResultCount] = useState<number | null>(null);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [rangeError, setRangeError] = useState(false);
  const filterPanel = useRef<HTMLDivElement>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const results = useRef<HTMLElement>(null);
  const revealResults = useRef(false);

  useEffect(() => {
    if (!filtersOpen && revealResults.current) {
      revealResults.current = false;
      results.current?.focus();
    }
  }, [filtersOpen]);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    async function loadProducts() {
      setIsLoadingProducts(true);
      setError("");

      try {
        const data = await getProducts({ ...appliedFilters, ...(page > 1 ? { page: String(page) } : {}), ...(pageSize !== 20 ? { page_size: String(pageSize) } : {}) }, controller.signal);

        if (isMounted) {
          setProducts(data.results);
          setResultCount(data.count);
          setHasNextPage(Boolean(data.next));
        }
      } catch (loadError) {
        if (isMounted) {
          setError(getApiErrorMessage(loadError));
        }
      } finally {
        if (isMounted) {
          setIsLoadingProducts(false);
        }
      }
    }

    void loadProducts();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [urlSearch, attempt]);

  function handleFilterChange(
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) {
    const { name, type, value } = event.target;
    if (name === "min_price" || name === "max_price") setRangeError(false);
    const nextValue =
      type === "checkbox" ? (event.target as HTMLInputElement).checked : value;

    setEditedFilters((current) => ({
      ...(current ?? toFilterForm(appliedFilters)),
      [name]: nextValue,
    }));
  }

  function handleFilterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      draftFilters.min_price &&
      draftFilters.max_price &&
      Number(draftFilters.min_price) > Number(draftFilters.max_price)
    ) {
      setRangeError(true);
      event.currentTarget.querySelector<HTMLInputElement>('[name="min_price"]')?.focus();
      return;
    }
    navigateCatalog({
      filters: buildProductQueryParams(draftFilters),
      page: 1,
      pageSize,
    });
    if (filtersOpen && window.matchMedia?.("(width < 64rem)").matches) {
      revealResults.current = true;
      setFiltersOpen(false);
    }
    setRangeError(false);
    setEditedFilters(null);
  }

  function handleClearFilters() {
    navigateCatalog({ filters: {}, page: 1, pageSize });
    setRangeError(false);
    setEditedFilters(null);
  }

  const hasAppliedFilters = Object.keys(appliedFilters).length > 0;
  const totalPages = resultCount !== null ? Math.max(1, Math.ceil(resultCount / pageSize)) : 1;
  function orderingLabel(value: string) {
    const option = orderingOptions.find((o) => o.value === value);
    return option ? t(`list.sort.${option.labelKey}`) : value;
  }
  function describeFilter(key: keyof ProductQueryParams, value: string) {
    switch (key) {
      case "search": return t("list.chips.search", { value });
      case "category": return t("list.chips.category");
      case "brand": return t("list.chips.brand");
      case "min_price": return t("list.chips.minPrice", { value: format.amount(value) });
      case "max_price": return t("list.chips.maxPrice", { value: format.amount(value) });
      case "in_stock": return t("list.chips.inStock");
      case "has_discount": return t("list.chips.onSale");
      case "label": return t("list.chips.label", { value: productLabel(value) });
      case "ordering": return t("list.chips.sort", { value: orderingLabel(value) });
      default: return value;
    }
  }
  function removeFilter(key: keyof ProductQueryParams) {
    const next = { ...appliedFilters };
    delete next[key];
    navigateCatalog({ filters: next, page: 1, pageSize });
    setRangeError(false);
    setEditedFilters(null);
  }
  function handleSortChange(event: ChangeEvent<HTMLSelectElement>) {
    const next = { ...draftFilters, ordering: event.target.value };
    if (next.min_price && next.max_price && Number(next.min_price) > Number(next.max_price)) {
      setRangeError(true);
      setFiltersOpen(true);
      setEditedFilters(next);
      return;
    }
    navigateCatalog({ filters: buildProductQueryParams(next), page: 1, pageSize });
    setRangeError(false);
    setEditedFilters(null);
  }
  const fieldLabel = "text-sm font-medium text-slate-800";
  const checkRow = "flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100";

  return (
    <div>
      <header className="border-b border-line pb-8">
        <div className="max-w-2xl">
          <p className="mb-eyebrow">{t("list.eyebrow")}</p>
          <h1 className={`mb-display mt-3 text-foreground [overflow-wrap:anywhere] ${
            (appliedFilters.search?.length ?? 0) > 32 ? "text-[1.625rem] sm:text-[2.25rem]" : "text-[2.75rem] sm:text-[3.75rem]"
          }`}>
            {appliedFilters.search
              ? t.rich("list.resultsFor", { query: appliedFilters.search, em: (chunks) => <span className="italic">{chunks}</span> })
              : t("list.title")}
          </h1>
          <p className="mt-3 text-[0.9375rem] leading-7 text-muted">
            {t("list.description")}
          </p>
        </div>
      </header>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button variant="secondary" className="rounded-full lg:hidden" aria-expanded={filtersOpen} aria-controls="catalog-filter-panel" onClick={() => setFiltersOpen((v) => !v)}>
          <SlidersHorizontal size={16} aria-hidden="true" />{filtersOpen ? t("list.hideFilters") : t("list.showFilters")}
          {hasAppliedFilters ? <span className="rounded-full bg-ink px-1.5 text-xs leading-5 text-on-action">{format.number(Object.keys(appliedFilters).length)}</span> : null}
        </Button>
        <p className="order-last min-h-5 w-full text-sm text-muted sm:order-none sm:w-auto" aria-live="polite">
          {!isLoadingProducts && !error && resultCount !== null && t("list.resultCount", { count: resultCount })}
        </p>
        <div className="ms-auto flex items-center gap-3">
          <label htmlFor="catalog-sort" className="sr-only sm:not-sr-only sm:whitespace-nowrap sm:text-sm sm:text-muted">{t("list.sortBy")}</label>
          <Select id="catalog-sort" name="ordering" form="catalog-filters" value={draftFilters.ordering} onChange={handleSortChange} className="w-44 rounded-full bg-surface sm:w-52">
            {orderingOptions.map((option) => (
              <option key={option.labelKey} value={option.value}>
                {t(`list.sort.${option.labelKey}`)}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {hasAppliedFilters ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
          <span>{t("list.activeFilters")}</span>
          {(Object.entries(appliedFilters) as [keyof ProductQueryParams, string][]).map(([key, value]) => (
            <span key={key} className="inline-flex max-w-full min-w-0 min-h-8 items-center gap-1 rounded-full border border-line-strong/80 bg-surface py-0.5 ps-3 pe-1 text-[0.8125rem] font-medium text-slate-800">
              <span className="truncate">{describeFilter(key, value)}</span>
              <button type="button" onClick={() => removeFilter(key)} aria-label={t("list.chips.remove", { filter: describeFilter(key, value) })} className="flex size-8 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-ink">
                <X size={13} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <CategoryIntroduction target={appliedFilters.category} initial={header?.category} />
      {header && header.target === appliedFilters.category && header.categoryBanners
        ? <BannerGroup placement="category_top" banners={header.categoryBanners} className="mb-6" />
        : <BannerSlot placement="category_top" target={appliedFilters.category} className="mb-6" />}
      <div className="mt-6 grid gap-8 lg:mt-8 lg:grid-cols-[16.5rem_minmax(0,1fr)] lg:gap-12">
        <aside id="catalog-filter-panel" className={`${filtersOpen ? "block" : "hidden"} lg:block`}>
          <form id="catalog-filters" onSubmit={handleFilterSubmit} className="space-y-6 rounded-2xl border border-line bg-surface p-5 shadow-sm lg:sticky lg:top-36 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            <h2 className="sr-only">{t("list.filters.heading")}</h2>
            <label className="block">
              <span className={fieldLabel}>{t("list.filters.search")}</span>
              <input
                name="search"
                value={draftFilters.search}
                onChange={handleFilterChange}
                placeholder={t("list.filters.searchPlaceholder")}
                className={`mt-1.5 ${controlStyles}`}
              />
            </label>

            <div ref={filterPanel} className="space-y-5 border-t border-line pt-5">
              <ProductReferenceFields
                panel={filterPanel}
                category={draftFilters.category}
                brand={draftFilters.brand}
                onChange={handleFilterChange}
                loadOptions={getProductFilters}
              />
            </div>

            <div role="group" aria-labelledby="catalog-price-range" className="border-t border-line pt-5">
              <p id="catalog-price-range" className={`${fieldLabel} mb-1.5`}>{t("list.filters.priceRange")}</p>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-xs text-muted">{t("list.filters.minPrice")}</span>
                  <input
                    name="min_price"
                    type="number"
                    min="0"
                    inputMode="numeric"
                    aria-invalid={rangeError || undefined}
                    aria-describedby={rangeError ? "price-range-error" : undefined}
                    value={draftFilters.min_price}
                    onChange={handleFilterChange}
                    placeholder={format.number(0)}
                    className={`mt-1 ${controlStyles}`}
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-muted">{t("list.filters.maxPrice")}</span>
                  <input
                    name="max_price"
                    type="number"
                    min="0"
                    inputMode="numeric"
                    aria-invalid={rangeError || undefined}
                    aria-describedby={rangeError ? "price-range-error" : undefined}
                    value={draftFilters.max_price}
                    onChange={handleFilterChange}
                    placeholder={t("list.filters.maxPricePlaceholder")}
                    className={`mt-1 ${controlStyles}`}
                  />
                </label>
              </div>
              {rangeError && <p id="price-range-error" role="alert" className="mt-2 text-sm text-danger">{t("list.filters.priceRangeInvalid")}</p>}
            </div>

            <label className="block border-t border-line pt-5">
              <span className={fieldLabel}>{t("list.filters.label")}</span>
              <Select
                name="label"
                value={draftFilters.label}
                onChange={handleFilterChange}
                className="mt-1.5"
              >
                <option value="">{t("list.filters.anyLabel")}</option>

                {PRODUCT_LABELS.map((code) => (
                  <option key={code} value={code}>
                    {t(`labels.${code}`)}
                  </option>
                ))}
              </Select>
            </label>

            <div className="-mx-3 space-y-0.5 border-t border-line pt-4">
              <label className={checkRow}>
                {t("list.filters.inStockOnly")}
                <input
                  name="in_stock"
                  type="checkbox"
                  checked={draftFilters.in_stock}
                  onChange={handleFilterChange}
                  className="size-4.5 rounded border-slate-300"
                />
              </label>

              <label className={checkRow}>
                {t("list.filters.hasDiscount")}
                <input
                  name="has_discount"
                  type="checkbox"
                  checked={draftFilters.has_discount}
                  onChange={handleFilterChange}
                  className="size-4.5 rounded border-slate-300"
                />
              </label>
            </div>

            <div className="flex gap-2 border-t border-line pt-5">
              <Button type="submit" className="flex-1">
                {t("list.filters.apply")}
              </Button>

              <Button variant="secondary" onClick={handleClearFilters}>
                {tc("actions.clear")}
              </Button>
            </div>
          </form>
        </aside>

        <section ref={results} tabIndex={-1} aria-label={t("list.results.label")} className="min-w-0 scroll-mt-40">

          {isLoadingProducts ? (
            <div role="status">
              <span className="sr-only">{t("list.results.loading")}</span>
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 2xl:grid-cols-4">
                {Array.from({ length: Math.min(pageSize, 9) }, (_, index) => <ProductCardSkeleton key={index} />)}
              </div>
            </div>
          ) : null}

          {!isLoadingProducts && error ? (
            <Notice tone="danger" title={t("list.results.error")} className="p-5"
              action={<Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>{tc("actions.retry")}</Button>}>
              <p>{error}</p>
            </Notice>
          ) : null}

          {!isLoadingProducts && !error && !products.length ? (
            <div className="flex flex-col items-center rounded-3xl border border-dashed border-line-strong px-6 py-20 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600" aria-hidden="true"><PackageSearch size={24} strokeWidth={1.6} /></span>
              <h2 className="mt-5 text-lg font-semibold tracking-tight text-slate-950">
                {hasAppliedFilters
                  ? t("list.results.emptyFilteredTitle")
                  : t("list.results.emptyTitle")}
              </h2>
              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                {hasAppliedFilters
                  ? t("list.results.emptyFilteredDescription")
                  : t("list.results.emptyDescription")}
              </p>
              {hasAppliedFilters && <Button className="mt-5" variant="secondary" onClick={handleClearFilters}>{storefront("home.categories.action")}</Button>}
            </div>
          ) : null}

          {!isLoadingProducts && !error && products.length ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 2xl:grid-cols-4">
              {products.map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index < 3} />
              ))}
            </div>
          ) : null}
          {!error && resultCount !== null && resultCount > 0 ? (
            <nav aria-label={t("list.pagination.label")} className="mt-14 flex flex-col items-center gap-4 border-t border-line pt-8 sm:flex-row sm:justify-between">
              <span className="text-sm text-muted">{t("list.pagination.summary", { page: format.number(page), pages: format.number(totalPages), count: resultCount })}</span>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <label htmlFor="catalog-page-size" className="text-sm text-muted">{t("list.pagination.perPage")}</label>
                <Select id="catalog-page-size" value={pageSize} onChange={(event) => navigateCatalog({ filters: appliedFilters, page: 1, pageSize: Number(event.target.value) as 12 | 20 | 40 })} className="w-20 rounded-full">
                  <option value={12}>{format.number(12)}</option><option value={20}>{format.number(20)}</option><option value={40}>{format.number(40)}</option>
                </Select>
                <Button variant="secondary" className="rounded-full" disabled={isLoadingProducts || page <= 1} onClick={() => navigateCatalog({ filters: appliedFilters, page: Math.max(1, page - 1), pageSize })}><ArrowLeft size={16} aria-hidden="true" />{tc("pagination.previous")}</Button>
                <Button className="rounded-full" disabled={isLoadingProducts || !hasNextPage} onClick={() => navigateCatalog({ filters: appliedFilters, page: page + 1, pageSize })}>{tc("pagination.next")}<ArrowRight size={16} aria-hidden="true" /></Button>
              </div>
            </nav>
          ) : null}
        </section>
      </div>
    </div>
  );
}
