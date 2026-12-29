import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { SiteShell } from "@/components/layout/site-shell";
import { loadMessages, pickBundle } from "@/i18n/messages";
import { routing } from "@/i18n/routing";
import { PRIVATE_ROUTE_METADATA } from "@/i18n/seo";

/** Account, cart, checkout and order pages are personal: never indexed. */
export const metadata: Metadata = PRIVATE_ROUTE_METADATA;

export default async function CustomerLayout({ children, params }: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const messages = pickBundle(await loadMessages(locale), "customer");
  return <NextIntlClientProvider locale={locale} messages={messages}>
    <SiteShell>{children}</SiteShell>
  </NextIntlClientProvider>;
}
