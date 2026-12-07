"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import { Ltr } from "@/components/ui/ltr";
import { LanguageSelector } from "@/features/language/language-selector";

import { useAuthStore } from "../auth-store";
import type { AuthUser } from "../types";
import { isAdminUser } from "../roles";
import { ProfileSellerAction } from "@/features/seller/components/profile-seller-action";

function getAccountType(user: AuthUser) {
  if (isAdminUser(user)) {
    return "admin";
  }

  if (user.is_seller) {
    return "seller";
  }

  return "customer";
}

export function ProfileCard() {
  const t = useTranslations("account.profile");
  const tStates = useTranslations("common.states");
  const user = useAuthStore((state) => state.user);

  if (!user) {
    return null;
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm">
      <p className="mb-eyebrow">
        {t("eyebrow")}
      </p>

      <h1 dir="auto" className="mt-4 text-3xl font-semibold tracking-tight text-slate-950">
        {user.full_name || t("fallbackName")}
      </h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 p-4">
          <p className="mb-eyebrow">
            {t("email")}
          </p>
          <p className="mt-2 text-sm font-medium text-slate-900 [overflow-wrap:anywhere]">
            <Ltr>{user.email}</Ltr>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 p-4">
          <p className="mb-eyebrow">
            {t("phone")}
          </p>
          <p className="mt-2 text-sm font-medium text-slate-900">
            {user.phone ? <Ltr>{user.phone}</Ltr> : t("phoneMissing")}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 p-4">
          <p className="mb-eyebrow">
            {t("emailVerified")}
          </p>
          <p className="mt-2 text-sm font-medium text-slate-900">
            {user.email_verified ? tStates("yes") : tStates("no")}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 p-4">
          <p className="mb-eyebrow">
            {t("accountType")}
          </p>
          <p className="mt-2 text-sm font-medium text-slate-900">
            {t(`accountTypes.${getAccountType(user)}`)}
          </p>
        </div>
      </div>

      {(!isAdminUser(user) || user.is_seller) && <ProfileSellerAction key={user.id} />}
    </div>
  );
}

/**
 * Language preference on the profile page. The selector owns storage (device cookie and, when
 * signed in, the account's saved language); this card only explains the choice.
 */
export function LanguagePreferenceCard() {
  const t = useTranslations("account.language");
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="mb-card p-5 sm:p-6">
      <p className="mb-eyebrow">
        {t("eyebrow")}
      </p>

      <h2 id={headingId} className="mt-2 text-xl font-semibold tracking-tight text-foreground">
        {t("title")}
      </h2>

      <p className="mt-2 text-sm leading-6 text-slate-600">
        {t("description")}
      </p>

      <div className="mt-6">
        <LanguageSelector />
      </div>
    </section>
  );
}
