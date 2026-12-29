import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api/client";
import { getApiErrorMessage } from "@/lib/api/errors";
import {
  downloadFinancialCsv,
  fetchAdminBalances,
  fetchPayoutEligibility,
  fetchReconciliation,
  fetchSellerStatement,
  SETTLEMENT_ENDPOINTS,
} from "../api";

vi.mock("@/lib/api/client", () => ({
  apiClient: { get: vi.fn() },
}));

const get = vi.mocked(apiClient.get);

describe("settlements API contract", () => {
  beforeEach(() => {
    get.mockReset();
    get.mockResolvedValue({ data: {} });
  });

  it("gets the authenticated seller statement without a supplied seller ID", async () => {
    await fetchSellerStatement();
    expect(get).toHaveBeenCalledWith(SETTLEMENT_ENDPOINTS.sellerStatement);
  });

  it("gets payout eligibility for an explicit currency", async () => {
    await fetchPayoutEligibility("IRR");
    expect(get).toHaveBeenCalledWith(SETTLEMENT_ENDPOINTS.payoutEligibility, {
      params: { currency: "IRR" },
    });
  });

  it("requests reconciliation samples within the supported API", async () => {
    await fetchReconciliation(20);
    expect(get).toHaveBeenCalledWith(SETTLEMENT_ENDPOINTS.reconciliation, {
      params: { sample_limit: 20 },
    });
  });

  it("passes admin balance filters and pagination to the backend", async () => {
    await fetchAdminBalances({ seller_id: 5, currency: "IRR", page: 2, page_size: 20 });
    expect(get).toHaveBeenCalledWith(SETTLEMENT_ENDPOINTS.balances, {
      params: { seller_id: 5, currency: "IRR", page: 2, page_size: 20 },
    });
  });

  it("asks for one report at a time, but loads the balance list beside it", async () => {
    let answer = () => {};
    get.mockImplementationOnce(() => new Promise((resolve) => { answer = () => resolve({ data: {} }); }));
    const reports = Promise.all([fetchReconciliation(20), fetchSellerStatement(), fetchPayoutEligibility("IRR")]);
    const urls = () => get.mock.calls.map(([url]) => url);
    await vi.waitFor(() => expect(get).toHaveBeenCalled());
    await fetchAdminBalances({ page: 1 });
    expect(urls()).toEqual([SETTLEMENT_ENDPOINTS.reconciliation, SETTLEMENT_ENDPOINTS.balances]);
    answer();
    await reports;
    expect(urls().slice(2)).toEqual([SETTLEMENT_ENDPOINTS.sellerStatement, SETTLEMENT_ENDPOINTS.payoutEligibility]);
  });

  it.each(["seller", "reconciliation", "balances"] as const)("shows the reason for a refused %s download", async (kind) => {
    const config = { headers: new AxiosHeaders() };
    const refusal = (body: string) => new AxiosError("Request failed", "ERR_BAD_RESPONSE", config, null, {
      status: 503, statusText: "", headers: {}, config, data: new Blob([body]),
    } as AxiosResponse);
    get.mockRejectedValueOnce(refusal(JSON.stringify({ code: "report_busy", detail: "Please try again in a few seconds." })));
    expect(getApiErrorMessage(await downloadFinancialCsv(kind).catch((error) => error))).toBe("Please try again in a few seconds.");
    // A proxy answers with a page of its own.
    get.mockRejectedValueOnce(refusal("<html>upstream failed</html>"));
    expect(getApiErrorMessage(await downloadFinancialCsv(kind).catch((error) => error))).not.toContain("html");
    expect(get).toHaveBeenCalledTimes(2);
  });
});
