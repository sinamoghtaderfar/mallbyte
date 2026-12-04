import { SiteShell } from "@/components/layout/site-shell";
import { getCatalogHeader } from "@/features/products/catalog-header";
import { ProductList } from "@/features/products/components/product-list";

export default async function ProductsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
    else if (value?.length) params.set(key, value[0]);
  }
  const header = await getCatalogHeader(params.get("category") ?? "");
  return (
    <SiteShell promotions globalBanners={header?.globalBanners}>
      <main className="mb-container pb-24 pt-10 sm:pt-14">
        <ProductList key={header?.target} initialSearch={params.size ? "?" + params.toString() : ""} header={header} />
      </main>
    </SiteShell>
  );
}
