import { DEFAULT_LOCALE, isAppLocale, type AppLocale } from "@/i18n/locales";

export type TransportErrorKey = "timeout" | "network" | "server" | "unknown";

type ApiLocalization = {
  locale: AppLocale;
  transport: (key: TransportErrorKey) => string;
  field: (name: string) => string | null;
};

/*
 * English copies of `errors.transport.*`. They are used only before the client provider has
 * registered the active locale (for example in server-side code paths and unit tests).
 */
const ENGLISH_TRANSPORT: Record<TransportErrorKey, string> = {
  timeout: "The request timed out. Please try again.",
  network: "Could not connect to the server. Please check that the backend is running.",
  server: "Something went wrong while processing the request.",
  unknown: "Something went wrong.",
};

let active: ApiLocalization | null = null;

/**
 * Called by `ApiLocaleBridge` inside the locale provider, so plain modules such as the axios
 * client and `getApiErrorMessage` follow the page language without React context.
 */
export function registerApiLocalization(localization: ApiLocalization | null) {
  active = localization;
}

/** Language sent to the API as `Accept-Language`: the route locale, never the browser list. */
export function apiLocale(): AppLocale {
  if (active) return active.locale;
  if (typeof document !== "undefined") {
    const lang = document.documentElement.lang;
    if (isAppLocale(lang)) return lang;
  }
  return DEFAULT_LOCALE;
}

export function transportErrorMessage(key: TransportErrorKey) {
  return active?.transport(key) ?? ENGLISH_TRANSPORT[key];
}

/** Localized label for an API field name, or `null` when the field has no translation. */
export function apiFieldLabel(name: string) {
  return active?.field(name) ?? null;
}
