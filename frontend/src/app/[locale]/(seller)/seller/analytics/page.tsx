
import { SellerOnlyRoute } from "@/features/auth/components/seller-only-route";
import { SellerAnalytics } from "@/features/insights/components/seller-analytics";

export default function SellerAnalyticsPage() {
  return (
    <SellerOnlyRoute>
      <SellerAnalytics />
    </SellerOnlyRoute>
  );
}
