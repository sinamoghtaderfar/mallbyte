import { act, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { getProducts, getStorefrontCategories } from "@/features/products/api";
import { fetchPublicHomepage } from "../../api";
import { StorefrontHome } from "../storefront-home";

vi.mock("@/features/products/api", () => ({
  getProducts: vi.fn().mockResolvedValue({ results: [] }),
  getStorefrontCategories: vi.fn().mockResolvedValue([]),
}));

vi.mock("../../api", () => ({
  fetchPublicHomepage: vi.fn().mockResolvedValue({
    banners: [], announcements: [], featured_pages: [], featured_faqs: [],
  }),
}));

it("skips discarded renders and requests each shelf once without IntersectionObserver", async () => {
  // React replays mount effects in development. Only the live mount should send reads.
  const view = render(<StorefrontHome />, { reactStrictMode: true });
  await act(async () => {});
  expect(fetchPublicHomepage).toHaveBeenCalledTimes(1);
  expect(getStorefrontCategories).toHaveBeenCalledTimes(1);
  const calls = vi.mocked(getProducts).mock.calls;
  expect(calls.map(([params]) => params)).toEqual([
    { is_featured: "true", page_size: "4" },
    { ordering: "-created_at", page_size: "8" },
    { has_discount: "true", page_size: "4" },
  ]);
  expect(calls.every(([, signal]) => signal?.aborted === false)).toBe(true);
  view.unmount();
  expect(calls.every(([, signal]) => signal?.aborted)).toBe(true);
});
