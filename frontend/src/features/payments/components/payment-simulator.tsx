"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { Ltr } from "@/components/ui/ltr";
import { getOrder } from "@/features/orders/api";
import { useOrderStatusLabels } from "@/features/orders/labels";
import type { OrderDetail } from "@/features/orders/types";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import {
  cancelPaymentAttempt,
  createPayment,
  markPaymentFailed,
  markPaymentSuccess,
} from "../api";
import { usePaymentLabels } from "../labels";
import type { PaymentDetail } from "../types";

type ActionMessage = "created" | "succeeded" | "failed" | "cancelled";

const ltr = (chunks: ReactNode) => <Ltr>{chunks}</Ltr>;

function getBadgeClass(status: string) {
  if (status.includes("success") || status.includes("paid")) {
    return "bg-success-soft text-success";
  }

  if (status.includes("fail") || status.includes("cancel")) {
    return "bg-danger-soft text-danger";
  }

  return "bg-warning-soft text-warning";
}

export function PaymentSimulator() {
  const params = useParams<{ id: string }>();
  const t = useTranslations("payments.simulator");
  const tCommon = useTranslations("common");
  const format = useFormat();
  const orderLabels = useOrderStatusLabels();
  const paymentLabels = usePaymentLabels();

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [payment, setPayment] = useState<PaymentDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState<ActionMessage | null>(null);

  const formatDate = (value: string | null | undefined) =>
    value ? format.dateTime(value) : tCommon("states.notAvailable");

  useEffect(() => {
    let isMounted = true;

    async function loadOrder() {
      setIsLoading(true);
      setLoadError("");
      setActionError("");
      setActionMessage(null);

      try {
        const data = await getOrder(params.id);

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
      isMounted = false;
    };
  }, [params.id]);

  async function refreshOrder() {
    const updatedOrder = await getOrder(params.id);
    setOrder(updatedOrder);
  }

  async function handleCreatePayment() {
    if (!order) {
      return;
    }

    setActionError("");
    setActionMessage(null);
    setIsCreating(true);

    try {
      const createdPayment = await createPayment({
        order: order.id,
        provider: "mock",
      });

      setPayment(createdPayment);
      setActionMessage("created");
    } catch (error) {
      setActionError(getApiErrorMessage(error));
    } finally {
      setIsCreating(false);
    }
  }

  async function handleMarkSuccess() {
    if (!payment) {
      return;
    }

    setActionError("");
    setActionMessage(null);
    setIsProcessing(true);

    try {
      const updatedPayment = await markPaymentSuccess(payment.id, {
        gateway_reference: `MOCK-${Date.now()}`,
        gateway_response: {
          status: "ok",
          source: "frontend-demo",
        },
      });

      setPayment(updatedPayment);
      await refreshOrder();
      setActionMessage("succeeded");
    } catch (error) {
      setActionError(getApiErrorMessage(error));
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleMarkFailed() {
    if (!payment) {
      return;
    }

    setActionError("");
    setActionMessage(null);
    setIsProcessing(true);

    try {
      const updatedPayment = await markPaymentFailed(payment.id, {
        reason: "Mock payment failed from frontend demo.",
        gateway_response: {
          status: "failed",
          source: "frontend-demo",
        },
      });

      setPayment(updatedPayment);
      await refreshOrder();
      setActionMessage("failed");
    } catch (error) {
      setActionError(getApiErrorMessage(error));
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleCancelPayment() {
    if (!payment) {
      return;
    }

    setActionError("");
    setActionMessage(null);
    setIsProcessing(true);

    try {
      const updatedPayment = await cancelPaymentAttempt(payment.id, {
        reason: "Customer cancelled the mock payment.",
      });

      setPayment(updatedPayment);
      await refreshOrder();
      setActionMessage("cancelled");
    } catch (error) {
      setActionError(getApiErrorMessage(error));
    } finally {
      setIsProcessing(false);
    }
  }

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

  const isOrderPaid = order.payment_status === "paid";
  const isOrderCancelled = order.status === "cancelled";
  const canCreatePayment =
    order.status === "pending_payment" &&
    order.payment_status !== "paid" &&
    (!payment || ["failed", "cancelled"].includes(payment.status));

  const canResolvePayment =
    order.status === "pending_payment" &&
    order.payment_status !== "paid" &&
    payment?.status === "pending" &&
    payment.provider === "mock";

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <section className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm">
        <div>
          <p className="mb-eyebrow">
            {t("eyebrow")}
          </p>

          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
            {t.rich("title", { number: order.order_number, ltr })}
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            {t("description")}
          </p>
        </div>

        {actionError ? (
          <div className="mt-6 rounded-2xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
            {actionError}
          </div>
        ) : null}

        {actionMessage ? (
          <div className="mt-6 rounded-2xl border border-success-line bg-success-soft px-4 py-3 text-sm text-success">
            {t(`messages.${actionMessage}`)}
          </div>
        ) : null}

        {isOrderPaid ? (
          <div className="mt-8 rounded-3xl border border-success-line bg-success-soft p-5">
            <h2 className="text-lg font-semibold text-success">
              {t("paid.title")}
            </h2>
            <p className="mt-2 text-sm text-success">
              {t("paid.description")}
            </p>
          </div>
        ) : null}

        {isOrderCancelled ? (
          <div className="mt-8 rounded-3xl border border-danger-line bg-danger-soft p-5">
            <h2 className="text-lg font-semibold text-danger">
              {t("cancelled.title")}
            </h2>
            <p className="mt-2 text-sm text-danger">
              {t("cancelled.description")}
            </p>
          </div>
        ) : null}

        <div className="mt-8 rounded-3xl border border-slate-200 p-5">
          <h2 className="text-lg font-semibold text-slate-950">
            {t("attempt.title")}
          </h2>

          {!payment ? (
            <p className="mt-3 text-sm text-slate-500">
              {t("attempt.empty")}
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-950">
                    <Ltr>{payment.payment_number}</Ltr>
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    {t("attempt.provider", { provider: paymentLabels.provider(payment.provider) })}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    {t("attempt.created", { date: formatDate(payment.created_at) })}
                  </p>
                </div>

                <span
                  className={[
                    "w-fit rounded-full px-4 py-2 text-sm font-medium",
                    getBadgeClass(payment.status),
                  ].join(" ")}
                >
                  {paymentLabels.status(payment.status)}
                </span>
              </div>

              {payment.gateway_reference ? (
                <p className="text-sm text-slate-500">
                  {t.rich("attempt.gatewayReference", { reference: payment.gateway_reference, ltr })}
                </p>
              ) : null}

              {payment.failure_reason ? (
                <p className="text-sm text-danger">
                  {t("attempt.failureReason", { reason: payment.failure_reason })}
                </p>
              ) : null}
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            {canCreatePayment ? (
              <button
                type="button"
                onClick={() => void handleCreatePayment()}
                disabled={isCreating}
                className="mb-btn mb-btn-primary"
              >
                {isCreating ? t("actions.creating") : t("actions.create")}
              </button>
            ) : null}

            {canResolvePayment ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleMarkSuccess()}
                  disabled={isProcessing}
                  className="mb-btn mb-btn-success"
                >
                  {isProcessing ? t("actions.processing") : t("actions.markPaid")}
                </button>

                <button
                  type="button"
                  onClick={() => void handleMarkFailed()}
                  disabled={isProcessing}
                  className="mb-btn mb-btn-secondary text-danger hover:bg-danger-soft"
                >
                  {t("actions.markFailed")}
                </button>

                <button
                  type="button"
                  onClick={() => void handleCancelPayment()}
                  disabled={isProcessing}
                  className="mb-btn mb-btn-secondary"
                >
                  {t("actions.cancel")}
                </button>
              </>
            ) : null}
          </div>
        </div>

        {payment?.events.length ? (
          <div className="mt-8 rounded-3xl border border-slate-200 p-5">
            <h2 className="text-lg font-semibold text-slate-950">
              {t("events.title")}
            </h2>

            <div className="mt-5 space-y-4">
              {payment.events.map((event) => (
                <div
                  key={event.id}
                  className="rounded-2xl border border-slate-200 p-4"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm font-semibold text-slate-950">
                      {event.old_status
                        ? t("events.transition", {
                            from: paymentLabels.status(event.old_status),
                            to: paymentLabels.status(event.new_status),
                          })
                        : t("events.created", { to: paymentLabels.status(event.new_status) })}
                    </p>

                    <p className="text-xs text-slate-500">
                      {formatDate(event.created_at)}
                    </p>
                  </div>

                  {event.message ? (
                    <p dir="auto" className="mt-2 text-sm text-slate-600">
                      {event.message}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href={`/orders/${order.id}`}
            className="mb-btn mb-btn-primary"
          >
            {t("actions.backToOrder")}
          </Link>

          <Link
            href="/orders"
            className="mb-btn mb-btn-secondary"
          >
            {t("actions.backToOrders")}
          </Link>
        </div>
      </section>

      <aside className="h-fit rounded-3xl border border-slate-200 bg-surface p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-950">
          {t("summary.title")}
        </h2>

        <div className="mt-5 space-y-3 border-t border-slate-100 pt-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">{t("summary.orderStatus")}</p>
            <p className="text-sm font-medium text-slate-950">
              {orderLabels.status(order.status)}
            </p>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">{t("summary.paymentStatus")}</p>
            <p className="text-sm font-medium text-slate-950">
              {orderLabels.paymentStatus(order.payment_status)}
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <p className="text-sm font-semibold text-slate-950">{t("summary.total")}</p>
            <p className="text-lg font-semibold text-slate-950">
              {t("summary.amount", { amount: format.amount(order.total_amount), currency: "IRR" })}
            </p>
          </div>
        </div>

        {payment ? (
          <div className="mt-8 border-t border-slate-100 pt-5">
            <h3 className="text-sm font-semibold text-slate-950">
              {t("summary.currentAttempt")}
            </h3>

            <div className="mt-3 space-y-2 text-sm text-slate-600">
              <p><Ltr>{payment.payment_number}</Ltr></p>
              <p>{paymentLabels.status(payment.status)}</p>
              <p>
                {t("summary.amount", { amount: format.amount(payment.amount), currency: payment.currency })}
              </p>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
