import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { SiteShell } from "@/components/layout/site-shell";
import { ProtectedRoute } from "@/features/auth/components/protected-route";
import { SellerDashboardCard } from "@/features/seller/components/seller-dashboard-card";

export default function SellerDashboardPage() {
  const t = useTranslations("seller.dashboard");

  return (
    <SiteShell>
      <main className="px-4 py-10">
        <div className="mx-auto w-full max-w-6xl">
          <ProtectedRoute>
            <Link href="/seller/offboarding" className="mb-4 inline-block underline">{t("accountStatusLink")}</Link>
            <SellerDashboardCard />
          </ProtectedRoute>
        </div>
      </main>
    </SiteShell>
  );
}
