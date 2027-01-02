"use client";

import { TableScroll } from "@/components/ui/table-scroll";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import {
  type AdminSeller,
  type AdminSellerStatus,
  getAdminSellers,
} from "@/features/admin-sellers/api";
import { isSellerStatus, SELLER_STATUSES } from "@/features/admin-sellers/status";
import { BadgeCheck, Clock3, Store } from "lucide-react";

import { StatusBadge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Notice, Skeleton } from "@/components/ui/states";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

function getSellerStoreLabel(seller: AdminSeller) {
  return (
    seller.store_name ||
    seller.business_name ||
    seller.business_email ||
    getSellerOwnerLabel(seller)
  );
}

function getSellerOwnerLabel(seller: AdminSeller) {
  if (seller.user_full_name || seller.user_email) {
    return seller.user_full_name || seller.user_email;
  }

  if (typeof seller.user === "object") {
    return seller.user.full_name || seller.user.email;
  }

  return String(seller.user);
}

export function AdminSellersList() {
  const t = useTranslations("adminSellers");
  const tc = useTranslations("common");
  const format = useFormat();
  const [sellers, setSellers] = useState<AdminSeller[]>([]);
  const [query, setQuery] = useState<{
    page: number;
    status: "all" | AdminSellerStatus;
  }>({ page: 1, status: "all" });
  const [pagination, setPagination] = useState({
    count: 0,
    next: null as string | null,
    previous: null as string | null,
  });
  const [retry, setRetry] = useState(0);
  const requestVersion = useRef(0);
  const statusFilter = query.status;

  function changeQuery(next: typeof query) {
    requestVersion.current += 1;
    setIsLoading(true);
    setError("");
    setQuery(next);
  }
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const request = ++requestVersion.current;
    const controller = new AbortController();
    const isCurrent = () => request === requestVersion.current;

    async function loadSellers() {
      try {
        setIsLoading(true);
        setError("");
        const data = await getAdminSellers(
          query.page,
          query.status === "all" ? undefined : query.status,
          controller.signal,
        );

        if (isCurrent()) {
          setSellers(data.results);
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

    void loadSellers();

    return () => {
      requestVersion.current += 1;
      controller.abort();
    };
  }, [query, retry]);

  const pendingCount = sellers.filter(
    (seller) => seller.status === "pending",
  ).length;

  const approvedCount = sellers.filter(
    (seller) => seller.status === "approved",
  ).length;

  const pageCount = Math.max(1, Math.ceil(pagination.count / 20));

  return (
    <main className="grid gap-6">
      <PageHeader eyebrow={t("list.eyebrow")} title={t("list.title")}
        description={t("list.description")}
        actions={<Link href="/admin/returns" className={buttonStyles({ variant: "secondary" })}>{t("list.returnManagement")}</Link>} />

      <section aria-label={t("list.summaryLabel")} className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3 sm:gap-4">
        <StatCard label={t("list.matchingSellers")} value={format.number(pagination.count)} icon={<Store size={16} />} />
        <StatCard label={t("list.pendingOnPage")} value={format.number(pendingCount)} icon={<Clock3 size={16} />} tone={pendingCount ? "brand" : "default"} />
        <StatCard label={t("list.approvedOnPage")} value={format.number(approvedCount)} icon={<BadgeCheck size={16} />} />
      </section>

      <Card padded={false} className="overflow-hidden">
        <div className="p-5 sm:p-6">
          <CardHeader title={t("list.applicationsTitle")} description={t("list.applicationsDescription")}
            action={<Select aria-label={t("list.statusFilter")} value={statusFilter} className="w-48"
              onChange={(event) => changeQuery({ page: 1, status: event.target.value as "all" | AdminSellerStatus })}>
              <option value="all">{t("list.allStatuses")}</option>
              {SELLER_STATUSES.map((value) => <option key={value} value={value}>{t(`status.${value}`)}</option>)}
            </Select>} />
        </div>

        {isLoading ? (
          <div role="status" className="grid gap-2 border-t border-line p-5">
            <span className="sr-only">{t("list.loading")}</span>
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
          </div>
        ) : error ? (
          <div className="border-t border-line p-5">
            <Notice tone="danger" action={<Button size="small" variant="secondary" onClick={() => setRetry((value) => value + 1)}>{t("list.retry")}</Button>}>{error}</Notice>
          </div>
        ) : sellers.length === 0 ? (
          <p className="border-t border-line px-5 py-10 text-center text-sm text-muted">{t("list.empty")}</p>
        ) : (
          <TableScroll label={t("list.applicationsTitle")} className="border-t border-line">
            <table className="mb-table min-w-[46rem]">
              <thead><tr><th scope="col">{t("list.columns.store")}</th><th scope="col">{t("list.columns.owner")}</th><th scope="col">{t("list.columns.status")}</th><th scope="col" className="text-end">{t("list.columns.sales")}</th><th scope="col">{t("list.columns.created")}</th><th scope="col"><span className="sr-only">{t("list.columns.action")}</span></th></tr></thead>
              <tbody>
                {sellers.map((seller) => (
                  <tr key={seller.id}>
                    <td>
                      <Link href={`/admin/sellers/${seller.id}`} className="font-medium text-foreground underline-offset-4 hover:underline">{getSellerStoreLabel(seller)}</Link>
                      <p className="mt-0.5 text-xs text-muted"><Ltr>{seller.business_email}</Ltr></p>
                    </td>
                    <td className="text-slate-700">{getSellerOwnerLabel(seller)}</td>
                    <td><StatusBadge status={seller.status} label={isSellerStatus(seller.status) ? t(`status.${seller.status}`) : undefined} /></td>
                    <td className="text-end font-medium text-foreground">{seller.total_sales == null ? t("unavailable") : t("amount", { amount: format.amount(seller.total_sales) })}</td>
                    <td className="whitespace-nowrap text-muted">{format.date(seller.created_at)}</td>
                    <td className="text-end">
                      <Link href={`/admin/sellers/${seller.id}`} className={buttonStyles({ variant: "secondary", size: "small" })}>{t("list.review")}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
        <Pagination className="border-t border-line px-5 py-3" label={t("list.pagination")}
          summary={tc("pagination.pageOf", { page: format.number(query.page), pages: format.number(pageCount) })}
          canPrevious={query.page !== 1 && !isLoading} canNext={Boolean(pagination.next) && !isLoading && !error}
          previousLabel={t("list.previous")} nextLabel={t("list.next")}
          onPrevious={() => changeQuery({ ...query, page: query.page - 1 })}
          onNext={() => changeQuery({ ...query, page: query.page + 1 })} />
      </Card>
    </main>
  );
}
