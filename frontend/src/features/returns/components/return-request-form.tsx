"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { type FormEvent, useEffect, useMemo, useState } from "react";

import { getOrder } from "@/features/orders/api";
import type { OrderDetail } from "@/features/orders/types";
import { getReturnAvailability } from "../eligibility";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { controlStyles } from "@/components/ui/input";
import { ContentText, Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { Link, useRouter } from "@/i18n/navigation";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import { createReturnRequest } from "../api";
import { useReturnLabels } from "../labels";
import type { ReturnItemCondition, ReturnReason } from "../types";

type ItemFormState = {
  enabled: boolean;
  quantity: number;
  maxQuantity: number;
  reason: ReturnReason;
  condition: ReturnItemCondition;
  customer_note: string;
};

const reasonOptions: ReturnReason[] = [
  "damaged",
  "wrong_item",
  "defective",
  "not_as_described",
  "size_or_fit",
  "changed_mind",
  "late_delivery",
  "other",
];

const conditionOptions: ReturnItemCondition[] = ["new", "opened", "used", "damaged", "unknown"];

function clampQuantity(value: number, maxQuantity: number) {
  if (!Number.isFinite(value)) {
    return 1;
  }

  return Math.min(Math.max(Math.trunc(value), 1), maxQuantity);
}

export function ReturnRequestForm() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const t = useTranslations("returns.form");
  const actions = useTranslations("common.actions");
  const [attempt, setAttempt] = useState(0);
  const format = useFormat();
  const labels = useReturnLabels();

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [items, setItems] = useState<Record<number, ItemFormState>>({});

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState("");

  const selectedItems = useMemo(() => {
    return Object.entries(items)
      .filter(([, item]) => item.enabled && item.maxQuantity > 0)
      .map(([orderItemId, item]) => ({
        order_item: Number(orderItemId),
        quantity: clampQuantity(item.quantity, item.maxQuantity),
        reason: item.reason,
        condition: item.condition,
        customer_note: item.customer_note,
      }));
  }, [items]);

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;

    async function loadOrder() {
      try {
        setIsLoading(true);
        setError(null);

        const data = await getOrder(params.id, controller.signal);
        if (!isMounted) return;
        const available = await getReturnAvailability(data, controller.signal);

        if (!isMounted) return;

        setOrder(data);
        setItems(
          data.items.reduce<Record<number, ItemFormState>>((acc, item) => {
            acc[item.id] = {
              enabled: false,
              quantity: 1,
              maxQuantity: available[item.id] ?? 0,
              reason: "other",
              condition: "unknown",
              customer_note: "",
            };

            return acc;
          }, {}),
        );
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

    loadOrder();

    return () => {
      controller.abort();
      isMounted = false;
    };
  }, [params.id, attempt]);

  function updateItem(orderItemId: number, updates: Partial<ItemFormState>) {
    setItems((current) => {
      const currentItem = current[orderItemId];

      if (!currentItem) {
        return current;
      }

      const nextItem = {
        ...currentItem,
        ...updates,
      };

      if (typeof updates.quantity === "number") {
        nextItem.quantity = clampQuantity(
          updates.quantity,
          currentItem.maxQuantity,
        );
      }

      return {
        ...current,
        [orderItemId]: nextItem,
      };
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!order) return;

    if (selectedItems.length === 0) {
      setFormError(t("selectAtLeastOne"));
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError("");

      const returnRequest = await createReturnRequest({
        order: order.id,
        reason: selectedItems[0]!.reason,
        requested_resolution: "refund",
        refund_method: "original_payment",
        customer_note: "",
        items: selectedItems,
      });

      router.push(`/returns/${returnRequest.id}`);
    } catch (submitError) {
      setFormError(getApiErrorMessage(submitError));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="grid gap-6" aria-busy="true">
        <p role="status" className="sr-only">{t("loading")}</p>
        <Skeleton className="h-20 max-w-md" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"><Skeleton className="h-80 rounded-2xl" /><Skeleton className="h-56 rounded-2xl" /></div>
      </div>
    );
  }

  // An unavailable summary can reject without a message. Keep the retry path visible.
  if (error !== null) {
    return (
      <section className="grid max-w-2xl gap-4">
        <PageHeader title={t("title")} />
        <Notice tone="danger" title={t("loadError")}>{error}</Notice>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setAttempt((value) => value + 1)}>{actions("retry")}</Button>
          <Link href="/orders" className={buttonStyles({ variant: "secondary" })}>{t("viewOrders")}</Link>
        </div>
      </section>
    );
  }

  if (!order) {
    return (
      <EmptyState title={t("orderNotFound")} action={<Link href="/orders" className={buttonStyles({ variant: "secondary" })}>{t("viewOrders")}</Link>} />
    );
  }

  if (!Object.values(items).some((item) => item.maxQuantity > 0)) {
    return (
      <section className="grid max-w-2xl gap-4">
        <PageHeader title={t("notReturnableTitle")} />
        <Notice tone="warning">{t("notReturnableDescription")}</Notice>
        <div><Link href={`/orders/${order.id}`} className={buttonStyles({ variant: "secondary" })}>{t("backToOrder")}</Link></div>
      </section>
    );
  }

  const chosenItems = order.items.filter((item) => items[item.id]?.enabled);
  const chosenUnits = chosenItems.reduce((total, item) => total + (items[item.id]?.quantity ?? 0), 0);

  return (
    <form onSubmit={handleSubmit} className="grid gap-6">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")}
        description={t.rich("description", { number: order.order_number, ltr: (chunks) => <Ltr className="font-mono text-foreground">{chunks}</Ltr> })}
        crumbs={[{ href: "/orders", label: t("breadcrumbOrders") }, { href: `/orders/${order.id}`, label: t("breadcrumbOrder") }, { label: t("breadcrumbReturn") }]} />

      {formError ? <Notice tone="danger">{formError}</Notice> : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <CardHeader eyebrow={t("stepOne")} title={t("selectTitle")} description={t("selectDescription")} />
          <ul className="mt-5 grid gap-3">
            {order.items.map((item) => {
              const itemState = items[item.id];
              const returnable = Boolean(itemState?.maxQuantity);
              const enabled = itemState?.enabled ?? false;
              return (
                <li key={item.id} className={`rounded-xl border transition-colors ${enabled ? "border-ink/25 bg-surface ring-1 ring-ink/10" : returnable ? "border-line" : "border-line bg-sunken/50"}`}>
                  <label className={`flex items-start gap-3 p-4 ${returnable ? "cursor-pointer" : "cursor-not-allowed"}`}>
                    <input type="checkbox" checked={enabled} disabled={!returnable}
                      onChange={(event) => updateItem(item.id, { enabled: event.target.checked })}
                      className="mt-1 size-4 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <ContentText className="block font-medium text-foreground">{item.product_name}</ContentText>
                      <span className="mt-0.5 block text-xs text-muted">
                        {t.rich("itemMeta", {
                          sku: item.product_sku,
                          quantity: format.number(item.quantity),
                          ltr: (chunks) => <Ltr className="font-mono">{chunks}</Ltr>,
                        })}
                      </span>
                      <span className={`mt-1.5 block text-xs ${returnable ? "text-success" : "text-muted"}`}>
                        {itemState?.maxQuantity ? t("returnable", { count: itemState.maxQuantity }) : t("notReturnable")}
                      </span>
                    </span>
                    <span className="text-sm font-semibold text-foreground" data-numeric>{labels.amount(item.total_price)}</span>
                  </label>

                  {itemState?.enabled ? (
                    <div className="grid gap-4 border-t border-line bg-sunken/40 p-4 md:grid-cols-2">
                      {itemState.maxQuantity > 1 ? (
                        <label className="grid gap-1.5 text-sm">
                          <span className="font-medium text-foreground">{t("quantity")}</span>
                          <input type="number" inputMode="numeric" min={1} max={itemState.maxQuantity} value={itemState.quantity}
                            onChange={(event) => updateItem(item.id, { quantity: Number(event.target.value) })} className={controlStyles} />
                          <span className="text-xs text-muted">{t("max", { max: format.number(itemState.maxQuantity) })}</span>
                        </label>
                      ) : (
                        <div className="grid gap-1.5 text-sm">
                          <span className="font-medium text-foreground">{t("quantity")}</span>
                          <p className="flex min-h-11 items-center rounded-xl border border-line bg-surface px-3.5 text-slate-700">{t("singleUnit", { count: 1 })}</p>
                        </div>
                      )}
                      <label className="grid gap-1.5 text-sm">
                        <span className="font-medium text-foreground">{t("condition")}</span>
                        <select value={itemState.condition} className={`${controlStyles} mb-select pe-10`}
                          onChange={(event) => updateItem(item.id, { condition: event.target.value as ReturnItemCondition })}>
                          {conditionOptions.map((option) => <option key={option} value={option}>{labels.condition(option)}</option>)}
                        </select>
                      </label>
                      <label className="grid gap-1.5 text-sm md:col-span-2">
                        <span className="font-medium text-foreground">{t("reason")}</span>
                        <select value={itemState.reason} className={`${controlStyles} mb-select pe-10`}
                          onChange={(event) => updateItem(item.id, { reason: event.target.value as ReturnReason })}>
                          {reasonOptions.map((option) => <option key={option} value={option}>{labels.reason(option)}</option>)}
                        </select>
                      </label>
                      <label className="grid gap-1.5 text-sm md:col-span-2">
                        <span className="font-medium text-foreground">{t("note")}</span>
                        <textarea value={itemState.customer_note} rows={3} dir="auto" className={`${controlStyles} min-h-24 resize-y`}
                          onChange={(event) => updateItem(item.id, { customer_note: event.target.value })}
                          placeholder={t("notePlaceholder")} />
                      </label>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>

        <aside className="lg:sticky lg:top-24">
          <Card>
            <CardHeader eyebrow={t("stepTwo")} title={t("summaryTitle")} />
            <p className="mt-4 text-sm text-foreground" aria-live="polite" data-numeric>
              {chosenItems.length
                ? t("selection", { products: chosenItems.length, units: chosenUnits })
                : t("noSelection")}
            </p>
            <div className="mt-4 rounded-xl border border-line bg-sunken/60 p-4 text-sm text-slate-700">
              <p className="font-medium text-foreground">{t("reviewTitle")}</p>
              <p className="mt-1 leading-6">{t("reviewDescription")}</p>
            </div>
            <Button type="submit" className="mt-5 w-full" loading={isSubmitting}>
              {isSubmitting ? t("submitting") : t("submit")}
            </Button>
            <Link href={`/orders/${order.id}`} className={buttonStyles({ variant: "quiet", className: "mt-2 w-full" })}>{t("backToOrder")}</Link>
          </Card>
        </aside>
      </div>
    </form>
  );
}
