import { useTranslations } from "next-intl";
import { useCallback } from "react";

import type { Address } from "./types";

type AddressLineParts = Pick<Address, "province" | "city" | "street" | "alley" | "building_number" | "floor" | "unit">;

/**
 * Joins the structured parts of a saved address into one localized line, for example
 * "Main street, Building 10, Floor 2, Unit 4" (`shipping.addresses.line.*`). Empty parts are
 * skipped; province and city lead the line only with `withRegion`.
 */
export function useAddressFormatter() {
  const t = useTranslations("shipping.addresses.line");
  return useCallback((address: AddressLineParts, { withRegion = false }: { withRegion?: boolean } = {}) => [
    ...(withRegion ? [address.province, address.city] : []),
    address.street,
    address.alley,
    address.building_number ? t("building", { value: address.building_number }) : "",
    address.floor ? t("floor", { value: address.floor }) : "",
    address.unit ? t("unit", { value: address.unit }) : "",
  ].filter(Boolean).join(t("separator")), [t]);
}
