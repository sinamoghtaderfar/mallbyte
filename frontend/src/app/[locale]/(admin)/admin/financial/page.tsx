import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Activity, ArrowUpRight, BarChart3, FileSearch } from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { Notice } from "@/components/ui/states";
import { FinancialNav } from "@/features/insights/components/financial-nav";

const cards = [
  { href: "/admin/analytics", key: "analytics", icon: BarChart3 },
  { href: "/admin/finance", key: "reconciliation", icon: FileSearch },
  { href: "/admin/monitoring", key: "monitoring", icon: Activity },
] as const;

/** Accessible to users with view_platform_analytics, not staff-only. */
export default function FinancialWorkspacePage() {
  const t = useTranslations("finance.workspace");
  return (
    <main className="grid gap-6 sm:gap-8">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <FinancialNav />
      <section aria-label={t("toolsLabel")} className="grid gap-4 md:grid-cols-3">
        {cards.map(({ href, key, icon: Icon }) => (
          <Link href={href} key={href}
            className="group flex min-h-56 flex-col rounded-2xl border border-line bg-surface p-5 shadow-sm transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-md sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="flex size-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700 group-hover:bg-ember-50 group-hover:text-brand" aria-hidden="true"><Icon size={21} /></span>
              <ArrowUpRight size={18} className="text-slate-400 transition-colors group-hover:text-foreground" aria-hidden="true" />
            </div>
            <h2 className="mt-6 text-base font-semibold tracking-tight text-foreground">{t(`cards.${key}.title`)}</h2>
            <p className="mt-1.5 flex-1 text-sm leading-6 text-muted">{t(`cards.${key}.description`)}</p>
            <p className="mb-eyebrow mt-5">{t(`cards.${key}.detail`)}</p>
          </Link>
        ))}
      </section>
      <Notice tone="info">{t("notice")}</Notice>
    </main>
  );
}
