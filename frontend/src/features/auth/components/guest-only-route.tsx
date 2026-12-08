"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useEffect } from "react";

import { signInLocale } from "@/features/language/locale-preference";

import { landingPage } from "../roles";
import { useAuthStore } from "../auth-store";

type GuestOnlyRouteProps = {
  children: React.ReactNode;
};

export function GuestOnlyRoute({ children }: GuestOnlyRouteProps) {
  const t = useTranslations("authentication.guards");
  const router = useRouter();

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isBootstrapped = useAuthStore((state) => state.isBootstrapped);

  const shouldWait = isLoading || !isBootstrapped;
  const shouldRedirect = isBootstrapped && isAuthenticated;

  useEffect(() => {
    if (shouldRedirect) {
      // After a fresh sign-in the account language may apply (see locale-preference.ts).
      const next = signInLocale();
      if (next) router.replace(landingPage(user, "/profile"), { locale: next });
      else router.replace(landingPage(user, "/profile"));
    }
  }, [router, shouldRedirect, user]);

  if (shouldWait) {
    return (
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm">
        <p className="text-center text-sm text-slate-500">
          {t("checkingSession")}
        </p>
      </div>
    );
  }

  if (shouldRedirect) {
    return (
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm">
        <p className="text-center text-sm text-slate-500">
          {t("redirectingToProfile")}
        </p>
      </div>
    );
  }

  return children;
}
