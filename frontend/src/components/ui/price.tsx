import { Star } from "lucide-react";
import { useTranslations } from "next-intl";

import { useFormat } from "@/i18n/use-format";

/*
 * The catalog API returns plain decimal amounts without a currency; they are displayed as
 * locale-formatted numbers only (`format.amount`). Values are never converted.
 */

export function discountPercent(price: string | number, compare: string | number | null | undefined) {
  const p = Number(price); const c = Number(compare);
  if (!compare || !Number.isFinite(p) || !Number.isFinite(c) || c <= p || c <= 0) return 0;
  return Math.round(((c - p) / c) * 100);
}

export function Price({ value, compare, showDiscount = true, size = "md", className = "" }: {
  value: string | number; showDiscount?: boolean; compare?: string | number | null; size?: "sm" | "md" | "lg" | "xl"; className?: string;
}) {
  const t = useTranslations("common.rating");
  const format = useFormat();
  const off = discountPercent(value, compare);
  const sizes = { sm: "text-sm", md: "text-base", lg: "text-xl", xl: "text-[2rem] leading-none" };
  return <div data-numeric className={`flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${className}`}>
    <span className={`font-semibold tracking-tight ${off ? "text-ember-700" : "text-foreground"} ${sizes[size]}`}>{format.amount(value)}</span>
    {off > 0 && <>
      <span className="text-sm text-slate-500 line-through"><span className="sr-only">{t("was")} </span>{format.amount(compare)}</span>
      {showDiscount && <bdi dir="ltr" className="text-xs font-semibold text-ember-700">−{format.percent(off / 100)}</bdi>}
    </>}
  </div>;
}

export function Rating({ value, count, size = 14, className = "" }: { value: number | string | null | undefined; count?: number; size?: number; className?: string }) {
  const t = useTranslations("common.rating");
  const format = useFormat();
  const n = Math.max(0, Math.min(5, Number(value) || 0));
  const score = format.number(n, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return <span className={`inline-flex items-center gap-1.5 text-sm ${className}`}>
    <span className="relative inline-flex" aria-hidden="true">
      <span className="flex gap-0.5 text-slate-300">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={size} fill="currentColor" strokeWidth={0} />)}</span>
      <span className="absolute inset-0 flex gap-0.5 overflow-hidden text-ink" style={{ width: `${(n / 5) * 100}%` }}>{Array.from({ length: 5 }, (_, i) => <Star key={i} size={size} fill="currentColor" strokeWidth={0} className="shrink-0" />)}</span>
    </span>
    <span className="sr-only">{t("rated", { value: score })}</span>
    {count !== undefined && <span className="text-muted" aria-hidden={false}>{n > 0 ? score : "—"}{count > 0 ? ` (${format.number(count)})` : ""}</span>}
  </span>;
}
