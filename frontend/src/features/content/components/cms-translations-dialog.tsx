"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";

import { AccessibleDialog } from "@/components/ui/accessible-dialog";
import { TranslationManager } from "@/features/translations/components/translation-manager";
import { CMS_TRANSLATION_FIELDS, translatable, type CmsTranslatableResource } from "@/features/translations/resources";

import { recordLabel } from "../definitions";
import type { CmsRecord } from "../types";
import { useCmsAccess } from "./cms-route";

/**
 * Translations of one CMS record, beside its original text (the library loads records with
 * `content=source`). Viewers can read; editing drafts needs manage rights and anything that
 * touches published text needs publisher rights, as for the record itself.
 */
export function CmsTranslationsDialog({ resource, row, onClose }: { resource: CmsTranslatableResource; row: CmsRecord; onClose: () => void }) {
  const t = useTranslations("translations.cms");
  const tCms = useTranslations("cms");
  const access = useCmsAccess();
  const original = Object.fromEntries(CMS_TRANSLATION_FIELDS[resource].map(({ name }) => [name, typeof row[name] === "string" ? row[name] : ""]));
  return <AccessibleDialog onClose={onClose} labelledBy="cms-translations-title" describedBy="cms-translations-record"
    overlayClassName="fixed inset-0 z-[60] flex justify-end bg-backdrop/45 backdrop-blur-[2px]"
    className="flex h-full w-full max-w-3xl flex-col bg-background shadow-2xl outline-none">
    <div className="flex items-start justify-between gap-4 border-b border-line bg-surface px-5 py-4 sm:px-7">
      <div className="min-w-0">
        <p className="mb-eyebrow">{tCms(`resources.${resource}.title`)}</p>
        <h2 id="cms-translations-title" className="mt-1 text-xl font-semibold tracking-tight text-foreground">{t("title")}</h2>
        <p id="cms-translations-record" className="mt-1 truncate text-sm text-muted"><bdi>{recordLabel(resource, row)}</bdi></p>
      </div>
      <button type="button" onClick={onClose} aria-label={t("close")} className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 hover:text-foreground"><X size={20} aria-hidden="true" /></button>
    </div>
    <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
      <TranslationManager resource={translatable.cms(resource, row.id)} original={original}
        permissions={{ canEdit: access.canEdit, canPublish: access.canPublish }} />
    </div>
  </AccessibleDialog>;
}
