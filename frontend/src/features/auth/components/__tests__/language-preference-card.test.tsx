import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthStore } from "../../auth-store";
import { LanguagePreferenceCard, ProfileCard } from "../profile-card";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
const preference = vi.hoisted(() => ({ rememberLocaleChoice: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/profile",
  useRouter: () => ({ replace: navigation.replace, push: navigation.push }),
}));
vi.mock("@/features/language/locale-preference", () => preference);
vi.mock("@/features/seller/components/profile-seller-action", () => ({
  ProfileSellerAction: () => null,
}));

const account = {
  id: 7,
  email: "customer@example.test",
  full_name: "Example Customer",
  phone: "+98 912 000 0000",
  is_seller: false,
  email_verified: true,
};

beforeEach(() => {
  useAuthStore.getState().setUser(account);
});
afterEach(() => {
  useAuthStore.getState().clearAuth();
});

describe("Language preference card", () => {
  it("explains the choice and renders the shared language selector", () => {
    render(<LanguagePreferenceCard />);

    const section = screen.getByRole("region", { name: "Language preference" });
    expect(
      within(section).getByText(
        "Choose the language for MallByte on this device. When you are signed in, it is also saved to your account. Prices and currency are not affected.",
      ),
    ).toBeInTheDocument();
    const selector = within(section).getByRole("combobox", { name: "Language" });
    expect(selector).toHaveValue("en");
    expect(within(selector).getByRole("option", { name: "Persian" })).toHaveAttribute("value", "fa");
  });

  it("delegates a new choice to the selector's storage and keeps the page", () => {
    render(<LanguagePreferenceCard />);

    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), {
      target: { value: "fa" },
    });

    expect(preference.rememberLocaleChoice).toHaveBeenCalledWith("fa");
    expect(navigation.replace).toHaveBeenCalledWith("/profile", {
      locale: "fa",
      scroll: false,
    });
  });
});

describe("Profile card", () => {
  it("labels the account and keeps contact details left to right", () => {
    render(<ProfileCard />);

    expect(screen.getByRole("heading", { name: "Example Customer" })).toBeInTheDocument();
    expect(screen.getByText("Customer account")).toBeInTheDocument();
    expect(screen.getByText("Yes")).toBeInTheDocument();
    for (const value of [account.email, account.phone]) {
      const isolated = screen.getByText(value);
      expect(isolated.tagName).toBe("BDI");
      expect(isolated).toHaveAttribute("dir", "ltr");
    }
  });
});
