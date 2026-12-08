"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { RotateCcw } from "lucide-react";

import { StatusBadge, statusTone } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailList, Timeline } from "@/components/ui/data-display";
import { ContentText, Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import { cancelReturnRequest, getReturnRequest } from "../api";
import { useReturnLabels } from "../labels";
import type { ReturnDetail as ReturnDetailType } from "../types";

export function ReturnDetail() {
  const params = useParams<{ id: string }>();
  const t = useTranslations("returns.detail");
  const format = useFormat();
  const labels = useReturnLabels();

  const [returnRequest, setReturnRequest] = useState<ReturnDetailType | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isCancelling, setIsCancelling] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [cancelled, setCancelled] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const canCancel = useMemo(() => {
    if (!returnRequest) return false;

    return ["submitted", "under_review"].includes(returnRequest.status);
  }, [returnRequest]);

  useEffect(() => {
    let isMounted = true;

    async function loadReturnRequest() {
      try {
        setIsLoading(true);
        setError("");

        const data = await getReturnRequest(params.id);

        if (isMounted) {
          setReturnRequest(data);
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

    loadReturnRequest();

    return () => {
      isMounted = false;
    };
  }, [params.id]);

  async function handleCancel() {
    try {
      setIsCancelling(true);
      setActionError("");
      setCancelled(false);

      // Audit note stored with the status change; kept canonical rather than localized.
      const updatedReturnRequest = await cancelReturnRequest(params.id, {
        note: "Customer cancelled the return request.",
      });

      setReturnRequest(updatedReturnRequest);
      setCancelled(true);
    } catch (cancelError) {
      setActionError(getApiErrorMessage(cancelError));
    } finally {
      setIsCancelling(false);
    }
  }

  function formatDate(value: string | null) {
    return value ? format.dateTime(value) : t("notSet");
  }

  if (isLoading) {
    return (
      <div className="grid gap-6" aria-busy="true">
        <p role="status" className="sr-only">{t("loading")}</p>
        <Skeleton className="h-24 max-w-lg" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"><Skeleton className="h-96 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="grid max-w-2xl gap-4">
        <Notice tone="danger" title={t("loadError")}>{error}</Notice>
        <div><Link href="/returns" className={buttonStyles({ variant: "secondary" })}>{t("backToReturns")}</Link></div>
      </div>
    );
  }

  if (!returnRequest) {
    return (
      <EmptyState icon={<RotateCcw size={24} />} title={t("notFound")}
        action={<Link href="/returns" className={buttonStyles({ variant: "secondary" })}>{t("backToReturns")}</Link>} />
    );
  }

  return (
    <section className="grid gap-6">
      <PageHeader eyebrow={t("eyebrow")} title={<Ltr>{returnRequest.request_number}</Ltr>}
        crumbs={[{ href: "/returns", label: t("breadcrumbReturns") }, { label: t("breadcrumbDetail") }]}
        actions={canCancel ? (
          <Button variant="secondary" onClick={() => setConfirmCancel(true)} loading={isCancelling}
            className="text-danger hover:border-danger-line hover:bg-danger-soft">
            {isCancelling ? t("cancelling") : t("cancelReturn")}
          </Button>
        ) : null} />

      <div className="flex flex-wrap gap-2">
        <StatusBadge status={returnRequest.status} label={labels.status(returnRequest.status)} />
        <Link href={`/orders/${returnRequest.order}`} className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium leading-5 text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-200">
          <span>
            {t.rich("order", { number: returnRequest.order_number, ltr: (chunks) => <Ltr className="font-mono">{chunks}</Ltr> })}
          </span>
        </Link>
      </div>

      {cancelled ? <Notice tone="success">{t("cancelled")}</Notice> : null}
      {actionError ? <Notice tone="danger">{actionError}</Notice> : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-6">
          <Card>
            <CardHeader title={t("itemsTitle")} />
            <ul className="mt-4 divide-y divide-line">
              {returnRequest.items.map((item) => (
                <li key={item.id} className="grid gap-3 py-4 first:pt-0">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <ContentText as="p" className="font-medium text-foreground">{item.product_name}</ContentText>
                      <p className="mt-0.5 text-xs text-muted">
                        {t.rich("itemMeta", {
                          sku: item.product_sku,
                          quantity: format.number(item.quantity),
                          ltr: (chunks) => <Ltr className="font-mono">{chunks}</Ltr>,
                        })}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-foreground" data-numeric>{labels.amount(item.requested_refund_amount)}</span>
                  </div>
                  <DetailList columns={3} className="rounded-xl bg-sunken/60 p-4" items={[
                    { label: t("status"), value: <StatusBadge status={item.status} label={labels.itemStatus(item.status)} /> },
                    { label: t("reason"), value: labels.reason(item.reason) },
                    { label: t("condition"), value: labels.condition(item.condition) },
                  ]} />
                  {item.customer_note ? <ContentText as="p" className="text-sm text-slate-700">{item.customer_note}</ContentText> : null}
                </li>
              ))}
            </ul>
            <dl className="mt-2 grid gap-2 rounded-xl border border-line px-4 py-3 text-sm">
              <div className="flex items-center justify-between"><dt className="text-muted">{t("requestedRefund")}</dt><dd className="font-semibold text-foreground" data-numeric>{labels.amount(returnRequest.total_requested_amount)}</dd></div>
              <div className="flex items-center justify-between"><dt className="text-muted">{t("approvedRefund")}</dt><dd className="font-semibold text-foreground" data-numeric>{labels.amount(returnRequest.total_approved_amount)}</dd></div>
            </dl>
          </Card>

          <Card>
            <CardHeader title={t("historyTitle")} />
            {returnRequest.status_history.length === 0 ? (
              <p className="mt-4 text-sm text-muted">{t("historyEmpty")}</p>
            ) : (
              <Timeline className="mt-5" items={returnRequest.status_history.map((event, index) => ({
                id: event.id,
                title: t("transition", {
                  from: event.old_status ? labels.status(event.old_status) : t("historyCreated"),
                  to: labels.status(event.new_status),
                }),
                meta: format.dateTime(event.created_at),
                description: event.note ? <ContentText>{event.note}</ContentText> : undefined,
                tone: index === returnRequest.status_history.length - 1 ? statusTone(event.new_status) : "neutral",
              }))} />
            )}
          </Card>
        </div>

        <aside className="grid gap-6 lg:sticky lg:top-24">
          <Card>
            <CardHeader title={t("requestTitle")} />
            <DetailList className="mt-4" columns={1} items={[
              { label: t("reason"), value: labels.reason(returnRequest.reason) },
              { label: t("resolution"), value: labels.resolution(returnRequest.requested_resolution) },
              { label: t("refundMethod"), value: labels.refundMethod(returnRequest.refund_method) },
              ...(returnRequest.customer_note ? [{ label: t("customerNote"), value: <ContentText>{returnRequest.customer_note}</ContentText> }] : []),
            ]} />
          </Card>
          <Card>
            <CardHeader title={t("datesTitle")} />
            <DetailList className="mt-4" columns={1} items={[
              { label: t("createdAt"), value: formatDate(returnRequest.created_at) },
              { label: t("reviewedAt"), value: formatDate(returnRequest.reviewed_at) },
              { label: t("closedAt"), value: formatDate(returnRequest.closed_at) },
            ]} />
          </Card>
        </aside>
      </div>

      {confirmCancel ? (
        <ConfirmDialog title={t("cancelDialog.title")} description={t("cancelDialog.description")}
          confirmLabel={t("cancelReturn")} cancelLabel={t("cancelDialog.keep")} tone="danger" busy={isCancelling}
          onCancel={() => setConfirmCancel(false)}
          onConfirm={() => { void handleCancel().finally(() => setConfirmCancel(false)); }} />
      ) : null}
    </section>
  );
}
