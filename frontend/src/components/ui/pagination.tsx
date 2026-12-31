import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { buttonStyles } from "./button";

/**
 * Server-paginated list footer: a polite summary plus previous/next controls.
 * Button text is caller-provided so each list keeps a specific accessible name
 * (e.g. "Previous audit actions") when several paginated lists share a page.
 */
export function Pagination({
  label, summary, onPrevious, onNext, canPrevious, canNext, disabled = false,
  previousLabel, nextLabel, className = "",
}: {
  label: string; summary?: ReactNode; onPrevious: () => void; onNext: () => void;
  canPrevious: boolean; canNext: boolean; disabled?: boolean;
  previousLabel?: string; nextLabel?: string; className?: string;
}) {
  const t = useTranslations("common.pagination");
  return <nav aria-label={label} className={`flex flex-wrap items-center justify-between gap-3 text-sm text-muted ${className}`}>
    {summary !== undefined && <p data-numeric aria-live="polite" className="min-w-0">{summary}</p>}
    <div className="ms-auto flex min-w-0 max-w-full flex-wrap justify-end gap-2 [&_svg]:shrink-0">
      <button type="button" className={buttonStyles({ variant: "secondary", size: "small" })}
        disabled={disabled || !canPrevious} onClick={onPrevious}>
        <ChevronLeft size={16} aria-hidden="true" />{previousLabel ?? t("previous")}
      </button>
      <button type="button" className={buttonStyles({ variant: "secondary", size: "small" })}
        disabled={disabled || !canNext} onClick={onNext}>
        {nextLabel ?? t("next")}<ChevronRight size={16} aria-hidden="true" />
      </button>
    </div>
  </nav>;
}
