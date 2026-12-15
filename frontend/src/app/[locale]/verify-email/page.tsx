import { Suspense } from "react";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { SiteShell } from "@/components/layout/site-shell";
import { EmailVerification } from "@/features/auth/components/email-verification";
import { routing } from "@/i18n/routing";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "authentication.emailVerification" });
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

export default async function VerifyEmailPage({ params }: Props) {
  const { locale } = await params;
  const safeLocale = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  const t = await getTranslations({ locale: safeLocale, namespace: "authentication.emailVerification" });
  return (
    <SiteShell>
      <main className="mb-container flex min-h-[60vh] items-center justify-center py-16">
        <section className="w-full max-w-xl" aria-labelledby="verify-email-title">
          <h1 id="verify-email-title" className="mb-display mb-6 text-3xl text-ink">{t("title")}</h1>
          <Suspense fallback={
            <div role="status" aria-live="polite" className="rounded-2xl border border-line-strong bg-surface px-6 py-10 text-center">
              <p className="text-sm text-muted">{t("loading")}</p>
            </div>
          }>
            <EmailVerification />
          </Suspense>
        </section>
      </main>
    </SiteShell>
  );
}
