import { useTranslations } from "next-intl";

import { humanize } from "@/components/ui/badge";

/** Label for a canonical seller status; unknown values are humanized instead of hidden. */
export function useSellerStatusLabel() {
  const t = useTranslations("sellerOnboarding.sellerStatus");
  return (status: string) => (t.has(status as "pending") ? t(status as "pending") : humanize(status));
}
