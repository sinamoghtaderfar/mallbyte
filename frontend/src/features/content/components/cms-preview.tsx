"use client";

/* eslint-disable @next/next/no-img-element */
import { ResponsiveImage } from "@/lib/media/responsive-image";
import { EyeOff, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { AccessibleDialog } from "@/components/ui/accessible-dialog";
import { Badge, StatusBadge, humanize, statusKey } from "@/components/ui/badge";
import { DetailList } from "@/components/ui/data-display";
import { Ltr } from "@/components/ui/ltr";
import { useFormat } from "@/i18n/use-format";

import { CMS_RESOURCES, choiceLabel, isChoiceField, recordLabel, type CmsColumn } from "../definitions";
import { safeImageUrl, summarizeText } from "../safety";
import type { CmsRecord, CmsResource } from "../types";

/** Reference columns hold record IDs, which keep Latin digits. */
const ID_COLUMNS: readonly CmsColumn[] = ["menu", "parent"];

/**
 * One library value: canonical enums and booleans become interface labels, dates and counts are
 * locale-formatted, and editor-entered text is shown as entered (`dir="auto"`), never translated.
 */
export function CmsCell({ row, name, max = 72 }: { row: CmsRecord; name: CmsColumn; max?: number }) {
  const t = useTranslations("cms");
  const tCommon = useTranslations("common");
  const format = useFormat();
  const value = row[name];
  if (name === "is_visible" || typeof value === "boolean") {
    return <Badge tone={value ? "success" : "neutral"}>{value ? tCommon("states.yes") : tCommon("states.no")}</Badge>;
  }
  if (name === "status") return <StatusBadge status={String(value)} />;
  if (name === "updated_at" && typeof value === "string") {
    return <time dateTime={value} className="whitespace-nowrap">{format.date(value)}</time>;
  }
  if (typeof value === "number") {
    return ID_COLUMNS.includes(name) ? <span data-numeric><Ltr>{value}</Ltr></span> : <span data-numeric>{format.number(value)}</span>;
  }
  if (typeof value === "string" && value && isChoiceField(name)) return <>{choiceLabel(t, name, value)}</>;
  if (name === "slug" && typeof value === "string" && value) return <Ltr>{summarizeText(value, max)}</Ltr>;
  return <span dir="auto">{summarizeText(value ?? "—", max)}</span>;
}

/** Authenticated editor-only preview: renders text as text, never raw HTML. */
export function CmsPreview({ resource, row, onClose }: { resource: CmsResource; row: CmsRecord; onClose: () => void }) {
  const t = useTranslations("cms");
  const tCommon = useTranslations("common");
  const image = resource === "banners" ? safeImageUrl(row.image) : null;
  const text = typeof row.content === "string" ? row.content : typeof row.message === "string" ? row.message : typeof row.answer === "string" ? row.answer : typeof row.subtitle === "string" ? row.subtitle : typeof row.description === "string" ? row.description : "";
  const status = String(row.status ?? (row.is_active ? "active" : "inactive"));
  const statusLabelKey = `status.${statusKey(status)}` as "status.active";
  const statusLabel = tCommon.has(statusLabelKey) ? tCommon(statusLabelKey) : humanize(status);
  return <AccessibleDialog onClose={onClose} labelledBy="cms-preview-heading" closeOnBackdrop
    overlayClassName="fixed inset-0 z-[60] flex items-end justify-center bg-backdrop/55 backdrop-blur-[2px] sm:items-center sm:p-6"
    className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-3xl border border-line bg-surface shadow-2xl outline-none sm:rounded-3xl">
    <div className="flex items-center justify-between gap-3 border-b border-line bg-sunken/70 px-5 py-3 sm:px-7">
      <p className="flex items-center gap-2 text-xs font-medium text-muted"><EyeOff size={14} aria-hidden="true" />{t(`resources.${resource}.previewNotice`)}</p>
      <button type="button" onClick={onClose} aria-label={t("preview.close")} className="inline-flex size-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 hover:text-foreground"><X size={20} aria-hidden="true" /></button>
    </div>
    <article className="px-5 py-6 sm:px-9 sm:py-8">
      <StatusBadge status={status} label={t("preview.status", { status: statusLabel })} />
      <h2 id="cms-preview-heading" dir="auto" className="mb-display mt-4 text-[2.25rem] text-foreground sm:text-[2.75rem] [overflow-wrap:anywhere]">{recordLabel(resource, row)}</h2>
      {image && <ResponsiveImage src={image} variants={Array.isArray(row.image_variants) ? row.image_variants : undefined} sizes="(max-width: 767px) 90vw, 720px" alt={typeof row.title === "string" && row.title ? row.title : t("preview.imageAlt")} className="mt-6 max-h-80 w-full rounded-2xl object-cover" />}
      {text && <div dir="auto" className="mt-6 max-w-[65ch] text-[0.9375rem] leading-7 whitespace-pre-wrap break-words text-slate-700">{text}</div>}
      <DetailList className="mt-8 border-t border-line pt-6"
        items={CMS_RESOURCES[resource].columns.filter((key) => key !== "title").map((key) => ({ label: t(`columns.${key}`), value: <CmsCell row={row} name={key} max={80} /> }))} />
    </article>
  </AccessibleDialog>;
}
