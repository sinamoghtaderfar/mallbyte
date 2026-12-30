"use client";

import { TableScroll } from "@/components/ui/table-scroll";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, Download, Filter, Landmark } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { FinancialNav } from "@/features/insights/components/financial-nav";
import { RefreshButton, useMoney } from "@/features/insights/components/insight-kit";
import { InvalidEvidenceReasons } from "@/features/insights/components/refund-evidence";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";
import {
  downloadFinancialCsv,
  fetchAdminBalances,
  fetchReconciliation,
} from "../api";
import { useFindingLabel } from "../format";
import type { AdminBalancePage, AdminBalanceQuery, ReconciliationReport } from "../types";

const PAGE_SIZE = 20;

export function AdminFinanceDashboard() {
  const t = useTranslations("finance");
  const format = useFormat();
  const money = useMoney();
  const findingLabel = useFindingLabel();
  const [report, setReport] = useState<ReconciliationReport | null>(null);
  const [reportVersion, setReportVersion] = useState(0);
  const [balances, setBalances] = useState<AdminBalancePage | null>(null);
  const [page, setPage] = useState(1);
  const [sellerFilter, setSellerFilter] = useState("");
  const [currencyFilter, setCurrencyFilter] = useState("");
  const [filters, setFilters] = useState<Pick<AdminBalanceQuery, "seller_id" | "currency">>({});
  const [reportLoading, setReportLoading] = useState(true);
  const [balanceLoading, setBalanceLoading] = useState(true);
  const [exporting, setExporting] = useState<"reconciliation" | "balances" | null>(null);
  const [reportError, setReportError] = useState("");
  const [balanceError, setBalanceError] = useState("");
  const [filterError, setFilterError] = useState<"" | "sellerId" | "currency">("");

  useEffect(() => {
    let active = true;

    void fetchReconciliation(20, () => active)
      .then((data) => {
        if (!active) return;
        setReport(data);
        setReportError("");
      })
      .catch((err: unknown) => {
        if (active) setReportError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (active) setReportLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reportVersion]);

  const refreshReport = () => {
    setReportLoading(true);
    setReportError("");
    setReportVersion((previous) => previous + 1);
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await fetchAdminBalances({ ...filters, page, page_size: PAGE_SIZE });
        if (active) {
          setBalances(data);
          setBalanceError("");
        }
      } catch (err) {
        if (active) setBalanceError(getApiErrorMessage(err));
      } finally {
        if (active) setBalanceLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [filters, page]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilterError("");
    const rawSeller = sellerFilter.trim();
    const rawCurrency = currencyFilter.trim();
    if (rawSeller && (!/^[1-9]\d*$/.test(rawSeller) || !Number.isSafeInteger(Number(rawSeller)))) {
      setFilterError("sellerId");
      return;
    }
    if (rawCurrency && !/^[a-zA-Z]{3,10}$/.test(rawCurrency)) {
      setFilterError("currency");
      return;
    }
    setBalanceLoading(true);
    setBalanceError("");
    setBalances(null);
    setPage(1);
    setFilters({
      ...(rawSeller ? { seller_id: Number(rawSeller) } : {}),
      ...(rawCurrency ? { currency: rawCurrency.toUpperCase() } : {}),
    });
  }

  async function exportCsv(kind: "reconciliation" | "balances") {
    setExporting(kind);
    setReportError("");
    setBalanceError("");
    try {
      await downloadFinancialCsv(kind, filters);
    } catch (err) {
      if (kind === "reconciliation") setReportError(getApiErrorMessage(err));
      else setBalanceError(getApiErrorMessage(err));
    } finally {
      setExporting(null);
    }
  }

  const findings = Object.entries(report?.findings ?? {});
  const pages = Math.max(1, Math.ceil((balances?.count ?? 0) / PAGE_SIZE));

  return (
    <main className="grid gap-6">
      <PageHeader eyebrow={t("admin.eyebrow")} title={t("admin.title")} description={t("admin.description")} />
      <FinancialNav />

      <Card>
        <CardHeader title={t("admin.reconciliation.title")} description={t("admin.reconciliation.description")}
          action={<>
            <RefreshButton onClick={refreshReport} busy={reportLoading && Boolean(report)} disabled={reportLoading} />
            <Button disabled={!report || exporting !== null} loading={exporting === "reconciliation"} onClick={() => void exportCsv("reconciliation")}>
              {exporting !== "reconciliation" && <Download size={15} aria-hidden="true" />}{exporting === "reconciliation" ? t("actions.exporting") : t("actions.exportCsv")}
            </Button>
          </>} />
        <div className="mt-5 grid gap-5">
          {reportError && <Notice tone="danger" action={<Button size="small" variant="secondary" onClick={refreshReport}>{t("actions.retry")}</Button>}>{reportError}</Notice>}
          {reportLoading && !report && <div role="status" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <span className="sr-only">{t("admin.reconciliation.checking")}</span>
            {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
          </div>}
          {report && (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <Badge tone={report.total_findings ? "warning" : "success"} dot>
                  {report.total_findings ? t("admin.reconciliation.detected", { count: report.total_findings }) : t("admin.reconciliation.none")}
                </Badge>
                <span className="text-xs text-muted">{t("admin.reconciliation.checked", { date: format.dateTime(report.generated_at) })}</span>
                {reportLoading && <span role="status" className="text-xs text-muted">{t("admin.reconciliation.refreshing")}</span>}
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {findings.map(([name, finding]) => {
                  const samples = finding.sample_ids ?? finding.sample_allocation_ids ?? [];
                  const flagged = finding.count > 0;
                  return (
                    <li key={name} className={`rounded-xl border p-4 ${flagged ? "border-warning-line bg-warning-soft/60" : "border-line bg-surface"}`}>
                      <p className="text-xs font-medium leading-5 text-muted">{findingLabel(name)}</p>
                      <p data-numeric className={`mt-2 flex items-center gap-2 text-2xl font-semibold tracking-tight ${flagged ? "text-warning" : "text-foreground"}`}>
                        {flagged ? <AlertTriangle size={18} aria-hidden="true" /> : <CheckCircle2 size={18} className="text-success" aria-hidden="true" />}
                        {format.number(finding.count)}
                      </p>
                      {samples.length > 0 && <p className="mt-1.5 font-mono text-xs break-all text-muted">
                        {t.rich("admin.reconciliation.sampleIds", { ids: samples.join(", "), code: (chunks) => <Ltr>{chunks}</Ltr> })}
                      </p>}
                      {finding.reasons && <div className="text-muted"><InvalidEvidenceReasons reasons={finding.reasons} /></div>}
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-muted">{t("admin.reconciliation.overlapNote")}</p>
            </>
          )}
        </div>
      </Card>

      <Card padded={false} className="overflow-hidden">
        <div className="grid gap-5 p-5 sm:p-6">
          <CardHeader title={t("admin.balances.title")} description={t("admin.balances.description")}
            action={<Button variant="secondary" disabled={exporting !== null} loading={exporting === "balances"} onClick={() => void exportCsv("balances")}>
              {exporting !== "balances" && <Download size={15} aria-hidden="true" />}{exporting === "balances" ? t("actions.exporting") : t("admin.balances.exportCsv")}
            </Button>} />
          <form onSubmit={applyFilters} className="flex flex-col gap-3 rounded-xl border border-line bg-sunken/50 p-3 sm:flex-row sm:items-end">
            <Field label={t("admin.filters.sellerId")} htmlFor="balance-seller" className="sm:w-44">
              <Input id="balance-seller" data-ltr value={sellerFilter} onChange={(e) => setSellerFilter(e.target.value)} inputMode="numeric" placeholder={t("admin.filters.sellerPlaceholder")} />
            </Field>
            <Field label={t("admin.filters.currency")} htmlFor="balance-currency" className="sm:w-44">
              <Input id="balance-currency" data-ltr value={currencyFilter} onChange={(e) => setCurrencyFilter(e.target.value)} placeholder={t("admin.filters.currencyPlaceholder")} maxLength={10} className="uppercase" />
            </Field>
            <Button type="submit" variant="secondary"><Filter size={15} aria-hidden="true" />{t("admin.filters.apply")}</Button>
          </form>
          {filterError && <Notice tone="danger">{t(`admin.filters.errors.${filterError}`)}</Notice>}
          {balanceError && <Notice tone="danger">{balanceError}</Notice>}
        </div>
        {balanceLoading && !balances && <TableSkeletonRows label={t("admin.balances.loading")} />}
        {balanceLoading && balances && <p role="status" className="sr-only">{t("admin.balances.loading")}</p>}
        {balances && (
          <>
            {balances.results.length ? (
              <TableScroll label={t("admin.balances.title")} className="border-t border-line">
                <table className="mb-table min-w-[32rem]">
                  <thead><tr>
                    <th scope="col">{t("admin.balances.columns.sellerId")}</th>
                    <th scope="col">{t("admin.balances.columns.currency")}</th>
                    <th scope="col" className="text-end">{t("admin.balances.columns.balance")}</th>
                    <th scope="col" className="text-end">{t("admin.balances.columns.entries")}</th>
                  </tr></thead>
                  <tbody>{balances.results.map((row) => (
                    <tr key={`${row.seller_id}-${row.currency}`}>
                      <td className="font-mono text-[0.8125rem] text-slate-700"><Ltr>#{row.seller_id}</Ltr></td>
                      <td><Badge>{row.currency}</Badge></td>
                      <td className="text-end font-semibold text-foreground">{money(row.balance, row.currency)}</td>
                      <td className="text-end text-muted">{format.number(row.entry_count)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </TableScroll>
            ) : <EmptyState className="mx-5 mb-5 py-10" icon={<Landmark size={22} />} title={t("admin.balances.emptyTitle")} description={t("admin.balances.emptyDescription")} />}
            <Pagination className="border-t border-line px-5 py-3" label={t("admin.balances.pagesLabel")}
              summary={t("admin.balances.summary", { count: balances.count, page: format.number(page), pages: format.number(pages) })}
              canPrevious={page > 1} canNext={page < pages} disabled={balanceLoading}
              onPrevious={() => { setBalanceLoading(true); setBalanceError(""); setPage((v) => Math.max(1, v - 1)); }}
              onNext={() => { setBalanceLoading(true); setBalanceError(""); setPage((v) => v + 1); }} />
          </>
        )}
      </Card>
      <Link href="/admin/financial" className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-slate-700 underline-offset-4 hover:text-foreground hover:underline">
        <ArrowLeft size={15} aria-hidden="true" />{t("admin.back")}
      </Link>
    </main>
  );
}

function TableSkeletonRows({ label }: { label: string }) {
  return <div role="status" className="grid gap-2 border-t border-line p-5">
    <span className="sr-only">{label}</span>
    {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-10 rounded-lg" />)}
  </div>;
}
