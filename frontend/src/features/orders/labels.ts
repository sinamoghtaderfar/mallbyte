import { useTranslations } from "next-intl";

import { humanize, statusKey } from "@/components/ui/badge";

/**
 * Translated labels for canonical order values: `orders.status.*` for the order lifecycle and
 * `orders.paymentStatus.*` for the order's payment state. API values stay canonical in logic;
 * unknown values are humanized so new states remain visible.
 */
export function useOrderStatusLabels() {
  const t = useTranslations("orders");
  return {
    status(value: string) {
      const key = `status.${statusKey(value)}` as "status.paid";
      return t.has(key) ? t(key) : humanize(value);
    },
    paymentStatus(value: string) {
      const key = `paymentStatus.${statusKey(value)}` as "paymentStatus.paid";
      return t.has(key) ? t(key) : humanize(value);
    },
  };
}
