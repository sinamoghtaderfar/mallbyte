import { useTranslations } from "next-intl";

import { humanize } from "@/components/ui/badge";
import { EMPTY_VALUE } from "@/i18n/format";
import { useFormat } from "@/i18n/use-format";

type LabelGroup = "status" | "itemStatus" | "reason" | "condition" | "resolution" | "refundMethod";
type Value = string | null | undefined;

/**
 * Labels for canonical return API values (statuses, reasons, conditions, resolutions, refund
 * methods). Unknown values are humanized instead of hidden; logic must keep using the raw values.
 */
export function useReturnLabels() {
  const t = useTranslations("returns");
  const format = useFormat();

  function lookup(group: LabelGroup, value: string) {
    const key = `${group}.${value}` as "status.draft";
    return t.has(key) ? t(key) : null;
  }

  function label(group: LabelGroup, value: Value) {
    if (!value) return EMPTY_VALUE;
    return lookup(group, value) ?? humanize(value);
  }

  return {
    status: (value: Value) => label("status", value),
    itemStatus: (value: Value) => (value ? lookup("itemStatus", value) ?? label("status", value) : EMPTY_VALUE),
    reason: (value: Value) => label("reason", value),
    condition: (value: Value) => label("condition", value),
    resolution: (value: Value) => label("resolution", value),
    refundMethod: (value: Value) => label("refundMethod", value),
    /** Existing IRR amount with its unit; the value is never converted. */
    amount(value: unknown) {
      const amount = format.amount(value);
      return amount === EMPTY_VALUE ? amount : t("amount", { amount });
    },
  };
}
