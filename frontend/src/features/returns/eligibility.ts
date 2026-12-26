import type { OrderDetail } from "@/features/orders/types";
import { type Availability, getReturnsPage } from "./api";

/** All claims and deliveries for this order, independent of the visible history page. */
export function calculateReturnableQuantities(order: OrderDetail, summary: Availability): Record<number, number> {
  const eligible: Record<number, number> = {};
  if (
    order.payment_status !== "paid" ||
    ["pending_payment", "cancelled", "refunded"].includes(order.status)
  ) {
    return eligible;
  }
  const deliveredSellerIds = new Set(summary.delivered_sellers);
  const legacyDelivered = order.status === "delivered" && !summary.has_seller_shipments;
  const { claimed } = summary;
  for (const item of order.items) {
    const delivered =
      legacyDelivered ||
      (typeof item.seller_id === "number" &&
        deliveredSellerIds.has(item.seller_id));
    const remaining = Math.max(0, item.quantity - (claimed[item.id] ?? 0));
    eligible[item.id] = delivered ? remaining : 0;
  }
  return eligible;
}

export async function getReturnAvailability(order: OrderDetail, signal?: AbortSignal): Promise<Record<number, number>> {
  const { availability } = await getReturnsPage(1, signal, order.id);
  if (!availability) throw new Error();
  return calculateReturnableQuantities(order, availability);
}
