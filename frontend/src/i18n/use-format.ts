import { useLocale } from "next-intl";
import { useMemo } from "react";

import { createFormatters } from "./format";

/**
 * Memoized locale formatters (numbers, amounts, dates, sizes, durations). Works in client
 * components and synchronous server components, because `useLocale` and `useMemo` are
 * available in both environments.
 */
export function useFormat() {
  const locale = useLocale();
  return useMemo(() => createFormatters(locale), [locale]);
}
