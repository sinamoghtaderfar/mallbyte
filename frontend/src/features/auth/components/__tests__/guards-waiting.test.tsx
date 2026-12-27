import { act, render, screen } from "@testing-library/react";
import type { ComponentType, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CmsRoute } from "@/features/content/components/cms-route";
import { ObservabilityRoute } from "@/features/observability/components/access";
import { getMyPermissions } from "@/features/rbac/api";
import { useAuthStore } from "../../auth-store";
import type { AuthUser } from "../../types";
import { AdminOnlyRoute } from "../admin-only-route";
import { PlatformAnalyticsRoute } from "../platform-analytics-route";
import { ProtectedRoute } from "../protected-route";
import { SellerOnlyRoute } from "../seller-only-route";
import { SuperAdminOnlyRoute } from "../super-admin-only-route";

vi.mock("next/navigation", () => ({ usePathname: () => "/admin", useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/features/rbac/api", () => ({ getMyPermissions: vi.fn() }));

const admin: AuthUser = {
  id: 7, email: "admin@example.test", full_name: "Alex Morgan", phone: null,
  is_seller: true, is_staff: true, is_superuser: true, email_verified: true,
};
const guards: [string, ComponentType<{ children: ReactNode }>][] = [
  ["account pages", ProtectedRoute],
  ["seller pages", SellerOnlyRoute],
  ["admin pages", AdminOnlyRoute],
  ["super admin pages", SuperAdminOnlyRoute],
  ["platform analytics", PlatformAnalyticsRoute],
  ["content management", CmsRoute],
  ["observability", ObservabilityRoute],
];
const afterPermissions = guards.slice(4);

/** What a guard shows while it waits: one announced sentence and hidden shapes in the place of a page. */
function expectPlaceholder(container: HTMLElement) {
  expect(screen.getByRole("status")).toHaveTextContent(/^(Checking|Loading)/);
  expect(container.querySelectorAll('.mb-skeleton[aria-hidden="true"]').length).toBeGreaterThan(2);
  // A moving shine would take time from the browser while it starts the page.
  expect(container.querySelectorAll(".mb-skeleton:not(.mb-skeleton-still)")).toHaveLength(0);
  expect(screen.queryByText("Private page")).not.toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
}

beforeEach(() => {
  vi.mocked(getMyPermissions).mockReset();
  vi.mocked(getMyPermissions).mockReturnValue(new Promise(() => undefined));
  useAuthStore.setState({ user: null, isAuthenticated: false, isBootstrapped: false, isLoading: true });
});

describe("waiting route guards", () => {
  it.each(guards)("keeps the place of a page during the session check of %s", (_name, Guard) => {
    const { container } = render(<Guard><p>Private page</p></Guard>);
    expectPlaceholder(container);
  });

  it.each(afterPermissions)("keeps the same place during the permission check of %s", (_name, Guard) => {
    const { container } = render(<Guard><p>Private page</p></Guard>);
    act(() => useAuthStore.setState({ user: admin, isAuthenticated: true, isBootstrapped: true, isLoading: false }));
    expectPlaceholder(container);
  });
});
