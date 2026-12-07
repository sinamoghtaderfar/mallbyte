import { getPublicApiBaseUrl } from "@/lib/api/origin";
import type { ContentBanner } from "@/features/content/types";
import type { ProductCategory } from "./types";

export type CatalogHeader = {
  target: string;
  category?: ProductCategory;
  categoryBanners?: ContentBanner[];
  globalBanners?: ContentBanner[];
};

/** Anonymous, request-scoped reads. Only media URLs owned by the internal
 * API need translating for hydration in a customer's browser. The route locale
 * is sent as Accept-Language so the API can return localized content. */
export async function getCatalogHeader(
  target: string,
  locale: string,
): Promise<CatalogHeader | undefined> {
  if (!/^[1-9]\d{0,18}$/.test(target)) return;
  const root =
    process.env.INTERNAL_API_BASE_URL?.replace(/\/$/, "") ||
    getPublicApiBaseUrl();

  async function read<T>(path: string): Promise<T | undefined> {
    try {
      const response = await fetch(root + path, {
        cache: "no-store",
        headers: { "Accept-Language": locale },
        redirect: "error",
        signal: AbortSignal.timeout(2000),
      });
      if (response.ok) return (await response.json()) as T;
    } catch {
      /* The client slot can retry a transient outage after hydration. */
    }
  }

  const media = (url: string) =>
    url.startsWith(root + "/media/") ? url.slice(root.length) : url;
  function banners(rows?: ContentBanner[]) {
    return Array.isArray(rows)
      ? rows
          .filter((row) => typeof row?.image === "string")
          .map((row) => ({
            ...row,
            image: media(row.image),
            mobile_image: row.mobile_image && media(row.mobile_image),
          }))
      : undefined;
  }
  const slots = "/api/content/banners/storefront/?placement=";
  const [category, contextual, global] = await Promise.all([
    read<ProductCategory>(`/api/products/categories/${target}/`),
    read<ContentBanner[]>(slots + "category_top&category=" + target),
    read<ContentBanner[]>(slots + "global"),
  ]);
  return {
    target,
    category: category && {
      ...category,
      image: category.image && media(category.image),
    },
    categoryBanners: banners(contextual),
    globalBanners: banners(global),
  };
}
