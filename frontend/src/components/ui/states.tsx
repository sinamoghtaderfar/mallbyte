import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, OctagonAlert } from "lucide-react";

/** `still` leaves out the moving shine, for places that wait while the browser starts the page. */
export function Skeleton({ className = "", still = false }: { className?: string; still?: boolean }) {
  return <div aria-hidden="true" className={`mb-skeleton ${still ? "mb-skeleton-still " : ""}${className}`} />;
}

/** Keeps the place of a page while a guard waits. The label says what is checked, never what the page holds. */
export function PagePlaceholder({ label }: { label: string }) {
  return <div className="grid gap-4">
    <p role="status" className="text-sm text-muted">{label}</p>
    <Skeleton still className="h-10 w-48" />
    {[0, 1, 2].map((row) => <Skeleton still key={row} className="h-28 rounded-2xl" />)}
  </div>;
}

export function EmptyState({ icon, title, description, action, className = "" }: {
  icon?: ReactNode; title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string;
}) {
  return <div className={`flex flex-col items-center rounded-2xl border border-dashed border-line-strong bg-surface/60 px-6 py-14 text-center ${className}`}>
    {icon && <div className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 ring-8 ring-slate-50" aria-hidden="true">{icon}</div>}
    <h2 className="text-lg font-semibold tracking-tight text-foreground">{title}</h2>
    {description && <p className="mt-2 max-w-md text-sm leading-6 text-muted">{description}</p>}
    {action && <div className="mt-6 flex flex-wrap justify-center gap-2">{action}</div>}
  </div>;
}

type NoticeTone = "info" | "success" | "warning" | "danger";
const noticeStyles: Record<NoticeTone, { box: string; icon: typeof Info }> = {
  info: { box: "border-info-line bg-info-soft text-info", icon: Info },
  success: { box: "border-success-line bg-success-soft text-success", icon: CheckCircle2 },
  warning: { box: "border-warning-line bg-warning-soft text-warning", icon: AlertTriangle },
  danger: { box: "border-danger-line bg-danger-soft text-danger", icon: OctagonAlert },
};

/** Inline message. Errors announce as alerts; other tones as polite status updates. */
export function Notice({ tone = "info", title, children, action, className = "" }: {
  tone?: NoticeTone; title?: ReactNode; children?: ReactNode; action?: ReactNode; className?: string;
}) {
  const { box, icon: Icon } = noticeStyles[tone];
  return <div role={tone === "danger" ? "alert" : "status"} className={`flex gap-3 rounded-xl border px-4 py-3 text-sm leading-6 ${box} ${className}`}>
    <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
    <div className="min-w-0 flex-1">{title && <p className="font-semibold">{title}</p>}{children && <div className={title ? "mt-0.5 opacity-90" : ""}>{children}</div>}</div>
    {action && <div className="shrink-0 self-center">{action}</div>}
  </div>;
}
