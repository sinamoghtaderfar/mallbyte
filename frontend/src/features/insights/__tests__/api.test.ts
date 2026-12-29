import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/lib/api/client";
import {
  findAuditRunByKey, getAdminInsights, getAuditHistory, getAuditRunDetail, getSellerInsights,
  INSIGHT_ENDPOINTS, startManualAudit,
} from "../api";

vi.mock("@/lib/api/client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn() },
}));

const get = vi.mocked(apiClient.get);
const post = vi.mocked(apiClient.post);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("insights API contracts", () => {
  it("uses the same period for platform dashboard and cashflow series", async () => {
    get.mockResolvedValue({ data: {} } as never);
    await getAdminInsights("month");
    expect(get).toHaveBeenCalledWith(INSIGHT_ENDPOINTS.adminDashboard, { params: { period: "month" } });
    expect(get).toHaveBeenCalledWith(INSIGHT_ENDPOINTS.adminTimeSeries, { params: { period: "month" } });
  });

  it.each([
    ["seller", () => getSellerInsights("month"), [INSIGHT_ENDPOINTS.sellerDashboard, INSIGHT_ENDPOINTS.sellerTimeSeries, INSIGHT_ENDPOINTS.sellerProducts]],
    ["platform", () => getAdminInsights("month"), [INSIGHT_ENDPOINTS.adminDashboard, INSIGHT_ENDPOINTS.adminTimeSeries]],
  ])("sends the %s reports one at a time and none after a refusal", async (_page, load, urls) => {
    let running = 0;
    get.mockImplementation(async () => {
      running += 1;
      expect(running).toBe(1);
      await new Promise((resolve) => setTimeout(resolve, 1));
      running -= 1;
      return { data: {} } as never;
    });
    await load();
    expect(get.mock.calls.map(([url]) => url)).toEqual(urls);
    get.mockReset();
    get.mockResolvedValueOnce({ data: {} } as never).mockRejectedValueOnce(new Error("busy"));
    await expect(load()).rejects.toThrow("busy");
    expect(get.mock.calls.map(([url]) => url)).toEqual(urls.slice(0, 2));
  });

  it("requests seller-only insights without accepting a seller ID", async () => {
    get.mockResolvedValue({ data: {} } as never);
    await getSellerInsights("week");
    expect(get).toHaveBeenCalledWith(INSIGHT_ENDPOINTS.sellerDashboard, { params: { period: "week" } });
    expect(get).toHaveBeenCalledWith(INSIGHT_ENDPOINTS.sellerTimeSeries, { params: { period: "week" } });
    expect(get).toHaveBeenCalledWith(INSIGHT_ENDPOINTS.sellerProducts, { params: { period: "week", limit: 5 } });
  });

  it("uses bounded pagination for audit history", async () => {
    get.mockResolvedValue({ data: { count: 0, results: [] } } as never);
    await getAuditHistory(2, 10);
    expect(get).toHaveBeenCalledWith(INSIGHT_ENDPOINTS.auditRuns, { params: { page: 2, page_size: 10 } });
    expect(get).toHaveBeenCalledWith(INSIGHT_ENDPOINTS.auditAlerts, { params: { page: 1, page_size: 10 } });
  });

  it("opens an exact audit detail URL", async () => {
    get.mockResolvedValue({ data: { id: 42 } } as never);
    await getAuditRunDetail(42);
    expect(get).toHaveBeenCalledWith("/api/settlements/admin/monitoring/runs/42/");
  });

  it("polls the saved audit run by its exact key", async () => {
    get.mockResolvedValue({ data: { results: [{ id: 77, status: "clean", run_key: "manual:abc" }] } } as never);
    const run = await findAuditRunByKey("manual:abc");
    expect(run?.id).toBe(77);
    expect(get).toHaveBeenCalledWith(INSIGHT_ENDPOINTS.auditRuns, {
      params: { run_key: "manual:abc", page: 1, page_size: 1 },
    });
  });

  it("never mistakes a different run for the queued audit when server ignores filter", async () => {
    get.mockResolvedValue({ data: { results: [{ id: 5, run_key: "manual:other", status: "clean" }] } } as never);
    expect(await findAuditRunByKey("manual:mine")).toBeNull();
  });

  it("supports independent audit-alert pages", async () => {
    get.mockResolvedValue({ data: { count: 0, results: [] } } as never);
    await getAuditHistory(3, 10, 2);
    expect(get).toHaveBeenCalledWith(INSIGHT_ENDPOINTS.auditAlerts, {
      params: { page: 2, page_size: 10 },
    });
  });

  it("runs audits through the permission-protected backend endpoint", async () => {
    post.mockResolvedValue({ data: { queued: true, run_key: "manual:key", task_id: "task-1", status: "queued" } } as never);
    const response = await startManualAudit();
    expect(response.status).toBe("queued");
    expect(post).toHaveBeenCalledWith(INSIGHT_ENDPOINTS.auditRunNow, { sample_limit: 20 });
  });
});
