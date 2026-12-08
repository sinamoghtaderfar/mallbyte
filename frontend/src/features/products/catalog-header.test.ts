import { afterEach, expect, it, vi } from "vitest";
import { getCatalogHeader } from "./catalog-header";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("loads category artwork and both anonymous banner slots for the first paint", async () => {
  vi.stubEnv("INTERNAL_API_BASE_URL", "http://web:8000");
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    expect(init.cache).toBe("no-store");
    // Anonymous: only the route language is forwarded, never credentials.
    expect(init.headers).toEqual({ "Accept-Language": "fa" });
    const image = "http://web:8000/media/test.jpg";
    const json = url.includes("/categories/")
      ? { id: 1, image }
      : [{ id: 1, image, mobile_image: null }];
    return Response.json(json);
  });
  vi.stubGlobal("fetch", fetcher);
  const header = await getCatalogHeader("1", "fa");
  expect(fetcher).toHaveBeenCalledTimes(3);
  expect(header?.category?.image).toBe("/media/test.jpg");
  expect(header?.categoryBanners?.[0].image).toBe("/media/test.jpg");
  expect(header?.globalBanners?.[0].mobile_image).toBeNull();
});

it("limits upstream requests to category IDs and tolerates unavailable slots", async () => {
  const fetcher = vi.fn().mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", fetcher);
  expect(await getCatalogHeader("../admin", "en")).toBeUndefined();
  expect(fetcher).not.toHaveBeenCalled();
  expect(await getCatalogHeader("2", "en")).toMatchObject({
    target: "2",
    categoryBanners: undefined,
  });
});
