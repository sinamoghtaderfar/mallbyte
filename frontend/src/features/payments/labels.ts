import { useTranslations } from "next-intl";

import { humanize, statusKey } from "@/components/ui/badge";

/**
 * Translated labels for canonical payment statuses (`payments.status.*`) and providers
 * (`payments.providers.*`). Unknown statuses are humanized; unknown providers keep their API code.
 */
export function usePaymentLabels() {
  const t = useTranslations("payments");
  return {
    status(value: string) {
      const key = `status.${statusKey(value)}` as "status.pending";
      return t.has(key) ? t(key) : humanize(value);
    },
    provider(value: string) {
      const key = `providers.${value}` as "providers.mock";
      return t.has(key) ? t(key) : value;
    },
  };
}
