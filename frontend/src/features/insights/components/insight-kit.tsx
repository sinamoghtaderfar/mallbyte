"use client";

import { useCallback, useId, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/states";
import { EMPTY_VALUE, type Formatters } from "@/i18n/format";
import { localeDirection } from "@/i18n/locales";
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
      <div className="max-h-80 overflow-auto border-t border-line">
        <table className="mb-table">
          <caption className="sr-only">{caption}</caption>
          {children}
        </table>
      </div>
    </details>
  );
}

export type ChartPoint = { date: string; primary: number; secondary: number };

export function FinancialAreaChart({ points, currency, primaryName, secondaryName }: {
  points: ChartPoint[]; currency: string; primaryName: string; secondaryName: string;
}) {
  const gradientId = useId().replaceAll(":", "");
  const t = useTranslations("analytics.chart");
  const format = useFormat();
  const money = useMoney();
  const direction = localeDirection(useLocale());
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
      {/* Time runs left to right in every locale; tooltips still follow the page direction. */}
      <div dir="ltr" className="mt-4 h-72 w-full min-w-0 sm:h-80" role="img"
        aria-label={t("ariaLabel", { primary: primaryName, secondary: secondaryName, currency, from: longDay(first), to: longDay(last) })}>
        <ResponsiveContainer width="100%" height="100%" minHeight={256}>
          <AreaChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART_COLORS.ember} stopOpacity={0.2} />
                <stop offset="100%" stopColor={CHART_COLORS.ember} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 4" vertical={false} stroke={CHART_COLORS.grid} />
            <XAxis dataKey="date" tickFormatter={(value: string) => day(value, { month: "short", day: "numeric" })} tickLine={false} axisLine={{ stroke: CHART_COLORS.grid }}
              tick={chartTick} minTickGap={24} />
            <YAxis tickLine={false} axisLine={false} tick={chartTick} width={56}
              tickFormatter={(value: number) => format.compact(value)} />
            <Tooltip cursor={{ stroke: CHART_COLORS.neutral, strokeDasharray: "3 3" }} contentStyle={{ ...chartTooltipStyle, direction }}
              labelFormatter={(label) => (typeof label === "string" ? longDay(label) : label)}
              formatter={(value, name) => [money(Number(value ?? 0), currency), name === "primary" ? primaryName : secondaryName]} />
            <Area type="monotone" name="primary" dataKey="primary" stroke={CHART_COLORS.ember} fill={`url(#${gradientId})`}
              strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "#ffffff" }} isAnimationActive={false} />
            <Area type="monotone" name="secondary" dataKey="secondary" stroke={CHART_COLORS.ink} fill="transparent"
              strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "#ffffff" }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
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
