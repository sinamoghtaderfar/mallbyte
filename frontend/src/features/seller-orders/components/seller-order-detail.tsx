"use client";

import { TableScroll } from "@/components/ui/table-scroll";
import { Link } from "@/i18n/navigation";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { PackageCheck, PackageSearch } from "lucide-react";

import { StatusBadge, statusTone } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DetailList, Timeline } from "@/components/ui/data-display";
import { ContentText, Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import { getSellerOrder, updateSellerOrderStatus } from "../api";
import { useOrderStatusLabel } from "../status";

import type {
  SellerOrderDetail as SellerOrderDetailType,
  SellerOrderStatusPayload,
} from "../types";

function getNextStatus(
  status: SellerOrderDetailType["seller_status"],
): SellerOrderStatusPayload["status"] | null {
  return status === "paid" ? "processing" : null;
}

export function SellerOrderDetail() {
  const t = useTranslations("sellerOrders");
  const format = useFormat();
  const statusLabel = useOrderStatusLabel();
  const params = useParams<{ id: string }>();
  const formatDate = (value: string | null) => (value ? format.dateTime(value) : t("detail.dates.notSet"));

  const [order, setOrder] = useState<SellerOrderDetailType | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const nextStatus = useMemo(() => {
    if (!order) {
      return null;
    }

    if (order.payment_status !== "paid") {
      return null;
    }

    if (order.status === "cancelled" || order.status === "refunded") {
      return null;
    }

    return getNextStatus(order.seller_status);
  }, [order]);

  useEffect(() => {
    let isMounted = true;

    async function loadOrder() {
      try {
        setIsLoading(true);
        setError("");

        const data = await getSellerOrder(params.id);

        if (isMounted) {
          setOrder(data);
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

    void loadOrder();

    return () => {
      isMounted = false;
    };
  }, [params.id]);

  async function handleUpdateStatus(
    status: SellerOrderStatusPayload["status"],
  ) {
    try {
      setIsUpdating(true);
      setActionError("");
      setActionMessage("");

      const updatedOrder = await updateSellerOrderStatus(params.id, {
        status,
        // Stored order-history data shared by every viewer, so it stays canonical, not localized.
        note: `Seller changed their fulfillment status to ${status}.`,
      });

      setOrder(updatedOrder);

      setActionMessage(t("detail.updated"));
    } catch (updateError) {
      setActionError(getApiErrorMessage(updateError));
    } finally {
      setIsUpdating(false);
    }
  }

  if (isLoading) {
    return (
      <div className="grid gap-6" aria-busy="true">
        <p role="status" className="sr-only">{t("detail.loading")}</p>
        <Skeleton className="h-24 max-w-lg" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"><Skeleton className="h-96 rounded-2xl" /><Skeleton className="h-72 rounded-2xl" /></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="grid max-w-2xl gap-4">
        <Notice tone="danger" title={t("detail.loadErrorTitle")}>{error}</Notice>
        <div><Link href="/seller/orders" className={buttonStyles({ variant: "secondary" })}>{t("detail.backToOrders")}</Link></div>
      </div>
    );
  }

  if (!order) {
    return (
      <EmptyState icon={<PackageSearch size={24} />} title={t("detail.notFoundTitle")}
        action={<Link href="/seller/orders" className={buttonStyles({ variant: "secondary" })}>{t("detail.backToOrders")}</Link>} />
    );
  }

  return (
    <section className="grid gap-6">
      <PageHeader eyebrow={t("detail.eyebrow")}
        title={<Ltr className="font-mono text-[1.625rem] tracking-tight sm:text-[1.875rem]">{order.order_number}</Ltr>}
        crumbs={[{ href: "/seller/orders", label: t("detail.breadcrumbs.orders") }, { label: t("detail.breadcrumbs.detail") }]}
        description={order.seller_status === "processing" ? t("detail.processingDescription") : undefined}
        actions={nextStatus ? (
          <Button onClick={() => handleUpdateStatus(nextStatus)} loading={isUpdating}>
            {!isUpdating && <PackageCheck size={16} aria-hidden="true" />}{isUpdating ? t("detail.updating") : t("detail.markProcessing")}
          </Button>
        ) : null} />

      <ul className="flex flex-wrap gap-2" aria-label={t("detail.statusListLabel")}>
        <li><StatusBadge status={order.seller_status} label={t("detail.sellerStatus", { status: statusLabel(order.seller_status) })} /></li>
        <li><StatusBadge status={order.status} label={t("detail.orderStatus", { status: statusLabel(order.status) })} /></li>
        <li><StatusBadge status={order.payment_status} label={t("detail.paymentStatus", { status: statusLabel(order.payment_status) })} /></li>
      </ul>

      {actionMessage ? <Notice tone="success">{actionMessage}</Notice> : null}
      {actionError ? <Notice tone="danger">{actionError}</Notice> : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-6">
          <Card padded={false} className="overflow-hidden">
            <CardHeader className="p-5 sm:p-6" title={t("detail.items.title")} description={t("detail.items.description")} />
            <TableScroll label={t("detail.items.title")} className="border-t border-line">
              <table className="mb-table min-w-[32rem]">
                <thead><tr>
                  <th scope="col">{t("detail.items.columns.product")}</th>
                  <th scope="col" className="text-end">{t("detail.items.columns.quantity")}</th>
                  <th scope="col" className="text-end">{t("detail.items.columns.total")}</th>
                </tr></thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <p className="font-medium text-foreground">{item.product_name}</p>
                        <p className="mt-0.5 font-mono text-xs text-muted">{t.rich("detail.items.sku", { sku: item.product_sku, code: (chunks) => <Ltr>{chunks}</Ltr> })}</p>
                      </td>
                      <td className="text-end text-slate-700"><span className="sr-only">{t("detail.items.quantityLabel")} </span>{format.number(item.quantity)}</td>
                      <td className="text-end font-semibold text-foreground">{format.amount(item.total_price)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" colSpan={2} className="!border-b-0 !bg-sunken/60 !text-sm !font-medium !tracking-normal text-foreground">{t("detail.items.sellerTotal")}</th>
                    <td className="bg-sunken/60 text-end text-base font-semibold text-foreground" data-numeric>{format.amount(order.seller_total_amount)}</td>
                  </tr>
                </tfoot>
              </table>
            </TableScroll>
          </Card>

          <Card>
            <CardHeader title={t("detail.history.title")} description={t("detail.history.description")} />
            {order.status_history.length === 0 ? (
              <p className="mt-4 text-sm text-muted">{t("detail.history.empty")}</p>
            ) : (
              <Timeline className="mt-5" items={order.status_history.map((event, index) => ({
                id: event.id,
                title: t("detail.history.transition", {
                  from: event.old_status ? statusLabel(event.old_status) : t("detail.history.created"),
                  to: statusLabel(event.new_status),
                }),
                meta: formatDate(event.created_at),
                description: event.note ? <ContentText>{event.note}</ContentText> : undefined,
                tone: index === order.status_history.length - 1 ? statusTone(event.new_status) : "neutral",
              }))} />
            )}
          </Card>
        </div>

        <aside className="grid gap-6 lg:sticky lg:top-24">
          <Card>
            <CardHeader title={t("detail.address.title")} />
            <DetailList className="mt-4" columns={1} items={[
              { label: t("detail.address.receiver"), value: order.receiver_name },
              { label: t("detail.address.phone"), value: order.receiver_phone ? <Ltr>{order.receiver_phone}</Ltr> : null },
              { label: t("detail.address.address"), value: t("detail.address.full", { address: order.address, city: order.city, province: order.province, postalCode: order.postal_code }) },
              ...(order.customer_note ? [{ label: t("detail.address.customerNote"), value: <ContentText>{order.customer_note}</ContentText> }] : []),
            ]} />
          </Card>
          <Card>
            <CardHeader title={t("detail.dates.title")} />
            <DetailList className="mt-4" columns={1} items={[
              { label: t("detail.dates.created"), value: formatDate(order.created_at) },
              { label: t("detail.dates.paid"), value: formatDate(order.paid_at) },
              { label: t("detail.dates.delivered"), value: formatDate(order.delivered_at) },
            ]} />
          </Card>
        </aside>
      </div>
    </section>
  );
}
