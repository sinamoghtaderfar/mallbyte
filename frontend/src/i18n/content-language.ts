import { isAppLocale, localeDirection, type AppLocale } from "./locales";

/**
 * Language fields of API records with translatable text (products, categories, brands, stores,
 * CMS content). `content_language` is the language of the text in this response: the requested
 * language when a published translation exists, otherwise the original language (null when the
 * original language of a legacy record is unknown).
 */
export type LocalizedContent = {
  original_language?: string | null;
  content_language?: string | null;
};

/**
 * `lang` and `dir` for an element showing API text, when that text is in another language than
 * the page (for example a Persian product name on /de). Screen readers then use the right voice
 * and right-to-left text keeps its order. Returns `{}` when the languages match or are unknown.
 */
export function contentLanguageProps(
  contentLanguage: string | null | undefined,
  pageLocale: AppLocale,
): { lang?: AppLocale; dir?: "ltr" | "rtl" } {
  if (!contentLanguage || !isAppLocale(contentLanguage) || contentLanguage === pageLocale) return {};
  return { lang: contentLanguage, dir: localeDirection(contentLanguage) };
}
