"use client";

import { TableScroll } from "@/components/ui/table-scroll";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Clock3, Download, Undo2, Wallet } from "lucide-react";

import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { ContentText } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { DashboardSkeleton, RefreshButton, Toolbar, useMoney } from "@/features/insights/components/insight-kit";
import { useFormat } from "@/i18n/use-format";
import { useAuthStore } from "@/features/auth/auth-store";
import { getApiErrorMessage } from "@/lib/api/errors";
import {
  downloadFinancialCsv,
  fetchPayoutEligibility,
  fetchSellerStatement,
} from "../api";
import type { PayoutEligibility, SellerStatement } from "../types";

export function SellerFinanceDashboard() {
  const sellerId = useAuthStore((state) => state.user?.id);
  return sellerId == null ? null : <SellerStatementView key={sellerId} />;
}

function SellerStatementView() {
  const t = useTranslations("finance");
  const format = useFormat();
  const money = useMoney();
  const ledgerKind = (kind: string) => {
    const key = `ledgerKinds.${kind}` as "ledgerKinds.sale";
    return t.has(key) ? t(key) : undefined;
  };
  const [statement, setStatement] = useState<SellerStatement | null>(null);
  const [statementVersion, setStatementVersion] = useState(0);
  const [currency, setCurrency] = useState("");
  const [eligibility, setEligibility] = useState<PayoutEligibility | null>(null);
  const [eligibilityVersion, setEligibilityVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [eligibilityError, setEligibilityError] = useState("");

  useEffect(() => {
    let active = true;

    // The request is an external operation. All state changes happen
    // in its asynchronous callbacks, not synchronously in this effect.
    void fetchSellerStatement(() => active)
      .then((data) => {
        if (!active) return;
        setStatement(data);
        setError("");
        setEligibility(null);
        setEligibilityLoading(true);
        setEligibilityError("");
        setCurrency((previous) =>
          data.currencies.some((entry) => entry.currency === previous)
            ? previous
            : (data.currencies[0]?.currency ?? ""),
        );
        setEligibilityVersion((previous) => previous + 1);
      })
      .catch((err: unknown) => {
        if (active) {
          setStatement(null);
          setEligibility(null);
          setError(getApiErrorMessage(err));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [statementVersion]);

  const refresh = () => {
    setStatement(null);
    setEligibility(null);
    setLoading(true);
    setError("");
    setStatementVersion((previous) => previous + 1);
  };

  useEffect(() => {
    if (!currency) {
      return;
    }
    let active = true;
    const load = async () => {
      try {
        const data = await fetchPayoutEligibility(currency, () => active);
        if (active) {
          setEligibility(data);
          setEligibilityError("");
        }
      } catch (err) {
        if (active) {
          setEligibility(null);
          setEligibilityError(getApiErrorMessage(err));
        }
      } finally {
        if (active) setEligibilityLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [currency, eligibilityVersion]);

  async function exportCsv() {
    setExporting(true);
    setError("");
    try {
      await downloadFinancialCsv("seller");
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  const selected = statement?.currencies.find((value) => value.currency === currency);

  return (
    <main className="grid gap-6">
      <PageHeader eyebrow={t("seller.eyebrow")} title={t("seller.title")}
        description={t("seller.description")}
        crumbs={[{ href: "/seller/dashboard", label: t("seller.breadcrumbs.overview") }, { label: t("seller.breadcrumbs.finance") }]}
        actions={<>
          <Link href="/seller/analytics" className={buttonStyles({ variant: "secondary" })}>{t("seller.salesAnalytics")}</Link>
          <RefreshButton onClick={refresh} busy={loading && Boolean(statement)} disabled={loading} />
          <Button onClick={() => void exportCsv()} disabled={exporting || !statement} loading={exporting}>
            {!exporting && <Download size={15} aria-hidden="true" />}{exporting ? t("actions.exporting") : t("actions.exportCsv")}
          </Button>
        </>} />

      {error && <Notice tone="danger" action={<Button size="small" variant="secondary" onClick={refresh}>{t("actions.retry")}</Button>}>{error}</Notice>}
      {loading && !statement ? <DashboardSkeleton label={t("seller.loading")} /> : null}
      {statement ? (
        <>
          {statement.currencies.length ? (
            <>
              <Toolbar label={t("seller.currencyToolbar")}>
                <label htmlFor="seller-finance-currency" className="text-sm font-medium text-foreground">{t("seller.currency")}</label>
                <Select id="seller-finance-currency" className="w-32" value={currency} onChange={(e) => {
                  setEligibility(null);
                  setEligibilityLoading(true);
                  setEligibilityError("");
                  setCurrency(e.target.value);
                }}>
                  {statement.currencies.map((entry) => <option key={entry.currency} value={entry.currency}>{entry.currency}</option>)}
                </Select>
              </Toolbar>
              {selected && <section aria-label={t("seller.totalsLabel")} className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
                <StatCard label={t("seller.stats.sales")} value={money(selected.sales, currency)} icon={<ArrowDownLeft size={16} />} />
                <StatCard label={t("seller.stats.refunds")} value={money(selected.refunds, currency)} icon={<Undo2 size={16} />} />
                <StatCard label={t("seller.stats.payouts")} value={money(selected.payouts, currency)} icon={<ArrowUpRight size={16} />} />
                <StatCard label={t("seller.stats.balance")} value={money(selected.balance, currency)} icon={<Wallet size={16} />} tone="ink" />
              </section>}
              <Card>
                <CardHeader title={t("seller.eligibility.title")} description={t("seller.eligibility.description")} />
                <div className="mt-5" aria-live="polite">
                  {eligibilityLoading && <div role="status" className="grid gap-2"><span className="sr-only">{t("seller.eligibility.checking")}</span><Skeleton className="h-4 w-56" /><Skeleton className="h-8 w-40" /></div>}
                  {eligibilityError && <Notice tone="danger">{eligibilityError}</Notice>}
                  {eligibility && eligibility.currency === currency && (
                    <div className="flex flex-wrap items-end justify-between gap-5 rounded-xl border border-line bg-sunken/50 p-4 sm:p-5">
                      <div>
                        <p className="text-sm text-muted">{t("seller.eligibility.withdrawable")}</p>
                        <p data-numeric className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{money(eligibility.withdrawable_amount, currency)}</p>
                      </div>
                      <Badge tone="neutral"><Clock3 size={12} aria-hidden="true" />{t("seller.eligibility.hold", { count: eligibility.hold_days })}</Badge>
                    </div>
                  )}
                </div>
                <p className="mt-4 text-xs text-muted">{t("seller.eligibility.noTransfer")}</p>
              </Card>
            </>
          ) : (
            <EmptyState icon={<Wallet size={24} />} title={t("seller.empty.title")}
              description={t("seller.empty.description")}
              action={<Link href="/seller/products" className={buttonStyles({ variant: "secondary" })}>{t("seller.empty.manageProducts")}</Link>} />
          )}
          <Card padded={false} className="overflow-hidden">
            <CardHeader className="p-5 sm:p-6" title={t("seller.activity.title")} description={t("seller.activity.description")} />
            {statement.recent_entries.length === 0 ? <p className="border-t border-line px-5 py-6 text-sm text-muted sm:px-6">{t("seller.activity.empty")}</p> : (
              <TableScroll label={t("seller.activity.title")} className="border-t border-line">
                <table className="mb-table min-w-[30rem]">
                  <thead><tr>
                    <th scope="col">{t("seller.activity.columns.date")}</th>
                    <th scope="col">{t("seller.activity.columns.type")}</th>
                    <th scope="col" className="text-end">{t("seller.activity.columns.amount")}</th>
                  </tr></thead>
                  <tbody>{statement.recent_entries.map((entry, index) => (
                    <tr key={`${entry.occurred_at}-${entry.kind}-${index}`}>
                      <td className="whitespace-nowrap text-muted">{format.dateTime(entry.occurred_at)}</td>
                      <td><StatusBadge status={entry.kind} label={ledgerKind(entry.kind)} /></td>
                      <td className="text-end font-semibold text-foreground">{money(entry.amount, entry.currency)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </TableScroll>
            )}
          </Card>
          {/* Backend-supplied accounting notice; shown as sent, in its own language. */}
          <ContentText as="p" className="text-xs leading-5 text-muted">{statement.notice}</ContentText>
        </>
      ) : null}
      <Link className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-slate-700 underline-offset-4 hover:text-foreground hover:underline" href="/seller/dashboard">
        <ArrowLeft size={15} aria-hidden="true" />{t("seller.back")}
      </Link>
    </main>
  );
}
