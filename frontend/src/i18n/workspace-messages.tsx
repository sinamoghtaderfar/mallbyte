import { hasLocale, NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { loadMessages, pickBundle } from "./messages";
import { routing } from "./routing";

type Props = { children: ReactNode; params: Promise<{ locale: string }> };

/**
 * Route-group layout for seller, operations and administrative pages. It replaces the public
 * bundle with the workspace bundle, so storefront visitors never download workspace strings.
 */
export async function WorkspaceMessagesLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const messages = pickBundle(await loadMessages(locale), "workspace");
  return <NextIntlClientProvider locale={locale} messages={messages}>{children}</NextIntlClientProvider>;
}
