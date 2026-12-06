"use client";

import { usePathname } from "@/i18n/navigation";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useAuthStore } from "@/features/auth/auth-store";
import { isAdminUser, isSellerUser, mayOpenWorkspace } from "@/features/auth/roles";
import { AccountNavigation } from "./account-navigation";
import { WorkspaceShell } from "./workspace-shell";
import { ADMIN_NAV, SELLER_NAV, workspaceFor } from "./workspace-nav";

/**
 * Chooses the page frame from the route. Navigation chrome is only shown to identities
 * whose role matches; route guards and the API still make every access decision.
 */
export function ShellFrame({ children }: { children: ReactNode }) {
  const t = useTranslations("navigation.workspace");
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const authenticated = useAuthStore((s) => s.isAuthenticated);
  const context = workspaceFor(pathname);
  if (context === "seller" && authenticated && isSellerUser(user)) {
    return <WorkspaceShell label={t("sellerLandmark")} subtitle={t("sellerSubtitle")} title={user?.full_name || t("sellerTitleFallback")} groups={SELLER_NAV}>{children}</WorkspaceShell>;
  }
  if (context === "admin" && authenticated && isAdminUser(user)) {
    return <WorkspaceShell label={t("adminLandmark")} subtitle={user?.is_superuser ? t("superAdmin") : t("platformAdmin")} title={t("adminTitle")} groups={ADMIN_NAV.map(group => ({ ...group, links: group.links.filter(link => mayOpenWorkspace(user, link.href)) })).filter(group => group.links.length)}>{children}</WorkspaceShell>;
  }
  if (context === "account" && authenticated) {
    return <div className="mx-auto w-full max-w-[88rem] lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:gap-10 lg:px-8">
      <AccountNavigation />
      <div className="account-content min-w-0">{children}</div>
    </div>;
  }
  return <>{children}</>;
}
