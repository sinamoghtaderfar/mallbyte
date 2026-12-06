import { SiteShell } from "@/components/layout/site-shell";
import { ProtectedRoute } from "@/features/auth/components/protected-route";
import { SellerExitWorkspace } from "@/features/admin-sellers/components/seller-exit-workspace";

export default function SellerStatusPage() {
  return <SiteShell><ProtectedRoute><SellerExitWorkspace personal /></ProtectedRoute></SiteShell>;
}
