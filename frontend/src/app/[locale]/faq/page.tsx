import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { SiteShell } from "@/components/layout/site-shell";
import { FaqPublic } from "@/features/content/components/faq-public";
import { GlobalBanner } from "@/features/content/components/storefront-banners";
import { routing } from "@/i18n/routing";
import { localizedAlternates } from "@/i18n/seo";

/* The root layout's title template appends the brand (`storefront.meta.titleTemplate`). */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "storefront" });
  return { title: t("faq.meta.title"), description: t("faq.meta.description"), alternates: localizedAlternates(locale, "/faq") };
}
export default function FAQPage() { return <SiteShell><GlobalBanner /><FaqPublic /></SiteShell>; }
