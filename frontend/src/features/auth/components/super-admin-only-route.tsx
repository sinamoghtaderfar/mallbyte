"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useAuthStore } from "@/features/auth/auth-store";
import { AccessDenied } from "./access-denied";

export function SuperAdminOnlyRoute({ children }: { children: ReactNode }) {
  const t = useTranslations("authentication.guards");
  const user = useAuthStore(s => s.user);
  const authenticated = useAuthStore(s => s.isAuthenticated);
  const bootstrapped = useAuthStore(s => s.isBootstrapped);
  const loading = useAuthStore(s => s.isLoading);
  if (!bootstrapped || loading) return <main role="status" className="mx-auto max-w-6xl px-6 py-10 text-sm text-slate-500">{t("checkingPermissionsShort")}</main>;
  if (!authenticated || !user?.is_superuser) return <AccessDenied title={t("superAdminOnly")} description={t("notSuperuser")} />;
  return <>{children}</>;
}
