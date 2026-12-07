import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { ObservabilityDashboard } from "@/features/observability/components/dashboard";
import { routing } from "@/i18n/routing";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "observability" });
  return { title: t("meta.title") };
}

export default function ObservabilityPage(){return <ObservabilityDashboard/>;}
