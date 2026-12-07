import { AxiosError } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/lib/api/client";

import { createTranslationClient } from "../api";
import { CMS_TRANSLATION_FIELDS, isCmsTranslatable, translatable } from "../resources";

vi.mock("@/lib/api/client", () => ({
  apiClient: { get: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const get = vi.mocked(apiClient.get);
const put = vi.mocked(apiClient.put);
const remove = vi.mocked(apiClient.delete);

beforeEach(() => vi.resetAllMocks());

describe("translation API client", () => {
  const client = createTranslationClient("/api/products/categories/4", ["name", "description"] as const);

  it("reads the collection and normalizes rows to the configured fields", async () => {
    get.mockResolvedValue({
      data: {
        original_language: "fa",
        languages: [
          { language: "fa", state: "original", updated_at: null },
          { language: "en", state: "draft", updated_at: "2026-12-01T10:00:00Z" },
          { language: "xx", state: "unknown", updated_at: null },
        ],
        translations: [{ language: "en", status: "draft", name: "Phones", description: null, created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z", published_at: null, extra: "ignored" }],
      },
    } as never);

    const collection = await client.list();

    expect(get).toHaveBeenCalledWith("/api/products/categories/4/translations/", { signal: undefined });
    expect(collection.original_language).toBe("fa");
    expect(collection.languages).toEqual([
      { language: "fa", state: "original", updated_at: null },
      { language: "en", state: "draft", updated_at: "2026-12-01T10:00:00Z" },
    ]);
    expect(collection.translations[0]).toEqual({
      language: "en", status: "draft", name: "Phones", description: "",
      created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z", published_at: null,
    });
  });

  it("treats an unknown original language as null", async () => {
    get.mockResolvedValue({ data: { original_language: "", languages: [], translations: [] } } as never);
    await expect(client.list()).resolves.toMatchObject({ original_language: null });
  });

  it("returns null for a language without a translation", async () => {
    const error = new AxiosError("Not found", "ERR_BAD_REQUEST", undefined, undefined, { status: 404, data: {}, statusText: "Not Found", headers: {}, config: { headers: {} } } as never);
    get.mockRejectedValue(error);
    await expect(client.get("de")).resolves.toBeNull();
    expect(get).toHaveBeenCalledWith("/api/products/categories/4/translations/de/", { signal: undefined });
  });

  it("saves only the status and translated fields and reports creation", async () => {
    put.mockResolvedValue({ status: 201, data: { language: "de", status: "draft", name: "Telefone", description: "" } } as never);
    const input = { status: "draft", name: "Telefone", language: "en", published_at: "x" } as never;

    const result = await client.save("de", input);

    expect(put).toHaveBeenCalledWith("/api/products/categories/4/translations/de/", { status: "draft", name: "Telefone" });
    expect(result.created).toBe(true);
    expect(result.translation).toMatchObject({ language: "de", name: "Telefone", description: "" });
  });

  it("deletes one language", async () => {
    remove.mockResolvedValue({ status: 204 } as never);
    await client.remove("tr");
    expect(remove).toHaveBeenCalledWith("/api/products/categories/4/translations/tr/");
  });
});

describe("translatable resources", () => {
  it("builds the documented base paths and field lists", () => {
    expect(translatable.product(12).client.base).toBe("/api/products/products/12");
    expect(translatable.product(12).client.fields).toEqual(["name", "short_description", "description", "meta_title", "meta_description"]);
    expect(translatable.category(3).client.base).toBe("/api/products/categories/3");
    expect(translatable.brand(5).client.fields).toEqual(["name", "description"]);
    expect(translatable.sellerStore().client.base).toBe("/api/auth/seller/store");
    expect(translatable.sellerStore().client.fields).toEqual(["description"]);
    expect(translatable.cms("navigation-items", 8).client.base).toBe("/api/content/navigation-items/8");
    expect(CMS_TRANSLATION_FIELDS.pages.map((field) => field.name)).toEqual(["title", "excerpt", "content", "meta_title", "meta_description", "meta_keywords"]);
  });

  it("reuses one resource per record so components can create it while rendering", () => {
    expect(translatable.product(12)).toBe(translatable.product("12"));
  });

  it("knows which CMS resources are translatable", () => {
    expect(isCmsTranslatable("faqs")).toBe(true);
    expect(isCmsTranslatable("navigation")).toBe(false);
  });
});
