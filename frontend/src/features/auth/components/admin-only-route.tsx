"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { PagePlaceholder } from "@/components/ui/states";
import { useAuthStore } from "@/features/auth/auth-store";
import { usePathname } from "@/i18n/navigation";
import { mayOpenWorkspace } from "@/features/auth/roles";

import { AccessDenied } from "./access-denied";

type AdminOnlyRouteProps = {
  children: ReactNode;
};

export function AdminOnlyRoute({ children }: AdminOnlyRouteProps) {
  const t = useTranslations("authentication.guards");
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isBootstrapped = useAuthStore((state) => state.isBootstrapped);
  const isLoading = useAuthStore((state) => state.isLoading);

  if (!isBootstrapped || isLoading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-10">
        <PagePlaceholder label={t("checkingPermissions")} />
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <AccessDenied
        title={t("signInRequired")}
        description={t("adminSignIn")}
      />
    );
  }

  if (!mayOpenWorkspace(user, pathname === "/admin/sellers/offboarding" ? pathname : pathname?.split("/").slice(0, 3).join("/") ?? "/admin")) {
    return (
      <AccessDenied description={t("workspacePermission")} />
    );
  }

  return children;
}
