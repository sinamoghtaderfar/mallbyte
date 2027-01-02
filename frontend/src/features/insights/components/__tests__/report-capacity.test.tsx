import { StrictMode } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import AxiosMockAdapter from "axios-mock-adapter";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ControlCenter } from "@/features/admin/components/control-center";
import { useAuthStore } from "@/features/auth/auth-store";
import { apiClient } from "@/lib/api/client";
import { clearSession } from "@/lib/auth/session-storage";
import { INSIGHT_ENDPOINTS } from "../../api";
import { SellerAnalytics } from "../seller-analytics";

const BUSY = "The server is still working on other reports. Please try again in a few seconds.";
const { sellerDashboard, sellerTimeSeries, sellerProducts, adminDashboard } = INSIGHT_ENDPOINTS;
const report = {
  scope: { type: "seller", seller_id: 101 },
  accounting_notes: {
    partial_refunds_supported: true, seller_ownership_source: "historical_line_snapshots",
    financial_coverage: "allocated", refund_evidence: "validated",
  },
};
const dashboard = {
  ...report, catalog: { active_products: 1 },
  currencies: [{ currency: "IRR", gross_merchandise_value: "731.00", units_sold: 1, net_merchandise_value: "731.00", refunded_merchandise_value: "0.00" }],
};
/** The adapter's own errors belong to another copy of axios, which the page does not know. */
const refusal = (config: InternalAxiosRequestConfig) => Promise.reject(new AxiosError("Request failed", "ERR_BAD_RESPONSE", config, null, {
  status: 503, statusText: "", headers: { "retry-after": "5" }, config, data: { code: "report_busy", detail: BUSY },
} as AxiosResponse));
let api: AxiosMockAdapter;
const urls = () => api.history.get.map((request) => request.url);

function signIn(roles: { is_seller?: boolean; is_superuser?: boolean }) {
  useAuthStore.getState().setUser({
    id: 101, full_name: "Report reader", email: "reader@example.invalid", phone: null, email_verified: true, is_seller: false, ...roles,
  });
}

beforeEach(() => {
  api = new AxiosMockAdapter(apiClient);
  api.onGet(sellerTimeSeries).reply(200, { ...report, series: [] });
  api.onGet(sellerProducts).reply(200, {
    ...report, products_by_currency: [{ currency: "IRR", products: [{ product_id: 1, name: "Synthetic sale", sku: "SCREEN", units_sold: 1, gross_merchandise_value: "731.00" }] }],
  });
});

afterEach(() => {
  vi.useRealTimers();
  api.restore();
  clearSession();
  act(() => useAuthStore.getState().clearAuth());
});

it("explains a refused report and repeats it only when the seller asks", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  signIn({ is_seller: true });
  api.onGet(sellerDashboard).replyOnce(refusal as never).onGet(sellerDashboard).reply(200, dashboard);
  render(<SellerAnalytics />);
  expect(await screen.findByText(BUSY)).toBeInTheDocument();
  await act(() => vi.advanceTimersByTimeAsync(120_000));
  // The rest of a report that cannot be shown would only take the capacity of others.
  expect(urls()).toEqual([sellerDashboard]);
  await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Synthetic sale")).toBeInTheDocument();
  expect(screen.queryByText(BUSY)).not.toBeInTheDocument();
  expect(urls().slice(1)).toEqual([sellerDashboard, sellerTimeSeries, sellerProducts]);
});

it("sends no further report for a page that has been left", async () => {
  signIn({ is_seller: true });
  let answer = () => {};
  api.onGet(sellerDashboard).reply(() => new Promise((resolve) => { answer = () => resolve([200, dashboard]); }));
  // Strict mode mounts twice in development. The first visit must not take the turn of the second.
  const { unmount } = render(<StrictMode><SellerAnalytics /></StrictMode>);
  await waitFor(() => expect(urls()).toEqual([sellerDashboard]));
  unmount();
  answer();
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(urls()).toEqual([sellerDashboard]);
});

it("reads one report for the number on the control center", async () => {
  signIn({ is_superuser: true });
  api.onGet(adminDashboard).reply(200, { orders: { total_orders: 4711 } });
  api.onGet().reply(200, { count: 0, results: [] });
  render(<ControlCenter />);
  expect(await screen.findByText("4,711")).toBeInTheDocument();
  expect(urls().filter((url) => url?.startsWith("/api/analytics/"))).toEqual([adminDashboard]);
});
