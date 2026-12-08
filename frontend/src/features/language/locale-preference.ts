import { useAuthStore } from "@/features/auth/auth-store";
import { isAppLocale, type AppLocale } from "@/i18n/locales";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from "@/i18n/routing";
import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";

/*
 * Language resolution order (documented in docs/i18n/README.md):
 *   1. the locale in the URL,
 *   2. the explicit choice stored on this device (NEXT_LOCALE cookie, written only here),
 *   3. the language saved on the account, adopted at sign-in when the device has no choice,
 *   4. the browser's Accept-Language list,
 *   5. English.
 * The cookie holds nothing but a validated locale code.
 */

/** Explicit language choice stored on this device, or `null`. Invalid values are ignored. */
export function storedLocaleChoice(): AppLocale | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== LOCALE_COOKIE) continue;
    const value = part.slice(separator + 1).trim();
    return isAppLocale(value) ? value : null;
  }
  return null;
}

export function writeLocaleCookie(locale: AppLocale) {
  if (!isAppLocale(locale)) return;
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax${secure}`;
}

/**
 * Records an explicit choice from the language selector on this device and, for a signed-in
 * user, on the account. The account update is best effort: a failure never blocks switching.
 */
export function rememberLocaleChoice(locale: AppLocale) {
  writeLocaleCookie(locale);
  const { isAuthenticated, user } = useAuthStore.getState();
  if (!isAuthenticated || !user || user.preferred_language === locale) return;
  void apiClient
    .patch(API_ENDPOINTS.auth.profile, { preferred_language: locale })
    .then(() => {
      const state = useAuthStore.getState();
      if (state.user?.id === user.id) state.setUser({ ...state.user, preferred_language: locale });
    })
    .catch(() => {
      // The device choice still applies; the account keeps its previous preference.
    });
}

/**
 * At sign-in, the account's saved language is adopted only when this device has no explicit
 * choice. Returns the locale to continue in, or `null` to stay in the current one.
 */
export function adoptAccountLocale(user: { preferred_language?: string | null }, current: string): AppLocale | null {
  if (storedLocaleChoice()) return null;
  const preferred = user.preferred_language;
  if (!preferred || !isAppLocale(preferred) || preferred === current) return null;
  writeLocaleCookie(preferred);
  return preferred;
}

let postSignInLocale: AppLocale | null = null;

/**
 * Applies the account language for the redirect that follows a successful sign-in and
 * remembers it for every component that performs that redirect (the sign-in form and
 * `GuestOnlyRoute`). Returns the locale to navigate in, or `null` for the current one.
 */
export function prepareSignInLocale(user: { preferred_language?: string | null }, current: string) {
  postSignInLocale = adoptAccountLocale(user, current);
  return postSignInLocale;
}

/** Locale adopted by the most recent sign-in, if any. */
export function signInLocale() {
  return postSignInLocale;
}
