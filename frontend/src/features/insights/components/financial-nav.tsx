"use client";

import { usePathname } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Activity, BarChart3, FileSearch, LayoutGrid } from "lucide-react";

import { SegmentedNav } from "@/components/ui/segmented-nav";

export const FINANCIAL_NAV = [
  { href: "/admin/financial", labelKey: "overview", icon: LayoutGrid },
  { href: "/admin/analytics", labelKey: "analytics", icon: BarChart3 },
  { href: "/admin/finance", labelKey: "reconciliation", icon: FileSearch },
  { href: "/admin/monitoring", labelKey: "monitoring", icon: Activity },
] as const;

/** Sub-navigation shared by the four financial workspace pages. */
export function FinancialNav() {
  const t = useTranslations("finance.nav");
  const pathname = usePathname();
  const active = FINANCIAL_NAV.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`))?.href ?? "";
  return (
    <SegmentedNav label={t("label")} value={active}
      items={FINANCIAL_NAV.map(({ href, labelKey, icon }) => ({ id: href, href, label: t(labelKey), icon }))} />
  );
}
