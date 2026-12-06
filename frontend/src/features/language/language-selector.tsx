"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";

import { LOCALES, LOCALE_DEFINITIONS, isAppLocale } from "@/i18n/locales";
import { usePathname, useRouter } from "@/i18n/navigation";

import { rememberLocaleChoice } from "./locale-preference";

/**
 * Native-select language switcher. Languages are listed in their own script with matching
 * `lang`/`dir`, so assistive technology pronounces each name correctly. Switching keeps the
 * logical page, query string and fragment; the cart, session and appearance are untouched.
 */
export function LanguageSelector({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const locale = useLocale();
  const t = useTranslations("navigation.language");
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function select(value: string) {
    if (!isAppLocale(value) || value === locale) return;
    rememberLocaleChoice(value);
    const { search, hash } = window.location;
    startTransition(() => {
      router.replace(`${pathname}${search}${hash}`, { locale: value, scroll: false });
    });
  }

  return <label className={`relative inline-flex h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface px-3 text-sm text-foreground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${className}`}
    data-pending={pending || undefined}>
    <Languages size={16} aria-hidden="true" />
    <span className={compact ? "hidden sm:inline" : undefined}>{t("label")}</span>
    <select aria-label={t("label")} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={locale}
      onChange={(event) => select(event.target.value)}>
      {LOCALES.map((code) => <option key={code} value={code} lang={code} dir={LOCALE_DEFINITIONS[code].dir}>{LOCALE_DEFINITIONS[code].nativeName}</option>)}
    </select>
    <span aria-hidden="true" lang={locale} className="text-xs text-muted">{LOCALE_DEFINITIONS[locale].nativeName}</span>
  </label>;
}
