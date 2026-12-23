import { act, render, screen, waitFor } from "@testing-library/react";
import AxiosMockAdapter from "axios-mock-adapter";
import { expect, it, vi } from "vitest";

import { useAuthStore } from "@/features/auth/auth-store";
import { apiClient } from "@/lib/api/client";
import { clearSession, establishSession, getSessionGeneration, invalidateSession } from "@/lib/auth/session-storage";
import { SETTLEMENT_ENDPOINTS } from "../api";
import { SellerFinanceDashboard } from "../components/seller-finance-dashboard";

function signIn(id: number) {
  expect(establishSession(`synthetic-${id}`, getSessionGeneration())).toBe(true);
  useAuthStore.getState().setUser({
    id, full_name: `Seller ${id}`, email: `seller-${id}@example.invalid`,
    phone: null, is_seller: true, email_verified: true,
  });
}

it("rejects a late statement from A after invalidation and renders only B in the mounted dashboard", async () => {
  const mock = new AxiosMockAdapter(apiClient);
  const rejected = vi.fn();
  const observer = apiClient.interceptors.response.use(undefined, (error: unknown) => {
    rejected(error);
    return Promise.reject(error);
  });
  const statement = (notice: string) => ({ scope: "authenticated_seller", currencies: [], recent_entries: [], notice });
  let release!: () => void;
  const waiting = new Promise<void>((resolve) => { release = resolve; });
  mock.onGet(SETTLEMENT_ENDPOINTS.sellerStatement).replyOnce(async () => {
    await waiting;
    return [200, statement("Statement A")];
  }).onGet(SETTLEMENT_ENDPOINTS.sellerStatement).reply(200, statement("Statement B"));

  try {
    signIn(41);
    const view = render(<SellerFinanceDashboard />);
    await waitFor(() => expect(mock.history.get).toHaveLength(1));
    act(() => {
      invalidateSession("logout");
      useAuthStore.getState().clearAuth();
      signIn(42);
    });
    expect(await screen.findByText("Statement B")).toBeVisible();
    expect(mock.history.get.map((request) => request.headers?.Authorization)).toEqual([
      "Bearer synthetic-41", "Bearer synthetic-42",
    ]);
    release();
    await waitFor(() => expect(rejected).toHaveBeenCalledWith(expect.objectContaining({ code: "ERR_CANCELED" })));
    expect(screen.queryByText("Statement A")).toBeNull();
    expect(screen.getByText("Statement B")).toBeVisible();
    view.unmount();
  } finally {
    release();
    apiClient.interceptors.response.eject(observer);
    mock.restore();
    clearSession();
    act(() => useAuthStore.getState().clearAuth());
  }
});
