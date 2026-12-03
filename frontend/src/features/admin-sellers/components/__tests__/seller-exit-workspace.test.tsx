import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api/client";
import { SellerExitWorkspace } from "../seller-exit-workspace";

vi.mock("@/lib/api/client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn() },
}));
const get = vi.mocked(apiClient.get);

beforeEach(() => vi.resetAllMocks());

it("shows loading, handles a failed list and retries the current filter", async () => {
  get
    .mockRejectedValueOnce(new Error("Service unavailable"))
    .mockResolvedValueOnce({ data: { count: 0, results: [], next: null } });
  render(<SellerExitWorkspace />);
  expect(screen.getByText("Loading cases…")).toBeInTheDocument();
  await screen.findByRole("alert");
  await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
  await screen.findByText("No matching cases.");
  expect(get).toHaveBeenCalledTimes(2);
  expect(screen.queryByText("Initiate offboarding")).not.toBeInTheDocument();
});

it("uses the personal history endpoint and offers readmission only in a completed case", async () => {
  const row = {
    id: 2,
    seller_id: 3,
    store_name: "Print studio",
    type: "administrative",
    stage: "completed",
    created_at: "2026-01-02",
    updated_at: "2026-02-02",
    open_fulfillments: 0,
  };
  get.mockImplementation(async (url) => ({
    data: url.endsWith("/status/")
      ? { id: 3, status: "offboarded", store_slug: "print" }
      : url.endsWith("/2/")
        ? {
            ...row,
            operational: {},
            finance_current: true,
            events: [],
            unsupported: [],
            actions: [],
            can_reapply: true,
          }
        : { results: [row], count: 1, next: null },
  }));
  render(<SellerExitWorkspace personal />);
  await userEvent.click(
    await screen.findByRole("button", { name: /Print studio/ }),
  );
  await screen.findByRole("button", { name: "Request new seller review" });
  expect(screen.queryByText("Restrict sales")).not.toBeInTheDocument();
  expect(screen.queryByText("Internal notes")).not.toBeInTheDocument();
  expect(
    get.mock.calls.every(([url]) => url.startsWith("/api/auth/seller/")),
  ).toBe(true);
});
