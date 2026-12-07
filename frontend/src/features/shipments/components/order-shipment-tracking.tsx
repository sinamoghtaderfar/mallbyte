"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Ltr } from "@/components/ui/ltr";
import {
  getOrderShipments,
  type ShipmentDetail,
} from "@/features/shipments/api";
import { useShipmentLabels } from "@/features/shipments/labels";
import { useFormat } from "@/i18n/use-format";

import { getApiErrorMessage } from "@/lib/api/errors";

type OrderShipmentTrackingProps = {
  orderId: number;
};

function getStatusClass(status: string) {
  if (status === "delivered") {
    return "bg-success-soft text-success ring-1 ring-inset ring-success-line";
  }

  if (["shipped", "in_transit", "out_for_delivery"].includes(status)) {
    return "bg-info-soft text-info ring-1 ring-inset ring-info-line";
  }

  if (["failed", "returned", "cancelled"].includes(status)) {
    return "bg-danger-soft text-danger ring-1 ring-inset ring-danger-line";
  }

  return "bg-warning-soft text-warning";
}

export function OrderShipmentTracking({ orderId }: OrderShipmentTrackingProps) {
  const t = useTranslations("shipping");
  const tCommon = useTranslations("common");
  const format = useFormat();
  const labels = useShipmentLabels();
  const [shipments, setShipments] = useState<ShipmentDetail[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadShipments() {
      try {
        const data = await getOrderShipments(orderId);

        if (!cancelled) {
          setShipments(data);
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

    void loadShipments();

    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const notAvailable = tCommon("states.notAvailable");
  const formatDate = (value: string | null | undefined) =>
    value ? format.dateTime(value) : notAvailable;

  if (isLoading) {
    return (
      <section className="mt-8 rounded-3xl border border-line p-5">
        <h2 className="text-lg font-semibold text-foreground">
          {t("tracking.title")}
        </h2>

        <p className="mt-4 text-sm text-muted">
          {t("tracking.loading")}
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="mt-8 rounded-3xl border border-danger-line bg-danger-soft p-5">
        <h2 className="text-lg font-semibold text-danger">
          {t("tracking.title")}
        </h2>

        <p className="mt-2 text-sm text-danger">
          {t("tracking.loadError")}
        </p>

        <p className="mt-1 text-sm text-danger">{error}</p>
      </section>
    );
  }

  if (!shipments.length) {
    return (
      <section className="mt-8 rounded-3xl border border-line p-5">
        <h2 className="text-lg font-semibold text-foreground">
          {t("tracking.title")}
        </h2>

        <div className="mt-4 rounded-xl border border-line bg-sunken/60 p-4">
          <p className="text-sm font-medium text-slate-700">
            {t("tracking.emptyTitle")}
          </p>

          <p className="mt-1 text-xs leading-5 text-muted">
            {t("tracking.emptyDescription")}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="mt-8 space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">
          {t("tracking.title")}
        </h2>

        <p className="mt-1 text-sm text-muted">
          {t("tracking.count", { count: shipments.length })}
        </p>
      </div>

      {shipments.map((shipment) => (
        <article
          key={shipment.id}
          className="rounded-3xl border border-line p-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-foreground">
                {shipment.seller_name || t("tracking.defaultTitle")}
              </h3>

              <p className="mt-1 text-sm text-muted">
                <Ltr>{shipment.shipment_number}</Ltr>
              </p>
            </div>

            <span
              className={[
                "w-fit rounded-full px-3 py-1 text-xs font-medium",
                getStatusClass(shipment.status),
              ].join(" ")}
            >
              {labels.status(shipment.status)}
            </span>
          </div>

          <div className="mt-5 grid gap-4 rounded-xl border border-line bg-sunken/60 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-muted">
                {t("tracking.carrier")}
              </p>

              <p className="mt-1 text-sm font-medium text-slate-900">
                {labels.carrier(shipment.carrier)}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-muted">
                {t("tracking.trackingNumber")}
              </p>

              <p className="mt-1 text-sm font-medium text-slate-900">
                {shipment.tracking_number ? <Ltr>{shipment.tracking_number}</Ltr> : notAvailable}
              </p>

              {shipment.tracking_url ? (
                <a
                  href={shipment.tracking_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block text-sm font-medium text-ember-700 underline underline-offset-4"
                >
                  {t("tracking.trackShipment")}
                </a>
              ) : null}
            </div>

            <div>
              <p className="text-xs font-medium text-muted">
                {t("tracking.shippedAt")}
              </p>

              <p className="mt-1 text-sm text-slate-700">
                {formatDate(shipment.shipped_at)}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-muted">
                {t("tracking.deliveredAt")}
              </p>

              <p className="mt-1 text-sm text-slate-700">
                {formatDate(shipment.delivered_at)}
              </p>
            </div>
          </div>

          {shipment.events.length ? (
            <div className="mt-6">
              <h4 className="text-sm font-semibold text-foreground">
                {t("tracking.updates")}
              </h4>

              <div className="mt-3 space-y-3">
                {shipment.events.map((event) => (
                  <div
                    key={event.id}
                    className="rounded-xl border border-line p-4"
                  >
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm font-medium text-slate-900">
                        {event.old_status
                          ? t("transition", {
                              from: labels.status(event.old_status),
                              to: labels.status(event.new_status),
                            })
                          : labels.status(event.new_status)}
                      </p>

                      <p className="text-xs text-muted">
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
          ) : (
            <p className="mt-5 text-sm text-muted">
              {t("tracking.noUpdates")}
            </p>
          )}
        </article>
      ))}
    </section>
  );
}
