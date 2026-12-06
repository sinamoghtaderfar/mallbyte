"use client";

import type { ReactNode } from "react";

import { useAuthStore } from "@/features/auth/auth-store";
import { usePathname } from "@/i18n/navigation";
import { mayOpenWorkspace } from "@/features/auth/roles";

import { AccessDenied } from "./access-denied";

type AdminOnlyRouteProps = {
  children: ReactNode;
};

export function AdminOnlyRoute({ children }: AdminOnlyRouteProps) {
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isBootstrapped = useAuthStore((state) => state.isBootstrapped);
  const isLoading = useAuthStore((state) => state.isLoading);

  if (!isBootstrapped || isLoading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-10">
        <p className="text-sm text-slate-500">Checking permissions...</p>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <AccessDenied
        title="Sign in required"
        description="You need to sign in before opening the admin panel."
      />
    );
  }

  if (!mayOpenWorkspace(user, pathname === "/admin/sellers/offboarding" ? pathname : pathname?.split("/").slice(0, 3).join("/") ?? "/admin")) {
    return (
      <AccessDenied description="Your account needs permission for this workspace." />
    );
  }

  return children;
}
