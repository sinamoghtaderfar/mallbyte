"use client";

import { MoveHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/** Give wide tables a keyboard stop and a visible cue without trapping the page on desktop. */
export function TableScroll({ label, children, bounded = false, className = "" }: {
  label: string;
  children: ReactNode;
  bounded?: boolean;
  className?: string;
}) {
  const t = useTranslations("common");
  const hint = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);

  useEffect(() => {
    const element = viewport.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setWide(element.scrollWidth > element.clientWidth + 1);
    });
    observer.observe(element);
    // Intrinsic column widths can change as new records and translations arrive.
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [label]);

  return <div className={`min-w-0 ${className}`}>
    {wide && <p id={hint} className="flex items-center gap-2 border-b border-line px-4 py-2 text-xs text-muted">
      <MoveHorizontal size={16} aria-hidden="true" className="shrink-0" />
      {t("scrollTable")}
    </p>}
    <div ref={viewport} className={`overscroll-x-contain rounded-[inherit] focus-visible:outline-offset-[-3px] ${bounded ? "max-h-80 overflow-auto" : "overflow-x-auto"}`}
      role={wide ? "group" : undefined} aria-label={wide ? label : undefined}
      aria-describedby={wide ? hint : undefined} tabIndex={wide ? 0 : undefined}>
      {children}
    </div>
  </div>;
}
