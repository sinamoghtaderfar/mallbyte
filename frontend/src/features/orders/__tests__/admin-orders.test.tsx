import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import AdminOrdersPage from "@/app/[locale]/(admin)/admin/orders/page";
import { getOrders } from "../api";

vi.mock("../api", () => ({ getOrders: vi.fn() }));

function response(id: number, status = "paid") {
  return {
    count: 21, next: id === 1 ? "/next" : null, previous: id === 1 ? null : "/previous",
    results: [{ id, order_number: `MB-${id}`, status, status_display: status,
      payment_status: "paid", payment_status_display: "Paid", total_amount: "100",
      created_at: "2026-01-01T00:00:00Z", items_count: 1 }],
  };
}

it("pages on the server and ignores a late page after a new status selection", async () => {
  const user = userEvent.setup();
  let deliver!: (value: ReturnType<typeof response>) => void;
  vi.mocked(getOrders)
    .mockResolvedValueOnce(response(1))
    .mockImplementationOnce(() => new Promise(resolve => { deliver = resolve; }))
    .mockResolvedValueOnce({ ...response(3, "processing"), count: 1, previous: null });

  render(<AdminOrdersPage />);
  expect(await screen.findByText("MB-1")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(getOrders).toHaveBeenLastCalledWith(2, undefined));
  await user.selectOptions(screen.getByRole("combobox"), "processing");
  expect(await screen.findByText("MB-3")).toBeVisible();
  expect(getOrders).toHaveBeenLastCalledWith(1, "processing");
  await act(async () => deliver(response(2)));
  expect(screen.queryByText("MB-2")).not.toBeInTheDocument();
  expect(screen.getByText("MB-3")).toBeVisible();
  expect(screen.getByText("Showing 1–1 of 1")).toBeVisible();
});
