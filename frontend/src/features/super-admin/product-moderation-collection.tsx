"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Check, PackageSearch, X } from "lucide-react";

import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Select } from "@/components/ui/input";
import { Ltr } from "@/components/ui/ltr";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { useFormat } from "@/i18n/use-format";
import { apiClient } from "@/lib/api/client";
import { getApiErrorMessage } from "@/lib/api/errors";
import type { PaginatedResponse } from "@/types/api";

type Product = { id: number; name: string; sku: string; status: string; seller_email: string; is_active: boolean };

const PAGE_SIZE = 20;
// Canonical product statuses sent as the filter; labels come from `common.status`.
const statusOptions = ["pending", "approved", "rejected", "draft"] as const;

export function ProductModerationCollection() {
  const t = useTranslations("superAdmin");
  const tc = useTranslations("common");
  const format = useFormat();
  const [query, setQuery] = useState({ status: "pending", page: 1, version: 0 });
  const [data, setData] = useState<PaginatedResponse<Product> | null>(null);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [rejecting, setRejecting] = useState<Product | null>(null);
  const request = useRef(0);
  const mounted = useRef(false);
  function changeQuery(next: Partial<typeof query>) {
    request.current += 1;
    setLoading(true);
    setError("");
    setQuery((current) => ({ ...current, ...next, version: current.version + 1 }));
  }
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    const id = ++request.current;
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await apiClient.get<PaginatedResponse<Product> | Product[]>("/api/rbac/console/products/", {
          params: { page: query.page, page_size: PAGE_SIZE, status: query.status }, signal: controller.signal,
        });
        if (id !== request.current) return;
        const result = response.data;
        setData(Array.isArray(result) ? { count: result.length, next: null, previous: null, results: result } : result);
      } catch (reason) {
        if (id === request.current) { setData(null); setError(getApiErrorMessage(reason)); }
      } finally {
        if (id === request.current) setLoading(false);
      }
    }
    void load();
    return () => { request.current += 1; controller.abort(); };
  }, [query]);
  async function moderate(product: Product, action: "approve" | "reject", reason?: string) {
    setMutating(true);
    setError("");
    setNotice("");
    try {
      const url = `/api/products/products/${product.id}/${action}/`;
      if (action === "approve") await apiClient.post(url);
      else await apiClient.post(url, { reason });
      if (!mounted.current) return;
      setNotice(action === "approve" ? t("products.approved") : t("products.rejected"));
      setRejecting(null);
      changeQuery({ page: 1 });
    } catch (reason) {
      if (mounted.current) setError(getApiErrorMessage(reason));
    } finally {
      if (mounted.current) setMutating(false);
    }
  }
  const busy = loading || mutating;
  const pageCount = data ? Math.max(1, Math.ceil(data.count / PAGE_SIZE)) : 1;

  return <section aria-labelledby="moderation-heading" className="grid gap-4">
    <h2 id="moderation-heading" className="sr-only">{t("sections.products")}</h2>
    <Card className="p-4 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <label htmlFor="moderation-status" className="text-sm font-medium text-foreground">{t("products.statusLabel")}</label>
          <Select id="moderation-status" className="w-44" value={query.status} disabled={mutating}
            onChange={(event) => changeQuery({ status: event.target.value, page: 1 })}>
            {statusOptions.map((option) => <option key={option} value={option}>{tc(`status.${option}`)}</option>)}
          </Select>
        </div>
        <p className="text-sm text-muted">{t("products.hint")}</p>
      </div>
    </Card>

    {error && <Notice tone="danger" title={t("products.errorTitle")}
      action={<Button size="small" variant="secondary" disabled={busy} onClick={() => changeQuery({})}>{t("products.retry")}</Button>}>{error}</Notice>}
    {notice && <Notice tone="success">{notice}</Notice>}

    {loading
      ? <div className="grid gap-2" aria-busy="true"><p role="status" className="sr-only">{t("products.loading")}</p>{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[4.5rem]" />)}</div>
      : data && data.results.length === 0
        ? <EmptyState icon={<PackageSearch size={24} />} title={t("products.emptyTitle", { status: query.status })} description={t("products.emptyDescription")} />
        : data && <ul className="mb-card divide-y divide-line overflow-hidden" aria-label={t("products.listLabel")}>
          {data.results.map((product) => <li key={product.id}>
            <article className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5 sm:px-5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="min-w-0 font-medium text-foreground [overflow-wrap:anywhere]">{product.name}</h3>
                  <StatusBadge status={product.status} />
                  {!product.is_active && <span className="text-xs text-muted">{tc("status.inactive")}</span>}
                </div>
                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-muted">
                  <span className="font-mono text-xs leading-5 text-slate-700"><Ltr>{product.sku}</Ltr></span>
                  <span className="[overflow-wrap:anywhere]"><Ltr>{product.seller_email}</Ltr></span>
                </p>
              </div>
              {product.status === "pending" && <div className="flex shrink-0 gap-2">
                <Button size="small" disabled={busy} onClick={() => void moderate(product, "approve")}><Check size={15} aria-hidden="true" />{t("products.approve")}</Button>
                <Button size="small" variant="secondary" disabled={busy} onClick={() => setRejecting(product)}><X size={15} aria-hidden="true" />{t("products.reject")}</Button>
              </div>}
            </article>
          </li>)}
        </ul>}

    <Pagination label={t("products.pagination")}
      summary={loading ? t("pagination.loading") : data ? t("products.summary", { count: data.count, page: format.number(query.page), pages: format.number(pageCount) }) : t("pagination.page", { page: format.number(query.page) })}
      canPrevious={query.page > 1} canNext={Boolean(data?.next)} disabled={busy}
      previousLabel={t("products.previous")} nextLabel={t("products.next")}
      onPrevious={() => changeQuery({ page: query.page - 1 })} onNext={() => changeQuery({ page: query.page + 1 })} />

    {rejecting && <ConfirmDialog title={t("products.rejectTitle", { name: rejecting.name })}
      description={t("products.rejectDescription")}
      reasonLabel={t("products.rejectReason")} reasonMinLength={5} confirmLabel={t("products.rejectConfirm")} tone="danger" busy={mutating}
      onCancel={() => setRejecting(null)} onConfirm={(reason) => void moderate(rejecting, "reject", reason)} />}
  </section>;
}
