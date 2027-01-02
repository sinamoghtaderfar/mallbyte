import type { ReactNode } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { clearSession } from "@/lib/auth/session-storage";
import { getAddressesPage } from "@/features/addresses/api";
import type { Address } from "@/features/addresses/types";
import {
  addToCart,
  clearCart,
  getCart,
  updateCartItem,
} from "@/features/cart/api";
import { useCartStore } from "@/features/cart/cart-store";
import type { Cart } from "@/features/cart/types";
import { validateDiscountCode } from "@/features/discounts/api";
import type { DiscountValidationResult } from "@/features/discounts/types";

import { checkout } from "../../api";
import type { OrderDetail } from "../../types";
import { CheckoutForm } from "../checkout-form";

/** Matches the element whose whole text is `text`, also when technical values are isolated in `<bdi>`. */
const byFullText = (text: string) => (_content: string, element: Element | null) =>
  element?.textContent === text && !Array.from(element.children).some((child) => child.textContent === text);

const routerMock = vi.hoisted(() => ({
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock("@/features/cart/api", () => ({
  getCart: vi.fn(),
  addToCart: vi.fn(),
  clearCart: vi.fn(),
  updateCartItem: vi.fn(),
}));

vi.mock("@/features/addresses/api", () => ({
  getAddressesPage: vi.fn(),
}));

vi.mock("@/features/discounts/api", () => ({
  validateDiscountCode: vi.fn(),
}));

vi.mock("../../api", () => ({
  checkout: vi.fn(),
}));

const mockedGetCart = vi.mocked(getCart);
const mockedGetAddresses = vi.mocked(getAddressesPage);
const addressPage = (
  results: Address[],
  count = results.length,
  next: string | null = null,
  previous: string | null = null,
) => ({ count, next, previous, results });
const mockedValidateDiscountCode = vi.mocked(validateDiscountCode);
const mockedCheckout = vi.mocked(checkout);

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

function makeCart(overrides: Partial<Cart> = {}): Cart {
  return {
    id: 1,
    user: 1,
    total_items: 2,
    subtotal: "1200000",
    created_at: "2026-09-08T18:00:00Z",
    updated_at: "2026-09-08T18:00:00Z",
    items: [
      {
        id: 1,
        product: 10,
        product_name: "Mechanical Keyboard",
        product_sku: "KB-001",
        product_price: "600000",
        available_stock: 8,
        quantity: 2,
        unit_price: "600000",
        total_price: "1200000",
        created_at: "2026-09-08T18:00:00Z",
        updated_at: "2026-09-08T18:00:00Z",
      },
    ],
    ...overrides,
  };
}

function makeAddress(overrides: Partial<Address> = {}): Address {
  return {
    id: 1,
    user: 1,
    title: "Home",
    province: "Bavaria",
    city: "Bamberg",
    street: "Main street",
    alley: "",
    building_number: "10",
    floor: "2",
    unit: "4",
    postal_code: "96047",
    receiver_name: "Sina Moghtader Far",
    receiver_phone: "09123456789",
    is_default: true,
    created_at: "2026-09-08T18:00:00Z",
    updated_at: "2026-09-08T18:00:00Z",
    ...overrides,
  };
}

function makeOrder(overrides: Partial<OrderDetail> = {}): OrderDetail {
  return {
    id: 55,
    order_number: "ORD-55",
    user: 1,
    status: "pending_payment",
    status_display: "Pending payment",
    payment_status: "unpaid",
    payment_status_display: "Unpaid",
    subtotal: "1200000",
    discount_amount: "120000",
    shipping_cost: "0",
    tax_amount: "0",
    total_amount: "1080000",
    receiver_name: "Sina Moghtader Far",
    receiver_phone: "09123456789",
    province: "Bavaria",
    city: "Bamberg",
    address: "Main street, Building 10, Floor 2, Unit 4",
    postal_code: "96047",
    customer_note: "",
    admin_note: "",
    paid_at: null,
    cancelled_at: null,
    delivered_at: null,
    created_at: "2026-09-08T18:00:00Z",
    updated_at: "2026-09-08T18:00:00Z",
    items: [],
    status_history: [],
    ...overrides,
  };
}

async function renderLoadedCheckout() {
  mockedGetCart.mockResolvedValue(makeCart());
  mockedGetAddresses.mockResolvedValue(addressPage([makeAddress()]));

  const view = render(<CheckoutForm />);

  await screen.findByRole("heading", { name: /shipping information/i });
  return view;
}

function discount(code: string): DiscountValidationResult {
  return {
    code,
    title: code,
    discount_type: "percentage",
    discount_amount: "120000",
    cart_subtotal: "1200000",
    total_after_discount: "1080000",
  };
}

describe("CheckoutForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routerMock.push.mockClear();
    useCartStore.getState().clearCartState();
  });

  it("reuses a lost request only within the same purchase and session", async () => {
    const user = userEvent.setup();
    await renderLoadedCheckout();
    mockedCheckout.mockRejectedValue(new Error("Connection interrupted"));
    async function submit() {
      const button = screen.getByRole("button", { name: /place order/i });
      await user.click(button);
      await waitFor(() => expect(button).toBeEnabled());
      return mockedCheckout.mock.calls.at(-1)?.[0].idempotency_key;
    }
    const key = await submit();
    expect(key).toBeTruthy();
    expect(await submit()).toBe(key);
    await user.type(screen.getByLabelText(/^receiver name$/i), " Updated");
    const changed = await submit();
    expect(changed).not.toBe(key);
    const cart = makeCart();
    cart.items[0].quantity++;
    act(() => useCartStore.getState().setCart(cart));
    const newCart = await submit();
    expect(newCart).not.toBe(changed);
    clearSession();
    expect(await submit()).not.toBe(newCart);
    expect(routerMock.push).not.toHaveBeenCalled();
  });

  it("loads cart, saved addresses, and order summary", async () => {
    await renderLoadedCheckout();

    expect(screen.getByText("Mechanical Keyboard")).toBeInTheDocument();
    expect(screen.getByText("Home (Default) - Bamberg")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Sina Moghtader Far")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Bavaria")).toBeInTheDocument();
    expect(screen.getAllByText("1,200,000").length).toBeGreaterThanOrEqual(1);
  });

  it("selects an address beyond20 and preserves that selection when browsing back", async () => {
    const user = userEvent.setup();
    const dataset = Array.from({ length: 21 }, (_, index) =>
      makeAddress({
        id: index + 1,
        title: `Address ${index + 1}`,
        receiver_name: `Receiver ${index + 1}`,
        is_default: index === 0,
      }),
    );
    mockedGetCart.mockResolvedValue(makeCart());
    mockedGetAddresses.mockImplementation(async (page = 1) =>
      addressPage(
        dataset.slice((page - 1) * 20, page * 20),
        dataset.length,
        page === 1 ? "?page=2" : null,
        page === 2 ? "?page=1" : null,
      ),
    );
    mockedCheckout.mockResolvedValue(makeOrder());
    render(<CheckoutForm />);
    await screen.findByRole("heading", { name: /shipping information/i });
    expect(screen.getByDisplayValue("Receiver 1")).toBeInTheDocument();
    expect(mockedGetAddresses).toHaveBeenCalledTimes(1);
    await user.click(
      screen.getByRole("button", { name: "Next saved addresses" }),
    );
    await screen.findByRole("option", { name: "Address 21 - Bamberg" });
    await user.selectOptions(screen.getByLabelText("Saved address"), "21");
    expect(screen.getByDisplayValue("Receiver 21")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Previous saved addresses" }),
    );
    await screen.findByRole("option", {
      name: "Address 1 (Default) - Bamberg",
    });
    expect(
      screen.getByRole("option", { name: "Address 21 (Selected) - Bamberg" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Saved address")).toHaveValue("21");
    await user.click(screen.getByRole("button", { name: /place order/i }));
    await waitFor(() =>
      expect(mockedCheckout).toHaveBeenCalledWith(
        expect.objectContaining({ receiver_name: "Receiver 21" }),
      ),
    );
    expect(mockedGetAddresses.mock.calls.map((call) => call[0] ?? 1)).toEqual([
      1, 2, 1,
    ]);
  });

  it("retains the selected shipping address and retries a failed later address page", async () => {
    const user = userEvent.setup();
    mockedGetCart.mockResolvedValue(makeCart());
    mockedGetAddresses
      .mockResolvedValueOnce(addressPage([makeAddress()], 21, "?page=2"))
      .mockRejectedValueOnce(new Error("Saved addresses unavailable"))
      .mockResolvedValueOnce(
        addressPage(
          [makeAddress({ id: 21, title: "Office", is_default: false })],
          21,
          null,
          "?page=1",
        ),
      );
    render(<CheckoutForm />);
    await screen.findByRole("heading", { name: /shipping information/i });
    await user.click(
      screen.getByRole("button", { name: "Next saved addresses" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Saved addresses unavailable",
    );
    expect(screen.getByDisplayValue("Sina Moghtader Far")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Retry saved addresses" }),
    );
    await screen.findByRole("option", { name: "Office - Bamberg" });
    expect(screen.getByLabelText("Saved address")).toHaveValue("1");
    expect(screen.getByDisplayValue("Sina Moghtader Far")).toBeInTheDocument();
    expect(mockedGetAddresses.mock.calls.map((call) => call[0] ?? 1)).toEqual([
      1, 2, 2,
    ]);
  });

  it("validates a discount code and shows discount preview", async () => {
    const user = userEvent.setup();

    mockedValidateDiscountCode.mockResolvedValue({
      code: "SAVE10",
      title: "Ten percent off",
      discount_type: "percentage",
      discount_amount: "120000",
      cart_subtotal: "1200000",
      total_after_discount: "1080000",
    });

    await renderLoadedCheckout();

    await user.type(screen.getByLabelText(/discount code/i), "save10");
    await user.click(screen.getByRole("button", { name: /apply code/i }));

    await waitFor(() => {
      expect(mockedValidateDiscountCode).toHaveBeenCalledWith({
        code: "save10",
      });
    });

    expect(
      await screen.findByText("Ten percent off applied"),
    ).toBeInTheDocument();
    expect(screen.getByText("Discount: 120,000")).toBeInTheDocument();
    expect(screen.getByText(byFullText("Discount (SAVE10)"))).toBeInTheDocument();
    expect(screen.getByText("-120,000")).toBeInTheDocument();
    expect(screen.getByText("1,080,000")).toBeInTheDocument();
  });

  it("shows error when applying an empty discount code", async () => {
    const user = userEvent.setup();

    await renderLoadedCheckout();

    await user.click(screen.getByRole("button", { name: /apply code/i }));

    expect(
      await screen.findByText("Enter a discount code first."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/discount code/i)).toHaveAccessibleDescription("Enter a discount code first.");
    expect(screen.getByLabelText(/discount code/i)).toHaveAttribute("aria-invalid", "true");
    expect(mockedValidateDiscountCode).not.toHaveBeenCalled();
  });

  it("moves focus to the order error and keeps the address for another attempt", async () => {
    mockedCheckout.mockRejectedValueOnce(new Error("Order could not be placed"));
    await renderLoadedCheckout();
    const name = screen.getByLabelText(/^receiver name$/i);
    const previous = (name as HTMLInputElement).value;
    await userEvent.click(screen.getByRole("button", { name: /place order/i }));
    expect(await screen.findByText("Order could not be placed")).toHaveFocus();
    expect(name).toHaveValue(previous);
  });

  it("shows discount validation errors", async () => {
    const user = userEvent.setup();

    mockedValidateDiscountCode.mockRejectedValue(
      new Error("This discount has expired."),
    );

    await renderLoadedCheckout();

    await user.type(screen.getByLabelText(/discount code/i), "oldcode");
    await user.click(screen.getByRole("button", { name: /apply code/i }));

    expect(
      await screen.findByText("This discount has expired."),
    ).toBeInTheDocument();
  });

  it("removes an applied discount", async () => {
    const user = userEvent.setup();

    mockedValidateDiscountCode.mockResolvedValue({
      code: "SAVE10",
      title: "Ten percent off",
      discount_type: "percentage",
      discount_amount: "120000",
      cart_subtotal: "1200000",
      total_after_discount: "1080000",
    });

    await renderLoadedCheckout();

    await user.type(screen.getByLabelText(/discount code/i), "SAVE10");
    await user.click(screen.getByRole("button", { name: /apply code/i }));

    expect(
      await screen.findByText("Ten percent off applied"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /remove/i }));

    expect(
      screen.queryByText("Ten percent off applied"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(byFullText("Discount (SAVE10)"))).not.toBeInTheDocument();
    expect(screen.getByLabelText(/discount code/i)).toHaveValue("");
  });

  it("places order with the validated discount code", async () => {
    const user = userEvent.setup();

    mockedValidateDiscountCode.mockResolvedValue({
      code: "SAVE10",
      title: "Ten percent off",
      discount_type: "percentage",
      discount_amount: "120000",
      cart_subtotal: "1200000",
      total_after_discount: "1080000",
    });
    mockedCheckout.mockResolvedValue(makeOrder());

    await renderLoadedCheckout();

    await user.type(screen.getByLabelText(/discount code/i), "save10");
    await user.click(screen.getByRole("button", { name: /apply code/i }));

    await screen.findByText("Ten percent off applied");

    await user.click(screen.getByRole("button", { name: /place order/i }));

    await waitFor(() => {
      expect(mockedCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          receiver_name: "Sina Moghtader Far",
          province: "Bavaria",
          city: "Bamberg",
          postal_code: "96047",
          discount_code: "SAVE10",
          shipping_cost: 0,
        }),
      );
    });

    expect(routerMock.push).toHaveBeenCalledWith("/orders/55");
  });

  it("shows empty cart state", async () => {
    mockedGetCart.mockResolvedValue(makeCart({ items: [], total_items: 0 }));
    mockedGetAddresses.mockResolvedValue(addressPage([]));

    render(<CheckoutForm />);

    expect(await screen.findByText(/your cart is empty/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /browse products/i }),
    ).toHaveAttribute("href", "/products");
  });

  it("shows checkout loading error", async () => {
    mockedGetCart.mockRejectedValue(new Error("Checkout is not available."));
    mockedGetAddresses.mockResolvedValue(addressPage([]));

    render(<CheckoutForm />);

    expect(
      await screen.findByText(/could not load checkout/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Checkout is not available.")).toBeInTheDocument();
  });

  it("ignores an old coupon success after a newer code validates and submits the newer code", async () => {
    const user = userEvent.setup();
    const old = deferred<DiscountValidationResult>();
    const current = deferred<DiscountValidationResult>();
    mockedValidateDiscountCode
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(current.promise);
    mockedCheckout.mockResolvedValue(makeOrder());
    await renderLoadedCheckout();

    const input = screen.getByLabelText(/discount code/i);
    await user.type(input, "OLD");
    await user.click(screen.getByRole("button", { name: /apply code/i }));
    await user.clear(input);
    await user.type(input, "NEW");
    await user.click(screen.getByRole("button", { name: /apply code/i }));
    await act(async () => current.resolve(discount("NEW")));
    await act(async () => old.resolve(discount("OLD")));

    expect(input).toHaveValue("NEW");
    expect(screen.getByText("NEW applied")).toBeInTheDocument();
    expect(screen.queryByText("OLD applied")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /place order/i }));
    expect(mockedCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ discount_code: "NEW" }),
    );
  });

  it("keeps a newer coupon request pending when an outdated validation fails", async () => {
    const user = userEvent.setup();
    const old = deferred<DiscountValidationResult>();
    const current = deferred<DiscountValidationResult>();
    mockedValidateDiscountCode
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(current.promise);
    await renderLoadedCheckout();
    const input = screen.getByLabelText(/discount code/i);
    await user.type(input, "OLD");
    await user.click(screen.getByRole("button", { name: /apply code/i }));
    await user.clear(input);
    await user.type(input, "NEW");
    await user.click(screen.getByRole("button", { name: /apply code/i }));

    await act(async () => old.reject(new Error("Old code expired")));
    expect(screen.queryByText("Old code expired")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /checking/i })).toBeDisabled();
    await act(async () => current.resolve(discount("NEW")));
    expect(screen.getByText("NEW applied")).toBeInTheDocument();
  });

  it("submits the entered coupon while validation is pending and retires that response", async () => {
    const user = userEvent.setup();
    const validation = deferred<DiscountValidationResult>();
    const order = deferred<OrderDetail>();
    mockedValidateDiscountCode.mockReturnValueOnce(validation.promise);
    mockedCheckout.mockReturnValueOnce(order.promise);
    await renderLoadedCheckout();
    await user.type(screen.getByLabelText(/discount code/i), "intended");
    await user.click(screen.getByRole("button", { name: /apply code/i }));
    await user.click(screen.getByRole("button", { name: /place order/i }));
    expect(mockedCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ discount_code: "intended" }),
    );

    await act(async () => validation.resolve(discount("CANONICAL")));
    expect(screen.getByLabelText(/discount code/i)).toHaveValue("intended");
    expect(screen.queryByText("CANONICAL applied")).not.toBeInTheDocument();
    await act(async () => order.resolve(makeOrder()));
  });

  it("allows manual checkout after optional saved-address loading fails", async () => {
    const user = userEvent.setup();
    mockedGetCart.mockResolvedValue(makeCart());
    mockedGetAddresses.mockRejectedValueOnce(
      new Error("Address service offline"),
    );
    mockedCheckout.mockResolvedValue(makeOrder());
    render(<CheckoutForm />);
    await screen.findByRole("heading", { name: /shipping information/i });
    expect(
      await screen.findByText(/saved addresses could not be loaded/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/could not load checkout/i),
    ).not.toBeInTheDocument();
    for (const [label, value] of [
      [/^receiver name$/i, "Manual Customer"],
      [/^receiver phone$/i, "09123456789"],
      [/^province$/i, "Bavaria"],
      [/^city$/i, "Bamberg"],
      [/^address$/i, "Manual street 12"],
      [/^postal code$/i, "96047"],
    ] as const)
      await user.type(screen.getByLabelText(label), value);
    await user.click(screen.getByRole("button", { name: /place order/i }));
    expect(mockedCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        receiver_name: "Manual Customer",
        address: "Manual street 12",
      }),
    );
    expect(routerMock.push).toHaveBeenCalledWith("/orders/55");
  });

  it("renders checkout before saved addresses finish and preserves shipping edits on their late success", async () => {
    const user = userEvent.setup();
    const addresses = deferred<ReturnType<typeof addressPage>>();
    mockedGetCart.mockResolvedValue(makeCart());
    mockedGetAddresses.mockReturnValueOnce(addresses.promise);
    render(<CheckoutForm />);
    await screen.findByRole("heading", { name: /shipping information/i });
    expect(screen.getByText(/loading saved addresses/i)).toBeInTheDocument();
    await user.type(
      screen.getByLabelText(/^receiver name$/i),
      "My intended recipient",
    );

    await act(async () => addresses.resolve(addressPage([makeAddress()])));
    expect(screen.getByLabelText(/^receiver name$/i)).toHaveValue(
      "My intended recipient",
    );
    expect(screen.getByLabelText(/^province$/i)).toHaveValue("");
    expect(screen.getByLabelText(/^saved address$/i)).toHaveValue("");
    await user.selectOptions(screen.getByLabelText(/^saved address$/i), "1");
    expect(screen.getByLabelText(/^receiver name$/i)).toHaveValue(
      "Sina Moghtader Far",
    );
  });

  it("retries optional saved-address loading without overwriting manual shipping", async () => {
    const user = userEvent.setup();
    mockedGetCart.mockResolvedValue(makeCart());
    mockedGetAddresses
      .mockRejectedValueOnce(new Error("Address service offline"))
      .mockResolvedValueOnce(addressPage([makeAddress()]));
    render(<CheckoutForm />);
    await screen.findByText(/saved addresses could not be loaded/i);
    await user.type(
      screen.getByLabelText(/^receiver name$/i),
      "Manual recipient",
    );
    await user.click(
      screen.getByRole("button", { name: /retry saved addresses/i }),
    );
    await screen.findByText("Home (Default) - Bamberg");
    expect(screen.getByLabelText(/^receiver name$/i)).toHaveValue(
      "Manual recipient",
    );
    expect(
      screen.queryByText(/saved addresses could not be loaded/i),
    ).not.toBeInTheDocument();
  });

  it("does not restore a cleared cart when an older checkout read and saved addresses finish later", async () => {
    const oldCart = deferred<Cart>();
    const addresses = deferred<ReturnType<typeof addressPage>>();
    mockedGetCart.mockReturnValue(oldCart.promise);
    mockedGetAddresses.mockReturnValue(addresses.promise);
    vi.mocked(clearCart).mockResolvedValue(undefined);
    useCartStore.getState().setCart(makeCart());
    render(<CheckoutForm />);
    await waitFor(() => expect(mockedGetCart).toHaveBeenCalledOnce());

    await act(async () => {
      await useCartStore.getState().emptyCart();
    });
    await act(async () => {
      oldCart.resolve(makeCart());
    });
    expect(useCartStore.getState().cart).toBeNull();
    await act(async () => {
      addresses.resolve(addressPage([makeAddress()]));
    });

    expect(await screen.findByText(/your cart is empty/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /place order/i }),
    ).not.toBeInTheDocument();
    expect(useCartStore.getState()).toMatchObject({
      cart: null,
      totalItems: 0,
    });
  });

  it("waits for a pending clear when navigating directly to checkout", async () => {
    const clear = deferred<void>();
    vi.mocked(clearCart).mockReturnValue(clear.promise);
    mockedGetCart.mockResolvedValue(makeCart({ items: [], total_items: 0 }));
    mockedGetAddresses.mockResolvedValue(addressPage([makeAddress()]));
    useCartStore.getState().setCart(makeCart());
    const clearing = useCartStore.getState().emptyCart();
    await waitFor(() => expect(clearCart).toHaveBeenCalledOnce());
    render(<CheckoutForm />);
    expect(screen.getByText(/loading checkout/i)).toBeInTheDocument();
    expect(mockedGetCart).not.toHaveBeenCalled();
    await act(async () => {
      clear.resolve();
      await clearing;
    });
    expect(await screen.findByText(/your cart is empty/i)).toBeInTheDocument();
    expect(mockedGetCart).toHaveBeenCalledOnce();
    expect(mockedCheckout).not.toHaveBeenCalled();
  });

  it("blocks checkout submission while an authoritative cart mutation is pending", async () => {
    await renderLoadedCheckout();
    const update = deferred<Cart>();
    vi.mocked(updateCartItem).mockReturnValue(update.promise);
    let updating!: Promise<void>;
    act(() => {
      updating = useCartStore.getState().updateItem(1, { quantity: 3 });
    });
    const submit = screen.getByRole("button", { name: /place order/i });
    expect(submit).toBeDisabled();
    fireEvent.submit(submit.closest("form")!);
    expect(mockedCheckout).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /waiting for cart changes/i,
    );
    await act(async () => {
      update.resolve(makeCart({ total_items: 3 }));
      await updating;
    });
    expect(submit).toBeEnabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("blocks checkout when a failed mutation cannot be reconciled", async () => {
    await renderLoadedCheckout();
    vi.mocked(updateCartItem).mockRejectedValue(
      new Error("Update interrupted"),
    );
    mockedGetCart.mockRejectedValue(new Error("Offline"));
    await act(async () => {
      await expect(
        useCartStore.getState().updateItem(1, { quantity: 3 }),
      ).rejects.toThrow("Update interrupted");
    });
    const submit = screen.getByRole("button", { name: /place order/i });
    expect(submit).toBeDisabled();
    fireEvent.submit(submit.closest("form")!);
    expect(mockedCheckout).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /return to the cart and reload/i,
    );
  });

  it("preserves newer cart writes when an older checkout succeeds after navigation", async () => {
    const user = userEvent.setup();
    const view = await renderLoadedCheckout();
    const ordering = deferred<OrderDetail>();
    const addition = deferred<Cart>();
    mockedCheckout.mockReturnValueOnce(ordering.promise);
    vi.mocked(addToCart).mockReturnValueOnce(addition.promise);
    await user.click(screen.getByRole("button", { name: /place order/i }));
    await waitFor(() => expect(mockedCheckout).toHaveBeenCalledOnce());

    // Navigation unmounts checkout while its server response is still pending.
    view.unmount();
    let adding!: Promise<void>;
    act(() => {
      adding = useCartStore.getState().addProduct({ product: 99, quantity: 1 });
    });
    expect(addToCart).not.toHaveBeenCalled();
    expect(useCartStore.getState().pendingMutations).toBe(2);
    await act(async () => ordering.resolve(makeOrder()));
    await waitFor(() => expect(addToCart).toHaveBeenCalledOnce());
    expect(useCartStore.getState().pendingMutations).toBe(1);

    const newer = makeCart({
      total_items: 1,
      items: [{ ...makeCart().items[0], id: 99, product: 99, quantity: 1 }],
    });
    await act(async () => {
      addition.resolve(newer);
      await adding;
    });
    expect(useCartStore.getState()).toMatchObject({
      cart: newer,
      totalItems: 1,
      pendingMutations: 0,
      needsReload: false,
    });
    expect(routerMock.push).toHaveBeenCalledWith("/orders/55");
    expect(clearCart).not.toHaveBeenCalled();
  });
});
