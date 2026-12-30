"use client";

import { TableScroll } from "@/components/ui/table-scroll";
import { Component, lazy, Suspense, useCallback, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";


import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/states";
import { EMPTY_VALUE, type Formatters } from "@/i18n/format";
import { useFormat } from "@/i18n/use-format";

import type { Period } from "../types";

// CSS paint values update existing SVGs without remounting charts.
export const CHART_COLORS = {
  ember: "var(--brand)",
  emberSoft: "var(--brand-soft)",
  ink: "var(--ink)",
  neutral: "var(--chart-neutral)",
  grid: "var(--chart-grid)",
  axis: "var(--muted)",
  success: "var(--success)",
  danger: "var(--danger)",
} as const;

export const chartTooltipStyle = {
  borderRadius: 12,
  border: `1px solid ${CHART_COLORS.grid}`,
  boxShadow: "0 8px 24px var(--elevation)",
  backgroundColor: "var(--tooltip)",
  color: "var(--foreground)",
  fontSize: 12,
  padding: "8px 12px",
} as const;

export const chartTick = { fontSize: 11, fill: CHART_COLORS.axis } as const;

/**
 * Backend decimal string with the locale's digits and separators. Every digit is kept: the value
 * is mapped character by character and never rounded through IEEE-754 Number.
 */
function exactDecimal(format: Formatters, value: string): string | null {
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) return null;
  const symbols = (sample: number) => format.number(sample).replace(/\p{Nd}/gu, "");
  const group = symbols(1_000_000).charAt(0);
  const decimal = symbols(1.5);
  const integer = match[2].replace(/\B(?=(\d{3})+(?!\d))/g, "|");
  const text = match[3] === undefined ? integer : `${integer}.${match[3]}`;
  const localized = text.replace(/[\d|.]/g, (char) => (char === "|" ? group : char === "." ? decimal : format.number(Number(char))));
  return `${match[1] ? symbols(-1) : ""}${localized}`;
}

/** Amount next to the API's own currency code. Nothing is converted and no currency symbol is invented. */
export function useMoney() {
  const t = useTranslations("analytics");
  const format = useFormat();
  return useCallback((value: string | number, currency: string) => {
    const amount = typeof value === "string"
      ? exactDecimal(format, value) ?? value
      : Number.isFinite(value) ? format.number(value, { maximumFractionDigits: 2 }) : EMPTY_VALUE;
    return t("money", { amount, currency });
  }, [t, format]);
}

export const PERIODS = ["today", "week", "month", "year"] as const satisfies readonly Period[];

export function usePeriodLabel() {
  const t = useTranslations("analytics.periods");
  return useCallback((period: Period) => t(period), [t]);
}

/** Segmented toggle group for the reporting period. Buttons expose aria-pressed. */
export function PeriodPicker({ value, onChange, disabled = false, label }: {
  value: Period; onChange: (period: Period) => void; disabled?: boolean; label?: string;
}) {
  const t = useTranslations("analytics.periods");
  return (
    <ToggleGroup label={label ?? t("label")} value={value} onChange={onChange} disabled={disabled}
      options={PERIODS.map((id) => ({ id, label: t(id) }))} />
  );
}

/** Generic pressed-state toggle group used for periods and time windows. */
export function ToggleGroup<T extends string>({ label, value, options, onChange, disabled = false }: {
  label: string; value: T; options: Array<{ id: T; label: string }>; onChange: (value: T) => void; disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-line bg-slate-100/70 p-1">
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button key={option.id} type="button" disabled={disabled} aria-pressed={active} onClick={() => onChange(option.id)}
            className={`inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${active
              ? "bg-surface text-foreground shadow-sm ring-1 ring-line"
              : "text-slate-600 hover:bg-slate-100 hover:text-foreground"}`}>
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function RefreshButton({ onClick, busy = false, disabled = false, label }: {
  onClick: () => void; busy?: boolean; disabled?: boolean; label?: string;
}) {
  const t = useTranslations("common.actions");
  return (
    <Button variant="secondary" onClick={onClick} disabled={disabled} loading={busy}>
      {!busy && <RefreshCw size={16} aria-hidden="true" />}
      {label ?? t("refresh")}
    </Button>
  );
}

/** Filter/period toolbar that sits between the page header and the content. */
export function Toolbar({ label, children, end }: { label: string; children: ReactNode; end?: ReactNode }) {
  return (
    <div role="toolbar" aria-label={label} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 shadow-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-wrap items-center gap-3">{children}</div>
      {end && <div className="flex flex-wrap items-center gap-2">{end}</div>}
    </div>
  );
}

export type LegendItem = { label: string; color: string; dashed?: boolean };

/** Visible legend: identity is carried by label + line style, never colour alone. */
export function ChartLegend({ items, note }: { items: LegendItem[]; note?: ReactNode }) {
  const t = useTranslations("analytics.chart");
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-xs text-muted">
      <ul className="flex flex-wrap gap-x-5 gap-y-2" aria-label={t("legend")}>
        {items.map((item) => (
          <li key={item.label} className="inline-flex items-center gap-2 text-slate-700">
            <svg width="22" height="8" aria-hidden="true" className="shrink-0">
              <line x1="1" y1="4" x2="21" y2="4" stroke={item.color} strokeWidth="2.5" strokeLinecap="round"
                strokeDasharray={item.dashed ? "4 4" : undefined} />
            </svg>
            {item.label}
          </li>
        ))}
      </ul>
      {note && <p>{note}</p>}
    </div>
  );
}

/** Disclosure holding the full chart data as a table for screen readers and keyboard users. */
export function ChartDataTable({ caption, summary, children }: { caption: string; summary: string; children: ReactNode }) {
  return (
    <details className="group mt-4 rounded-xl border border-line bg-slate-50/60 text-sm">
      <summary className="flex min-h-11 items-center rounded-xl px-4 font-medium text-slate-700 hover:text-foreground">{summary}</summary>
      <TableScroll label={caption} bounded className="border-t border-line">
        <table className="mb-table">
          <caption className="sr-only">{caption}</caption>
          {children}
        </table>
      </TableScroll>
    </details>
  );
}

function PlotUnavailable({ className }: { className: string }) {
  const t = useTranslations("common.states");
  return (
    <p role="status" className={`${className} flex items-center justify-center rounded-xl border border-dashed border-line-strong bg-slate-50/60 px-5 text-center text-sm text-muted`}>
      {t("chartUnavailable")}
    </p>
  );
}

/**
 * Place of a plot whose code arrives later. If the code cannot be loaded or drawn, a note takes this place and the
 * rest of the page stays. React keeps the result of a failed import, so only a reload of the page tries again.
 */
export class DeferredPlot extends Component<{ className: string; label?: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    const { className, label, children } = this.props;
    if (this.state.failed) return <PlotUnavailable className={className} />;
    // Time runs left to right in every locale; tooltips still follow the page direction.
    return (
      <div dir="ltr" className={className} role={label ? "img" : undefined} aria-label={label}>
        <Suspense fallback={<Skeleton className="h-full w-full" />}>{children}</Suspense>
      </div>
    );
  }
}

