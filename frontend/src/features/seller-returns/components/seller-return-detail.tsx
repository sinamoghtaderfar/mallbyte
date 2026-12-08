"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import {
  type SellerReturnDetail as SellerReturnDetailType,
  type SellerReturnUser,
  getSellerReturn,
} from "@/features/seller-returns/api";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DetailList, Timeline } from "@/components/ui/data-display";
import { ContentText, Ltr } from "@/components/ui/ltr";
import { Breadcrumbs, PageHeader } from "@/components/ui/page-header";
import { Notice, Skeleton } from "@/components/ui/states";
import { useReturnLabels } from "@/features/returns/labels";
import { EMPTY_VALUE } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

function getCustomerLabel(customer: string | number | SellerReturnUser) {
  if (typeof customer === "object") {
    return customer.full_name || customer.email;
  }

  return String(customer);
}

export function SellerReturnDetail() {
  const params = useParams<{ id: string }>();
  const returnId = params.id;
  const t = useTranslations("sellerReturns.detail");
  const tSeller = useTranslations("sellerReturns.seller.detail");
  const format = useFormat();
  const labels = useReturnLabels();

  const [returnRequest, setReturnRequest] =
    useState<SellerReturnDetailType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadReturn() {
      try {
        setIsLoading(true);
        setError("");

        const data = await getSellerReturn(returnId);

        if (isMounted) {
          setReturnRequest(data);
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

    void loadReturn();

    return () => {
      isMounted = false;
    };
  }, [returnId]);

  if (isLoading) {
    return (
      <main className="grid gap-6" aria-busy="true">
        <p role="status" className="sr-only">{t("loading")}</p>
        <Skeleton className="h-24 max-w-lg" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"><Skeleton className="h-96 rounded-2xl" /><Skeleton className="h-72 rounded-2xl" /></div>
      </main>
    );
  }

  if (error && !returnRequest) {
    return (
      <main className="grid max-w-2xl gap-4">
        <Breadcrumbs items={[{ href: "/seller/returns", label: tSeller("breadcrumbReturns") }, { label: t("breadcrumbReturn") }]} />
        <Notice tone="danger" title={t("loadError")}>{error}</Notice>
        <div><Link href="/seller/returns" className={buttonStyles({ variant: "secondary" })}>{tSeller("backToList")}</Link></div>
      </main>
    );
  }

  if (!returnRequest) {
    return null;
  }

  const refundSummary = [
    { key: "requested", label: t("summary.requested"), value: labels.amount(returnRequest.total_requested_amount) },
    { key: "approved", label: t("summary.approved"), value: labels.amount(returnRequest.total_approved_amount) },
    { key: "refundMethod", label: t("summary.refundMethod"), value: labels.refundMethod(returnRequest.refund_method) },
    { key: "reviewedBy", label: t("summary.reviewedBy"), value: returnRequest.reviewed_by ? <bdi>{returnRequest.reviewed_by}</bdi> : EMPTY_VALUE },
    { key: "reviewedAt", label: t("summary.reviewedAt"), value: format.dateTime(returnRequest.reviewed_at) },
  ];

  return (
    <main className="grid gap-6">
      <PageHeader eyebrow={tSeller("eyebrow")}
        title={<Ltr className="font-mono text-[1.625rem] tracking-tight sm:text-[1.875rem]">{returnRequest.request_number}</Ltr>}
        description={t.rich("orderCustomer", {
          number: returnRequest.order_number,
          customer: getCustomerLabel(returnRequest.customer),
          ltr: (chunks) => <Ltr className="font-mono text-foreground">{chunks}</Ltr>,
          bdi: (chunks) => <bdi>{chunks}</bdi>,
        })}
        crumbs={[{ href: "/seller/returns", label: tSeller("breadcrumbReturns") }, { label: t("breadcrumbDetail") }]}
        actions={<StatusBadge status={returnRequest.status} label={labels.status(returnRequest.status)} className="px-3 py-1 text-sm" />} />

      <Notice tone="info">{tSeller("notice")}</Notice>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="grid min-w-0 gap-6" aria-label={t("contents")}>
          <Card>
            <CardHeader title={tSeller("itemsTitle")} description={t("itemCount", { count: returnRequest.items.length })} />
            <ul className="mt-5 grid gap-3">
              {returnRequest.items.map((item) => (
                <li key={item.id} className="rounded-xl border border-line p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <ContentText as="h3" className="font-medium text-foreground">{item.product_name}</ContentText>
                      <p className="mt-0.5 text-xs text-muted">
                        {t.rich("itemMeta", {
                          sku: item.product_sku || EMPTY_VALUE,
                          quantity: format.number(item.quantity),
                          ltr: (chunks) => <Ltr className="font-mono">{chunks}</Ltr>,
                        })}
                      </p>
                    </div>
                    <StatusBadge status={item.status} label={labels.itemStatus(item.status)} />
                  </div>
                  <DetailList className="mt-4 border-t border-line pt-4" items={[
                    { label: tSeller("reason"), value: labels.reason(item.reason) },
                    { label: t("condition"), value: labels.condition(item.condition) },
                    { label: t("requestedRefund"), value: <span data-numeric>{labels.amount(item.requested_refund_amount)}</span> },
                    { label: t("approvedRefund"), value: <span data-numeric>{labels.amount(item.approved_refund_amount)}</span> },
                  ]} />
                  {item.customer_note ? (
                    <blockquote className="mt-4 rounded-lg border-s-2 border-line-strong bg-sunken/60 px-4 py-3 text-sm text-slate-700">
                      <p className="text-xs font-medium text-muted">{t("customerNote")}</p>
                      <ContentText as="p" className="mt-1">{item.customer_note}</ContentText>
                    </blockquote>
                  ) : null}
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader title={t("historyTitle")} />
            {returnRequest.status_history.length === 0 ? (
              <p className="mt-4 text-sm text-muted">{t("historyEmpty")}</p>
            ) : (
              <Timeline className="mt-5" items={returnRequest.status_history.map((history, index) => ({
                id: history.id,
                title: history.old_status
                  ? t("transition", { from: labels.status(history.old_status), to: labels.status(history.new_status) })
                  : labels.status(history.new_status),
                meta: history.changed_by
                  ? t.rich("historyMeta", { date: format.dateTime(history.created_at), actor: history.changed_by, bdi: (chunks) => <bdi>{chunks}</bdi> })
                  : format.dateTime(history.created_at),
                description: history.note ? <ContentText>{history.note}</ContentText> : undefined,
                tone: index === returnRequest.status_history.length - 1 ? statusTone(history.new_status) : "neutral",
              }))} />
            )}
          </Card>
        </section>

        <aside className="grid gap-6 lg:sticky lg:top-24">
          <Card>
            <CardHeader title={t("refundSummary")} />
            <dl className="mt-4 grid gap-3 text-sm">
              {refundSummary.map(({ key, label, value }) => (
                <div key={key} className="flex items-center justify-between gap-4">
                  <dt className="text-muted">{label}</dt>
                  <dd className="text-end font-medium text-foreground" data-numeric>{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card>
            <CardHeader title={tSeller("permissionsTitle")} />
            <p className="mt-3 text-sm leading-6 text-muted">{tSeller("permissionsDescription")}</p>
          </Card>
        </aside>
      </div>
    </main>
  );
}
