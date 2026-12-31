"use client";

import { TableScroll } from "@/components/ui/table-scroll";
import { useTranslations } from "next-intl";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";

import type { ProductVariant } from "@/features/products/types";
import { Layers, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { controlStyles } from "@/components/ui/input";
import { Ltr } from "@/components/ui/ltr";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import {
  createSellerProductVariant,
  deleteSellerProductVariant,
  getSellerProductVariants,
  updateSellerProductVariant,
} from "../api";
import type { SellerProductVariantPayload } from "../types";

type SellerProductVariantsManagerProps = {
  productId: number | string;
};

type FormState = {
  name: string;
  sku: string;
  price: string;
  compare_price: string;
  stock: string;
  is_default: boolean;
};

const initialForm: FormState = {
  name: "",
  sku: "",
  price: "",
  compare_price: "",
  stock: "0",
  is_default: false,
};

function emptyToNull(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function mapFormToPayload(form: FormState): SellerProductVariantPayload {
  return {
    name: form.name.trim(),
    sku: form.sku.trim(),
    price: form.price.trim(),
    compare_price: emptyToNull(form.compare_price),
    stock: Number(form.stock || 0),
    is_default: form.is_default,
  };
}

function mapVariantToForm(variant: ProductVariant): FormState {
  return {
    name: variant.name,
    sku: variant.sku,
    price: variant.price,
    compare_price: variant.compare_price ?? "",
    stock: String(variant.stock),
    is_default: variant.is_default,
  };
}

export function SellerProductVariantsManager({
  productId,
}: SellerProductVariantsManagerProps) {
  const t = useTranslations("sellerProducts");
  const common = useTranslations("common.actions");
  const format = useFormat();
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [form, setForm] = useState<FormState>(initialForm);
  const [editingVariantId, setEditingVariantId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingVariantId, setDeletingVariantId] = useState<number | null>(
    null,
  );
  const [error, setError] = useState("");

  async function loadVariants() {
    setError("");

    const data = await getSellerProductVariants(String(productId));
    setVariants(data);
  }

  useEffect(() => {
    let isMounted = true;

    async function loadInitialVariants() {
      setIsLoading(true);
      setError("");

      try {
        const data = await getSellerProductVariants(String(productId));

        if (isMounted) {
          setVariants(data);
        }
      } catch (loadError) {
        if (isMounted) {
          setError(getApiErrorMessage(loadError));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadInitialVariants();

    return () => {
      isMounted = false;
    };
  }, [productId]);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value, type, checked } = event.target;

    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function handleEditVariant(variant: ProductVariant) {
    setEditingVariantId(variant.id);
    setForm(mapVariantToForm(variant));
    setError("");
  }

  function handleCancelEdit() {
    setEditingVariantId(null);
    setForm(initialForm);
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setIsSubmitting(true);

    try {
      const payload = mapFormToPayload(form);

      if (editingVariantId) {
        await updateSellerProductVariant(editingVariantId, payload);
      } else {
        await createSellerProductVariant(String(productId), payload);
      }

      setEditingVariantId(null);
      setForm(initialForm);

      await loadVariants();
    } catch (variantError) {
      setError(getApiErrorMessage(variantError));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteVariant(variantId: number) {
    const confirmed = window.confirm(t("variants.deleteConfirm"));

    if (!confirmed) {
      return;
    }

    setError("");
    setDeletingVariantId(variantId);

    try {
      await deleteSellerProductVariant(variantId);
      await loadVariants();
    } catch (deleteError) {
      setError(getApiErrorMessage(deleteError));
    } finally {
      setDeletingVariantId(null);
    }
  }

  const fieldId = (name: string) => `variant-${productId}-${name}`;

  return (
    <Card>
      <CardHeader eyebrow={t("variants.eyebrow")} title={t("variants.title")}
        description={t("variants.description")} />

      {error ? <Notice tone="danger" className="mt-5">{error}</Notice> : null}

      <form onSubmit={handleSubmit} className={`mt-5 grid gap-4 rounded-xl border p-4 sm:grid-cols-2 ${editingVariantId ? "border-ember-200 bg-ember-50/50" : "border-dashed border-line-strong bg-sunken/40"}`}>
        <p className="text-sm font-semibold text-foreground sm:col-span-2">{editingVariantId ? t("variants.editTitle") : t("variants.addTitle")}</p>
        <div className="grid gap-1.5">
          <label htmlFor={fieldId("name")} className="text-sm font-medium text-foreground">{t("variants.fields.name")}</label>
          <input id={fieldId("name")} name="name" value={form.name} onChange={handleChange} required placeholder={t("variants.fields.namePlaceholder")} className={controlStyles} />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={fieldId("sku")} className="text-sm font-medium text-foreground">{t("variants.fields.sku")}</label>
          {/* The placeholder is an example SKU, a technical code that is never translated. */}
          <input id={fieldId("sku")} name="sku" value={form.sku} onChange={handleChange} required placeholder="KB-RED-001" data-ltr className={`${controlStyles} font-mono`} />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={fieldId("price")} className="text-sm font-medium text-foreground">{t("variants.fields.price")}</label>
          <input id={fieldId("price")} name="price" type="number" inputMode="decimal" min="0" step="any" value={form.price} onChange={handleChange} required className={controlStyles} />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={fieldId("compare")} className="text-sm font-medium text-foreground">{t("variants.fields.comparePrice")}</label>
          <input id={fieldId("compare")} name="compare_price" type="number" inputMode="decimal" min="0" step="any" value={form.compare_price} onChange={handleChange} className={controlStyles} />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={fieldId("stock")} className="text-sm font-medium text-foreground">{t("variants.fields.stock")}</label>
          <input id={fieldId("stock")} name="stock" type="number" inputMode="numeric" min="0" value={form.stock} onChange={handleChange} required className={controlStyles} />
        </div>
        <label className="flex min-h-11 items-center gap-3 self-end text-sm font-medium text-foreground">
          <input name="is_default" type="checkbox" checked={form.is_default} onChange={handleChange} className="size-4" />
          {t("variants.fields.isDefault")}
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" loading={isSubmitting}>
            {!isSubmitting && !editingVariantId && <Plus size={15} aria-hidden="true" />}
            {isSubmitting ? t("variants.saving") : editingVariantId ? t("variants.save") : t("variants.create")}
          </Button>
          {editingVariantId ? <Button variant="secondary" onClick={handleCancelEdit}>{t("variants.cancelEdit")}</Button> : null}
        </div>
      </form>

      <div className="mt-6" aria-live="polite">
        {isLoading ? (
          <div role="status" className="grid gap-2">
            <span className="sr-only">{t("variants.loading")}</span>
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
          </div>
        ) : null}

        {!isLoading && !variants.length ? (
          <EmptyState className="py-10" icon={<Layers size={22} />} title={t("variants.emptyTitle")} description={t("variants.emptyDescription")} />
        ) : null}

        {variants.length ? (
          <TableScroll label={t("variants.tableCaption")} className="rounded-xl border border-line">
            <table className="mb-table min-w-[36rem]">
              <caption className="sr-only">{t("variants.tableCaption")}</caption>
              <thead><tr>
                <th scope="col">{t("variants.columns.variant")}</th>
                <th scope="col" className="text-end">{t("variants.columns.price")}</th>
                <th scope="col" className="text-end">{t("variants.columns.stock")}</th>
                <th scope="col" className="text-end">{t("variants.columns.actions")}</th>
              </tr></thead>
              <tbody>
                {variants.map((variant) => (
                  <tr key={variant.id} className={editingVariantId === variant.id ? "[&>td]:!bg-ember-50/60" : ""}>
                    <td>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">{variant.name}</span>
                        {variant.is_default ? <Badge tone="success">{t("variants.default")}</Badge> : null}
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-muted">{t.rich("variants.sku", { sku: variant.sku, code: (chunks) => <Ltr>{chunks}</Ltr> })}</p>
                    </td>
                    <td className="text-end font-medium text-foreground">{format.amount(variant.final_price || variant.price)}</td>
                    <td className={`text-end ${variant.stock <= 0 ? "font-medium text-danger" : "text-slate-700"}`}>{format.number(variant.stock)}{variant.stock <= 0 && <span className="sr-only"> {t("variants.outOfStock")}</span>}</td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <Button size="small" variant="secondary" onClick={() => handleEditVariant(variant)}>{common("edit")}</Button>
                        <Button size="small" variant="quiet" onClick={() => void handleDeleteVariant(variant.id)} loading={deletingVariantId === variant.id}
                          className="text-danger hover:bg-danger-soft hover:text-danger">
                          {deletingVariantId === variant.id ? t("deleting") : common("delete")}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        ) : null}
      </div>
    </Card>
  );
}
