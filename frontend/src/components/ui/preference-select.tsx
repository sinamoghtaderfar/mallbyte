import { useState, type ComponentProps, type ReactNode } from "react";

type Props = Pick<ComponentProps<"select">, "value" | "onChange" | "children" | "title" | "disabled"> & {
  label: string;
  indicator: ReactNode;
  compact: boolean;
  className?: string;
};

/** The native picker owns focus, keyboard interaction, and the selected option. */
export function PreferenceSelect({ label, indicator, compact, className = "", children, ...select }: Props) {
  const [hintDismissed, setHintDismissed] = useState(false);
  return (
    <label className={`relative inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full text-sm text-slate-700 transition-colors hover:bg-slate-100 hover:text-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${compact ? "px-2.5" : "border border-line-strong bg-surface px-3"} ${className}`}>
      {indicator}
      <select {...select} aria-label={label} className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
        onFocus={() => setHintDismissed(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && compact && !hintDismissed && event.currentTarget.matches(":focus-visible")) {
            setHintDismissed(true);
            event.stopPropagation();
          }
        }}>
        {children}
      </select>
      {compact && !hintDismissed && (
        <span aria-hidden="true" className="pointer-events-none absolute end-0 top-full z-10 mt-1 hidden whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-foreground shadow-sm peer-focus-visible:block">
          {select.title}
        </span>
      )}
    </label>
  );
}
