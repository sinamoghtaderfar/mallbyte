"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { Ltr } from "@/components/ui/ltr";
import {
  isStockMovementType,
  type StockMovementListItem,
  type WarehouseListItem,
} from "@/features/inventory/api";
import { useFormat } from "@/i18n/use-format";

type StockMovementHistoryProps = {
  movements: StockMovementListItem[];
  warehouses: WarehouseListItem[];
  isLoading: boolean;
};

export function StockMovementHistory({
  movements,
  warehouses,
  isLoading,
}: StockMovementHistoryProps) {
  const t = useTranslations("inventory");
  const format = useFormat();
  // Known movement types get a translated label; anything else keeps the API's own wording.
  const movementLabel = (type: string, display?: string) =>
    isStockMovementType(type) ? t(`movementTypes.${type}`) : display || type.replaceAll("_", " ");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [warehouseFilter, setWarehouseFilter] = useState("all");

  const filteredMovements = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return movements.filter((movement) => {
      const matchesSearch =
        !normalizedSearch ||
        movement.product_name.toLowerCase().includes(normalizedSearch) ||
        movement.product_sku.toLowerCase().includes(normalizedSearch) ||
        movement.reference_id.toLowerCase().includes(normalizedSearch) ||
        movement.reason.toLowerCase().includes(normalizedSearch);

      const matchesType =
        typeFilter === "all" || movement.movement_type === typeFilter;

      const matchesWarehouse =
        warehouseFilter === "all" ||
        movement.warehouse === Number(warehouseFilter);

      return matchesSearch && matchesType && matchesWarehouse;
    });
  }, [movements, search, typeFilter, warehouseFilter]);

  const movementTypes = Array.from(
    new Set(movements.map((movement) => movement.movement_type)),
  );

  return (
    <section className="mb-card min-w-0 overflow-hidden" aria-labelledby="movement-history-title">
      <div className="grid gap-4 p-5 sm:p-6">
        <div>
          <h2 id="movement-history-title" className="text-base font-semibold tracking-tight text-foreground">{t("history.title")}</h2>
          <p className="mt-1 text-sm text-muted">{t("history.description")}</p>
        </div>
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_13rem_13rem]">
          <input type="search" aria-label={t("history.searchLabel")} value={search} onChange={(event) => setSearch(event.target.value)}
            placeholder={t("history.searchPlaceholder")} className="mb-control" />
          <select aria-label={t("history.typeFilter")} value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="mb-control mb-select">
            <option value="all">{t("history.allTypes")}</option>
            {movementTypes.map((type) => <option key={type} value={type}>{movementLabel(type)}</option>)}
          </select>
          <select aria-label={t("history.warehouseFilter")} value={warehouseFilter} onChange={(event) => setWarehouseFilter(event.target.value)} className="mb-control mb-select">
            <option value="all">{t("history.allWarehouses")}</option>
            {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
          </select>
        </div>
      </div>

      {isLoading ? (
        <div role="status" className="grid gap-2 border-t border-line p-5">
          <span className="sr-only">{t("history.loading")}</span>
          {[0, 1, 2].map((i) => <div key={i} className="mb-skeleton h-12 rounded-lg" />)}
        </div>
      ) : filteredMovements.length === 0 ? (
        <div className="border-t border-line px-5 py-10 text-center">
          <p className="text-sm font-medium text-foreground">{t("history.emptyTitle")}</p>
          <p className="mt-1 text-xs text-muted">{t("history.emptyDescription")}</p>
        </div>
      ) : (
        <div className="overflow-x-auto border-t border-line">
          <table className="mb-table min-w-[64rem]">
            <thead>
              <tr>
                <th scope="col">{t("history.columns.product")}</th>
                <th scope="col">{t("history.columns.warehouse")}</th>
                <th scope="col">{t("history.columns.type")}</th>
                <th scope="col" className="text-end">{t("history.columns.change")}</th>
                <th scope="col" className="text-end">{t("history.columns.stock")}</th>
                <th scope="col">{t("history.columns.reasonReference")}</th>
                <th scope="col">{t("history.columns.created")}</th>
              </tr>
            </thead>
            <tbody>
              {filteredMovements.map((movement) => (
                <tr key={movement.id}>
                  <td>
                    <p className="font-medium text-foreground">{movement.product_name}</p>
                    <p className="mt-0.5 font-mono text-xs text-muted">{t.rich("sku", { sku: movement.product_sku, ltr: (chunks) => <Ltr>{chunks}</Ltr> })}</p>
                  </td>
                  <td>
                    <p className="font-medium text-slate-800">{movement.warehouse_name}</p>
                    <p className="mt-0.5 font-mono text-xs text-muted"><Ltr>{movement.warehouse_code}</Ltr></p>
                  </td>
                  <td>
                    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
                      {movementLabel(movement.movement_type, movement.movement_type_display)}
                    </span>
                  </td>
                  <td className="text-end">
                    <p className={movement.quantity > 0 ? "font-semibold text-success" : "font-semibold text-danger"}>{format.number(movement.quantity, { signDisplay: "exceptZero" })}</p>
                  </td>
                  <td className="text-end whitespace-nowrap">
                    <p className="font-medium text-slate-800">{t("history.stockChange", { before: format.number(movement.before_quantity), after: format.number(movement.after_quantity) })}</p>
                  </td>
                  <td className="max-w-xs">
                    <p className="text-slate-700" dir="auto">{movement.reason || "—"}</p>
                    {movement.reference_id ? <p className="mt-0.5 font-mono text-xs text-muted">{t.rich("history.reference", { reference: movement.reference_id, ltr: (chunks) => <Ltr>{chunks}</Ltr> })}</p> : null}
                    {movement.notes ? <p className="mt-0.5 text-xs text-muted" dir="auto">{movement.notes}</p> : null}
                  </td>
                  <td className="whitespace-nowrap">
                    <p className="text-slate-700">{format.dateTime(movement.created_at)}</p>
                    {movement.created_by_name ? <p className="mt-0.5 text-xs text-muted">{t("history.createdBy", { name: movement.created_by_name })}</p> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!isLoading && movements.length > 0 ? (
        <p className="border-t border-line px-5 py-3 text-xs text-muted" data-numeric>
          {t("history.showing", { shown: format.number(filteredMovements.length), total: movements.length })}
        </p>
      ) : null}
    </section>
  );
}
