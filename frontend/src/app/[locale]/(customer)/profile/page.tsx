import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { SiteShell } from "@/components/layout/site-shell";
import { LanguagePreferenceCard, ProfileCard } from "@/features/auth/components/profile-card";
import { ProtectedRoute } from "@/features/auth/components/protected-route";
import { NotificationPreferencesCard } from "@/features/notifications/components/notification-preferences";
import { routing } from "@/i18n/routing";

type PageProps = { params: Promise<{ locale: string }> };

/* The root layout's title template appends the brand (`storefront.meta.titleTemplate`). */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "account.meta" });
  return { title: t("profileTitle") };
}

export default function ProfilePage() {
  return (
    <SiteShell>
      <main className="px-4 py-12">
        <div className="mx-auto w-full max-w-4xl">
          <ProtectedRoute>
            <div className="space-y-6">
              <ProfileCard />
              <LanguagePreferenceCard />
              <NotificationPreferencesCard />
            </div>
          </ProtectedRoute>
        </div>
      </main>
    </SiteShell>
  );
}