"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Boxes, Coins, Download, ShoppingBag, Trophy, Undo2 } from "lucide-react";

import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { ContentText, Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, Notice } from "@/components/ui/states";
import { EMPTY_VALUE } from "@/i18n/format";
import { useFormat } from "@/i18n/use-format";
import { useAuthStore } from "@/features/auth/auth-store";
import { getApiErrorMessage } from "@/lib/api/errors";

import { getSellerInsights } from "../api";
import { downloadChartCsv } from "../finance-utils";
import type { Period } from "../types";
import { DashboardSkeleton, FinancialAreaChart, PeriodPicker, RefreshButton, Toolbar, useMoney, usePeriodLabel } from "./insight-kit";

type Payload = Awaited<ReturnType<typeof getSellerInsights>>;

// Exported CSV headers stay canonical English so downloaded files keep one stable format.
const CSV_PRIMARY = "Gross merchandise";
const CSV_SECONDARY = "Verified refunds";

export function SellerAnalytics() {
  const sellerId = useAuthStore((state) => state.user?.id);
  return sellerId == null ? null : <SellerReport key={sellerId} sellerId={sellerId} />;
}

function SellerReport({ sellerId }: { sellerId: number }) {
  const t = useTranslations("analytics");
  const common = useTranslations("common.actions");
  const format = useFormat();
  const money = useMoney();
  const periodLabel = usePeriodLabel();
  const [period, setPeriod] = useState<Period>("month");
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<Payload | null>(null);
  const [currency, setCurrency] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void getSellerInsights(period, () => active)
      .then((result) => {
        if (!active) return;
        if ([result.dashboard, result.timeseries, result.products].some(
          (report) => report.scope?.seller_id !== sellerId ||
            report.accounting_notes?.seller_ownership_source !== "historical_line_snapshots",
        )) {
          setData(null);
          setError(t("loadError"));
          return;
        }
        setData(result);
        setError("");
        setCurrency((old) => result.dashboard.currencies.some((c) => c.currency === old)
          ? old : (result.dashboard.currencies[0]?.currency ?? ""));
      })
      .catch((reason: unknown) => { if (active) { setData(null); setError(getApiErrorMessage(reason)); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [period, version, sellerId, t]);

  const reports = data ? [data.dashboard, data.timeseries, data.products] : [];
  const evidenceIncomplete = reports.some((report) => report.accounting_notes.refund_evidence === "incomplete");
  const unavailableEvidence = reports.some(
    ({ accounting_notes: notes }) => notes.financial_coverage === "allocated" && notes.refund_evidence === "unavailable",
  );
  const showFinancials = data && reports.every(
    ({ accounting_notes: notes }) => notes.financial_coverage === "allocated" && notes.refund_evidence === "validated",
  );
  const current = data?.dashboard.currencies.find((row) => row.currency === currency);
  const sellerSeries = data?.timeseries.series.find((row) => row.currency === currency);
  const bestProducts = data?.products.products_by_currency.find((row) => row.currency === currency)?.products ?? [];
  const points = useMemo(() => (sellerSeries?.points ?? []).map((row) => ({
    date: row.date,
    primary: Number(row.gross_merchandise_value),
    secondary: Number(row.refunded_merchandise_value ?? row.fully_refunded_merchandise_value),
  })), [sellerSeries]);

  function changePeriod(next: Period) {
    setPeriod(next);
    setData(null); // Never label stale numbers with a new reporting period.
    setLoading(true);
    setError("");
  }

  function refresh() {
    setData(null);
    setVersion((v) => v + 1);
    setLoading(true);
    setError("");
  }

  const currencies = data?.dashboard.currencies ?? [];

  return (
    <main className="grid gap-6">
      <PageHeader eyebrow={t("seller.eyebrow")} title={t("seller.title")}
        description={t("seller.description")}
        crumbs={[{ href: "/seller/dashboard", label: t("seller.breadcrumbs.overview") }, { label: t("seller.breadcrumbs.analytics") }]} />

      <Toolbar label={t("filters.label")} end={<RefreshButton onClick={refresh} busy={loading && Boolean(data)} disabled={loading} />}>
        <PeriodPicker value={period} onChange={changePeriod} disabled={loading} />
        <label className="flex items-center gap-2 text-sm text-muted">
          <span>{t("filters.currency")}</span>
          <Select aria-label={t("seller.currencyLabel")} value={currency} disabled={!currencies.length}
            onChange={(e) => setCurrency(e.target.value)} className="w-32">
            {!currency && <option value="">{t("filters.noCurrency")}</option>}
            {currencies.map((row) => <option key={row.currency} value={row.currency}>{row.currency}</option>)}
          </Select>
        </label>
      </Toolbar>

      {error && <Notice tone="danger" title={t("loadError")} action={<Button size="small" variant="secondary" onClick={refresh}>{common("retry")}</Button>}>{error}</Notice>}
      {loading && !data && <DashboardSkeleton label={t("seller.loading")} />}

      {data && (
        <>
          {!showFinancials && (
            <Notice tone="warning">
              {evidenceIncomplete ? t("seller.evidenceIncomplete")
                : unavailableEvidence ? t("seller.evidenceUnavailable")
                : t(current ? "seller.limited" : "seller.unavailable")}
            </Notice>
          )}
          <section className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 xl:grid-cols-4" aria-label={t("seller.metricsLabel")}>
            <StatCard label={t("seller.stats.gross")} value={current ? money(current.gross_merchandise_value, currency) : EMPTY_VALUE}
              hint={t("seller.stats.grossHint", { period: periodLabel(period) })} icon={<Coins size={16} />} tone="ink" />
            <StatCard label={t("seller.stats.net")} value={showFinancials && current ? money(current.net_merchandise_value, currency) : EMPTY_VALUE}
              hint={showFinancials ? t("seller.stats.netHint") : EMPTY_VALUE} icon={<ShoppingBag size={16} />} />
            <StatCard label={t("seller.stats.refunded")} value={showFinancials && current ? money(current.refunded_merchandise_value ?? current.fully_refunded_merchandise_value, currency) : EMPTY_VALUE}
              hint={showFinancials ? t("seller.stats.refundedHint") : EMPTY_VALUE} icon={<Undo2 size={16} />} />
            <StatCard label={t("seller.stats.units")} value={current ? format.number(current.units_sold) : EMPTY_VALUE}
              hint={t("seller.stats.unitsHint", { count: format.number(data.dashboard.catalog?.active_products ?? 0) })} icon={<Boxes size={16} />} />
          </section>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader title={t("seller.trend.title")} description={t("seller.trend.description")}
                action={showFinancials && points.length > 0 && <Button size="small" variant="secondary"
                  onClick={() => downloadChartCsv(points, currency, CSV_PRIMARY, CSV_SECONDARY, "seller-merchandise")}>
                  <Download size={15} aria-hidden="true" />{t("downloadCsv")}</Button>} />
              <div className="mt-5">
                {showFinancials ? <FinancialAreaChart points={points} currency={currency} primaryName={t("seller.series.gross")} secondaryName={t("seller.series.refunds")} /> : EMPTY_VALUE}
              </div>
            </Card>
            <Card>
              <CardHeader title={t("seller.top.title")} description={t("seller.top.description")} />
              {bestProducts.length ? (
                <ol className="mt-5 divide-y divide-line">
                  {bestProducts.map((product, index) => (
                    <li key={product.product_id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="flex min-w-0 items-center gap-3">
                        <span data-numeric className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${index === 0 ? "bg-ink text-on-action" : "bg-slate-100 text-slate-600"}`}>{format.number(index + 1)}</span>
                        <div className="min-w-0">
                          <ContentText as="p" className="truncate text-sm font-medium text-foreground">{product.name}</ContentText>
                          <p className="truncate text-xs text-muted">
                            {t.rich("seller.top.line", { sku: product.sku, count: product.units_sold, code: (chunks) => <Ltr className="font-mono">{chunks}</Ltr> })}
                          </p>
                        </div>
                      </div>
                      <span data-numeric className="text-sm font-semibold whitespace-nowrap text-foreground">{money(product.gross_merchandise_value, currency)}</span>
                    </li>
                  ))}
                </ol>
              ) : <EmptyState className="mt-5 py-10" icon={<Trophy size={22} />} title={t("seller.top.emptyTitle")} description={t("seller.top.emptyDescription")} />}
            </Card>
          </div>

          <Notice tone="info" title={t("seller.howToRead.title")}>
            {t("seller.howToRead.body")}
          </Notice>
          <div className="flex flex-wrap gap-2">
            <Link href="/seller/finance" className={buttonStyles()}>{t("seller.links.statement")}</Link>
            <Link href="/seller/products" className={buttonStyles({ variant: "secondary" })}>{t("seller.links.manageProducts")}</Link>
          </div>
        </>
      )}
    </main>
  );
}
