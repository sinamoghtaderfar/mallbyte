/**
 * Supported application locales: the single source of truth for routing, document direction,
 * language selector labels, typography and formatting conventions.
 *
 * Adding a language requires an entry here, a complete `messages/<code>/` directory and the
 * matching backend `LANGUAGES` entry. See docs/i18n/README.md#adding-a-language.
 */
export const LOCALES = ["en", "fa", "de", "tr"] as const;

export type AppLocale = (typeof LOCALES)[number];
export type TextDirection = "ltr" | "rtl";

export const DEFAULT_LOCALE: AppLocale = "en";

export type LocaleDefinition = {
  /** The language's own name, used by translation management. */
  nativeName: string;
  /** English display name used for language selection in every locale. */
  englishName: string;
  dir: TextDirection;
  /** BCP 47 tag passed to Intl APIs. */
  intlLocale: string;
  /** Digits for user-facing numbers. Identifiers and security codes always keep Latin digits. */
  numberingSystem: "latn" | "arabext";
  /**
   * Calendar for user-facing dates. Stored timestamps stay UTC ISO 8601, so another calendar
   * (for example `persian`) only changes this presentation setting.
   */
  calendar: "gregory";
  openGraphLocale: string;
};

export const LOCALE_DEFINITIONS: Readonly<Record<AppLocale, LocaleDefinition>> = {
  en: { nativeName: "English", englishName: "English", dir: "ltr", intlLocale: "en-US", numberingSystem: "latn", calendar: "gregory", openGraphLocale: "en_US" },
  fa: { nativeName: "فارسی", englishName: "Persian", dir: "rtl", intlLocale: "fa-IR", numberingSystem: "arabext", calendar: "gregory", openGraphLocale: "fa_IR" },
  de: { nativeName: "Deutsch", englishName: "German", dir: "ltr", intlLocale: "de-DE", numberingSystem: "latn", calendar: "gregory", openGraphLocale: "de_DE" },
  tr: { nativeName: "Türkçe", englishName: "Turkish", dir: "ltr", intlLocale: "tr-TR", numberingSystem: "latn", calendar: "gregory", openGraphLocale: "tr_TR" },
};

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Maps a language tag such as `fa-IR`, `DE` or `tr_TR` to a supported locale. Anything else,
 * including path-like or oversized input, returns `null` so callers can fall back explicitly.
 */
export function toSupportedLocale(value: unknown): AppLocale | null {
  if (typeof value !== "string" || value.length > 35) return null;
  const language = value.trim().toLowerCase().split(/[-_]/, 1)[0];
  return isAppLocale(language) ? language : null;
}

export function localeDirection(locale: AppLocale): TextDirection {
  return LOCALE_DEFINITIONS[locale].dir;
}

/** Intl tag with the locale's numbering system and calendar, e.g. `fa-IR-u-ca-gregory-nu-arabext`. */
export function intlTag(locale: AppLocale, { latinDigits = false }: { latinDigits?: boolean } = {}) {
  const { intlLocale, calendar, numberingSystem } = LOCALE_DEFINITIONS[locale];
  return `${intlLocale}-u-ca-${calendar}-nu-${latinDigits ? "latn" : numberingSystem}`;
}
