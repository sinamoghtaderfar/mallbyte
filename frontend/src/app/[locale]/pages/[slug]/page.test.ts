import { afterEach, describe, expect, it, vi } from "vitest";
import { generateMetadata } from "./page";
import { getPublicApiBaseUrl } from "@/lib/api/origin";

/* `next-intl/server` only works inside a Next.js request; translate with the English messages. */
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const { default: messages } = await import("../../../../../messages/en");
  return {
    getTranslations: async ({ namespace }: { locale: string; namespace: "errors" }) => createTranslator({ locale: "en", messages, namespace }),
  };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("server-rendered CMS pages", () => {
  it.each([
    ["http://web:8000/", "http://web:8000"],
    [undefined, "http://localhost:8000"],
  ])("resolves the API origin with INTERNAL_API_BASE_URL=%s", async (internal, expected) => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8000");
    vi.stubEnv("INTERNAL_API_BASE_URL", internal);
    const fetchPage = vi.fn().mockResolvedValue({ status: 404 });
    vi.stubGlobal("fetch", fetchPage);

    const metadata = await generateMetadata({ params: Promise.resolve({ locale: "en", slug: "terms" }) });

    expect(fetchPage).toHaveBeenCalledWith(`${expected}/api/content/pages/terms/`, expect.objectContaining({ headers: { "Accept-Language": "en" } }));
    expect(getPublicApiBaseUrl()).toBe("http://localhost:8000");
    expect(metadata).toEqual({ title: "Page not found", robots: { index: false } });
  });

  it("requests the page in the route language and falls back to English for unknown locales", async () => {
    const fetchPage = vi.fn().mockResolvedValue({ status: 404 });
    vi.stubGlobal("fetch", fetchPage);

    await generateMetadata({ params: Promise.resolve({ locale: "fa", slug: "about" }) });
    await generateMetadata({ params: Promise.resolve({ locale: "xx", slug: "about" }) });

    expect(fetchPage.mock.calls.map(([, init]) => init.headers)).toEqual([{ "Accept-Language": "fa" }, { "Accept-Language": "en" }]);
  });
});
