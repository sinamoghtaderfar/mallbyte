"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

import { PagePlaceholder } from "@/components/ui/states";
import { useAuthStore } from "@/features/auth/auth-store";
import { isSellerUser } from "@/features/auth/roles";

import { AccessDenied } from "./access-denied";

type SellerOnlyRouteProps = {
  children: ReactNode;
};

export function SellerOnlyRoute({ children }: SellerOnlyRouteProps) {
  const t = useTranslations("authentication.guards");
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isBootstrapped = useAuthStore((state) => state.isBootstrapped);
  const isLoading = useAuthStore((state) => state.isLoading);

  if (!isBootstrapped || isLoading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-10">
        <PagePlaceholder label={t("checkingSellerAccess")} />
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <AccessDenied
        title={t("signInRequired")}
        description={t("sellerSignIn")}
      />
    );
  }

  if (!isSellerUser(user)) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-3xl items-center justify-center px-4 py-10">
        <div className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 text-center shadow-sm">
          <p className="mb-eyebrow">
            {t("sellerRequiredEyebrow")}
          </p>
          <h1 className="mt-3 text-2xl font-semibold text-slate-950">
            {t("sellerRequiredTitle")}
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            {t("sellerRequiredDescription")}
          </p>
          <Link
            href="/seller/status"
            className="mt-6 mb-btn mb-btn-primary"
          >
            {t("sellerStatusLink")}
          </Link>
        </div>
      </main>
    );
  }

  return children;
}
