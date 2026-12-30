"use client";

import { TableScroll } from "@/components/ui/table-scroll";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ListPager, useServerPage } from "@/components/ui/server-page";
import { useEffect, useState } from "react";

import { useAuthStore } from "@/features/auth/auth-store";
import {
  getStocks,
  getWarehouses,
  type StockListItem,
  type StockMovementDetail,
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
  const [revision, setRevision] = useState(0);
  const warehouseList = useServerPage(getWarehouses);
  const warehouses = warehouseList.data?.results ?? [];
  const [permissions, setPermissions] = useState<string[]>([]);

  const [search, setSearch] = useState("");
  const [warehouseFilter, setWarehouseFilter] = useState("all");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [selectedStock, setSelectedStock] = useState<StockListItem | null>(
    null,
  );

  const stockList = useServerPage(getStocks, {
    summary: 1, search: search.trim() || undefined, low_stock: lowStockOnly || undefined,
    warehouse: warehouseFilter === "all" ? undefined : warehouseFilter,
  }, true, revision);
  const stocks = stockList.data?.results ?? [];
  const summary = stockList.data?.summary;
  const isLoading = stockList.loading;
  const [permissionError, setPermissionError] = useState("");
  const [message, setMessage] = useState("");

  const canManageInventory =
    isSuperuser || permissions.includes("manage_inventory");

  useEffect(() => {
    let cancelled = false;

    // Inventory reads can succeed independently of action permissions.
    void getMyPermissions().then(
      result => { if (!cancelled) setPermissions(result.permissions); },
      reason => { if (!cancelled) setPermissionError(getApiErrorMessage(reason)); },
    );

    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function refreshInventoryData() {
    setRevision(value => value + 1);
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

  const lowStockCount = summary?.low;

  return (
    <>
      <main className="grid min-w-0 grid-cols-1 gap-6">
        <PageHeader eyebrow={t("list.eyebrow")} title={t("list.title")}
          description={t("list.description")}
          actions={<Link href="/admin" className={buttonStyles({ variant: "secondary" })}>{t("list.dashboard")}</Link>} />

        {permissionError && <Notice tone="danger">{t("list.permissionsError", { error: permissionError })}</Notice>}
        {stockList.error && <Notice tone="danger">{stockList.error}</Notice>}
        {warehouseList.error && <Notice tone="danger">{warehouseList.error}</Notice>}
        {message ? <Notice tone="success">{message}</Notice> : null}

        <section aria-label={t("list.summaryLabel")} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {isLoading ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[7.5rem] rounded-2xl" />) : summary && <>
            <StatCard label={t("list.totalStock")} value={format.number(summary.total)} hint={t("list.acrossRecords", { count: summary.records })} icon={<Boxes size={16} />} />
            <StatCard label={t("list.available")} value={format.number(summary.available)} hint={t("list.availableHint")} icon={<PackageCheck size={16} />} />
            <StatCard label={t("list.reserved")} value={format.number(summary.reserved)} hint={t("list.reservedHint")} icon={<Lock size={16} />} />
            <StatCard label={t("list.lowStock")} value={format.number(summary.low)} hint={t("list.lowStockHint")} icon={<AlertTriangle size={16} />} tone={lowStockCount ? "brand" : "default"} />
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
              <div>
              <Select aria-label={t("list.warehouseFilter")} value={warehouseFilter} onChange={(event) => setWarehouseFilter(event.target.value)}>
                <option value="all">{t("list.allWarehouses")}</option>
                {warehouseFilter !== "all" && !warehouses.some(row => String(row.id) === warehouseFilter) &&
                  <option value={warehouseFilter}>{format.number(Number(warehouseFilter))}</option>}
                {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name} ({warehouse.code})</option>)}
              </Select>
              <ListPager list={warehouseList} label={t("list.warehouseFilter")} />
              </div>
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
          ) : stocks.length === 0 ? (
            <div className="border-t border-line p-5">
              <EmptyState className="py-10" icon={<PackageSearch size={22} />} title={t("list.emptyTitle")}
                description={t("list.emptyDescription")} />
            </div>
          ) : (
            <TableScroll label={t("list.stockTitle")} className="relative border-t border-line">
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
                  {stocks.map((stock) => {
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
            </TableScroll>
          )}

          {!isLoading && stocks.length > 0 ? (
            <p className="border-t border-line px-5 py-3 text-xs text-muted" aria-live="polite" data-numeric>
              {t("list.showing", { shown: format.number(stocks.length), total: stockList.data?.count ?? 0 })}
            </p>
          ) : null}
          <ListPager list={stockList} label={t("list.stockTitle")} />
        </Card>

        <StockTransfersPanel
          key={`${userId}:${isSuperuser}`}
          permissions={permissions}
          onInventoryChanged={refreshInventoryData}
        />

        <StockMovementHistory
          revision={revision}
          warehouses={warehouses}
          warehousePager={<ListPager list={warehouseList} label={t("history.warehouseFilter")} />}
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
