import { act, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthStore } from "@/features/auth/auth-store";
import type { AuthUser } from "@/features/auth/types";
import { ShellFrame } from "../shell-frame";

const navigation = vi.hoisted(() => ({ pathname: "/orders" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));

const customer: AuthUser = {
  id: 7, email: "customer@example.test", full_name: "Alex Morgan", phone: null,
  is_seller: false, is_staff: false, is_superuser: false, email_verified: true,
};
const seller = { ...customer, is_seller: true };
const admin = { ...customer, is_staff: true, is_superuser: true };

const mounted = vi.fn();
function Page() {
  useEffect(() => { mounted(); }, []);
  return <p>Page content</p>;
}
function open(pathname: string) {
  navigation.pathname = pathname;
  return render(<ShellFrame><Page /></ShellFrame>);
}
/** The end of the session check, as the session provider reports it. */
function finishCheck(user: AuthUser | null) {
  act(() => useAuthStore.setState({ user, isAuthenticated: user !== null, isBootstrapped: true, isLoading: false }));
}
const reservedNavigation = (container: HTMLElement) => container.querySelector('aside[aria-hidden="true"]');

beforeEach(() => {
  mounted.mockClear();
  useAuthStore.setState({ user: null, isAuthenticated: false, isBootstrapped: false, isLoading: true });
});

describe("page frame during the session check", () => {
  it.each([
    ["/orders", customer, "Account navigation"],
    ["/profile", customer, "Account navigation"],
    ["/seller/dashboard", seller, "Seller workspace"],
    ["/admin", admin, "Admin workspace"],
    ["/warehouse/transfers", admin, "Admin workspace"],
  ])("fills the reserved navigation of %s without rebuilding the page", (pathname, user, landmark) => {
    const { container } = open(pathname);
    const reserved = reservedNavigation(container);
    expect(reserved).toBeInTheDocument();
    const content = screen.getByText("Page content").parentElement;

    finishCheck(user);
    // The same two elements stay in the page, so nothing beside or below them can jump.
    expect(screen.getByRole("navigation", { name: landmark })).toBeVisible();
    expect(reserved).toContainElement(screen.getByRole("navigation", { name: landmark }));
    expect(reserved).not.toHaveAttribute("aria-hidden");
    expect(screen.getByText("Page content").parentElement).toBe(content);
    expect(mounted).toHaveBeenCalledTimes(1);
  });

  it.each(["/orders", "/seller/dashboard", "/admin", "/admin/super", "/warehouse/transfers"])("reveals no destination, role or name on %s", (pathname) => {
    const { container } = open(pathname);
    expect(screen.queryByRole("navigation", { hidden: true })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { hidden: true })).not.toBeInTheDocument();
    expect(container).toHaveTextContent(/^Page content$/);
  });

  it.each([
    ["/orders", null],
    ["/seller/dashboard", null],
    ["/seller/dashboard", customer],
    ["/admin", null],
    ["/admin", customer],
    ["/admin", seller],
  ])("removes the reserved navigation of %s when the visitor has none", (pathname, user) => {
    const { container } = open(pathname);
    finishCheck(user);
    expect(container.querySelector("aside")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.getByText("Page content")).toBeVisible();
  });

  it.each(["/", "/products", "/products/42", "/faq", "/cart", "/checkout", "/seller/apply"])("reserves no navigation on %s, which never has one", (pathname) => {
    const { container } = open(pathname);
    expect(container.querySelector("aside")).not.toBeInTheDocument();
    finishCheck(customer);
    expect(container.querySelector("aside")).not.toBeInTheDocument();
    expect(mounted).toHaveBeenCalledTimes(1);
  });
});
