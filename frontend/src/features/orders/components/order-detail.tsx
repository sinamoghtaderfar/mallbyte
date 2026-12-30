"use client";

import { StatusBadge } from "@/components/ui/badge";
import { Ltr } from "@/components/ui/ltr";
import { Breadcrumbs } from "@/components/ui/page-header";
import { ProductThumbnail } from "@/features/products/components/product-thumbnail";
import { OrderReturnHistory } from "@/features/returns/components/order-return-history";

import {
  OrderReturnActionButton,
  OrderReturnStatusCard,
} from "@/features/returns/components/order-return-badge";
import { OrderShipmentTracking } from "@/features/shipments/components/order-shipment-tracking";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { cancelOrder, getOrder } from "../api";
import { useOrderStatusLabels } from "../labels";
import type { OrderDetail as OrderDetailType } from "../types";

const statusSteps = [
  "pending_payment",
  "paid",
  "processing",
  "shipped",
  "delivered",
];

const ltr = (chunks: ReactNode) => <Ltr>{chunks}</Ltr>;
const srOnly = (chunks: ReactNode) => <span className="sr-only">{chunks}</span>;

function isStepCompleted(orderStatus: string, stepValue: string) {
  if (orderStatus === "cancelled") {
    return false;
  }

  const currentIndex = statusSteps.indexOf(orderStatus);
  const stepIndex = statusSteps.indexOf(stepValue);

  if (currentIndex === -1 || stepIndex === -1) {
    return false;
  }

  return stepIndex <= currentIndex;
}

export function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  return <OrderReturnHistory order={Number(id)} key={id}><OrderDetailContent /></OrderReturnHistory>;
}

