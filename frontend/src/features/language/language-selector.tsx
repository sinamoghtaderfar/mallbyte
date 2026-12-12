"use client";

import { ChevronDown, Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";

import { PreferenceSelect } from "@/components/ui/preference-select";
import { LOCALES, LOCALE_DEFINITIONS, isAppLocale } from "@/i18n/locales";
import { usePathname, useRouter } from "@/i18n/navigation";

import { rememberLocaleChoice } from "./locale-preference";

/**
 * The field label follows the storefront locale. The language choices are always in English.
 */
export function LanguageSelector({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const locale = useLocale();
  const t = useTranslations("navigation.language");
  const pathname = usePathname();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const name = LOCALE_DEFINITIONS[locale].englishName;

  function select(value: string) {
    if (!isAppLocale(value) || value === locale) return;
    rememberLocaleChoice(value);
    const { search, hash } = window.location;
    startTransition(() => {
      router.replace(`${pathname}${search}${hash}`, { locale: value, scroll: false });
    });
  }

  return (
    <PreferenceSelect label={t("label")} title={t("label")} compact={compact} className={className}
      value={locale} onChange={(event) => select(event.target.value)}
      indicator={<>
        <Globe size={17} strokeWidth={1.7} aria-hidden="true" />
        {!compact && <span aria-hidden="true">{t("label")}</span>}
        <bdi lang="en" dir="ltr" translate="no" aria-hidden="true" className="text-sm font-medium">{name}</bdi>
        <ChevronDown size={12} aria-hidden="true" className="text-muted" />
      </>}>
      {LOCALES.map((code) => (
        <option key={code} value={code} lang="en" dir="ltr" translate="no">{LOCALE_DEFINITIONS[code].englishName}</option>
      ))}
    </PreferenceSelect>
  );
}
