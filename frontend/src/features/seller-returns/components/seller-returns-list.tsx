"use client";

import { TableScroll } from "@/components/ui/table-scroll";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  type SellerReturnListItem,
  type SellerReturnStatus,
  type SellerReturnUser,
  getSellerReturns,
} from "@/features/seller-returns/api";
import { CheckCircle2, Clock3, RotateCcw } from "lucide-react";

import { StatusBadge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Notice, Skeleton } from "@/components/ui/states";
import { useReturnLabels } from "@/features/returns/labels";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

const returnStatuses: SellerReturnStatus[] = [
  "draft",
  "submitted",
  "under_review",
  "approved",
  "rejected",
  "waiting_for_item",
  "item_received",
  "inspecting",
  "refund_pending",
  "refunded",
  "replaced",
  "cancelled",
  "closed",
];

function getCustomerLabel(customer: string | number | SellerReturnUser) {
  if (typeof customer === "object") {
    return customer.full_name || customer.email;
  }

  return String(customer);
}

export function SellerReturnsList() {
  const t = useTranslations("sellerReturns.list");
  const tSeller = useTranslations("sellerReturns.seller.list");
  const tCommon = useTranslations("common");
  const format = useFormat();
  const labels = useReturnLabels();
  const [returns, setReturns] = useState<SellerReturnListItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | SellerReturnStatus>(
    "all",
  );
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [pagination, setPagination] = useState({
    count: 0,
    next: null as string | null,
    previous: null as string | null,
  });
  const requestVersion = useRef(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  function changePage(nextPage: number) {
    requestVersion.current += 1;
    setIsLoading(true);
    setError("");
    setPage(nextPage);
  }

  useEffect(() => {
    const request = ++requestVersion.current;
    const controller = new AbortController();
    const isCurrent = () => request === requestVersion.current;

    async function loadReturns() {
      try {
        setIsLoading(true);
        setError("");

        const data = await getSellerReturns(page, controller.signal);

        if (isCurrent()) {
          setReturns(data.results);
          setPagination(data);
        }
      } catch (caughtError) {
        if (isCurrent()) {
          setError(getApiErrorMessage(caughtError));
        }
      } finally {
        if (isCurrent()) {
          setIsLoading(false);
        }
      }
    }

    void loadReturns();

    return () => {
      requestVersion.current += 1;
      controller.abort();
    };
  }, [page, retry]);

  const filteredReturns = useMemo(() => {
    if (statusFilter === "all") {
      return returns;
    }

    return returns.filter(
      (returnRequest) => returnRequest.status === statusFilter,
    );
  }, [returns, statusFilter]);

  const openCount = returns.filter((returnRequest) =>
    [
      "submitted",
      "under_review",
      "approved",
      "waiting_for_item",
      "item_received",
      "inspecting",
      "refund_pending",
    ].includes(returnRequest.status),
  ).length;

  const refundedCount = returns.filter(
    (returnRequest) => returnRequest.status === "refunded",
  ).length;

  return (
    <main className="grid gap-6">
      <PageHeader eyebrow={tSeller("eyebrow")} title={tSeller("title")}
        description={tSeller("description")}
        actions={<Link href="/seller/orders" className={buttonStyles({ variant: "secondary" })}>{tSeller("sellerOrders")}</Link>} />

      <section aria-label={t("summaryLabel")} className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3 sm:gap-4">
        <StatCard label={tSeller("total")} value={format.number(pagination.count)} icon={<RotateCcw size={16} />} />
        <StatCard label={tSeller("open")} value={format.number(openCount)} icon={<Clock3 size={16} />} tone={openCount ? "brand" : "default"} />
        <StatCard label={t("refundedOnPage")} value={format.number(refundedCount)} icon={<CheckCircle2 size={16} />} />
      </section>

      <Card padded={false} className="overflow-hidden">
        <div className="grid gap-3 p-5 sm:p-6">
          <CardHeader title={tSeller("cardTitle")}
            description={t("filterDescription")}
            action={<Select aria-label={t("statusFilter")} value={statusFilter} className="w-48"
              onChange={(event) => setStatusFilter(event.target.value as "all" | SellerReturnStatus)}>
              <option value="all">{t("allStatuses")}</option>
              {returnStatuses.map((value) => <option key={value} value={value}>{labels.status(value)}</option>)}
            </Select>} />
        </div>

        {isLoading ? (
          <div role="status" className="grid gap-2 border-t border-line p-5">
            <span className="sr-only">{t("loading")}</span>
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
          </div>
        ) : error ? (
          <div className="border-t border-line p-5">
            <Notice tone="danger" action={<Button size="small" variant="secondary" onClick={() => setRetry((value) => value + 1)}>{t("retry")}</Button>}>{error}</Notice>
          </div>
        ) : filteredReturns.length === 0 ? (
          <p className="border-t border-line px-5 py-8 text-center text-sm text-muted">
            {t("empty")}
          </p>
        ) : (
          <TableScroll label={tSeller("cardTitle")} className="border-t border-line">
            <table className="mb-table min-w-[46rem]">
              <thead><tr><th scope="col">{t("columns.request")}</th><th scope="col">{t("columns.customer")}</th><th scope="col">{t("columns.status")}</th><th scope="col" className="text-end">{t("columns.requested")}</th><th scope="col">{t("columns.created")}</th><th scope="col"><span className="sr-only">{t("columns.action")}</span></th></tr></thead>
              <tbody>
                {filteredReturns.map((returnRequest) => (
                  <tr key={returnRequest.id}>
                    <td>
                      <Link href={`/seller/returns/${returnRequest.id}`} className="font-mono text-[0.8125rem] font-semibold text-foreground underline-offset-4 hover:underline">
                        <Ltr>{returnRequest.request_number}</Ltr>
                      </Link>
                      <p className="mt-0.5 text-xs text-muted">{t.rich("order", { number: returnRequest.order_number, ltr: (chunks) => <Ltr>{chunks}</Ltr> })}</p>
                    </td>
                    <td className="text-slate-700"><bdi>{getCustomerLabel(returnRequest.customer)}</bdi></td>
                    <td><StatusBadge status={returnRequest.status} label={labels.status(returnRequest.status)} /></td>
                    <td className="text-end font-medium text-foreground" data-numeric>{labels.amount(returnRequest.total_requested_amount)}</td>
                    <td className="whitespace-nowrap text-muted">{format.date(returnRequest.created_at)}</td>
                    <td className="text-end">
                      <Link href={`/seller/returns/${returnRequest.id}`} className={buttonStyles({ variant: "secondary", size: "small" })}>{tSeller("view")}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
        <Pagination className="border-t border-line px-5 py-3" label={t("pagination")}
          summary={tCommon("pagination.pageOf", { page: format.number(page), pages: format.number(Math.max(1, Math.ceil(pagination.count / 20))) })}
          canPrevious={page !== 1} canNext={Boolean(pagination.next) && !isLoading && !error}
          previousLabel={t("previous")} nextLabel={t("next")}
          onPrevious={() => changePage(page - 1)} onNext={() => changePage(page + 1)} />
      </Card>
    </main>
  );
}
