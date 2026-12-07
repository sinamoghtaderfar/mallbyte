import type { Metadata } from "next";
import { hasLocale } from "next-intl";

import { SiteShell } from "@/components/layout/site-shell";
import { StorefrontHome } from "@/features/content/components/storefront-home";
import { routing } from "@/i18n/routing";
import { localizedAlternates } from "@/i18n/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  return { alternates: localizedAlternates(locale, "/") };
}

export default function HomePage() {
  return <SiteShell><StorefrontHome /></SiteShell>;
}
