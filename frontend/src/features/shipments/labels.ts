import { useTranslations } from "next-intl";

import { humanize, statusKey } from "@/components/ui/badge";

/**
 * Translated labels for canonical shipment statuses (`shipping.status.*`) and carriers
 * (`shipping.carriers.*`). Unknown statuses are humanized; unknown carriers keep their API code.
 */
export function useShipmentLabels() {
  const t = useTranslations("shipping");
  return {
    status(value: string) {
      const key = `status.${statusKey(value)}` as "status.pending";
      return t.has(key) ? t(key) : humanize(value);
    },
    carrier(value: string) {
      const key = `carriers.${value}` as "carriers.post";
      return t.has(key) ? t(key) : value;
    },
  };
}
