import { useTranslations } from "next-intl";
import { useCallback } from "react";

import { humanize, statusKey } from "@/components/ui/badge";

/**
 * Label for a canonical order, fulfillment or payment status. Values missing from the shared
 * `common.status` list (such as `unpaid`) come from `sellerOrders.status`; unknown values are
 * humanized, never hidden. Logic keeps comparing the canonical API values.
 */
export function useOrderStatusLabel() {
  const own = useTranslations("sellerOrders.status");
  const common = useTranslations("common.status");
  return useCallback((status: string) => {
    const key = statusKey(status);
    if (own.has(key as "unpaid")) return own(key as "unpaid");
    if (common.has(key as "pending")) return common(key as "pending");
    return humanize(status);
  }, [own, common]);
}
