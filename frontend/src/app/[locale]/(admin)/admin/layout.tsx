"use client";

import { SiteShell } from "@/components/layout/site-shell";
import { adminGuardFor, type AdminGuard } from "@/features/auth/admin-area-guards";
import { SuperAdminOnlyRoute } from "@/features/auth/components/super-admin-only-route";
import { AdminOnlyRoute } from "@/features/auth/components/admin-only-route";
import { PlatformAnalyticsRoute } from "@/features/auth/components/platform-analytics-route";
import { CmsRoute } from "@/features/content/components/cms-route";
import { ObservabilityRoute } from "@/features/observability/components/access";
import { usePathname } from "@/i18n/navigation";
import type { ComponentType, ReactNode } from "react";

const GUARDS: Record<AdminGuard, ComponentType<{ children: ReactNode }>> = {
  superAdmin: SuperAdminOnlyRoute,
  observability: ObservabilityRoute,
  cms: CmsRoute,
  platformAnalytics: PlatformAnalyticsRoute,
  admin: AdminOnlyRoute,
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  const Guard = GUARDS[adminGuardFor(usePathname())];
  return <SiteShell><Guard>{children}</Guard></SiteShell>;
}
