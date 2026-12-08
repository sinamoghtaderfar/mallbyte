import type { AdminSellerStatus } from "./api";

/** Canonical seller statuses with a label in `adminSellers.status`; the API values stay unchanged. */
export const SELLER_STATUSES = ["pending", "approved", "rejected", "suspended", "offboarded"] as const satisfies readonly AdminSellerStatus[];

export function isSellerStatus(value: string): value is AdminSellerStatus {
  return (SELLER_STATUSES as readonly string[]).includes(value);
}
