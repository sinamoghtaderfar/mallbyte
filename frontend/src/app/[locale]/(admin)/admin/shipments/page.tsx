import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { AdminShipmentsList } from "@/features/shipments/components/admin-shipments-list";
import { routing } from "@/i18n/routing";

type PageProps = { params: Promise<{ locale: string }> };

/* The root layout's title template appends the brand (`storefront.meta.titleTemplate`). */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "fulfillment.meta" });
  return { title: t("shipmentsTitle") };
}

export default function AdminShipmentsPage() {
  return <AdminShipmentsList />;
}
