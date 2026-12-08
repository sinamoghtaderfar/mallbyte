import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { SiteShell } from "@/components/layout/site-shell";
import { ProtectedRoute } from "@/features/auth/components/protected-route";
import { AddressManager } from "@/features/addresses/components/address-manager";
import { routing } from "@/i18n/routing";

type PageProps = { params: Promise<{ locale: string }> };

/* The root layout's title template appends the brand (`storefront.meta.titleTemplate`). */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "shipping.addresses.meta" });
  return { title: t("title") };
}

export default function AddressesPage() {
  return (
    <SiteShell>
      <main className="px-4 py-12">
        <div className="mx-auto w-full max-w-6xl">
          <ProtectedRoute>
            <AddressManager />
          </ProtectedRoute>
        </div>
      </main>
    </SiteShell>
  );
}
