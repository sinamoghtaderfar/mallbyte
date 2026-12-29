"use client";

import { AccessibleDialog } from "@/components/ui/accessible-dialog";

import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { ListPager, useServerPage } from "@/components/ui/server-page";
import { useState } from "react";

import {
  createStockTransfer,
  getWarehouses,
  getStocks,
  type StockTransferDetail,
  type WarehouseListItem,
} from "@/features/inventory/api";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

type StockTransferModalProps = {
  onClose: () => void;
  onCreated: (transfer: StockTransferDetail) => void | Promise<void>;
};

export function StockTransferModal({
  onClose,
  onCreated,
}: StockTransferModalProps) {
  const t = useTranslations("inventory");
  const tc = useTranslations("common");
  const format = useFormat();
  const [fromWarehouse, setFromWarehouse] = useState("");
  const [toWarehouse, setToWarehouse] = useState("");
  const [stockId, setStockId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");

  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedSource, setSelectedSource] = useState<WarehouseListItem>();
  const [selectedDestination, setSelectedDestination] = useState<WarehouseListItem>();
  const [search, setSearch] = useState("");
  const warehouseList = useServerPage(getWarehouses);
  const warehouses = warehouseList.data?.results ?? [];
  const stockList = useServerPage(getStocks, {
    warehouse: fromWarehouse, available: 1, search: search.trim() || undefined,
  }, Boolean(fromWarehouse));
  const sourceStocks = stockList.data?.results ?? [];

  const selectedStock =
    sourceStocks.find((stock) => stock.id === Number(stockId)) ?? null;

  const destinationWarehouses = warehouses.filter(
    (warehouse) => warehouse.id !== Number(fromWarehouse),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!fromWarehouse || !toWarehouse || !selectedStock) {
      setError(t("transferModal.selectionRequired"));
      return;
    }

    const parsedQuantity = Number(quantity);

    if (!Number.isInteger(parsedQuantity) || parsedQuantity <= 0) {
      setError(t("positiveWholeNumber"));
      return;
    }

    if (parsedQuantity > selectedStock.available_quantity) {
      setError(
        t("transferModal.insufficient", {
          available: selectedStock.available_quantity,
        }),
      );
      return;
    }

    try {
      setIsSubmitting(true);
      setError("");

      const transfer = await createStockTransfer({
        from_warehouse: Number(fromWarehouse),
        to_warehouse: Number(toWarehouse),
        product: selectedStock.product,
        quantity: parsedQuantity,
        reason: reason.trim(),
      });

      await onCreated(transfer);
    } catch (caughtError) {
      setError(getApiErrorMessage(caughtError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AccessibleDialog
      onClose={onClose}
      dismissible={!isSubmitting}
      labelledBy="create-transfer-title"
      overlayClassName="fixed inset-0 z-[60] flex items-end justify-center bg-backdrop/45 backdrop-blur-[2px] sm:items-center sm:p-6"
      className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 shadow-2xl outline-none sm:rounded-3xl sm:p-6"
    >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="mb-eyebrow">
              {t("eyebrow")}
            </p>

            <h2
              id="create-transfer-title"
              className="mt-1 text-2xl font-semibold text-foreground"
            >
              {t("transferModal.title")}
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              {t("transferModal.description")}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="mb-btn mb-btn-secondary mb-btn-sm"
          >
            {tc("actions.close")}
          </button>
        </div>

        {(warehouseList.error || stockList.error) && <p role="alert" className="text-danger">{warehouseList.error || stockList.error}</p>}
        {error ? (
          <div className="mt-5 rounded-xl border border-danger-line bg-danger-soft p-4 text-sm text-danger">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              {t("transferModal.source")}
            </span>

            <select
              value={fromWarehouse}
              onChange={(event) => {
                setFromWarehouse(event.target.value);
                setSelectedSource(warehouses.find(w => w.id === Number(event.target.value)));
                setSelectedDestination(undefined);
                setSearch("");
                setStockId("");
                setToWarehouse("");
              }}
              className="mt-2 w-full mb-control mb-select"
              required
            >
              <option value="">{t("transferModal.selectSource")}</option>

              {selectedSource && !warehouses.some(w => w.id === selectedSource.id) &&
                <option value={selectedSource.id}>{selectedSource.name} ({selectedSource.code})</option>}
              {warehouses.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.name} ({warehouse.code})
                </option>
              ))}
            </select>
          </label>

          <ListPager list={warehouseList} label={t("list.warehouseFilter")} />
          {fromWarehouse && <input type="search" className="mb-control" aria-label={t("list.searchLabel")}
            placeholder={t("list.searchPlaceholder")} value={search}
            onChange={event => { setSearch(event.target.value); setStockId(""); }} />}
          <label className="block">
            <span className="text-sm font-medium text-slate-700">{t("transferModal.product")}</span>

            <select
              value={selectedStock ? stockId : ""}
              onChange={(event) => setStockId(event.target.value)}
              disabled={!fromWarehouse || stockList.loading}
              className="mt-2 w-full disabled:bg-slate-50 mb-control mb-select"
              required
            >
              <option value="">{t("transferModal.selectProduct")}</option>

              {sourceStocks.map((stock) => (
                <option key={stock.id} value={stock.id}>
                  {t("transferModal.productOption", {
                    product: stock.product_name,
                    available: format.number(stock.available_quantity),
                  })}
                </option>
              ))}
            </select>
          </label>

          <ListPager label={t("transferModal.product")}
            list={{ ...stockList, go: page => { setStockId(""); stockList.go(page); } }} />
          {selectedStock ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-line bg-sunken/60 p-4">
                <p className="text-xs text-muted">{t("quantities.total")}</p>
                <p className="mt-1 text-xl font-semibold text-foreground">
                  {format.number(selectedStock.quantity)}
                </p>
              </div>

              <div className="rounded-xl border border-line bg-sunken/60 p-4">
                <p className="text-xs text-muted">{t("quantities.reserved")}</p>
                <p className="mt-1 text-xl font-semibold text-foreground">
                  {format.number(selectedStock.reserved_quantity)}
                </p>
              </div>

              <div className="rounded-xl border border-line bg-sunken/60 p-4">
                <p className="text-xs text-muted">{t("quantities.available")}</p>
                <p className="mt-1 text-xl font-semibold text-foreground">
                  {format.number(selectedStock.available_quantity)}
                </p>
              </div>
            </div>
          ) : null}

          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              {t("transferModal.destination")}
            </span>

            <select
              value={toWarehouse}
              onChange={(event) => {
                setToWarehouse(event.target.value);
                setSelectedDestination(warehouses.find(w => w.id === Number(event.target.value)));
              }}
              disabled={!fromWarehouse}
              className="mt-2 w-full disabled:bg-slate-50 mb-control mb-select"
              required
            >
              <option value="">{t("transferModal.selectDestination")}</option>

              {selectedDestination && !destinationWarehouses.some(w => w.id === selectedDestination.id) &&
                <option value={selectedDestination.id}>{selectedDestination.name} ({selectedDestination.code})</option>}
              {destinationWarehouses.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.name} ({warehouse.code})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">{t("transferModal.quantity")}</span>

            <input
              type="number"
              min="1"
              step="1"
              max={selectedStock?.available_quantity}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              className="mt-2 w-full mb-control"
              required
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">{t("transferModal.reason")}</span>

            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              placeholder={t("transferModal.reasonPlaceholder")}
              className="mt-2 w-full mb-control"
            />
          </label>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="mb-btn mb-btn-secondary"
            >
              {tc("actions.cancel")}
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mb-btn mb-btn-primary"
            >
              {isSubmitting ? t("transferModal.creating") : t("transferModal.create")}
            </button>
          </div>
        </form>
    </AccessibleDialog>
  );
}
