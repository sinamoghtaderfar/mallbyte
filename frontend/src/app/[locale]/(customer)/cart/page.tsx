import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { GlobalBanner } from "@/features/content/components/storefront-banners";
import { ProtectedRoute } from "@/features/auth/components/protected-route";
import { CartPanel } from "@/features/cart/components/cart-panel";
import { routing } from "@/i18n/routing";

type PageProps = { params: Promise<{ locale: string }> };

/* The root layout's title template appends the brand (`storefront.meta.titleTemplate`). */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "cart.meta" });
  return { title: t("title") };
}

export default function CartPage() {
  return (
    <>
      <GlobalBanner />
      <main className="px-4 py-12">
        <div className="mx-auto w-full max-w-6xl">
          <ProtectedRoute>
            <CartPanel />
          </ProtectedRoute>
        </div>
      </main>
    </>
  );
}
