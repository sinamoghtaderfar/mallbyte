"use client";

import { useTranslations } from "next-intl";

export default function CmsPageError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("storefront.contentPage.error");
  const tc = useTranslations("common");
  return <main role="alert" className="mx-auto max-w-2xl px-4 py-20 text-center"><h1 className="text-2xl font-bold text-slate-950">{t("title")}</h1><p className="mt-3 text-slate-600">{t("description")}</p><button type="button" onClick={reset} className="mt-6 mb-btn mb-btn-primary">{tc("actions.retry")}</button></main>;
}
