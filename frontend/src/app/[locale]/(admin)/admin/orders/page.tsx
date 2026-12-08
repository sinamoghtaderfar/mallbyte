"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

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
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let cancelled = false;

    async function loadOrders() {
      try {
        const result = await getOrders();

        if (!cancelled) {
          setOrders(result.results);
        }
      } catch (caughtError) {
        if (!cancelled) {
          setError(getApiErrorMessage(caughtError));
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadOrders();

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredOrders = useMemo(() => {
    if (filter === "all") return orders;

    return orders.filter((order) => order.status === filter);
  }, [orders, filter]);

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
            <Select value={filter} onChange={(event) => setFilter(event.target.value)} className="w-52">
              <option value="all">{t("orders.allOrders")}</option>
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>{labels.status(status)}</option>
              ))}
            </Select>
          </label>
        </div>

        {isLoading ? (
          <div role="status" className="grid gap-2 border-t border-line p-5">
            <span className="sr-only">{t("orders.loading")}</span>
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
          </div>
        ) : error ? (
          <div className="border-t border-line p-5"><Notice tone="danger">{error}</Notice></div>
        ) : filteredOrders.length === 0 ? (
          <p className="border-t border-line px-5 py-10 text-center text-sm text-muted">{t("orders.empty")}</p>
        ) : (
          <div className="overflow-x-auto border-t border-line">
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
                {filteredOrders.map((order) => (
                  <tr key={order.id}>
                    <td className="font-mono text-[0.8125rem] font-semibold text-foreground"><Ltr>{order.order_number}</Ltr></td>
                    <td><StatusBadge status={order.status} label={labels.status(order.status)} /></td>
                    <td><StatusBadge status={order.payment_status} label={labels.paymentStatus(order.payment_status)} /></td>
                    <td className="text-end font-medium text-foreground">{format.amount(order.total_amount)}</td>
                    <td className="whitespace-nowrap text-muted">{format.date(order.created_at)}</td>
                    <td className="text-end">
                      <Link href={`/orders/${order.id}`} className={buttonStyles({ variant: "secondary", size: "small" })}>{t("orders.view")}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </main>
  );
}
