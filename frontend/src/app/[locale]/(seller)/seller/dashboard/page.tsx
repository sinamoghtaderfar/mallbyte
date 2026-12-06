import { Link } from "@/i18n/navigation";
import { SiteShell } from "@/components/layout/site-shell";
import { ProtectedRoute } from "@/features/auth/components/protected-route";
import { SellerDashboardCard } from "@/features/seller/components/seller-dashboard-card";

export default function SellerDashboardPage() {
  return (
    <SiteShell>
      <main className="px-4 py-10">
        <div className="mx-auto w-full max-w-6xl">
          <ProtectedRoute>
            <Link href="/seller/offboarding" className="mb-4 inline-block underline">Seller account status</Link>
            <SellerDashboardCard />
          </ProtectedRoute>
        </div>
      </main>
    </SiteShell>
  );
}
