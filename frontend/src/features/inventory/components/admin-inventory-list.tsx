"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { useAuthStore } from "@/features/auth/auth-store";
import {
  getStockMovements,
  getStocks,
  getWarehouses,
  type StockListItem,
  type StockMovementDetail,
  type StockMovementListItem,
  type WarehouseListItem,
} from "@/features/inventory/api";
import { StockAdjustmentModal } from "@/features/inventory/components/stock-adjustment-modal";
import { StockMovementHistory } from "@/features/inventory/components/stock-movement-history";
import { StockTransfersPanel } from "@/features/inventory/components/stock-transfers-panel";
import { getMyPermissions } from "@/features/rbac/api";
import { AlertTriangle, Boxes, Lock, PackageCheck, PackageSearch, Search, SlidersHorizontal } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

/** A load error; permission failures get a translated prefix when rendered. */
type ErrorPart = { message: string; permissions?: true };

export function AdminInventoryList() {
  const t = useTranslations("inventory.list");
  const user = useAuthStore((state) => state.user);

  // A new account gets a fresh component, including fresh permissions,
  // inventory data, selected stock, and transfer panel state.
  if (!user) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-10 text-sm text-slate-500">
        {t("signIn")}
      </main>
    );
  }

  return (
    <AdminInventoryContent
      key={`${user.id}:${Boolean(user.is_superuser)}`}
      userId={user.id}
      isSuperuser={Boolean(user.is_superuser)}
    />
  );
}

