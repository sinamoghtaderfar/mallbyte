import type { LOCALES } from "./locales";
import type { Namespace } from "./namespaces";

type EnglishMessages = {
  [N in Namespace]: (typeof import("../../messages/en/index"))["default"][N];
};

declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof LOCALES)[number];
    Messages: EnglishMessages;
  }
}
