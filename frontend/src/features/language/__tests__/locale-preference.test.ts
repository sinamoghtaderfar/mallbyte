import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthStore } from "@/features/auth/auth-store";
import { apiClient } from "@/lib/api/client";

import { adoptAccountLocale, prepareSignInLocale, rememberLocaleChoice, signInLocale, storedLocaleChoice } from "../locale-preference";

function clearCookie() {
  document.cookie = "NEXT_LOCALE=; path=/; max-age=0";
}

const account = { id: 7, email: "buyer@example.com", phone: null, full_name: "Buyer", is_seller: false, email_verified: true };

describe("locale preference", () => {
  beforeEach(() => {
    clearCookie();
    useAuthStore.getState().clearAuth();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    clearCookie();
  });

  it("stores only validated locale codes on the device", () => {
    expect(storedLocaleChoice()).toBeNull();
    document.cookie = "NEXT_LOCALE=xx; path=/";
    expect(storedLocaleChoice()).toBeNull();
    rememberLocaleChoice("fa");
    expect(storedLocaleChoice()).toBe("fa");
  });

  it("saves an explicit choice on the account of a signed-in user", async () => {
    const patch = vi.spyOn(apiClient, "patch").mockResolvedValue({ data: {} });
    useAuthStore.getState().setUser({ ...account, preferred_language: "en" });
    rememberLocaleChoice("de");
    expect(patch).toHaveBeenCalledWith("/api/auth/profile/", { preferred_language: "de" });
    await vi.waitFor(() => expect(useAuthStore.getState().user?.preferred_language).toBe("de"));
  });

  it("does not call the API for guests", () => {
    const patch = vi.spyOn(apiClient, "patch");
    rememberLocaleChoice("tr");
    expect(patch).not.toHaveBeenCalled();
  });

  it("adopts the account language at sign-in only when the device has no explicit choice", () => {
    expect(adoptAccountLocale({ preferred_language: "fa" }, "en")).toBe("fa");
    expect(storedLocaleChoice()).toBe("fa");
    expect(adoptAccountLocale({ preferred_language: "de" }, "fa")).toBeNull();
  });

  it("ignores missing, invalid or identical account languages", () => {
    expect(adoptAccountLocale({ preferred_language: null }, "en")).toBeNull();
    expect(adoptAccountLocale({ preferred_language: "xx" }, "en")).toBeNull();
    expect(adoptAccountLocale({ preferred_language: "en" }, "en")).toBeNull();
    expect(storedLocaleChoice()).toBeNull();
  });

  it("remembers the locale adopted for the post-sign-in redirect", () => {
    expect(prepareSignInLocale({ preferred_language: "tr" }, "en")).toBe("tr");
    expect(signInLocale()).toBe("tr");
    expect(prepareSignInLocale({ preferred_language: "de" }, "tr")).toBeNull();
    expect(signInLocale()).toBeNull();
  });
});
