import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";

import {
  createShipment,
  getOrderShipments,
  getShipments,
  type ShipmentListItem,
} from "../api";

vi.mock("@/lib/api/client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const mockedGet = vi.mocked(apiClient.get);
const mockedPost = vi.mocked(apiClient.post);

function makeShipment(id: number, sellerId: number): ShipmentListItem {
  return {
    id,
    shipment_number: `SHP-${id}`,
    order: 9,
    order_number: "ORDER-9",
    user: 1,
    user_email: "buyer@example.com",
    seller: sellerId,
    seller_name: `Seller ${sellerId}`,
    seller_fulfillment: sellerId + 100,
    seller_status: "paid",
    carrier: "post",
    carrier_display: "Post",
    status: "pending",
    status_display: "Pending",
    tracking_number: "",
    shipping_cost: "0",
    created_at: `2026-09-25T12:00:0${id}Z`,
    shipped_at: null,
    delivered_at: null,
  };
}

describe("Multi-seller shipment API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("requests one shipment page with server filtering", async () => {
    const data = {count: 45, next: "/next/", previous: "/prev/", results: []};
    mockedGet.mockResolvedValueOnce({ data });
    expect(await getShipments({page: 2, status: "pending"})).toEqual(data);
    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(mockedGet).toHaveBeenCalledWith(API_ENDPOINTS.shipping.shipments,
      {params: {page: 2, page_size: 20, status: "pending"}, signal: undefined});
  });

  it("requests seller tracking in one order-scoped page", async () => {
    const data = {count: 2, next: null, previous: null, results: [makeShipment(2, 1), makeShipment(1, 2)]};
    mockedGet.mockResolvedValueOnce({ data });
    const signal = new AbortController().signal;
    expect(await getOrderShipments({order: 9, page: 1}, signal)).toEqual(data);
    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(mockedGet).toHaveBeenCalledWith(API_ENDPOINTS.shipping.shipments,
      {params: {page: 1, page_size: 20, order: 9, tracking: 1}, signal});
  });

  it("sends the selected seller when creating a shipment", async () => {
    mockedPost.mockResolvedValue({
      data: {
        id: 10,
        seller: 12,
      },
    });

    await createShipment({
      order: 9,
      seller: 12,
      carrier: "dhl",
    });

    expect(mockedPost).toHaveBeenCalledWith(API_ENDPOINTS.shipping.shipments, {
      order: 9,
      seller: 12,
      carrier: "dhl",
    });
  });

  it("supports legacy orders without a seller selection", async () => {
    mockedPost.mockResolvedValue({
      data: {
        id: 11,
        seller: null,
      },
    });

    await createShipment({
      order: 15,
      carrier: "post",
    });

    expect(mockedPost).toHaveBeenCalledWith(API_ENDPOINTS.shipping.shipments, {
      order: 15,
      carrier: "post",
    });
  });
});
