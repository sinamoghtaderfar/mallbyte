import { useTranslations } from "next-intl";
import { useCallback } from "react";

import { humanize } from "@/components/ui/badge";

// Amounts stay API decimal strings (see `useMoney` in insight-kit); no money arithmetic happens in JS floats.

/** Label for a backend reconciliation check code. Unknown codes are humanized, never hidden. */
export function useFindingLabel() {
  const t = useTranslations("finance.findings");
  return useCallback(
    (code: string) => (t.has(code as "negative_seller_balance") ? t(code as "negative_seller_balance") : humanize(code)),
    [t],
  );
}
