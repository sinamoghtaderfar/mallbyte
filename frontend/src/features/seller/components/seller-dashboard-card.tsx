"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { ArrowUpRight, BarChart3, CircleDollarSign, ClipboardList, Package, PackagePlus, Percent, RotateCcw, Settings2, ShoppingCart, Wallet } from "lucide-react";

import { StatusBadge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { StatCard } from "@/components/ui/card";
import { ContentText, Ltr } from "@/components/ui/ltr";
import { Skeleton } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import { getSellerDashboard } from "../api";
import { useSellerStatusLabel } from "../status-label";
import type { Seller } from "../types";

const actions = [
  { key: "addProduct", href: "/seller/products/new", icon: PackagePlus },
  { key: "products", href: "/seller/products", icon: Package },
  { key: "orders", href: "/seller/orders", icon: ClipboardList },
  { key: "returns", href: "/seller/returns", icon: RotateCcw },
  { key: "analytics", href: "/seller/analytics", icon: BarChart3 },
  { key: "finance", href: "/seller/finance", icon: Wallet },
] as const;

/** The places of the loaded dashboard: store, figures and actions. */
function DashboardPlaceholder({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-8">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-42 rounded-2xl sm:h-27" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-38 rounded-2xl sm:h-40" />)}</div>
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}

export function SellerDashboardCard() {
  const t = useTranslations("seller.dashboard");
  const format = useFormat();
  const statusLabel = useSellerStatusLabel();
  const [seller, setSeller] = useState<Seller | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      setIsLoading(true);
      setError("");

      try {
        const data = await getSellerDashboard();

        if (isMounted) {
          setSeller(data);
        }
      } catch (dashboardError) {
        if (isMounted) {
          setError(getApiErrorMessage(dashboardError));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      isMounted = false;
    };
  }, []);

  if (isLoading) {
    return <DashboardPlaceholder label={t("loading")} />;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-danger-line bg-danger-soft p-6 sm:p-8">
        <h1 className="text-xl font-semibold text-danger">
          {t("unavailableTitle")}
        </h1>

        <p role="alert" className="mt-2 text-sm text-danger">{error}</p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/seller/returns"
            className="mb-btn mb-btn-secondary"
          >
            {t("viewReturns")}
          </Link>

          <Link
            href="/seller/status"
            className="mb-btn mb-btn-primary"
          >
            {t("checkStatus")}
          </Link>

          <Link
            href="/seller/apply"
            className="mb-btn mb-btn-secondary"
          >
            {t("apply")}
          </Link>
        </div>
      </div>
    );
  }

  if (!seller) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8">
        <h1 className="text-xl font-semibold text-slate-950">
          {t("notFound")}
        </h1>
      </div>
    );
  }

  function formatDate(value: string | null | undefined) {
    return value ? format.dateTime(value) : t("notAvailable");
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <p className="mb-eyebrow">
              {t("eyebrow")}
            </p>
            <StatusBadge status={seller.status} label={statusLabel(seller.status)} />
          </div>

          <ContentText as="h1" className="mt-2 block text-[1.75rem] font-semibold tracking-[-0.02em] text-slate-950 sm:text-[2rem]">
            {seller.store_name}
          </ContentText>

          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted">
            {seller.description ? <ContentText>{seller.description}</ContentText> : t("noDescription")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/seller/store" className={buttonStyles({ variant: "secondary" })}>
            <Settings2 size={16} aria-hidden="true" />{t("editStore")}
          </Link>
          <Link href="/seller/products/new" className={buttonStyles()}>
            <PackagePlus size={16} aria-hidden="true" />{t("newProduct")}
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard tone="ink" label={t("stats.totalSales")} value={seller.total_sales == null ? t("stats.unavailable") : format.amount(seller.total_sales)} icon={<CircleDollarSign size={16} />} hint={t("stats.totalSalesHint")} />
        <StatCard label={t("stats.orders")} value={format.number(seller.total_orders)} icon={<ShoppingCart size={16} />} hint={t("stats.ordersHint")} />
        <StatCard label={t("stats.balance")} value={seller.balance == null ? t("stats.unavailable") : format.amount(seller.balance)} icon={<Wallet size={16} />} hint={t("stats.balanceHint")} />
        <StatCard label={t("stats.commission")} value={format.percentPoints(seller.commission_rate ?? 0, 2)} icon={<Percent size={16} />} hint={t("stats.commissionHint")} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="seller-actions-heading" className="mb-card p-5 sm:p-6">
          <h2 id="seller-actions-heading" className="text-base font-semibold text-slate-950">{t("workspaceTitle")}</h2>
          <p className="mt-1 text-sm text-muted">{t("workspaceDescription")}</p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {actions.map(({ key, href, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="group flex h-full items-start gap-3.5 rounded-xl border border-line p-4 transition hover:border-line-strong hover:bg-slate-50">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-800 transition group-hover:bg-ink group-hover:text-on-action" aria-hidden="true"><Icon size={17} strokeWidth={1.8} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-950">{t(`actions.${key}.label`)}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-muted">{t(`actions.${key}.text`)}</span>
                  </span>
                  <ArrowUpRight size={15} className="shrink-0 text-slate-400 transition group-hover:text-ink" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <aside aria-labelledby="seller-profile-heading" className="mb-card h-fit p-5 sm:p-6">
          <h2 id="seller-profile-heading" className="text-base font-semibold text-slate-950">{t("profileTitle")}</h2>
          <dl className="mt-4 divide-y divide-line text-sm">
            <div className="py-3">
              <dt className="text-xs text-muted">{t("businessEmail")}</dt>
              <dd className="mt-0.5 font-medium text-slate-950 [overflow-wrap:anywhere]"><Ltr>{seller.business_email}</Ltr></dd>
            </div>
            {seller.business_phone ? <div className="py-3">
              <dt className="text-xs text-muted">{t("businessPhone")}</dt>
              <dd className="mt-0.5 font-medium text-slate-950"><Ltr>{seller.business_phone}</Ltr></dd>
            </div> : null}
            <div className="py-3">
              <dt className="text-xs text-muted">{t("verifiedAt")}</dt>
              <dd className="mt-0.5 font-medium text-slate-950">{formatDate(seller.verified_at)}</dd>
            </div>
          </dl>
          <Link href="/seller/status" className="mt-2 inline-flex min-h-10 items-center gap-1 text-sm font-medium text-ink underline-offset-4 hover:underline">
            {t("viewStatus")}<ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </aside>
      </div>
    </div>
  );
}
