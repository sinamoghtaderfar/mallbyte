import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import "../globals.css";

import { AuthProvider } from "@/features/auth/auth-provider";
import { ApiLocaleBridge } from "@/i18n/api-locale-bridge";
import { LOCALES, localeDirection } from "@/i18n/locales";
import { loadMessages, pickBundle } from "@/i18n/messages";
import { routing } from "@/i18n/routing";
import { openGraphLocales, siteOrigin } from "@/i18n/seo";

import { fontVariables } from "../fonts";

type Props = { children: ReactNode; params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "storefront.meta" });
  return {
    metadataBase: siteOrigin(),
    title: { default: t("title"), template: t("titleTemplate") },
    description: t("description"),
    openGraph: { siteName: "MallByte", type: "website", ...openGraphLocales(locale) },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const messages = pickBundle(await loadMessages(locale), "public");
  return (
    <html lang={locale} dir={localeDirection(locale)} suppressHydrationWarning className={fontVariables}>
      <head>
        <meta name="color-scheme" content="light dark" />
        {/* Read local preference before content paints, including on static routes. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/appearance-v1.js" />
      </head>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ApiLocaleBridge />
          <AuthProvider>{children}</AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
