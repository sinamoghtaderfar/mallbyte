// @vitest-environment node
import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { afterEach, describe, expect, it, vi } from "vitest";

import { LOCALES, type AppLocale } from "@/i18n/locales";
import { localizedAlternates } from "@/i18n/seo";

import ProductDetailPage, { generateMetadata } from "./page";

/* `next-intl/server` only works inside a Next.js request; translate with the real messages. */
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  return {
    getTranslations: async ({ locale, namespace }: { locale: AppLocale; namespace: "errors" }) => {
      const { default: errors } = (await import(`../../../../../messages/${locale}/errors.json`)) as { default: typeof import("../../../../../messages/en/errors.json") };
      return createTranslator({ locale, messages: { errors }, namespace });
    },
  };
});

const PRODUCT = {
  id: 7, name: "Walnut desk", meta_title: "", meta_description: "", short_description: "Solid walnut.",
  images: [{ image: "https://media.example.test/other.webp", alt_text: "", is_main: false }, { image: "https://media.example.test/desk.webp", alt_text: "Desk", is_main: true }],
};
const NOT_FOUND = { en: "Page not found", de: "Seite nicht gefunden", fa: "صفحه پیدا نشد", tr: "Sayfa bulunamadı" };

/* A real HTTP server stands in for the API, so status codes, aborts and time limits are genuine. */
let api: Server | undefined;
async function apiAnswers(listener: RequestListener) {
  api = createServer(listener);
  await new Promise<void>((resolve) => api!.listen(0, "127.0.0.1", resolve));
  vi.stubEnv("INTERNAL_API_BASE_URL", `http://127.0.0.1:${(api.address() as AddressInfo).port}/`);
}
const answer = (status: number, body: string, contentType = "application/json"): RequestListener => (_request, response) => {
  response.writeHead(status, { "content-type": contentType }).end(body);
};
const metadataOf = (id: string, locale = "en") => generateMetadata({ params: Promise.resolve({ locale, id }) });

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  api?.closeAllConnections();
  await new Promise<void>((resolve) => (api ? api.close(() => resolve()) : resolve()));
  api = undefined;
});

describe("public product route", () => {
  const page = async (id = "7") => ProductDetailPage({ params: Promise.resolve({ locale: "en", id }) });

  it("rejects a malformed ID before mounting the product client", async () => {
    await expect(page("invalid")).rejects.toThrow(/404/);
  });

  it("preserves the authenticated inspection path for an unpublished item", async () => {
    await apiAnswers(answer(404, "{}"));
    await expect(page()).resolves.toBeTruthy();
  });

  it("keeps the client recovery path on temporary service failure", async () => {
    await apiAnswers(answer(503, "{}"));
    await expect(page()).resolves.toBeTruthy();
  });
});

describe("metadata of a product page", () => {
  it.each(LOCALES)("describes a published product in the route language (%s)", async (locale) => {
    const requests: unknown[] = [];
    await apiAnswers((request, response) => {
      requests.push([request.url, request.headers["accept-language"], request.headers.authorization]);
      answer(200, JSON.stringify(PRODUCT))(request, response);
    });

    expect(await metadataOf("7", locale)).toEqual({
      title: "Walnut desk",
      description: "Solid walnut.",
      alternates: localizedAlternates(locale, "/products/7"),
      openGraph: { title: "Walnut desk", description: "Solid walnut.", images: [{ url: "https://media.example.test/desk.webp", alt: "Desk" }] },
    });
    expect(requests).toEqual([["/api/products/products/7/", locale, undefined]]);
  });

  /* The API gives the same 404 for a product that is missing, hidden, unpublished or not approved. */
  it.each(LOCALES)("keeps a product the API answers with 404 out of the index (%s)", async (locale) => {
    await apiAnswers(answer(404, '{"detail":"No Product matches the given query."}'));

    expect(await metadataOf("7", locale)).toEqual({ title: NOT_FOUND[locale], robots: { index: false } });
  });

  it.each(["0", "007", "-1", "1.5", "abc", "7/../8", "12345678901234567890"])("treats the impossible id %s as missing without asking the API", async (id) => {
    const asked = vi.fn();
    await apiAnswers(asked);

    expect(await metadataOf(id)).toEqual({ title: NOT_FOUND.en, robots: { index: false } });
    expect(asked).not.toHaveBeenCalled();
  });
});

describe("metadata of a product page while the API fails", () => {
  /** The layout supplies the general title and description. Nothing says that the product is missing. */
  const temporary = { alternates: localizedAlternates("en", "/products/7") };

  it.each([400, 401, 403, 408, 429, 500, 502, 503, 504])("does not call the product missing after status %i", async (status) => {
    await apiAnswers(answer(status, "<!doctype html><title>Server Error</title>", "text/html"));

    expect(await metadataOf("7")).toEqual(temporary);
  });

  it.each([
    ["an HTML page", "<!doctype html><title>Maintenance</title>"],
    ["cut-off JSON", '{"id": 7, "name": "Wal'],
    ["null", "null"],
    ["an object that is no product", '{"detail": "Try again later."}'],
  ])("does not call the product missing when a successful answer holds %s", async (_name, body) => {
    await apiAnswers(answer(200, body));

    expect(await metadataOf("7")).toEqual(temporary);
  });

  it("does not call the product missing when the API does not answer in time", async () => {
    const limit = AbortSignal.timeout.bind(AbortSignal);
    const timeout = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => limit(50));
    await apiAnswers(() => undefined);

    expect(await metadataOf("7")).toEqual(temporary);
    expect(timeout).toHaveBeenCalledWith(3000);
  });

  it("does not call the product missing when the connection fails or is redirected", async () => {
    await apiAnswers((request) => request.socket.destroy());
    expect(await metadataOf("7")).toEqual(temporary);

    api!.removeAllListeners("request").on("request", (_request, response) => response.writeHead(302, { location: "/login" }).end());
    expect(await metadataOf("7")).toEqual(temporary);
  });
});
