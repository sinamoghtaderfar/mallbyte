
"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Ltr } from "@/components/ui/ltr";
import type { OrderDetail } from "@/features/orders/types";
import type { ReturnListItem } from "@/features/returns/types";
import { useReturnLabels } from "@/features/returns/labels";
import { Link } from "@/i18n/navigation";
import { useOrderReturnHistory } from "./order-return-history";
import { getReturnAvailability } from "@/features/returns/eligibility";

type CustomerReturn = ReturnListItem & {
  id: number;
  order?: number | string;
  order_id?: number | string;
  order_number?: string;
  request_number?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
};

type OrderReturnBadgeProps = {
  orderId: number | string;
  orderNumber?: string;
  showLink?: boolean;
  className?: string;
};

type OrderReturnStatusCardProps = {
  orderId: number | string;
  orderNumber?: string;
};

/** Badge colors per canonical return status; labels and descriptions live in `returns.orderStatus.states`. */
const statusClassNames: Record<string, string> = {
  submitted: "bg-info-soft text-info",
  under_review: "bg-info-soft text-info",
  approved: "bg-success-soft text-success",
  waiting_for_item: "bg-warning-soft text-warning",
  item_received: "bg-success-soft text-success",
  inspecting: "bg-warning-soft text-warning",
  refund_pending: "bg-warning-soft text-warning",
  refunded: "bg-success-soft text-success",
  rejected: "bg-danger-soft text-danger",
  cancelled: "bg-slate-100 text-slate-600",
  closed: "bg-slate-100 text-slate-600",
};

const statusPriority: Record<string, number> = {
  refund_pending: 90,
  item_received: 80,
  inspecting: 75,
  waiting_for_item: 70,
  approved: 60,
  under_review: 50,
  submitted: 40,
  refunded: 30,
  rejected: 20,
  cancelled: 10,
  closed: 5,
};

function getReturnOrderId(returnRequest: CustomerReturn) {
  return String(returnRequest.order ?? returnRequest.order_id ?? "");
}

function getReturnOrderNumber(returnRequest: CustomerReturn) {
  return returnRequest.order_number ?? "";
}

function matchesOrder(
  returnRequest: CustomerReturn,
  orderId: number | string,
  orderNumber?: string,
) {
  const normalizedOrderId = String(orderId);
  const normalizedOrderNumber = orderNumber ?? "";

  return (
    getReturnOrderId(returnRequest) === normalizedOrderId ||
    (normalizedOrderNumber.length > 0 &&
      getReturnOrderNumber(returnRequest) === normalizedOrderNumber)
  );
}

function pickMostRelevantReturn(
  returns: CustomerReturn[],
  orderId: number | string,
  orderNumber?: string,
) {
  const matches = returns.filter((returnRequest) =>
    matchesOrder(returnRequest, orderId, orderNumber),
  );

  return matches.sort((first, second) => {
    const firstPriority = statusPriority[first.status ?? ""] ?? 0;
    const secondPriority = statusPriority[second.status ?? ""] ?? 0;

    if (firstPriority !== secondPriority) {
      return secondPriority - firstPriority;
    }

    return (
      new Date(second.updated_at ?? second.created_at ?? 0).getTime() -
      new Date(first.updated_at ?? first.created_at ?? 0).getTime()
    );
  })[0];
}

function useStatusConfig(status?: string) {
  const t = useTranslations("returns.orderStatus");
  const labels = useReturnLabels();

  if (!status) {
    return null;
  }

  const labelKey = `states.${status}.label` as "states.submitted.label";
  const descriptionKey = `states.${status}.description` as "states.submitted.description";

  return {
    label: t.has(labelKey) ? t(labelKey) : labels.status(status),
    description: t.has(descriptionKey) ? t(descriptionKey) : t("fallbackDescription"),
    className: statusClassNames[status] ?? "bg-slate-100 text-slate-600",
  };
}

export function OrderReturnBadge({
  orderId,
  orderNumber,
  showLink = false,
  className = "",
}: OrderReturnBadgeProps) {
  const history = useOrderReturnHistory();
  const returnRequest = pickMostRelevantReturn(history?.returns ?? [], orderId, orderNumber);

  const config = useStatusConfig(returnRequest?.status);

  if (!returnRequest || !config) {
    return null;
  }

  const badgeClassName = [
    "inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-medium",
    config.className,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (showLink) {
    return (
      <Link href={`/returns/${returnRequest.id}`} className={badgeClassName}>
        {config.label}
      </Link>
    );
  }

  return <span className={badgeClassName}>{config.label}</span>;
}

export function OrderReturnStatusCard({
  orderId,
  orderNumber,
}: OrderReturnStatusCardProps) {
  const t = useTranslations("returns.orderStatus");
  const history = useOrderReturnHistory();
  const returnRequest = pickMostRelevantReturn(history?.returns ?? [], orderId, orderNumber);

  const config = useStatusConfig(returnRequest?.status);

  if (!returnRequest || !config) {
    return null;
  }

  return (
    <div className="mt-6 rounded-3xl border border-line bg-slate-50 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="mb-eyebrow">
            {t("eyebrow")}
          </p>

          <h2 className="mt-2 text-xl font-semibold text-foreground">
            {config.label}
          </h2>

          <p className="mt-1 text-sm text-slate-600">{config.description}</p>

          {returnRequest.request_number ? (
            <p className="mt-2 text-sm text-muted">
              {t.rich("request", { number: returnRequest.request_number, ltr: (chunks) => <Ltr>{chunks}</Ltr> })}
            </p>
          ) : null}
        </div>

        <Link
          href={`/returns/${returnRequest.id}`}
          className="mb-btn mb-btn-primary"
        >
          {t("viewReturn")}
        </Link>
      </div>
    </div>
  );
}

type OrderReturnActionButtonProps = {
  orderId: number | string;
  orderNumber?: string;
  canRequestReturn: boolean;
  order?: OrderDetail;
};

type ReturnAvailabilityState = {
  orderId: number;
  available: boolean;
};

export function OrderReturnActionButton({
  orderId,
  canRequestReturn,
  order,
}: OrderReturnActionButtonProps) {
  const t = useTranslations("returns.orderStatus");
  const [availability, setAvailability] =
    useState<ReturnAvailabilityState | null>(null);

  useEffect(() => {
    if (!order || !canRequestReturn) {
      return;
    }

    let mounted = true;

    getReturnAvailability(order)
      .then((quantities) => {
        if (!mounted) {
          return;
        }

        setAvailability({
          orderId: order.id,
          available: Object.values(quantities).some(
            (quantity) => quantity > 0,
          ),
        });
      })
      .catch(() => {
        if (!mounted) {
          return;
        }

        setAvailability({
          orderId: order.id,
          available: false,
        });
      });

    return () => {
      mounted = false;
    };
  }, [order, canRequestReturn]);

  const available = Boolean(
    canRequestReturn &&
      order &&
      availability?.orderId === order.id &&
      availability.available,
  );

  if (!available) {
    return null;
  }

  return (
    <Link
      href={`/orders/${orderId}/return`}
      className="mb-btn mb-btn-secondary"
    >
      {t("requestReturn")}
    </Link>
  );
}
