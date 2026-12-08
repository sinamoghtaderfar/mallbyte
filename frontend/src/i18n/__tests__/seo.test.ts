import { afterEach, describe, expect, it, vi } from "vitest";

import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

import { contentLanguageProps } from "../content-language";
import { localizedAlternates, localizedPath, openGraphLocales, PRIVATE_ROUTE_METADATA, siteOrigin } from "../seo";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("localized alternates", () => {
  it("links every language and x-default to the unprefixed URL", () => {
    expect(localizedAlternates("fa", "/products/12")).toEqual({
      canonical: "/fa/products/12",
      languages: {
        en: "/en/products/12",
        fa: "/fa/products/12",
        de: "/de/products/12",
        tr: "/tr/products/12",
        "x-default": "/products/12",
      },
    });
  });

  it("handles the home page and trailing slashes", () => {
    expect(localizedAlternates("de", "/")).toMatchObject({ canonical: "/de", languages: { tr: "/tr", "x-default": "/" } });
    expect(localizedPath("tr", "faq/")).toBe("/tr/faq");
  });

  it("names the Open Graph locale and its alternates", () => {
    expect(openGraphLocales("fa")).toEqual({ locale: "fa_IR", alternateLocale: ["en_US", "de_DE", "tr_TR"] });
  });

  it("keeps private routes out of search indexes", () => {
    expect(PRIVATE_ROUTE_METADATA.robots).toEqual({ index: false, follow: false });
  });
});

describe("site origin", () => {
  it("uses SITE_URL and ignores paths", () => {
    vi.stubEnv("SITE_URL", "https://shop.example.com/some/path");
    expect(siteOrigin().href).toBe("https://shop.example.com/");
  });

  it("rejects non-web schemes", () => {
    vi.stubEnv("SITE_URL", "javascript:alert(1)");
    vi.stubEnv("PORT", "3000");
    expect(siteOrigin().href).toBe("http://localhost:3000/");
  });
});

describe("content language", () => {
  it("marks text whose language differs from the page", () => {
    expect(contentLanguageProps("fa", "de")).toEqual({ lang: "fa", dir: "rtl" });
    expect(contentLanguageProps("en", "fa")).toEqual({ lang: "en", dir: "ltr" });
  });

  it("adds nothing when the languages match or are unknown", () => {
    expect(contentLanguageProps("de", "de")).toEqual({});
    expect(contentLanguageProps(null, "fa")).toEqual({});
    expect(contentLanguageProps("xx", "fa")).toEqual({});
  });
});

describe("robots and sitemap", () => {
  it("disallows private sections with and without a locale prefix", () => {
    vi.stubEnv("SITE_URL", "https://shop.example.com");
    const result = robots();
    const rules = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    expect(rules.disallow).toEqual(expect.arrayContaining(["/checkout", "/*/checkout", "/*/admin", "/*/seller"]));
    expect(result.sitemap).toBe("https://shop.example.com/sitemap.xml");
  });

  it("lists public pages in every language with absolute alternates", async () => {
    vi.stubEnv("SITE_URL", "https://shop.example.com");
    vi.stubEnv("INTERNAL_API_BASE_URL", "http://api.internal");
    const fetchMock = vi.fn(async (url: string) => {
      if (url.startsWith("http://api.internal/api/content/pages/")) {
        return new Response(JSON.stringify({ results: [{ slug: "about-us", updated_at: "2026-01-02T00:00:00Z" }], next: null }));
      }
      if (url.startsWith("http://api.internal/api/products/products/")) {
        return new Response(JSON.stringify({ results: [{ id: 7 }], next: null }));
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await sitemap();
    const urls = result.map((entry) => entry.url);
    expect(urls).toEqual(expect.arrayContaining([
      "https://shop.example.com/en",
      "https://shop.example.com/fa/products",
      "https://shop.example.com/tr/faq",
      "https://shop.example.com/de/pages/about-us",
      "https://shop.example.com/fa/products/7",
    ]));
    expect(result).toHaveLength((3 + 1 + 1) * 4);
    const product = result.find((entry) => entry.url === "https://shop.example.com/fa/products/7");
    expect(product?.alternates?.languages).toMatchObject({
      de: "https://shop.example.com/de/products/7",
      "x-default": "https://shop.example.com/products/7",
    });
    // Only anonymous public reads, never credentials.
    for (const call of fetchMock.mock.calls) expect(call.length).toBeLessThanOrEqual(2);
  });

  it("still lists the static pages when the API is down", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    const result = await sitemap();
    expect(result).toHaveLength(3 * 4);
  });
});
