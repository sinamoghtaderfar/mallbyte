"use client";

import { useLocale, useTranslations } from "next-intl";

import { registerApiLocalization } from "@/lib/api/localization";

/**
 * Shares the active locale and the shared `errors` messages with non-React API code. It is
 * rendered before the page content, so the registration happens before any child effect can
 * send a request. Registration is idempotent; it only replaces module state with the values
 * of the current render.
 */
export function ApiLocaleBridge() {
  const locale = useLocale();
  const t = useTranslations("errors");
  registerApiLocalization({
    locale,
    transport: (key) => t(`transport.${key}`),
    field: (name) => {
      const key = `fields.${name}`;
      return t.has(key as "fields.email") ? t(key as "fields.email") : null;
    },
  });
  return null;
}
