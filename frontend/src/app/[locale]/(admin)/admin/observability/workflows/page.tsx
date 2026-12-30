import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { WorkflowRoute } from "@/features/observability-workflows/components/route";
import { WorkflowWorkbench } from "@/features/observability-workflows/components/workbench";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "observability" });
  return { title: t("meta.workflowsTitle") };
}

export default async function WorkflowPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "observability" });
  return <WorkflowRoute><nav aria-label={t("workflows.back")} className="bg-slate-50 px-6 pt-5"><div className="mx-auto max-w-7xl"><Link href="/admin/observability" className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-700 hover:underline"><ArrowLeft size={16} aria-hidden="true"/> {t("workflows.back")}</Link></div></nav><WorkflowWorkbench/></WorkflowRoute>;
}
