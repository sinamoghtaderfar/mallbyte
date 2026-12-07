import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { AdminShipmentDetail } from "@/features/shipments/components/admin-shipment-detail";
import { routing } from "@/i18n/routing";

type PageProps = { params: Promise<{ locale: string }> };

/* The root layout's title template appends the brand (`storefront.meta.titleTemplate`). */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "fulfillment.meta" });
  return { title: t("shipmentTitle") };
}

export default function AdminShipmentDetailPage() {
  return <AdminShipmentDetail />;
}
