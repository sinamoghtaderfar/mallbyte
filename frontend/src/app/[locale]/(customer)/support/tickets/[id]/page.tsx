import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { SiteShell } from "@/components/layout/site-shell";
import { SupportCenter } from "@/features/support/components/support-center";
import { routing } from "@/i18n/routing";

type PageProps = { params: Promise<{ locale: string; id: string }> };

/* The root layout's title template appends the brand (`storefront.meta.titleTemplate`). */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "support.meta" });
  return { title: t("ticketTitle") };
}

export default async function SupportTicketPage({ params }: PageProps) {
  const { id } = await params;
  const ticketId = Number(id);

  return (
    <SiteShell>
      <SupportCenter
        initialTicketId={Number.isFinite(ticketId) ? ticketId : undefined}
      />
    </SiteShell>
  );
}
