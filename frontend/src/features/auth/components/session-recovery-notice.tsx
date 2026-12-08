"use client";

import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { logout } from "../api";
import { useAuthStore } from "../auth-store";

export function SessionRecoveryNotice() {
  const t = useTranslations("authentication.session");
  const issue = useAuthStore((state) => state.sessionIssue);
  const busy = useAuthStore((state) => state.isSigningOut);
  if (!issue) return null;
  return (
    <div
      role="alert"
      className="border-b border-warning-line bg-warning-soft px-4 py-3 text-sm text-warning"
    >
      {issue === "expired" ? (
        <>
          {t.rich("expired", {
            link: (chunks) => <Link href="/auth" className="font-semibold underline">{chunks}</Link>,
          })}
        </>
      ) : (
        <>
          {t("signedOutLocally")}{" "}
          {busy ? t("confirming") : t("notConfirmed")}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void logout().catch(() => undefined);
            }}
            className="ms-3 font-semibold underline disabled:opacity-60"
          >
            {busy ? t("signingOut") : t("retry")}
          </button>
        </>
      )}
    </div>
  );
}
