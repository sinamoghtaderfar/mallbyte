"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { ChevronRight, RotateCcw } from "lucide-react";

import { StatusBadge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import { getReturns } from "../api";
import { useReturnLabels } from "../labels";
import type { ReturnListItem } from "../types";

export function ReturnsList() {
  const t = useTranslations("returns.list");
  const tCommon = useTranslations("common");
  const format = useFormat();
  const labels = useReturnLabels();
  const [returns, setReturns] = useState<ReturnListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadReturns() {
      try {
        setIsLoading(true);
        setError("");

        const data = await getReturns();

        if (isMounted) {
          setReturns(data);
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

    loadReturns();

    return () => {
      isMounted = false;
    };
  }, []);

  if (isLoading) {
    return (
      <section className="grid gap-6" aria-busy="true">
        <p role="status" className="sr-only">{t("loading")}</p>
        <Skeleton className="h-20 max-w-md" />
        <div className="grid gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
      </section>
    );
  }

  if (error) {
    return <Notice tone="danger" title={t("loadError")}>{error}</Notice>;
  }

  return (
    <section className="grid gap-6">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />

      {returns.length === 0 ? (
        <EmptyState icon={<RotateCcw size={24} />} title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={<Link href="/orders" className={buttonStyles({ variant: "secondary" })}>{t("viewOrders")}</Link>} />
      ) : (
        <ul className="grid gap-3">
          {returns.map((returnRequest) => (
            <li key={returnRequest.id}>
              <Link href={`/returns/${returnRequest.id}`}
                className="group grid gap-3 rounded-2xl border border-line bg-surface p-4 shadow-xs transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-md sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:items-center sm:gap-6 sm:px-5">
                <div className="min-w-0">
                  <p className="font-mono text-[0.8125rem] font-semibold text-foreground"><Ltr>{returnRequest.request_number}</Ltr></p>
                  <p className="mt-0.5 text-xs text-muted">
                    {t.rich("meta", {
                      date: format.dateTime(returnRequest.created_at),
                      number: returnRequest.order_number,
                      ltr: (chunks) => <Ltr className="font-mono">{chunks}</Ltr>,
                    })}
                  </p>
                </div>
                <StatusBadge status={returnRequest.status} label={labels.status(returnRequest.status)} />
                <span className="text-sm font-semibold text-foreground" data-numeric>{labels.amount(returnRequest.total_requested_amount)}</span>
                <span className="inline-flex items-center gap-1 text-sm font-medium text-slate-700 group-hover:text-foreground">
                  {tCommon("actions.viewDetails")}<ChevronRight size={16} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
