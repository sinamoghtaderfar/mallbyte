"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { apiClient } from "@/lib/api/client";
import type { ProductCategory } from "../types";
import { navigateCatalog } from "../url-state";
import { CategoryArtwork } from "./category-artwork";

export function CategoryIntroduction({ target, initial }: { target?: string; initial?: ProductCategory }) {
  const t = useTranslations("products.categoryIntroduction");
  const [fetched, setCategory] = useState<ProductCategory>();
  const category = initial && String(initial.id) === target ? initial : fetched;
  useEffect(() => {
    if ((initial && String(initial.id) === target) || !target || !/^[1-9]\d*$/.test(target)) return;
    let current = true;
    void apiClient.get<ProductCategory>(`/api/products/categories/${target}/`)
      .then(({ data }) => { if (current) setCategory(data); })
      .catch(() => { if (current) setCategory(undefined); });
    return () => { current = false; };
  }, [target, initial]);
  if (!category || String(category.id) !== target) return null;
  return <section aria-label={t("label")} className="mb-6 flex items-center gap-4 rounded-2xl border border-line p-3">
    <div className="relative isolate aspect-[5/4] w-20 shrink-0 overflow-hidden rounded-xl sm:w-28">
      <CategoryArtwork image={category.image} variants={category.image_variants} />
    </div>
    <div className="min-w-0">
      <h2 className="mb-display break-words text-2xl">{category.name}</h2>
      {!!category.children?.length && <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
        {category.children.map((child) => <Link key={child.id} href={`/products?category=${child.id}`}
          className="underline-offset-4 hover:underline" onNavigate={(event) => {
            event.preventDefault();
            navigateCatalog({ filters: { category: String(child.id) }, page: 1, pageSize: 20 });
          }}>{child.name}</Link>)}
      </div>}
    </div>
  </section>;
}
