import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import {
  createStockMovement,
  getStockMovements,
  getStocks,
  type StockListItem,
  type StockMovementDetail,
  type StockMovementListItem,
} from "../api";

vi.mock("@/lib/api/client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const mockedGet = vi.mocked(apiClient.get);
const mockedPost = vi.mocked(apiClient.post);

function makeStock(overrides: Partial<StockListItem> = {}): StockListItem {
  return {
    id: 1,
    product: 10,
    product_name: "Mechanical Keyboard",
    product_sku: "MB-KEYBOARD-001",
    warehouse: 1,
    warehouse_name: "Main Warehouse",
    warehouse_code: "MAIN",
    quantity: 18,
    reserved_quantity: 0,
    available_quantity: 18,
    low_stock_threshold: 5,
    is_low_stock: false,
    last_updated: "2026-09-20T19:00:00Z",
    ...overrides,
  };
}

function makeMovement(
  overrides: Partial<StockMovementListItem> = {},
): StockMovementListItem {
  return {
    id: 1,
    product: 10,
    product_name: "Mechanical Keyboard",
    product_sku: "MB-KEYBOARD-001",
    warehouse: 1,
    warehouse_name: "Main Warehouse",
    warehouse_code: "MAIN",
    movement_type: "purchase",
    movement_type_display: "Purchase Order",
    quantity: 5,
    before_quantity: 18,
    after_quantity: 23,
    reference_id: "PO-2026-001",
    reason: "Supplier delivery",
    notes: "Test stock adjustment",
    created_by_name: "Inventory Admin",
    created_at: "2026-09-20T19:00:00Z",
    ...overrides,
  };
}

describe("inventory api", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches one requested stock page without following next", async () => {
    const data = {count: 82, next: "/next/", previous: "/prev/", results: [makeStock()]};
    mockedGet.mockResolvedValueOnce({ data });
    const signal = new AbortController().signal;
    expect(await getStocks({ page: 3, search: "Keyboard", warehouse: 1 }, signal)).toEqual(data);
    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(mockedGet).toHaveBeenCalledWith(API_ENDPOINTS.inventory.stocks,
      { params: { page: 3, page_size: 20, search: "Keyboard", warehouse: 1 }, signal });
  });

  it("loads stock movement history", async () => {
    const movement = makeMovement();

    mockedGet.mockResolvedValue({
      data: {
        count: 1,
        next: null,
        previous: null,
        results: [movement],
      },
    });

    await expect(getStockMovements()).resolves.toMatchObject({results: [movement], count: 1});

    expect(mockedGet).toHaveBeenCalledWith(
      API_ENDPOINTS.inventory.stockMovements, {params: {page: 1, page_size: 20}, signal: undefined},
    );
  });

  it("creates a stock movement", async () => {
    const movement: StockMovementDetail = {
      ...makeMovement(),
      created_by: 1,
    };

    mockedPost.mockResolvedValue({
      data: movement,
    });

    const payload = {
      product: 10,
      warehouse: 1,
      movement_type: "purchase" as const,
      quantity: 5,
      reference_id: "PO-2026-001",
      reason: "Supplier delivery",
      notes: "Test stock adjustment",
    };

    await expect(createStockMovement(payload)).resolves.toEqual(movement);

    expect(mockedPost).toHaveBeenCalledWith(
      API_ENDPOINTS.inventory.stockMovements,
      payload,
    );
  });
});
