import { DEFAULT_LOCALE, type AppLocale } from "./locales";
import { BUNDLE_NAMESPACES, NAMESPACES, type MessageBundle, type Namespace } from "./namespaces";

export type MessageTree = { [key: string]: string | MessageTree };
export type LocaleMessages = Record<Namespace, MessageTree>;

/**
 * Overlays a locale's messages on the English messages so a key missing in production still
 * renders readable English instead of an internal key. CI fails on any missing key
 * (`messages.test.ts`), so this is a safety net, never a substitute for a translation.
 */
export function withFallback(primary: MessageTree | undefined, fallback: MessageTree): MessageTree {
  const merged: MessageTree = {};
  for (const [key, fallbackValue] of Object.entries(fallback)) {
    const value = primary?.[key];
    if (typeof fallbackValue === "string") merged[key] = typeof value === "string" && value ? value : fallbackValue;
    else merged[key] = withFallback(typeof value === "object" ? value : undefined, fallbackValue);
  }
  return merged;
}

async function loadNamespace(locale: AppLocale, namespace: Namespace): Promise<MessageTree> {
  return (await import(`../../messages/${locale}/${namespace}.json`)).default as MessageTree;
}

const cache = new Map<AppLocale, Promise<LocaleMessages>>();

/** Loads only the requested locale (plus English fallback) on the server. Results are immutable and cached per process. */
export function loadMessages(locale: AppLocale): Promise<LocaleMessages> {
  let pending = cache.get(locale);
  if (!pending) {
    pending = Promise.all(NAMESPACES.map(async (namespace) => {
      const english = await loadNamespace(DEFAULT_LOCALE, namespace);
      const messages = locale === DEFAULT_LOCALE ? english : withFallback(await loadNamespace(locale, namespace), english);
      return [namespace, messages] as const;
    })).then((entries) => Object.fromEntries(entries) as LocaleMessages);
    pending.catch(() => cache.delete(locale));
    cache.set(locale, pending);
  }
  return pending;
}

/** Selects the namespaces a route bundle ships to client components. */
export function pickBundle(messages: LocaleMessages, bundle: MessageBundle): Partial<LocaleMessages> {
  return Object.fromEntries(BUNDLE_NAMESPACES[bundle].map((namespace) => [namespace, messages[namespace]]));
}
