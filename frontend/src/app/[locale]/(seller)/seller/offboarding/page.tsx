import { ProtectedRoute } from "@/features/auth/components/protected-route";
import { SellerExitWorkspace } from "@/features/admin-sellers/components/seller-exit-workspace";

export default function SellerStatusPage() {
  return <ProtectedRoute><SellerExitWorkspace personal /></ProtectedRoute>;
}
