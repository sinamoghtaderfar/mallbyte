import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthStore } from "@/features/auth/auth-store";
import { getCart } from "../../api";
import { useCartStore } from "../../cart-store";
import type { Cart } from "../../types";
import { CartLink } from "../cart-link";

const navigation = vi.hoisted(() => ({ pathname: "/orders" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname, useRouter: () => ({}) }));
vi.mock("../../api", () => ({ getCart: vi.fn() }));
const serverCart = (total_items: number) => vi.mocked(getCart).mockResolvedValue({ id: 1, items: [], total_items } as unknown as Cart);

beforeEach(() => {
  vi.resetAllMocks();
  navigation.pathname = "/orders";
  useCartStore.getState().clearCartState();
  useAuthStore.setState({ isAuthenticated: true, isBootstrapped: true, isLoading: false });
  serverCart(3);
});
afterEach(() => { vi.useRealTimers(); });

function open(pathname: string, rerender: (ui: React.ReactNode) => void) {
  navigation.pathname = pathname;
  rerender(<CartLink />);
}

describe("cart count in the header", () => {
  it("stays while pages change, and is asked for again after five minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { rerender } = render(<CartLink />);
    expect(await screen.findByText("3")).toBeInTheDocument();
    open("/profile", rerender);
    open("/addresses", rerender);
    expect(getCart).toHaveBeenCalledTimes(1);

    serverCart(4);
    vi.setSystemTime(Date.now() + 5 * 60_000 + 1);
    open("/orders", rerender);
    expect(await screen.findByText("4")).toBeInTheDocument();
    expect(getCart).toHaveBeenCalledTimes(2);
  });

  it("shows a change from another tab when the customer returns", async () => {
    render(<CartLink />);
    expect(await screen.findByText("3")).toBeInTheDocument();
    serverCart(5);
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(await screen.findByText("5")).toBeInTheDocument();
  });

  it("keeps the cart usable when the request after a return fails", async () => {
    render(<CartLink />);
    expect(await screen.findByText("3")).toBeInTheDocument();
    vi.mocked(getCart).mockRejectedValue(new Error("offline"));
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(getCart).toHaveBeenCalledTimes(2);
    // The checkout accepts no order while this is set, and has no button to repeat the request.
    expect(useCartStore.getState().needsReload).toBe(false);
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("leaves the request of a page alone when the customer returns meanwhile", async () => {
    let answer!: (cart: Cart) => void;
    vi.mocked(getCart)
      .mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }))
      .mockRejectedValueOnce(new Error("offline"));
    render(<CartLink />);
    await waitFor(() => expect(getCart).toHaveBeenCalledTimes(1));
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    await act(async () => answer({ id: 1, items: [], total_items: 7 } as unknown as Cart));
    expect(screen.getByText("7")).toBeInTheDocument();
  });

  it("asks for nothing while the tab is hidden, for a guest, or after it is gone", async () => {
    const { unmount } = render(<CartLink />);
    await waitFor(() => expect(getCart).toHaveBeenCalledTimes(1));
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    visibility.mockRestore();
    act(() => useAuthStore.setState({ isAuthenticated: false }));
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    unmount();
    document.dispatchEvent(new Event("visibilitychange"));
    expect(getCart).toHaveBeenCalledTimes(1);
  });
});