function OrderDetailContent() {
  const params = useParams<{ id: string }>();
  const t = useTranslations("orders.detail");
  const tCommon = useTranslations("common");
  const format = useFormat();
  const labels = useOrderStatusLabels();

  const [order, setOrder] = useState<OrderDetailType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCancelling, setIsCancelling] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const formatDate = (value: string | null | undefined) =>
    value ? format.dateTime(value) : tCommon("states.notAvailable");

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;

    async function loadOrder() {
      setIsLoading(true);
      setLoadError("");
      setActionError("");
      setActionMessage("");

      try {
        const data = await getOrder(params.id, controller.signal);
        if (!isMounted) return;

        if (isMounted) {
          setOrder(data);
        }
      } catch (error) {
        if (isMounted) {
          setLoadError(getApiErrorMessage(error));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadOrder();

    return () => {
      controller.abort();
      isMounted = false;
    };
  }, [params.id]);

  async function handleCancelOrder() {
    if (!order) {
      return;
    }

    const confirmed = window.confirm(t("cancelConfirm"));

    if (!confirmed) {
      return;
    }

    setActionError("");
    setActionMessage("");
    setIsCancelling(true);

    try {
      const updatedOrder = await cancelOrder(order.id);
      setOrder(updatedOrder);
      setActionMessage(t("cancelled"));
    } catch (error) {
      setActionError(getApiErrorMessage(error));
    } finally {
      setIsCancelling(false);
    }
  }

  const canCancel = order?.status === "pending_payment";
  const canPay =
    order?.status === "pending_payment" && order.payment_status !== "paid";
  const canRequestReturn =
    order?.payment_status === "paid" &&
    !["cancelled", "refunded"].includes(order.status);

  if (isLoading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm">
        <p className="text-sm text-slate-500">{t("loading")}</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-3xl border border-danger-line bg-danger-soft p-5 sm:p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-danger">
          {t("loadErrorTitle")}
        </h1>
        <p className="mt-2 text-sm text-danger">{loadError}</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-950">
          {t("notFound")}
        </h1>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="min-w-0 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <Breadcrumbs items={[{ href: "/orders", label: t("breadcrumbOrders") }, { label: t("breadcrumbOrder") }]} />

            <h1 className="mt-3 font-mono text-2xl font-semibold tracking-tight text-slate-950 sm:text-[1.75rem]">
              <Ltr>{order.order_number}</Ltr>
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              {t("createdAt", { date: formatDate(order.created_at) })}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <StatusBadge status={order.status} label={labels.status(order.status)} />
            <StatusBadge status={order.payment_status} label={labels.paymentStatus(order.payment_status)} />
          </div>
        </div>

        {actionError ? (
          <div className="mt-6 rounded-2xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
            {actionError}
          </div>
        ) : null}

        {actionMessage ? (
          <div className="mt-6 rounded-2xl border border-success-line bg-success-soft px-4 py-3 text-sm text-success">
            {actionMessage}
          </div>
        ) : null}

        <div className="mt-8 rounded-2xl border border-line bg-sunken/40 p-5 sm:p-6">
          <h2 className="text-base font-semibold text-slate-950">
            {t("progress.title")}
          </h2>

          {order.status === "cancelled" ? (
            <div className="mt-5 rounded-2xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
              {t("progress.cancelled")}
            </div>
          ) : (
            <ol className="mt-6 grid grid-cols-5 gap-1">
              {statusSteps.map((step, index) => {
                const completed = isStepCompleted(order.status, step);
                const next = statusSteps[index + 1];
                const lineDone = next ? isStepCompleted(order.status, next) : false;

                return (
                  <li key={step} className="relative flex flex-col items-center text-center" aria-current={completed && !lineDone ? "step" : undefined}>
                    {next ? <span aria-hidden="true" className={`absolute start-1/2 top-3 h-0.5 w-full ${lineDone ? "bg-ink" : "bg-slate-200"}`} /> : null}
                    <span aria-hidden="true" className={`relative z-10 flex size-6 items-center justify-center rounded-full ring-4 ring-surface ${completed ? "bg-ink text-on-action" : "border-2 border-slate-300 bg-surface"}`}>
                      {completed ? <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2"><path d="m2.5 6.2 2.3 2.3 4.7-5" /></svg> : null}
                    </span>
                    <p className={`mt-2.5 text-xs font-medium sm:text-sm ${completed ? "text-slate-950" : "text-slate-500"}`}>
                      {t.rich("progress.step", {
                        label: labels.status(step),
                        state: completed ? "completed" : "pending",
                        sr: srOnly,
                      })}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <h2 className="mt-8 text-base font-semibold text-slate-950">{t("items.title")}</h2>
        <div className="mt-2 divide-y divide-line">
          {order.items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 gap-4">
                <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sunken text-lg font-semibold uppercase text-slate-500">
                  <ProductThumbnail image={item.product_image} fallbackImages={item.product_image_fallbacks} name={item.product_name} />
                </span>
                <div className="min-w-0">
                <Link
                  href={`/products/${item.product_id || item.product}`}
                  className="text-base font-semibold text-slate-950 underline-offset-4 hover:underline"
                >
                  {item.product_name}
                </Link>

                <p className="mt-1 text-sm text-slate-500">
                  {t.rich("items.sku", { sku: item.product_sku, ltr })}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {t("items.quantity", { quantity: format.number(item.quantity) })}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {item.warehouse_name
                    ? t("items.warehouse", { name: item.warehouse_name })
                    : t("items.warehouseUnassigned")}
                </p>
                </div>
              </div>

              <div className="text-start sm:text-end">
                <p className="text-sm text-slate-500">
                  {t("items.unitPrice", { price: format.amount(item.unit_price) })}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-950">
                  {t("items.total", { price: format.amount(item.total_price) })}
                </p>
              </div>
            </div>
          ))}
        </div>

        {order.customer_note || order.admin_note ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {order.customer_note ? (
              <div className="rounded-2xl border border-slate-200 p-5">
                <p className="mb-eyebrow">
                  {t("notes.customer")}
                </p>
                <p dir="auto" className="mt-3 text-sm leading-6 text-slate-600">
                  {order.customer_note}
                </p>
              </div>
            ) : null}

            {order.admin_note ? (
              <div className="rounded-2xl border border-slate-200 p-5">
                <p className="mb-eyebrow">
                  {t("notes.admin")}
                </p>
                <p dir="auto" className="mt-3 text-sm leading-6 text-slate-600">
                  {order.admin_note}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

        {order.status_history.length ? (
          <div className="mt-8 rounded-2xl border border-line p-5 sm:p-6">
            <h2 className="text-base font-semibold text-slate-950">
              {t("history.title")}
            </h2>

            <ol className="mt-5 space-y-0 border-s border-line ps-5">
              {order.status_history.map((history) => (
                <li
                  key={history.id}
                  className="relative pb-5 last:pb-0"
                >
                  <span aria-hidden="true" className="absolute -start-[1.6rem] top-1 size-2.5 rounded-full bg-ink ring-4 ring-surface" />
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm font-semibold text-slate-950">
                      {history.old_status
                        ? t("history.transition", {
                            from: labels.status(history.old_status),
                            to: labels.status(history.new_status),
                          })
                        : t("history.created", { to: labels.status(history.new_status) })}
                    </p>

                    <p className="text-xs text-slate-500">
                      {formatDate(history.created_at)}
                    </p>
                  </div>

                  {history.note ? (
                    <p dir="auto" className="mt-2 text-sm text-slate-600">
                      {history.note}
                    </p>
                  ) : null}

                  {history.changed_by_name ? (
                    <p className="mt-2 text-xs text-slate-500">
                      {t("history.changedBy", { name: history.changed_by_name })}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        ) : null}
        <OrderShipmentTracking key={order.id} orderId={order.id} />
        <OrderReturnStatusCard
          orderId={order.id}
          orderNumber={order.order_number}
        />

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/orders"
            className="mb-btn mb-btn-primary"
          >
            {t("actions.backToOrders")}
          </Link>

          <Link
            href="/products"
            className="mb-btn mb-btn-secondary"
          >
            {t("actions.continueShopping")}
          </Link>

          {canPay ? (
            <Link
              href={`/orders/${order.id}/payment`}
              className="mb-btn mb-btn-success"
            >
              {t("actions.payNow")}
            </Link>
          ) : null}

          <OrderReturnActionButton
            orderId={order.id}
            orderNumber={order.order_number}
            canRequestReturn={canRequestReturn}
            order={order}
          />

          {canCancel ? (
            <button
              type="button"
              onClick={handleCancelOrder}
              disabled={isCancelling}
              className="mb-btn mb-btn-danger"
            >
              {isCancelling ? t("actions.cancelling") : t("actions.cancel")}
            </button>
          ) : null}
        </div>
      </section>

      <aside className="h-fit rounded-2xl border border-line bg-surface p-6 shadow-sm lg:sticky lg:top-36">
        <h2 className="text-lg font-semibold text-slate-950">{t("summary.title")}</h2>

        <div className="mt-5 space-y-3 border-t border-slate-100 pt-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">{t("summary.subtotal")}</p>
            <p className="text-sm font-medium text-slate-950">
              {format.amount(order.subtotal)}
            </p>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">{t("summary.discount")}</p>
            <p className="text-sm font-medium text-slate-950">
              {format.amount(order.discount_amount)}
            </p>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">{t("summary.shipping")}</p>
            <p className="text-sm font-medium text-slate-950">
              {format.amount(order.shipping_cost)}
            </p>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">{t("summary.tax")}</p>
            <p className="text-sm font-medium text-slate-950">
              {format.amount(order.tax_amount)}
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <p className="text-sm font-semibold text-slate-950">{t("summary.total")}</p>
            <p className="text-lg font-semibold text-slate-950">
              {format.amount(order.total_amount)}
            </p>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-100 pt-5">
          <h3 className="text-sm font-semibold text-slate-950">
            {t("summary.receiver")}
          </h3>

          <div className="mt-3 space-y-2 text-sm text-slate-600">
            <p dir="auto">{order.receiver_name}</p>
            <p><Ltr>{order.receiver_phone}</Ltr></p>
            <p>
              {t("summary.region", { province: order.province, city: order.city })}
            </p>
            <p dir="auto">{order.address}</p>
            <p><Ltr>{order.postal_code}</Ltr></p>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-100 pt-5">
          <h3 className="text-sm font-semibold text-slate-950">
            {t("summary.dates")}
          </h3>

          <div className="mt-3 space-y-2 text-sm text-slate-600">
            <p>{t("summary.paid", { date: formatDate(order.paid_at) })}</p>
            <p>{t("summary.cancelled", { date: formatDate(order.cancelled_at) })}</p>
            <p>{t("summary.delivered", { date: formatDate(order.delivered_at) })}</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
