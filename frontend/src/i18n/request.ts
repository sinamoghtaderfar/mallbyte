import { hasLocale, IntlErrorCode } from "next-intl";
import { getRequestConfig } from "next-intl/server";

import { loadMessages } from "./messages";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  return {
    locale,
    messages: await loadMessages(locale),
    onError(error) {
      // Missing keys are caught by the completeness test; report everything else.
      if (error.code === IntlErrorCode.MISSING_MESSAGE && process.env.NODE_ENV === "production") return;
      console.error(error);
    },
  };
});
