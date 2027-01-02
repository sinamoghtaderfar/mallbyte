import { SellerOnlyRoute } from "@/features/auth/components/seller-only-route";
import { SellerFinanceDashboard } from "@/features/settlements/components/seller-finance-dashboard";

export default function SellerFinancePage() {
  return (
    <SellerOnlyRoute>
      <SellerFinanceDashboard />
    </SellerOnlyRoute>
  );
}
