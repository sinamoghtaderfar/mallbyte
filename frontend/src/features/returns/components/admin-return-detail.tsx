"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";

import {
  type AdminReturnDetail as AdminReturnDetailType,
  approveAdminReturn,
  getAdminReturn,
  markAdminReturnReceived,
  markAdminReturnRefunded,
  rejectAdminReturn,
} from "@/features/returns/admin-api";
import { Banknote, Check, PackageCheck, X } from "lucide-react";

import { StatusBadge, statusTone } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailList, Timeline } from "@/components/ui/data-display";
import { Field, Input, Textarea } from "@/components/ui/input";
import { ContentText, Ltr } from "@/components/ui/ltr";
import { Breadcrumbs, PageHeader } from "@/components/ui/page-header";
import { Notice, Skeleton } from "@/components/ui/states";
import { useReturnLabels } from "@/features/returns/labels";
import { EMPTY_VALUE } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

type ReturnAction = "approve" | "reject" | "received" | "refunded";

const actionLabelKeys = {
  approve: "approve",
  reject: "reject",
  received: "markReceived",
  refunded: "markRefunded",
} as const satisfies Record<ReturnAction, string>;

export function AdminReturnDetail() {
  const params = useParams<{ id: string }>();
  const returnId = params.id;
  const t = useTranslations("sellerReturns.detail");
  const tAdmin = useTranslations("sellerReturns.admin.detail");
  const format = useFormat();
  const labels = useReturnLabels();

  const [returnRequest, setReturnRequest] =
    useState<AdminReturnDetailType | null>(null);
  const [note, setNote] = useState("");
  const [approvedAmount, setApprovedAmount] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState("");
  const [completedAction, setCompletedAction] = useState<ReturnAction | null>(null);
  const [pendingAction, setPendingAction] = useState<ReturnAction | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadReturn() {
      try {
        setIsLoading(true);
        setError("");
        const data = await getAdminReturn(returnId);

        if (isMounted) {
          setReturnRequest(data);
          setApprovedAmount(String(Number(data.total_requested_amount)));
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

  async function runAction(
    action: "approve" | "reject" | "received" | "refunded",
  ) {
    if (!returnRequest) {
      return;
    }

    try {
      setIsWorking(true);
      setError("");
      setCompletedAction(null);

      let updatedReturn: AdminReturnDetailType;

      if (action === "approve") {
        updatedReturn = await approveAdminReturn(returnRequest.id, {
          note,
          approved_amount: approvedAmount,
        });
        setCompletedAction("approve");
      } else if (action === "reject") {
        updatedReturn = await rejectAdminReturn(returnRequest.id, { note });
        setCompletedAction("reject");
      } else if (action === "received") {
        updatedReturn = await markAdminReturnReceived(returnRequest.id, {
          note,
        });
        setCompletedAction("received");
      } else {
        updatedReturn = await markAdminReturnRefunded(returnRequest.id, {
          note,
        });
        setCompletedAction("refunded");
      }

      setReturnRequest(updatedReturn);
      setNote("");
    } catch (caughtError) {
      setError(getApiErrorMessage(caughtError));
    } finally {
      setIsWorking(false);
    }
  }

  if (isLoading) {
    return (
      <main className="grid gap-6" aria-busy="true">
        <p role="status" className="sr-only">{t("loading")}</p>
        <Skeleton className="h-24 max-w-lg" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]"><Skeleton className="h-96 rounded-2xl" /><Skeleton className="h-96 rounded-2xl" /></div>
      </main>
    );
  }

  if (error && !returnRequest) {
    return (
      <main className="grid max-w-2xl gap-4">
        <Breadcrumbs items={[{ href: "/admin/returns", label: tAdmin("breadcrumbReturns") }, { label: t("breadcrumbReturn") }]} />
        <Notice tone="danger" title={t("loadError")}>{error}</Notice>
        <div><Link href="/admin/returns" className={buttonStyles({ variant: "secondary" })}>{tAdmin("backToList")}</Link></div>
      </main>
    );
  }

  if (!returnRequest) {
    return null;
  }

  const canReview = ["submitted", "under_review"].includes(
    returnRequest.status,
  );
  const canMarkReceived = ["approved", "waiting_for_item"].includes(
    returnRequest.status,
  );
  const canMarkRefunded = [
    "item_received",
    "inspecting",
    "refund_pending",
  ].includes(returnRequest.status);

  const ltr = (chunks: ReactNode) => <Ltr>{chunks}</Ltr>;
  const confirmCopy: Record<ReturnAction, { title: ReactNode; description: string; danger?: boolean }> = {
    approve: {
      title: tAdmin.rich("confirm.approve.title", { number: returnRequest.request_number, ltr }),
      description: approvedAmount
        ? tAdmin("confirm.approve.descriptionWithAmount", { amount: labels.amount(approvedAmount) })
        : tAdmin("confirm.approve.description"),
    },
    reject: { title: tAdmin.rich("confirm.reject.title", { number: returnRequest.request_number, ltr }), description: tAdmin("confirm.reject.description"), danger: true },
    received: { title: tAdmin("confirm.received.title"), description: tAdmin("confirm.received.description") },
    refunded: { title: tAdmin("confirm.refunded.title"), description: tAdmin("confirm.refunded.description") },
  };
  const refundSummary = [
    { key: "requested", label: t("summary.requested"), value: labels.amount(returnRequest.total_requested_amount) },
    { key: "approved", label: t("summary.approved"), value: labels.amount(returnRequest.total_approved_amount) },
    { key: "refundMethod", label: t("summary.refundMethod"), value: labels.refundMethod(returnRequest.refund_method) },
    { key: "reviewedBy", label: t("summary.reviewedBy"), value: returnRequest.reviewed_by ? <bdi>{returnRequest.reviewed_by}</bdi> : EMPTY_VALUE },
    { key: "reviewedAt", label: t("summary.reviewedAt"), value: format.dateTime(returnRequest.reviewed_at) },
  ];

  return (
    <main className="grid gap-6">
      <PageHeader eyebrow={tAdmin("eyebrow")}
        title={<Ltr className="font-mono text-[1.625rem] tracking-tight sm:text-[1.875rem]">{returnRequest.request_number}</Ltr>}
        description={t.rich("orderCustomer", {
          number: returnRequest.order_number,
          customer: returnRequest.customer,
          ltr: (chunks) => <Ltr className="font-mono text-foreground">{chunks}</Ltr>,
          bdi: (chunks) => <bdi>{chunks}</bdi>,
        })}
        crumbs={[{ href: "/admin/returns", label: tAdmin("breadcrumbReturns") }, { label: t("breadcrumbDetail") }]}
        actions={<StatusBadge status={returnRequest.status} label={labels.status(returnRequest.status)} className="px-3 py-1 text-sm" />} />

      {error ? <Notice tone="danger">{error}</Notice> : null}
      {completedAction ? <Notice tone="success">{tAdmin(`success.${completedAction}`)}</Notice> : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="grid min-w-0 gap-6" aria-label={t("contents")}>
          <Card>
            <CardHeader title={tAdmin("itemsTitle")} description={t("itemCount", { count: returnRequest.items.length })} />
            <ul className="mt-5 grid gap-3">
              {returnRequest.items.map((item) => (
                <li key={item.id} className="rounded-xl border border-line p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <ContentText as="h3" className="font-medium text-foreground">{item.product_name}</ContentText>
                      <p className="mt-0.5 text-xs text-muted">
                        {t.rich("itemMeta", {
                          sku: item.product_sku,
                          quantity: format.number(item.quantity),
                          ltr: (chunks) => <Ltr className="font-mono">{chunks}</Ltr>,
                        })}
                      </p>
                    </div>
                    <StatusBadge status={item.status} label={labels.itemStatus(item.status)} />
                  </div>
                  <DetailList className="mt-4 border-t border-line pt-4" items={[
                    { label: tAdmin("reason"), value: labels.reason(item.reason) },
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
          <Card className={canReview || canMarkReceived || canMarkRefunded ? "border-ink/15 ring-1 ring-ink/5" : ""}>
            <CardHeader title={tAdmin("actionTitle")} description={tAdmin("actionDescription")} />
            <div className="mt-5 grid gap-4">
              <Field label={tAdmin("note")} htmlFor="admin-return-note">
                <Textarea id="admin-return-note" value={note} onChange={(event) => setNote(event.target.value)} rows={3} dir="auto"
                  placeholder={tAdmin("notePlaceholder")} />
              </Field>
              {canReview ? (
                <Field label={tAdmin("approvedAmount")} htmlFor="admin-return-amount" hintId="admin-return-amount-hint"
                  hint={tAdmin("requestedHint", { amount: labels.amount(returnRequest.total_requested_amount) })}>
                  <Input id="admin-return-amount" value={approvedAmount} onChange={(event) => setApprovedAmount(event.target.value)}
                    inputMode="decimal" aria-describedby="admin-return-amount-hint" />
                </Field>
              ) : null}
              <div className="grid gap-2">
                {canReview ? (
                  <>
                    <Button disabled={isWorking} onClick={() => setPendingAction("approve")}><Check size={16} aria-hidden="true" />{tAdmin("approve")}</Button>
                    <Button variant="secondary" disabled={isWorking} onClick={() => setPendingAction("reject")} className="text-danger hover:border-danger-line hover:bg-danger-soft"><X size={16} aria-hidden="true" />{tAdmin("reject")}</Button>
                  </>
                ) : null}
                {canMarkReceived ? <Button disabled={isWorking} onClick={() => setPendingAction("received")}><PackageCheck size={16} aria-hidden="true" />{tAdmin("markReceived")}</Button> : null}
                {canMarkRefunded ? <Button disabled={isWorking} onClick={() => setPendingAction("refunded")}><Banknote size={16} aria-hidden="true" />{tAdmin("markRefunded")}</Button> : null}
                {!canReview && !canMarkReceived && !canMarkRefunded ? (
                  <p className="rounded-xl border border-line bg-sunken/60 p-4 text-sm text-muted">{tAdmin("noAction")}</p>
                ) : null}
              </div>
            </div>
          </Card>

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
        </aside>
      </div>

      {pendingAction ? (
        <ConfirmDialog title={confirmCopy[pendingAction].title} description={confirmCopy[pendingAction].description}
          confirmLabel={tAdmin(actionLabelKeys[pendingAction])} tone={confirmCopy[pendingAction].danger ? "danger" : "primary"}
          busy={isWorking} onCancel={() => setPendingAction(null)}
          onConfirm={() => { const action = pendingAction; void runAction(action).finally(() => setPendingAction(null)); }} />
      ) : null}
    </main>
  );
}
