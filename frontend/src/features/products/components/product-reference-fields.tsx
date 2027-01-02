"use client";

import { ChangeEvent, useEffect, useRef, useState, type RefObject } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { controlStyles } from "@/components/ui/input";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";
import type { PaginatedResponse } from "@/types/api";
import type { ProductReferenceQuery } from "../types";

type Option = {
  id: number;
  name: string;
  is_active?: boolean;
  children?: Option[];
};
type ReferenceData = {
  categories: PaginatedResponse<Option>;
  brands: PaginatedResponse<Option>;
};
type Props = {
  category: string;
  brand: string;
  categoryLabel?: string | null;
  brandLabel?: string | null;
  required?: boolean;
  panel?: RefObject<HTMLElement | null>;
  disabled?: boolean;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  loadOptions: (
    query?: ProductReferenceQuery,
    signal?: AbortSignal,
  ) => Promise<ReferenceData>;
};

const emptyPage: PaginatedResponse<Option> = {
  count: 0,
  next: null,
  previous: null,
  results: [],
};

function categoryOptions(
  items: Option[],
  prefix = "",
  seen = new Set<number>(),
): Option[] {
  return items.flatMap((item) => {
    if (seen.has(item.id) || item.is_active === false) return [];
    seen.add(item.id);
    const name = prefix ? `${prefix} / ${item.name}` : item.name;
    return [
      { id: item.id, name },
      ...categoryOptions(item.children ?? [], name, seen),
    ];
  });
}

/** Browse bounded reference pages without changing the selected form values. */
export function ProductReferenceFields({
  category,
  brand,
  categoryLabel,
  brandLabel,
  required,
  panel,
  disabled,
  onChange,
  loadOptions,
}: Props) {
  const t = useTranslations("products.referenceFields");
  const format = useFormat();
  const started = useRef(false);
  const [query, setQuery] = useState({ categoryPage: 1, brandPage: 1 });
  const [data, setData] = useState<ReferenceData>({
    categories: emptyPage,
    brands: emptyPage,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [selectedNames, setSelectedNames] = useState<
    Record<string, { value: string; label: string }>
  >({});

  useEffect(() => {
    let current = true;
    const controller = new AbortController();
    async function load() {
      if (!current) return;
      started.current = true;
      setLoading(true);
      setError("");
      try {
        const result = await loadOptions(query, controller.signal);
        if (current) setData(result);
      } catch (reason) {
        if (current) setError(getApiErrorMessage(reason));
      } finally {
        if (current) setLoading(false);
      }
    }
    // Mobile hides the catalog panel. Leave seller editing eager and preserve
    // selections and reference pages when a customer closes the panel again.
    let observer: ResizeObserver | undefined;
    if (panel?.current && !started.current && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(([entry]) => {
        if (!entry?.contentRect.width || started.current) return;
        observer?.disconnect();
        void load();
      });
      observer.observe(panel.current);
    } else {
      void load();
    }
    return () => {
      current = false;
      observer?.disconnect();
      controller.abort();
    };
  }, [query, retry, loadOptions, panel]);

  const fields = [
    {
      name: "category" as const,
      value: category,
      selectedLabel: categoryLabel,
      options: categoryOptions(data.categories.results),
      page: query.categoryPage,
      key: "categoryPage" as const,
      data: data.categories,
      blank: required ? t("category.formBlank") : t("category.filterBlank"),
    },
    {
      name: "brand" as const,
      value: brand,
      selectedLabel: brandLabel,
      options: data.brands.results.filter((item) => item.is_active !== false),
      page: query.brandPage,
      key: "brandPage" as const,
      data: data.brands,
      blank: required ? t("brand.formBlank") : t("brand.filterBlank"),
    },
  ];

  return (
    <>
      {error ? (
        <div role="alert" className="text-sm text-danger">
          <p>{error}</p>
          <button
            type="button"
            disabled={loading || disabled}
            onClick={() => setRetry((value) => value + 1)}
            className="mt-2 underline"
          >
            {t("retry")}
          </button>
        </div>
      ) : null}
      {fields.map((field) => {
        const saved = selectedNames[field.name];
        const selectedLabel =
          saved?.value === field.value ? saved.label : field.selectedLabel;
        return (
          <div key={field.name}>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">
                {t(`${field.name}.label`)}
              </span>
              <select
                name={field.name}
                value={field.value}
                required={required && field.name === "category"}
                disabled={loading || Boolean(error) || disabled}
                onChange={(event) => {
                  const value = event.target.value;
                  const label = event.target.selectedOptions[0].textContent ?? "";
                  setSelectedNames((current) => ({
                    ...current,
                    [field.name]: {
                      value,
                      label,
                    },
                  }));
                  onChange(event);
                }}
                className={`mt-1.5 ${controlStyles} mb-select pe-10 disabled:opacity-60`}
              >
                <option value="">{field.blank}</option>
                {field.value &&
                !field.options.some(
                  (item) => String(item.id) === field.value,
                ) ? (
                  <option value={field.value}>
                    {selectedLabel ||
                      t(`${field.name}.selected`, { id: field.value })}
                  </option>
                ) : null}
                {field.options.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <nav
              aria-label={t(`${field.name}.pages`)}
              hidden={!loading && !error && field.page === 1 && !field.data.next}
              className="mt-1.5 flex items-center gap-1 text-xs text-slate-500"
            >
              <button
                type="button"
                disabled={field.page === 1 || loading || disabled}
                onClick={() =>
                  setQuery((current) => ({
                    ...current,
                    [field.key]: field.page - 1,
                  }))
                }
                className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line text-slate-600 transition-colors hover:border-slate-400 hover:text-ink disabled:opacity-35"
              >
                <ChevronLeft size={14} aria-hidden="true" />
                <span className="sr-only">{t(`${field.name}.previous`)}</span>
              </button>
              <span className="min-w-0 flex-1 truncate text-center">
                {loading
                  ? t("loading")
                  : error
                    ? t("unavailable")
                    : t(`${field.name}.summary`, {
                        count: field.data.count,
                        page: format.number(field.page),
                        pages: format.number(Math.max(1, Math.ceil(field.data.count / 20))),
                      })}
              </span>
              <button
                type="button"
                disabled={
                  !field.data.next || loading || Boolean(error) || disabled
                }
                onClick={() =>
                  setQuery((current) => ({
                    ...current,
                    [field.key]: field.page + 1,
                  }))
                }
                className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line text-slate-600 transition-colors hover:border-slate-400 hover:text-ink disabled:opacity-35"
              >
                <ChevronRight size={14} aria-hidden="true" />
                <span className="sr-only">{t(`${field.name}.next`)}</span>
              </button>
            </nav>
          </div>
        );
      })}
    </>
  );
}
