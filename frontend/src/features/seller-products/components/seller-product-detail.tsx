"use client";

import { Link, useRouter } from "@/i18n/navigation";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import type { ProductDetail } from "@/features/products/types";
import { ArrowLeft, Boxes, Eye, Lock, PackageX, Pencil, Tag, Trash2 } from "lucide-react";

import { StatusBadge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { DetailList } from "@/components/ui/data-display";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import { deleteSellerProduct, getSellerProduct } from "../api";
import { SellerProductImagesManager } from "./seller-product-images-manager";
import { SellerProductVariantsManager } from "./seller-product-variants-manager";

const STATUS_HELP = ["pending", "approved", "rejected"] as const;

export function SellerProductDetail() {
  const t = useTranslations("sellerProducts");
  const format = useFormat();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const productId = params.id;

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadProduct() {
      setIsLoading(true);
      setError("");
      setDeleteError("");

      try {
        const data = await getSellerProduct(productId);

        if (isMounted) {
          setProduct(data);
        }
      } catch (productError) {
        if (isMounted) {
          setError(getApiErrorMessage(productError));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadProduct();

    return () => {
      isMounted = false;
    };
  }, [productId]);

  async function handleDeleteProduct() {
    const confirmed = window.confirm(t("detail.deleteConfirm"));

    if (!confirmed) {
      return;
    }

    setDeleteError("");
    setIsDeleting(true);

    try {
      await deleteSellerProduct(productId);
      router.push("/seller/products");
    } catch (deleteProductError) {
      setDeleteError(getApiErrorMessage(deleteProductError));
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="grid gap-6" aria-busy="true">
        <p role="status" className="sr-only">{t("detail.loading")}</p>
        <Skeleton className="h-24 max-w-xl" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"><Skeleton className="h-96 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="grid max-w-2xl gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t("detail.loadErrorTitle")}</h1>
        <Notice tone="danger">{error}</Notice>
        <div><Link href="/seller/products" className={buttonStyles()}>{t("backToProducts")}</Link></div>
      </div>
    );
  }

  if (!product) {
    return (
      <EmptyState icon={<PackageX size={24} />} title={t("detail.notFoundTitle")}
        description={t("detail.notFoundDescription")}
        action={<Link href="/seller/products" className={buttonStyles({ variant: "secondary" })}>{t("backToProducts")}</Link>} />
    );
  }

  return (
    <div className="grid gap-6">
      <PageHeader eyebrow={t("detail.eyebrow")} title={product.name}
        description={product.short_description || product.description}
        crumbs={[{ href: "/seller/products", label: t("breadcrumbs.products") }, { label: t("breadcrumbs.productDetails") }]}
        actions={<>
          <Link href={`/seller/products/${product.id}/edit`} className={buttonStyles()}><Pencil size={15} aria-hidden="true" />{t("detail.editProduct")}</Link>
          <Button variant="secondary" onClick={handleDeleteProduct} loading={isDeleting}
            className="text-danger hover:border-danger-line hover:bg-danger-soft">
            {!isDeleting && <Trash2 size={15} aria-hidden="true" />}{isDeleting ? t("deleting") : t("detail.deleteProduct")}
          </Button>
        </>} />

      {deleteError ? <Notice tone="danger">{deleteError}</Notice> : null}

      <section aria-label={t("detail.metricsLabel")} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label={t("detail.metrics.price")} value={format.amount(product.final_price)} icon={<Tag size={16} />} tone="ink" />
        <StatCard label={t("detail.metrics.available")} value={format.number(product.available_stock)} icon={<Boxes size={16} />}
          hint={product.available_stock <= 0 ? t("detail.metrics.outOfStock") : undefined} />
        <StatCard label={t("detail.metrics.reserved")} value={format.number(product.reserved_stock)} icon={<Lock size={16} />} hint={t("detail.metrics.reservedHint")} />
        <StatCard label={t("detail.metrics.views")} value={format.number(product.views_count)} icon={<Eye size={16} />} />
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-6">
          <Card>
            <CardHeader title={t("detail.descriptionTitle")} />
            <p dir="auto" className="mt-3 max-w-[70ch] text-sm leading-7 whitespace-pre-line text-slate-700">{product.description}</p>
          </Card>
          <SellerProductImagesManager productId={product.id} />
          <SellerProductVariantsManager productId={product.id} />
        </div>

        <aside className="grid gap-6 lg:sticky lg:top-24">
          <Card>
            <CardHeader title={t("detail.statusTitle")} action={<StatusBadge status={product.status} />} />
            <ul className="mt-4 grid gap-2.5 text-sm leading-6 text-muted">
              {STATUS_HELP.map((status) => <li key={status}>
                {t.rich(`detail.statusHelp.${status}`, { term: (chunks) => <span className="font-medium text-foreground">{chunks}</span> })}
              </li>)}
            </ul>
          </Card>
          <Card>
            <CardHeader title={t("detail.detailsTitle")} />
            <DetailList className="mt-4" columns={1} items={[
              { label: t("detail.fields.sku"), value: product.sku ? <Ltr>{product.sku}</Ltr> : null, mono: true },
              { label: t("detail.fields.category"), value: product.category_name || t("noCategory") },
              { label: t("detail.fields.brand"), value: product.brand_name || t("noBrand") },
              { label: t("detail.fields.barcode"), value: product.barcode ? <Ltr>{product.barcode}</Ltr> : t("detail.notSet"), mono: Boolean(product.barcode) },
            ]} />
          </Card>
          <Link href="/seller/products" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 underline-offset-4 hover:text-foreground hover:underline">
            <ArrowLeft size={15} aria-hidden="true" />{t("backToProducts")}
          </Link>
        </aside>
      </div>
    </div>
  );
}
