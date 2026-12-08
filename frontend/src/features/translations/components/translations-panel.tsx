"use client";

import { Languages } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";

import { TranslationManager, type TranslationManagerProps } from "./translation-manager";

/**
 * Collapsible "Translations" section for an existing record's edit screen. The manager (and its
 * API request) is mounted only when the section is opened, so the original form stays focused
 * on the original text. Place it outside the record's own `<form>`.
 */
export function TranslationsPanel<F extends string>({ className = "", headingLevel = "h2", ...manager }:
  Omit<TranslationManagerProps<F>, "headingLevel"> & { className?: string; headingLevel?: "h2" | "h3" }) {
  const t = useTranslations("translations.panel");
  const id = useId();
  const [open, setOpen] = useState(false);
  const Heading = headingLevel;
  return <section aria-labelledby={`${id}-title`} className={`mb-card min-w-0 p-5 sm:p-6 ${className}`}>
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="min-w-0 flex-1">
        <Heading id={`${id}-title`} className="text-base font-semibold tracking-tight text-foreground">{t("title")}</Heading>
        <p className="mt-1 text-sm leading-6 text-muted">{t("description")}</p>
      </div>
      <Button variant="secondary" size="small" aria-expanded={open} aria-controls={`${id}-content`} onClick={() => setOpen((value) => !value)}>
        <Languages size={16} aria-hidden="true" />{open ? t("hide") : t("show")}
      </Button>
    </div>
    <div id={`${id}-content`} hidden={!open} className="mt-5">
      {open && <TranslationManager {...manager} headingLevel={headingLevel === "h2" ? "h3" : "h4"} />}
    </div>
  </section>;
}
