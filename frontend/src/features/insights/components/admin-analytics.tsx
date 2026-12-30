"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ArrowUpRight, CreditCard, Download, Landmark, Package, RotateCcw } from "lucide-react";

import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, Notice } from "@/components/ui/states";
import { EMPTY_VALUE } from "@/i18n/format";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import { getAdminInsights } from "../api";
import { downloadChartCsv } from "../finance-utils";
import type { Period } from "../types";
import { FinancialNav } from "./financial-nav";
import { FinancialDiagnostics, RefundEvidencePanel } from "./refund-evidence";
import {
  CHART_COLORS, DashboardSkeleton, FinancialAreaChart, PeriodPicker, RefreshButton, Toolbar, useMoney, usePeriodLabel,
} from "./insight-kit";

type Payload = Awaited<ReturnType<typeof getAdminInsights>>;

// Exported CSV headers stay canonical English so downloaded files keep one stable format.
const CSV_PRIMARY = "Captured";
const CSV_SECONDARY = "Refunded";

export function AdminAnalytics() {
  const t = useTranslations("analytics");
  const common = useTranslations("common.actions");
  const format = useFormat();
  const money = useMoney();
  const periodLabel = usePeriodLabel();
  const [period, setPeriod] = useState<Period>("month");
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<Payload | null>(null);
  const [currency, setCurrency] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void getAdminInsights(period, () => active)
      .then((result) => {
        if (!active) return;
        setData(result);
        setError("");
        setCurrency((previous) => result.dashboard.financial.currencies.some((c) => c.currency === previous)
          ? previous : (result.dashboard.financial.currencies[0]?.currency ?? ""));
      })
      .catch((reason: unknown) => { if (active) setError(getApiErrorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [period, revision]);

  const bucket = data?.dashboard.financial.currencies.find((c) => c.currency === currency);
  const series = data?.timeseries.financial.series?.find((c) => c.currency === currency);
  const points = useMemo(() => (series?.points ?? []).map((point) => ({
    date: point.date,
    primary: Number(point.captured_amount),
    secondary: Number(point.refunded_amount),
  })), [series]);

  function changePeriod(next: Period) {
    setPeriod(next);
    setData(null); // Never label stale numbers with a new reporting period.
    setLoading(true);
    setError("");
  }

  function refresh() {
    setRevision((v) => v + 1);
    setLoading(true);
    setError("");
  }

  const currencies = data?.dashboard.financial.currencies ?? [];

  return (
    <main className="grid gap-6">
      <PageHeader eyebrow={t("admin.eyebrow")} title={t("admin.title")} description={t("admin.description")} />
      <FinancialNav />

      <Toolbar label={t("filters.label")} end={<RefreshButton onClick={refresh} busy={loading && Boolean(data)} disabled={loading} />}>
        <PeriodPicker value={period} onChange={changePeriod} disabled={loading} />
        <label className="flex items-center gap-2 text-sm text-muted">
          <span className="whitespace-nowrap">{t("filters.currency")}</span>
          <Select aria-label={t("admin.currencyLabel")} value={currency} disabled={!currencies.length}
            onChange={(e) => setCurrency(e.target.value)} className="w-32">
            {!currency && <option value="">{t("filters.noCurrency")}</option>}
            {currencies.map((row) => <option key={row.currency} value={row.currency}>{row.currency}</option>)}
          </Select>
        </label>
      </Toolbar>

      {error && <Notice tone="danger" title={t("loadError")} action={<Button size="small" variant="secondary" onClick={refresh}>{common("retry")}</Button>}>{error}</Notice>}
      {loading && !data && <DashboardSkeleton label={t("admin.loading")} />}

      {data && (
        <>
          <section className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 xl:grid-cols-4" aria-label={t("admin.metricsLabel")}>
            <StatCard label={t("admin.stats.captured")} value={bucket ? money(bucket.captured_amount, bucket.currency) : EMPTY_VALUE}
              hint={t("admin.stats.capturedHint", { period: periodLabel(period) })} icon={<CreditCard size={16} />} tone="ink" />
            <StatCard label={t("admin.stats.refunded")} value={bucket ? money(bucket.refunded_amount, bucket.currency) : EMPTY_VALUE}
              hint={t("admin.stats.refundedHint")} icon={<RotateCcw size={16} />} />
            <StatCard label={t("admin.stats.net")} value={bucket ? money(bucket.net_cash_flow, bucket.currency) : EMPTY_VALUE}
              hint={t("admin.stats.netHint")} icon={<Landmark size={16} />} />
            <StatCard label={t("admin.stats.orders")} value={format.number(data.dashboard.orders.total_orders)}
              hint={t("admin.stats.ordersHint")} icon={<Package size={16} />} />
          </section>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader title={t("admin.activity.title")} description={t("admin.activity.description")}
                action={points.length > 0 && <Button size="small" variant="secondary"
                  onClick={() => downloadChartCsv(points, currency, CSV_PRIMARY, CSV_SECONDARY, "admin-cashflow")}>
                  <Download size={15} aria-hidden="true" />{t("downloadCsv")}</Button>} />
              <div className="mt-5">
                <FinancialAreaChart points={points} currency={currency} primaryName={t("admin.series.captured")} secondaryName={t("admin.series.refunded")} />
              </div>
            </Card>
            <Card>
              <CardHeader title={t("admin.composition.title")} description={t("admin.composition.description")} />
              {bucket ? (
                <div className="mt-5 grid gap-5">
                  {([
                    ["captured", bucket.captured_amount, CHART_COLORS.ember],
                    ["refunded", bucket.refunded_amount, CHART_COLORS.ink],
                  ] as const).map(([id, value, color]) => {
                    const cap = Math.max(Number(bucket.captured_amount), 0);
                    const ratio = cap ? Math.min(100, Math.max(0, (Number(value) / cap) * 100)) : 0;
                    const width = id === "captured" && cap > 0 ? 100 : ratio;
                    return (
                      <div key={id}>
                        <div className="mb-2 flex justify-between gap-2 text-sm">
                          <span className="text-muted">{t(`admin.series.${id}`)}</span>
                          <strong data-numeric className="font-semibold text-foreground">{money(value, currency)}</strong>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="presentation">
                          <div className="h-full rounded-full" style={{ width: `${width}%`, background: color }} />
                        </div>
                      </div>
                    );
                  })}
                  <div className="rounded-xl border border-line bg-sunken/60 p-4">
                    <p className="text-sm text-muted">{t("admin.composition.paymentEvents")}</p>
                    <p data-numeric className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground">{format.number(bucket.captured_payments_count)}</p>
                  </div>
                  <Link href="/admin/finance" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand underline-offset-4 hover:underline">
                    {t("admin.composition.openBalances")} <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              ) : <EmptyState className="mt-5 py-10" title={t("admin.composition.emptyTitle")} description={t("admin.composition.emptyDescription")} />}
            </Card>
          </div>

          {bucket && <RefundEvidencePanel bucket={bucket} />}
          {data.dashboard.financial.data_quality && <FinancialDiagnostics quality={data.dashboard.financial.data_quality} />}
          <Notice tone="info">{t("admin.notice")}</Notice>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/monitoring" className={buttonStyles()}>{t("admin.links.monitoring")}</Link>
            <Link href="/admin/finance" className={buttonStyles({ variant: "secondary" })}>{t("admin.links.reconciliation")}</Link>
          </div>
        </>
      )}
    </main>
  );
}
