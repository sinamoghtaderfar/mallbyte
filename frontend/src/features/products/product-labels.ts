import { useTranslations } from "next-intl";

import type { ProductListItem } from "./types";

/** Canonical label codes of the catalog API (`Product.LabelChoices`). */
export const PRODUCT_LABELS = ["new", "bestseller", "discounted", "limited", "preorder"] as const;
type ProductLabel = (typeof PRODUCT_LABELS)[number];

/**
 * Display text for canonical product label codes. The API's `label_display` is English-only, so
 * it is used only for codes this interface does not know yet.
 */
export function useProductLabels() {
  const t = useTranslations("products.labels");
  const label = (code: string, fallback?: string | null) => (t.has(code as ProductLabel) ? t(code as ProductLabel) : fallback || code);
  const labelsOf = ({ labels, label_display }: Pick<ProductListItem, "labels" | "label_display">) => {
    const codes = labels.length ? labels : label_display;
    return codes.map((code, index) => ({ code, text: label(code, label_display[index]) }));
  };
  return { label, labelsOf };
}
