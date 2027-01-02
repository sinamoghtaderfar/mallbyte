"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import {
  cancelShipment,
  getShipment,
  markShipmentDelivered,
  markShipmentReady,
  markShipmentShipped,
  type ShipmentDetail,
} from "@/features/shipments/api";
import { ArrowLeft, CircleCheck, ExternalLink, PackageCheck, Truck } from "lucide-react";

import { StatusBadge, statusTone } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailList, Timeline } from "@/components/ui/data-display";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { Notice, Skeleton } from "@/components/ui/states";
import { useOrderStatusLabels } from "@/features/orders/labels";
import { useShipmentLabels } from "@/features/shipments/labels";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

type ActionMessage = "ready" | "shipped" | "delivered" | "cancelled";

const ltr = (chunks: ReactNode) => <Ltr>{chunks}</Ltr>;
const mono = (chunks: ReactNode) => <Ltr className="font-mono text-foreground">{chunks}</Ltr>;

export function AdminShipmentDetail() {
  const params = useParams<{ id: string }>();
  const shipmentId = params.id;
  const t = useTranslations("fulfillment");
  const tShipping = useTranslations("shipping");
  const format = useFormat();
  const shipmentLabels = useShipmentLabels();
  const orderLabels = useOrderStatusLabels();
  const formatMoney = (value: string) => t("amount", { amount: format.amount(value), currency: "IRR" });

  const [shipment, setShipment] = useState<ShipmentDetail | null>(null);
  const [note, setNote] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState<ActionMessage | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadShipment() {
      try {
        setIsLoading(true);
        setError("");
        const data = await getShipment(shipmentId);

        if (isMounted) {
          setShipment(data);
          setTrackingNumber(data.tracking_number || "");
          setTrackingUrl(data.tracking_url || "");
        }
      } catch (caughtError) {
        if (isMounted) {
          setError(getApiErrorMessage(caughtError));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadShipment();

    return () => {
      isMounted = false;
    };
  }, [shipmentId]);

  async function runAction(
    action: "ready" | "shipped" | "delivered" | "cancel",
  ) {
    if (!shipment) {
      return;
    }

    try {
      setIsWorking(true);
      setError("");
      setMessage(null);

      let updatedShipment: ShipmentDetail;

      if (action === "ready") {
        updatedShipment = await markShipmentReady(shipment.id, { note });
        setMessage("ready");
      } else if (action === "shipped") {
        updatedShipment = await markShipmentShipped(shipment.id, {
          tracking_number: trackingNumber,
          tracking_url: trackingUrl,
          note,
        });
        setMessage("shipped");
      } else if (action === "delivered") {
        updatedShipment = await markShipmentDelivered(shipment.id, { note });
        setMessage("delivered");
      } else {
        updatedShipment = await cancelShipment(shipment.id, { note });
        setMessage("cancelled");
      }

      setShipment(updatedShipment);
      setNote("");
      setTrackingNumber(updatedShipment.tracking_number || "");
      setTrackingUrl(updatedShipment.tracking_url || "");
    } catch (caughtError) {
      setError(getApiErrorMessage(caughtError));
    } finally {
      setIsWorking(false);
    }
  }

  if (isLoading) {
    return (
      <main className="grid gap-6" aria-busy="true">
        <p role="status" className="sr-only">{t("shipment.loading")}</p>
        <Skeleton className="h-24 max-w-lg" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]"><Skeleton className="h-96 rounded-2xl" /><Skeleton className="h-96 rounded-2xl" /></div>
      </main>
    );
  }

  if (error && !shipment) {
    return (
      <main className="grid max-w-2xl gap-4">
        <Notice tone="danger" title={t("shipment.loadErrorTitle")}>{error}</Notice>
        <div><Link href="/admin/shipments" className={buttonStyles({ variant: "secondary" })}><ArrowLeft size={15} aria-hidden="true" />{t("shipment.back")}</Link></div>
      </main>
    );
  }

  if (!shipment) {
    return null;
  }

  const canMarkReady = shipment.status === "pending";
  const canMarkShipped = ["pending", "ready_to_ship"].includes(shipment.status);
  const canMarkDelivered = [
    "shipped",
    "in_transit",
    "out_for_delivery",
  ].includes(shipment.status);
  const canCancel = !["delivered", "cancelled"].includes(shipment.status);
  const hasAction = canMarkReady || canMarkShipped || canMarkDelivered || canCancel;

  return (
    <main className="grid gap-6">
      <div className="grid gap-4">
        <Link href="/admin/shipments" className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted underline-offset-4 hover:text-foreground hover:underline">
          <ArrowLeft size={15} aria-hidden="true" />{t("shipment.back")}
        </Link>
        <PageHeader eyebrow={t("shipment.eyebrow")}
          title={<span className="font-mono text-[1.625rem] tracking-tight sm:text-[1.875rem]"><Ltr>{shipment.shipment_number}</Ltr></span>}
          description={<>
            {t.rich("shipment.orderLine", { order: shipment.order_number, email: shipment.user_email, mono, ltr })}
            <span className="mt-1 block font-medium text-slate-800">
              {shipment.seller_name ? t("shipment.seller", { name: shipment.seller_name }) : t("legacyShipment")}
              {shipment.seller_status ? (
                <>
                  <span aria-hidden="true"> · </span>
                  {t("shipment.fulfillmentStatus", { status: orderLabels.status(shipment.seller_status) })}
                </>
              ) : null}
            </span>
          </>}
          actions={<StatusBadge status={shipment.status} label={shipmentLabels.status(shipment.status)} className="px-3 py-1 text-sm" />} />
      </div>

      {error ? <Notice tone="danger">{error}</Notice> : null}
      {message ? <Notice tone="success">{t(`shipment.messages.${message}`)}</Notice> : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="grid min-w-0 gap-6" aria-label={t("shipment.detailsLabel")}>
          <Card>
            <CardHeader title={t("shipment.events.title")} description={t("shipment.events.description")} />
            {shipment.events.length === 0 ? (
              <p className="mt-4 text-sm text-muted">{t("shipment.events.empty")}</p>
            ) : (
              <Timeline className="mt-5" items={shipment.events.map((event, index) => ({
                id: event.id,
                title: event.old_status
                  ? tShipping("transition", {
                      from: shipmentLabels.status(event.old_status),
                      to: shipmentLabels.status(event.new_status),
                    })
                  : shipmentLabels.status(event.new_status),
                meta: event.created_by_name
                  ? t("shipment.events.meta", { date: format.dateTime(event.created_at), name: event.created_by_name })
                  : format.dateTime(event.created_at),
                description: event.message ? <span dir="auto">{event.message}</span> : undefined,
                tone: index === shipment.events.length - 1 ? statusTone(event.new_status) : "neutral",
              }))} />
            )}
          </Card>

          <Card>
            <CardHeader title={t("shipment.address.title")} />
            <DetailList className="mt-5" items={[
              { label: t("shipment.address.receiver"), value: shipment.receiver_name },
              { label: t("shipment.address.phone"), value: shipment.receiver_phone ? <Ltr>{shipment.receiver_phone}</Ltr> : null, mono: true },
              { label: t("shipment.address.city"), value: t("shipment.address.cityValue", { city: shipment.city, province: shipment.province }) },
              { label: t("shipment.address.postalCode"), value: shipment.postal_code ? <Ltr>{shipment.postal_code}</Ltr> : null, mono: true },
              { label: t("shipment.address.address"), value: shipment.address ? <span dir="auto">{shipment.address}</span> : null, wide: true },
            ]} />
          </Card>
        </section>

        <aside className="grid gap-6 lg:sticky lg:top-24">
          <Card className={hasAction ? "border-ink/15 ring-1 ring-ink/5" : ""}>
            <CardHeader title={t("shipment.action.title")} description={t("shipment.action.description")} />
            <div className="mt-5 grid gap-4">
              <Field label={t("shipment.action.note")} htmlFor="shipment-note">
                <Textarea id="shipment-note" dir="auto" value={note} onChange={(event) => setNote(event.target.value)} rows={3} placeholder={t("shipment.action.notePlaceholder")} />
              </Field>
              {canMarkShipped ? (
                <>
                  <Field label={t("shipment.action.trackingNumber")} htmlFor="shipment-tracking-number">
                    <Input id="shipment-tracking-number" data-ltr value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} className="font-mono" />
                  </Field>
                  <Field label={t("shipment.action.trackingUrl")} htmlFor="shipment-tracking-url">
                    <Input id="shipment-tracking-url" type="url" value={trackingUrl} onChange={(event) => setTrackingUrl(event.target.value)} placeholder="https://..." />
                  </Field>
                </>
              ) : null}
              <div className="grid gap-2">
                {canMarkReady ? <Button variant="secondary" disabled={isWorking} onClick={() => void runAction("ready")}><PackageCheck size={16} aria-hidden="true" />{t("shipment.action.markReady")}</Button> : null}
                {canMarkShipped ? <Button disabled={isWorking} onClick={() => void runAction("shipped")}><Truck size={16} aria-hidden="true" />{t("shipment.action.markShipped")}</Button> : null}
                {canMarkDelivered ? <Button disabled={isWorking} onClick={() => void runAction("delivered")}><CircleCheck size={16} aria-hidden="true" />{t("shipment.action.markDelivered")}</Button> : null}
                {canCancel ? (
                  <Button variant="secondary" disabled={isWorking} onClick={() => setConfirmCancel(true)} className="text-danger hover:border-danger-line hover:bg-danger-soft">
                    {t("shipment.action.cancel")}
                  </Button>
                ) : null}
                {!hasAction ? (
                  <p className="rounded-xl border border-line bg-sunken/60 p-4 text-sm text-muted">{t("shipment.action.none")}</p>
                ) : null}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title={t("shipment.summary.title")} />
            <dl className="mt-4 grid gap-3 text-sm">
              <div className="flex items-center justify-between gap-4"><dt className="text-muted">{t("shipment.summary.carrier")}</dt><dd className="font-medium text-foreground">{shipmentLabels.carrier(shipment.carrier)}</dd></div>
              <div className="flex items-center justify-between gap-4"><dt className="text-muted">{t("shipment.summary.shippingCost")}</dt><dd className="font-medium text-foreground" data-numeric>{formatMoney(shipment.shipping_cost)}</dd></div>
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <dt className="text-muted">{t("shipment.summary.tracking")}</dt>
                <dd className="min-w-0 text-end [overflow-wrap:anywhere]">
                  <p className="font-mono font-medium text-foreground">{shipment.tracking_number ? <Ltr>{shipment.tracking_number}</Ltr> : "—"}</p>
                  {shipment.tracking_url ? (
                    <a href={shipment.tracking_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand underline-offset-4 hover:underline">
                      {t("shipment.summary.openTracking")}<ExternalLink size={12} aria-hidden="true" />
                    </a>
                  ) : null}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4"><dt className="text-muted">{t("shipment.summary.shippedAt")}</dt><dd className="text-end font-medium text-foreground">{format.dateTime(shipment.shipped_at)}</dd></div>
              <div className="flex items-center justify-between gap-4"><dt className="text-muted">{t("shipment.summary.deliveredAt")}</dt><dd className="text-end font-medium text-foreground">{format.dateTime(shipment.delivered_at)}</dd></div>
              <div className="flex items-center justify-between gap-4"><dt className="text-muted">{t("shipment.summary.cancelledAt")}</dt><dd className="text-end font-medium text-foreground">{format.dateTime(shipment.cancelled_at)}</dd></div>
            </dl>
          </Card>
        </aside>
      </div>

      {confirmCancel ? (
        <ConfirmDialog title={t.rich("shipment.cancelDialog.title", { number: shipment.shipment_number, ltr })}
          description={t("shipment.cancelDialog.description")}
          confirmLabel={t("shipment.cancelDialog.confirm")} cancelLabel={t("shipment.cancelDialog.keep")} tone="danger" busy={isWorking}
          onCancel={() => setConfirmCancel(false)}
          onConfirm={() => { void runAction("cancel").finally(() => setConfirmCancel(false)); }} />
      ) : null}
    </main>
  );
}
