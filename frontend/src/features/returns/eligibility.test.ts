import { describe, expect, it } from "vitest";
import type { OrderDetail } from "@/features/orders/types";
import { calculateReturnableQuantities } from "./eligibility";

const order = {
  id: 12,
  payment_status: "paid",
  status: "processing",
  items: [
    { id: 10, seller_id: 1, quantity: 2 },
    { id: 11, seller_id: 3, quantity: 1 },
  ],
} as OrderDetail;
const summary = {has_seller_shipments: true, delivered_sellers: [1], claimed: {}};

describe("partial multi-seller return eligibility", () => {
  it("allows only the delivered seller's product", () => {
    expect(
      calculateReturnableQuantities(
        order,
        summary,
      ),
    ).toEqual({ 10: 2, 11: 0 });
  });
  it("subtracts previously claimed quantities, including pending claims", () => {
    expect(
      calculateReturnableQuantities(order, {...summary, claimed: {10: 1}}),
    ).toEqual({ 10: 1, 11: 0 });
  });
  it("uses the server total without subtracting excluded claims twice", () => {
    expect(
      calculateReturnableQuantities(order, summary),
    ).toEqual({ 10: 2, 11: 0 });
  });
  it("allows legacy delivered orders with no seller shipments", () => {
    expect(
      calculateReturnableQuantities({ ...order, status: "delivered" }, {...summary, has_seller_shipments: false, delivered_sellers: []}),
    ).toEqual({ 10: 2, 11: 1 });
  });
  it("does not infer delivery from payment alone", () => {
    expect(calculateReturnableQuantities(order, {...summary, has_seller_shipments: false, delivered_sellers: []})).toEqual({
      10: 0,
      11: 0,
    });
  });
});
