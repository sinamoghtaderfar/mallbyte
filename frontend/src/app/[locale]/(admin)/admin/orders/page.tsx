"use client";

import { TableScroll } from "@/components/ui/table-scroll";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import type { PaginatedResponse } from "@/types/api";
import { Pagination } from "@/components/ui/pagination";
import { getOrders } from "@/features/orders/api";
import { useOrderStatusLabels } from "@/features/orders/labels";
import type { OrderListItem } from "@/features/orders/types";
import { StatusBadge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { useFormat } from "@/i18n/use-format";
import { Notice, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/errors";

const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
];

export default function AdminOrdersPage() {
  const t = useTranslations("fulfillment");
  const format = useFormat();
  const labels = useOrderStatusLabels();
  const pagination = useTranslations("common.pagination");
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("all");
  const [data, setData] = useState<PaginatedResponse<OrderListItem> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadOrders() {
      try {
        const result = await getOrders(page, filter === "all" ? undefined : filter);
        if (!cancelled) setData(result);
      } catch (caughtError) {
        if (!cancelled) setError(getApiErrorMessage(caughtError));
      }
    }

    void loadOrders();
    return () => { cancelled = true; };
  }, [page, filter]);

  function changePage(next: number, status = filter) {
    setError("");
    setData(null);
    setFilter(status);
    setPage(next);
  }

  const offset = (page - 1) * 20;

  return (
    <main className="grid gap-6">
      <PageHeader eyebrow={t("eyebrow")} title={t("orders.title")}
        description={t("orders.description")}
        actions={<>
          <Link href="/admin/shipments" className={buttonStyles()}>{t("orders.manageShipments")}</Link>
          <Link href="/admin/returns" className={buttonStyles({ variant: "secondary" })}>{t("orders.manageReturns")}</Link>
        </>} />

      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-3 p-5 sm:p-6">
          <CardHeader title={t("orders.listTitle")} description={t("orders.listDescription")} />
          <label className="grid gap-1.5 text-sm font-medium text-foreground">
            {t("orders.statusFilter")}
            <Select value={filter} onChange={(event) => changePage(1, event.target.value)} className="w-52">
              <option value="all">{t("orders.allOrders")}</option>
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>{labels.status(status)}</option>
              ))}
            </Select>
          </label>
        </div>

        {!data && !error ? (
          <div role="status" className="grid gap-2 border-t border-line p-5">
            <span className="sr-only">{t("orders.loading")}</span>
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
          </div>
        ) : !data ? (
          <div className="border-t border-line p-5"><Notice tone="danger">{error}</Notice></div>
        ) : data.results.length === 0 ? (
          <p className="border-t border-line px-5 py-10 text-center text-sm text-muted">{t("orders.empty")}</p>
        ) : (
          <TableScroll label={t("orders.listTitle")} className="border-t border-line">
            <table className="mb-table min-w-[44rem]">
              <thead>
                <tr>
                  <th scope="col">{t("orders.columns.order")}</th>
                  <th scope="col">{t("orders.columns.status")}</th>
                  <th scope="col">{t("orders.columns.payment")}</th>
                  <th scope="col" className="text-end">{t("orders.columns.total")}</th>
                  <th scope="col">{t("orders.columns.date")}</th>
                  <th scope="col"><span className="sr-only">{t("orders.columns.actions")}</span></th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((order) => (
                  <tr key={order.id}>
                    <td className="font-mono text-[0.8125rem] font-semibold text-foreground"><Ltr>{order.order_number}</Ltr></td>
                    <td><StatusBadge className="whitespace-nowrap" status={order.status} label={labels.status(order.status)} /></td>
                    <td><StatusBadge className="whitespace-nowrap" status={order.payment_status} label={labels.paymentStatus(order.payment_status)} /></td>
                    <td className="text-end font-medium text-foreground">{format.amount(order.total_amount)}</td>
                    <td className="whitespace-nowrap text-muted">{format.date(order.created_at)}</td>
                    <td className="text-end">
                      <Link href={`/orders/${order.id}`} className={buttonStyles({ variant: "secondary", size: "small" })}>{t("orders.view")}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
        {data && data.count > 0 && (
          <Pagination
            label={t("orders.listTitle")}
            className="border-t border-line p-5"
            summary={pagination("range", {
              from: format.number(offset + 1),
              to: format.number(offset + data.results.length),
              total: format.number(data.count),
            })}
            canPrevious={Boolean(data.previous)}
            canNext={Boolean(data.next)}
            onPrevious={() => changePage(page - 1)}
            onNext={() => changePage(page + 1)}
          />
        )}
      </Card>
    </main>
  );
}
