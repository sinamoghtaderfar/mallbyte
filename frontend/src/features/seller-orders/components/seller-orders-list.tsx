"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { ClipboardList } from "lucide-react";

import { StatusBadge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { TableFrame } from "@/components/ui/data-display";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";
import { getSessionGeneration, isCurrentSession } from "@/lib/auth/session-storage";
import type { PaginatedResponse } from "@/types/api";

import { getSellerOrders } from "../api";
import { useOrderStatusLabel } from "../status";
import type { SellerOrderListItem } from "../types";

const PAGE_SIZE = 20;

export function SellerOrdersList() {
  const t = useTranslations("sellerOrders");
  const common = useTranslations("common.actions");
  const format = useFormat();
  const statusLabel = useOrderStatusLabel();
  const [orders, setOrders] = useState<SellerOrderListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [pagination, setPagination] = useState<PaginatedResponse<SellerOrderListItem> | null>(null);
  const requestVersion = useRef(0);

  function changePage(nextPage: number) {
    requestVersion.current += 1;
    setIsLoading(true);
    setError("");
    setPage(nextPage);
  }

  function retryPage() {
    requestVersion.current += 1;
    setIsLoading(true);
    setError("");
    setRetry((current) => current + 1);
  }

  useEffect(() => {
    let isMounted = true;
    const version = ++requestVersion.current;
    const session = getSessionGeneration();
    const controller = new AbortController();
    const current = () => isMounted && version === requestVersion.current && isCurrentSession(session);

    async function loadOrders() {
      try {
        setIsLoading(true);
        setError("");

        const data = await getSellerOrders(page, controller.signal);

        if (current()) {
          setOrders(data.results);
          setPagination(data);
        }
      } catch (loadError) {
        if (current()) {
          setError(getApiErrorMessage(loadError));
        }
      } finally {
        if (current()) {
          setIsLoading(false);
        }
      }
    }

    void loadOrders();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [page, retry]);

  const pager = (
    <Pagination label={t("list.pagesLabel")}
      summary={pagination
        ? t("list.summary", { count: pagination.count, page: format.number(page), pages: format.number(Math.max(1, Math.ceil(pagination.count / PAGE_SIZE))) })
        : t("list.pageOnly", { page: format.number(page) })}
      canPrevious={page > 1} canNext={!isLoading && !error && Boolean(pagination?.next)}
      previousLabel={t("list.previous")} nextLabel={t("list.next")}
      onPrevious={() => changePage(page - 1)} onNext={() => changePage(page + 1)} />
  );

  if (isLoading) {
    return (
      <section className="grid gap-6" aria-busy="true">
        <p role="status" className="sr-only">{t("list.loading")}</p>
        <Skeleton className="h-20 max-w-lg" />
        <div className="mb-card grid gap-px overflow-hidden">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex items-center gap-4 px-4 py-4"><Skeleton className="h-4 flex-1" /><Skeleton className="h-6 w-24 rounded-full" /><Skeleton className="h-4 w-20" /></div>)}</div>
        {pager}
      </section>
    );
  }

  if (error) {
    return (
      <section className="grid gap-6">
        <PageHeader eyebrow={t("list.eyebrow")} title={t("list.title")} />
        <Notice tone="danger" title={t("list.loadErrorTitle")}
          action={<Button size="small" variant="secondary" onClick={retryPage}>{t("list.retry")}</Button>}>{error}</Notice>
        {pager}
      </section>
    );
  }

  return (
    <section className="grid gap-6">
      <PageHeader eyebrow={t("list.eyebrow")} title={t("list.title")}
        description={t("list.description")} />

      {pager}

      {orders.length === 0 ? (
        <EmptyState icon={<ClipboardList size={24} />} title={t("list.emptyTitle")}
          description={t("list.emptyDescription")} />
      ) : (
        <TableFrame label={t("list.title")}>
          <table className="mb-table min-w-[44rem]">
            <thead>
              <tr>
                <th scope="col">{t("list.columns.order")}</th>
                <th scope="col">{t("list.columns.fulfillment")}</th>
                <th scope="col">{t("list.columns.payment")}</th>
                <th scope="col" className="text-end">{t("list.columns.sellerTotal")}</th>
                <th scope="col" className="text-end"><span className="sr-only">{t("list.columns.action")}</span></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <p className="font-mono text-[0.8125rem] font-semibold text-foreground"><Ltr>{order.order_number}</Ltr></p>
                    <p className="mt-0.5 text-xs text-muted">{format.dateTime(order.created_at)} · <span>{t("list.itemCount", { count: order.seller_items_count })}</span></p>
                  </td>
                  <td><StatusBadge status={order.seller_status} label={statusLabel(order.seller_status)} /></td>
                  <td><StatusBadge status={order.payment_status} label={statusLabel(order.payment_status)} /></td>
                  <td className="text-end font-semibold text-foreground">{format.amount(order.seller_total_amount)}</td>
                  <td className="text-end">
                    <Link href={`/seller/orders/${order.id}`} className={buttonStyles({ variant: "secondary", size: "small" })}>
                      {common("viewDetails")}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableFrame>
      )}
    </section>
  );
}
