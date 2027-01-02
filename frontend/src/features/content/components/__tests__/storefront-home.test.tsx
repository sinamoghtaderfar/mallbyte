import { act, render, within } from "@testing-library/react";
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

it("keeps the hero's picture space until the featured products have answered", async () => {
  type Page = Awaited<ReturnType<typeof getProducts>>;
  let answer!: (page: Page) => void;
  // The page content usually answers first. An empty column in between moves the page twice.
  vi.mocked(getProducts).mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }));
  const { container } = render(<StorefrontHome />);
  await act(async () => {});
  const hero = container.querySelector<HTMLElement>('[data-placement="home_hero"]')!;
  expect(hero.querySelector(".mb-skeleton")).toBeInTheDocument();

  const product = { id: 7, name: "Ochre journal", price: "240000", main_image: null, labels: [], label_display: [] };
  await act(async () => answer({ results: [product] } as unknown as Page));
  expect(hero.querySelector(".mb-skeleton")).not.toBeInTheDocument();
  expect(within(hero).getByRole("link", { name: /Ochre journal/ })).toHaveAttribute("href", "/products/7");
});
