"use client";

import { AppearanceSelector } from "@/features/appearance/appearance-selector";
import { LanguageSelector } from "@/features/language/language-selector";
import { useFormat } from "@/i18n/use-format";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, LockKeyhole, PackageCheck, Store } from "lucide-react";

import { Brand, BrandMark } from "@/components/layout/brand";
import { GuestOnlyRoute } from "@/features/auth/components/guest-only-route";
import { OtpLoginForm } from "@/features/auth/components/otp-login-form";

export default function AuthPage() {
  const t = useTranslations("authentication.page");
  const format = useFormat();
  return (
    <div className="grid min-h-screen grid-cols-1 bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <aside className="relative isolate hidden overflow-hidden bg-editorial-ink p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="absolute -start-24 top-1/3 -z-10 size-[28rem] rounded-full bg-brand/30 blur-[120px]" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]" />
        <Brand inverse />
        <div className="max-w-md">
          <BrandMark className="size-14 [&>rect:first-child]:fill-white/10" />
          <p className="mb-display mt-8 text-[3.5rem] leading-[1.02]">{t.rich("hero", { em: (chunks) => <span className="italic text-editorial-accent">{chunks}</span> })}</p>
          <ul className="mt-10 space-y-4 text-sm text-editorial-detail">
            <li className="flex items-center gap-3"><LockKeyhole size={17} aria-hidden="true" />{t("featurePasswordless")}</li>
            <li className="flex items-center gap-3"><PackageCheck size={17} aria-hidden="true" />{t("featureOrders")}</li>
            <li className="flex items-center gap-3"><Store size={17} aria-hidden="true" />{t("featureSell")}</li>
          </ul>
        </div>
        <p className="text-xs text-editorial-muted">{t("copyright", { year: format.number(new Date().getFullYear(), { useGrouping: false }) })}</p>
      </aside>
      <main className="flex min-w-0 flex-col px-5 py-6 sm:px-10 lg:px-16">
        <div className="flex flex-wrap items-center justify-between">
          <span className="lg:hidden"><Brand /></span>
          <span className="ms-auto flex flex-wrap items-center gap-2">
            <LanguageSelector compact />
            <AppearanceSelector compact />
          </span>
          <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-muted hover:text-ink"><ArrowLeft size={15} aria-hidden="true" />{t("backToStore")}</Link>
        </div>
        <div className="flex flex-1 items-center justify-center py-12">
          <GuestOnlyRoute>
            <OtpLoginForm />
          </GuestOnlyRoute>
        </div>
      </main>
    </div>
  );
}