const FinancialPlot = lazy(() => import("./financial-plot"));

export type ChartPoint = { date: string; primary: number; secondary: number };

export function FinancialAreaChart({ points, currency, primaryName, secondaryName }: {
  points: ChartPoint[]; currency: string; primaryName: string; secondaryName: string;
}) {
  const t = useTranslations("analytics.chart");
  const format = useFormat();
  const money = useMoney();
  if (!points.length || points.every((p) => p.primary === 0 && p.secondary === 0)) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-slate-50/60 px-5 text-center">
        <p className="text-sm font-medium text-foreground">{t("emptyTitle")}</p>
        <p className="mt-1 max-w-sm text-sm text-muted">{currency ? t("emptyDescription", { currency }) : t("emptyDescriptionNoCurrency")}</p>
      </div>
    );
  }
  // Points are calendar days (YYYY-MM-DD); format them in UTC so no day shifts across time zones.
  const day = (value: string, options: Intl.DateTimeFormatOptions) => format.dateParts(value, { ...options, timeZone: "UTC" });
  const longDay = (value: string) => day(value, { dateStyle: "medium" });
  const first = points[0].date;
  const last = points[points.length - 1].date;
  return (
    <div className="min-w-0">
      <ChartLegend
        items={[
          { label: primaryName, color: CHART_COLORS.ember },
          { label: secondaryName, color: CHART_COLORS.ink, dashed: true },
        ]}
        note={t.rich("dailyAmountsIn", { currency, unit: (chunks) => <span className="font-medium text-slate-700">{chunks}</span> })}
      />
      <DeferredPlot className="mt-4 h-72 w-full min-w-0 sm:h-80"
        label={t("ariaLabel", { primary: primaryName, secondary: secondaryName, currency, from: longDay(first), to: longDay(last) })}>
        <FinancialPlot {...{ points, currency, primaryName, secondaryName }} />
      </DeferredPlot>
      <ChartDataTable caption={t("tableCaption", { primary: primaryName, secondary: secondaryName, currency })} summary={t("tableSummary", { count: points.length })}>
        <thead>
          <tr>
            <th scope="col">{t("dateColumn")}</th>
            <th scope="col" className="text-end">{primaryName}</th>
            <th scope="col" className="text-end">{secondaryName}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((row) => (
            <tr key={row.date}>
              <th scope="row" className="bg-transparent font-medium text-foreground">{longDay(row.date)}</th>
              <td className="text-end">{money(row.primary, currency)}</td>
              <td className="text-end">{money(row.secondary, currency)}</td>
            </tr>
          ))}
        </tbody>
      </ChartDataTable>
    </div>
  );
}

/** Content-shaped placeholder: KPI row, wide chart card and a side card. */
export function DashboardSkeleton({ label, kpis = 4 }: { label: string; kpis?: number }) {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">{label}</span>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: kpis }, (_, i) => <Skeleton key={i} className="h-[7.5rem] rounded-2xl" />)}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="mb-card space-y-4 p-5 sm:p-6">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
        <div className="mb-card space-y-4 p-5 sm:p-6">
          <Skeleton className="h-5 w-40" />
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 rounded-xl" />)}
        </div>
      </div>
    </div>
  );
}

/** Rows of placeholder lines shaped like a data table. */
export function TableSkeleton({ label, rows = 5 }: { label: string; rows?: number }) {
  return (
    <div role="status" className="mb-card space-y-3 p-5">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-4 w-1/3" />
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-10 rounded-lg" />)}
    </div>
  );
}