function AdminInventoryContent({
  userId,
  isSuperuser,
}: {
  userId: number;
  isSuperuser: boolean;
}) {
  const t = useTranslations("inventory");
  const format = useFormat();
  const [stocks, setStocks] = useState<StockListItem[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseListItem[]>([]);
  const [movements, setMovements] = useState<StockMovementListItem[]>([]);

  const [permissions, setPermissions] = useState<string[]>([]);

  const [search, setSearch] = useState("");
  const [warehouseFilter, setWarehouseFilter] = useState("all");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [selectedStock, setSelectedStock] = useState<StockListItem | null>(
    null,
  );

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ErrorPart[]>([]);
  const [message, setMessage] = useState("");

  const canManageInventory =
    isSuperuser || permissions.includes("manage_inventory");

  useEffect(() => {
    let cancelled = false;

    async function loadInventory() {
      // Permissions are independent of the read-only inventory requests.
      // If RBAC is unavailable, fail closed for Adjust while still showing
      // the stock information that was retrieved successfully.
      const [stockResult, warehouseResult, movementResult, permissionResult] =
        await Promise.allSettled([
          getStocks(),
          getWarehouses(),
          getStockMovements(),
          getMyPermissions(),
        ]);

      if (cancelled) return;

      const errors: ErrorPart[] = [];

      if (stockResult.status === "fulfilled") {
        setStocks(stockResult.value);
      } else {
        errors.push({ message: getApiErrorMessage(stockResult.reason) });
      }

      if (warehouseResult.status === "fulfilled") {
        setWarehouses(warehouseResult.value);
      } else {
        errors.push({ message: getApiErrorMessage(warehouseResult.reason) });
      }

      if (movementResult.status === "fulfilled") {
        setMovements(movementResult.value);
      } else {
        errors.push({ message: getApiErrorMessage(movementResult.reason) });
      }

      if (permissionResult.status === "fulfilled") {
        setPermissions(permissionResult.value.permissions);
      } else {
        // Never grant write actions when permission verification fails.
        setPermissions([]);
        errors.push({
          message: getApiErrorMessage(permissionResult.reason),
          permissions: true,
        });
      }

      setError(errors);
      setIsLoading(false);
    }

    void loadInventory();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function refreshInventoryData() {
    try {
      setError([]);

      const [stockData, movementData] = await Promise.all([
        getStocks(),
        getStockMovements(),
      ]);

      setStocks(stockData);
      setMovements(movementData);
    } catch (caughtError) {
      setError([{ message: getApiErrorMessage(caughtError) }]);
    }
  }

  async function handleMovementCreated(movement: StockMovementDetail) {
    setMessage(
      t("list.stockUpdated", {
        product: movement.product_name,
        before: format.number(movement.before_quantity),
        after: format.number(movement.after_quantity),
      }),
    );

    setSelectedStock(null);

    await refreshInventoryData();
  }

  const filteredStocks = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return stocks.filter((stock) => {
      const matchesSearch =
        !normalizedSearch ||
        stock.product_name.toLowerCase().includes(normalizedSearch) ||
        stock.product_sku.toLowerCase().includes(normalizedSearch) ||
        stock.warehouse_name.toLowerCase().includes(normalizedSearch) ||
        stock.warehouse_code.toLowerCase().includes(normalizedSearch);

      const matchesWarehouse =
        warehouseFilter === "all" ||
        stock.warehouse === Number(warehouseFilter);

      const matchesLowStock = !lowStockOnly || stock.is_low_stock;

      return matchesSearch && matchesWarehouse && matchesLowStock;
    });
  }, [stocks, search, warehouseFilter, lowStockOnly]);

  const totalQuantity = stocks.reduce(
    (total, stock) => total + stock.quantity,
    0,
  );

  const reservedQuantity = stocks.reduce(
    (total, stock) => total + stock.reserved_quantity,
    0,
  );

  const availableQuantity = stocks.reduce(
    (total, stock) => total + stock.available_quantity,
    0,
  );

  const lowStockCount = stocks.filter((stock) => stock.is_low_stock).length;

  return (
    <>
      <main className="grid gap-6">
        <PageHeader eyebrow={t("list.eyebrow")} title={t("list.title")}
          description={t("list.description")}
          actions={<Link href="/admin" className={buttonStyles({ variant: "secondary" })}>{t("list.dashboard")}</Link>} />

        {error.length ? (
          <Notice tone="danger">
            {error
              .map((part) => (part.permissions ? t("list.permissionsError", { error: part.message }) : part.message))
              .join(" ")}
          </Notice>
        ) : null}
        {message ? <Notice tone="success">{message}</Notice> : null}

        <section aria-label={t("list.summaryLabel")} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {isLoading ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[7.5rem] rounded-2xl" />) : <>
            <StatCard label={t("list.totalStock")} value={format.number(totalQuantity)} hint={t("list.acrossRecords", { count: stocks.length })} icon={<Boxes size={16} />} />
            <StatCard label={t("list.available")} value={format.number(availableQuantity)} hint={t("list.availableHint")} icon={<PackageCheck size={16} />} />
            <StatCard label={t("list.reserved")} value={format.number(reservedQuantity)} hint={t("list.reservedHint")} icon={<Lock size={16} />} />
            <StatCard label={t("list.lowStock")} value={format.number(lowStockCount)} hint={t("list.lowStockHint")} icon={<AlertTriangle size={16} />} tone={lowStockCount ? "brand" : "default"} />
          </>}
        </section>

        <Card padded={false} className="overflow-hidden">
          <div className="grid gap-4 p-5 sm:p-6">
            <CardHeader title={t("list.stockTitle")} description={t("list.stockDescription")} />
            <div role="search" aria-label={t("list.filterLabel")} className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_15rem_auto]">
              <div className="relative">
                <Search size={17} className="pointer-events-none absolute top-1/2 start-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <Input type="search" aria-label={t("list.searchLabel")} value={search} onChange={(event) => setSearch(event.target.value)}
                  placeholder={t("list.searchPlaceholder")} className="ps-10" />
              </div>
              <Select aria-label={t("list.warehouseFilter")} value={warehouseFilter} onChange={(event) => setWarehouseFilter(event.target.value)}>
                <option value="all">{t("list.allWarehouses")}</option>
                {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name} ({warehouse.code})</option>)}
              </Select>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line-strong/80 bg-surface px-3.5 text-sm font-medium text-foreground shadow-xs">
                <input type="checkbox" checked={lowStockOnly} onChange={(event) => setLowStockOnly(event.target.checked)} className="size-4" />
                {t("list.lowStockOnly")}
              </label>
            </div>
          </div>

          {isLoading ? (
            <div role="status" className="grid gap-2 border-t border-line p-5">
              <span className="sr-only">{t("list.loading")}</span>
              {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
            </div>
          ) : filteredStocks.length === 0 ? (
            <div className="border-t border-line p-5">
              <EmptyState className="py-10" icon={<PackageSearch size={22} />} title={t("list.emptyTitle")}
                description={t("list.emptyDescription")} />
            </div>
          ) : (
            <div className="overflow-x-auto border-t border-line">
              <table className="mb-table min-w-[60rem]">
                <thead>
                  <tr>
                    <th scope="col">{t("list.columns.product")}</th>
                    <th scope="col">{t("list.columns.warehouse")}</th>
                    <th scope="col" className="text-end">{t("list.columns.total")}</th>
                    <th scope="col" className="text-end">{t("list.columns.reserved")}</th>
                    <th scope="col" className="text-end">{t("list.columns.available")}</th>
                    <th scope="col" className="text-end">{t("list.columns.threshold")}</th>
                    <th scope="col">{t("list.columns.status")}</th>
                    <th scope="col"><span className="sr-only">{t("list.columns.actions")}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStocks.map((stock) => {
                    const ratio = stock.quantity > 0 ? Math.min(100, (stock.available_quantity / stock.quantity) * 100) : 0;
                    return (
                      <tr key={stock.id}>
                        <td>
                          <p className="font-medium text-foreground">{stock.product_name}</p>
                          <p className="mt-0.5 font-mono text-xs text-muted">{t.rich("sku", { sku: stock.product_sku, ltr: (chunks) => <Ltr>{chunks}</Ltr> })}</p>
                          <p className="mt-0.5 text-xs text-muted">{t("list.updated", { date: format.dateTime(stock.last_updated) })}</p>
                        </td>
                        <td>
                          <p className="font-medium text-slate-800">{stock.warehouse_name}</p>
                          <p className="mt-0.5 font-mono text-xs text-muted"><Ltr>{stock.warehouse_code}</Ltr></p>
                        </td>
                        <td className="text-end text-slate-800">{format.number(stock.quantity)}</td>
                        <td className="text-end text-muted">{format.number(stock.reserved_quantity)}</td>
                        <td className="text-end">
                          <span className="font-semibold text-foreground">{format.number(stock.available_quantity)}</span>
                          <span className="mt-1.5 ms-auto block h-1 w-16 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                            <span className={`block h-full rounded-full ${stock.is_low_stock ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${ratio}%` }} />
                          </span>
                        </td>
                        <td className="text-end text-muted">{format.number(stock.low_stock_threshold)}</td>
                        <td>
                          {stock.is_low_stock ? <Badge tone="warning" dot>{t("list.lowStock")}</Badge> : <Badge tone="success" dot>{t("list.healthy")}</Badge>}
                        </td>
                        <td className="text-end">
                          {canManageInventory ? (
                            <Button size="small" variant="secondary"
                              onClick={() => { setMessage(""); setSelectedStock(stock); }}>
                              <SlidersHorizontal size={15} aria-hidden="true" />{t("list.adjust")}
                            </Button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!isLoading && stocks.length > 0 ? (
            <p className="border-t border-line px-5 py-3 text-xs text-muted" aria-live="polite" data-numeric>
              {t("list.showing", { shown: format.number(filteredStocks.length), total: stocks.length })}
            </p>
          ) : null}
        </Card>

        <StockTransfersPanel
          key={`${userId}:${isSuperuser}`}
          stocks={stocks}
          warehouses={warehouses}
          onInventoryChanged={refreshInventoryData}
        />

        <StockMovementHistory
          movements={movements}
          warehouses={warehouses}
          isLoading={isLoading}
        />
      </main>

      {selectedStock && canManageInventory ? (
        <StockAdjustmentModal
          key={selectedStock.id}
          stock={selectedStock}
          onClose={() => setSelectedStock(null)}
          onCreated={handleMovementCreated}
        />
      ) : null}
    </>
  );
}
