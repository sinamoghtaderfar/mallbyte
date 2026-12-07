"use client";

import { AccessibleDialog } from "@/components/ui/accessible-dialog";
import { Ltr } from "@/components/ui/ltr";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { useAuthStore } from "@/features/auth/auth-store";
import {
  approveStockTransfer,
  cancelStockTransfer,
  getMyWarehouseIds,
  getStockTransfers,
  isStockTransferStatus,
  receiveStockTransfer,
  shipStockTransfer,
  STOCK_TRANSFER_STATUSES,
  type StockListItem,
  type StockTransferDetail,
  type StockTransferListItem,
  type WarehouseListItem,
} from "@/features/inventory/api";
import { StockTransferModal } from "@/features/inventory/components/stock-transfer-modal";
import { getTransferActions } from "@/features/inventory/transfer-actions";
import { getMyPermissions } from "@/features/rbac/api";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

type StockTransfersPanelProps = {
  stocks: StockListItem[];
  warehouses: WarehouseListItem[];
  onInventoryChanged: () => Promise<void>;
};

type StockTransfersPanelContentProps = StockTransfersPanelProps & {
  userId: number | null;
  isSuperuser: boolean;
};

/** Assignment failures get a translated prefix when rendered. */
type PanelError = { message: string; kind?: "assignments" } | null;

const statusClasses: Record<StockTransferListItem["status"], string> = {
  pending: "bg-warning-soft text-warning ring-1 ring-inset ring-warning-line",
  approved: "bg-ink text-on-action ring-1 ring-inset ring-ink",
  in_transit: "bg-info-soft text-info ring-1 ring-inset ring-info-line",
  completed: "bg-success-soft text-success ring-1 ring-inset ring-success-line",
  cancelled: "bg-danger-soft text-danger ring-1 ring-inset ring-danger-line",
};

/**
 * Remount the content when the authenticated user changes.
 * This prevents permissions, transfers and open dialogs
 * from carrying over between accounts.
 */
export function StockTransfersPanel(props: StockTransfersPanelProps) {
  const user = useAuthStore((state) => state.user);

  const userId = user?.id ?? null;
  const isSuperuser = Boolean(user?.is_superuser);

  return (
    <StockTransfersPanelContent
      key={`${userId ?? "guest"}:${isSuperuser}`}
      {...props}
      userId={userId}
      isSuperuser={isSuperuser}
    />
  );
}

function StockTransfersPanelContent({
  stocks,
  warehouses,
  onInventoryChanged,
  userId,
  isSuperuser,
}: StockTransfersPanelContentProps) {
  const t = useTranslations("inventory.transfers");
  const tc = useTranslations("common");
  const format = useFormat();
  const [transfers, setTransfers] = useState<StockTransferListItem[]>([]);

  const [permissions, setPermissions] = useState<string[]>([]);

  const [warehouseIds, setWarehouseIds] = useState<number[]>([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [isLoading, setIsLoading] = useState(userId !== null);

  const [error, setError] = useState<PanelError>(null);
  const [message, setMessage] = useState("");

  const [showCreateModal, setShowCreateModal] = useState(false);

  const [shippingTransfer, setShippingTransfer] =
    useState<StockTransferListItem | null>(null);

  const [trackingNumber, setTrackingNumber] = useState("");

  const [actionId, setActionId] = useState<number | null>(null);

  const canCreateTransfers =
    userId !== null &&
    (isSuperuser || permissions.includes("create_stock_transfers"));

  const canShipOrReceive =
    userId !== null &&
    (isSuperuser ||
      permissions.includes("ship_stock_transfers") ||
      permissions.includes("receive_stock_transfers"));

  async function loadTransfers() {
    try {
      const data = await getStockTransfers();
      setTransfers(data);
    } catch (caughtError) {
      setError({ message: getApiErrorMessage(caughtError) });
    }
  }

  useEffect(() => {
    if (userId === null) {
      return;
    }

    let cancelled = false;

    async function load() {
      try {
        const [transferData, permissionData] = await Promise.all([
          getStockTransfers(),
          getMyPermissions(),
        ]);

        if (cancelled) {
          return;
        }

        setTransfers(transferData);
        setPermissions(permissionData.permissions);

        const needsAssignments =
          permissionData.permissions.includes("ship_stock_transfers") ||
          permissionData.permissions.includes("receive_stock_transfers");

        if (needsAssignments && !isSuperuser) {
          try {
            const ids = await getMyWarehouseIds();

            if (!cancelled) {
              setWarehouseIds(ids);
            }
          } catch (caughtError) {
            // Fail closed if warehouse membership cannot
            // be verified. The backend also checks access.
            if (!cancelled) {
              setWarehouseIds([]);

              setError({
                message: getApiErrorMessage(caughtError),
                kind: "assignments",
              });
            }
          }
        }
      } catch (caughtError) {
        if (!cancelled) {
          setError({ message: getApiErrorMessage(caughtError) });
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [userId, isSuperuser]);

  async function handleCreated(transfer: StockTransferDetail) {
    setShowCreateModal(false);

    setMessage(t("created", { id: String(transfer.id) }));

    await loadTransfers();
  }

  async function handleApprove(transfer: StockTransferListItem) {
    if (
      !window.confirm(
        t("confirmApprove", { id: String(transfer.id), quantity: transfer.quantity }),
      )
    ) {
      return;
    }

    try {
      setActionId(transfer.id);
      setError(null);
      setMessage("");

      await approveStockTransfer(transfer.id);

      setMessage(t("approved", { id: String(transfer.id) }));

      await loadTransfers();
    } catch (caughtError) {
      setError({ message: getApiErrorMessage(caughtError) });
    } finally {
      setActionId(null);
    }
  }

  async function handleCancel(transfer: StockTransferListItem) {
    if (!window.confirm(t("confirmCancel", { id: String(transfer.id) }))) {
      return;
    }

    try {
      setActionId(transfer.id);
      setError(null);
      setMessage("");

      await cancelStockTransfer(transfer.id);

      setMessage(t("cancelled", { id: String(transfer.id) }));

      await loadTransfers();
    } catch (caughtError) {
      setError({ message: getApiErrorMessage(caughtError) });
    } finally {
      setActionId(null);
    }
  }

  async function handleShip() {
    if (!shippingTransfer) {
      return;
    }

    const transfer = shippingTransfer;

    if (
      !window.confirm(
        t("confirmShip", {
          quantity: transfer.quantity,
          warehouse: transfer.from_warehouse_name,
        }),
      )
    ) {
      return;
    }

    try {
      setActionId(transfer.id);
      setError(null);
      setMessage("");

      await shipStockTransfer(transfer.id, trackingNumber);

      setShippingTransfer(null);
      setTrackingNumber("");

      setMessage(t("shipped", { id: String(transfer.id) }));

      await Promise.all([loadTransfers(), onInventoryChanged()]);
    } catch (caughtError) {
      setError({ message: getApiErrorMessage(caughtError) });
    } finally {
      setActionId(null);
    }
  }

  async function handleReceive(transfer: StockTransferListItem) {
    if (
      !window.confirm(
        t("confirmReceive", {
          quantity: transfer.quantity,
          warehouse: transfer.to_warehouse_name,
        }),
      )
    ) {
      return;
    }

    try {
      setActionId(transfer.id);
      setError(null);
      setMessage("");

      await receiveStockTransfer(transfer.id);

      setMessage(t("received", { id: String(transfer.id) }));

      await Promise.all([loadTransfers(), onInventoryChanged()]);
    } catch (caughtError) {
      setError({ message: getApiErrorMessage(caughtError) });
    } finally {
      setActionId(null);
    }
  }

  const filteredTransfers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return transfers.filter((transfer) => {
      const searchable = [
        transfer.product_name,
        transfer.product_sku,
        transfer.from_warehouse_name,
        transfer.to_warehouse_name,
        transfer.tracking_number,
        transfer.requested_by_name,
        transfer.approved_by_name,
        transfer.shipped_by_name,
        transfer.received_by_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        (!term || searchable.includes(term)) &&
        (statusFilter === "all" || transfer.status === statusFilter)
      );
    });
  }, [transfers, search, statusFilter]);

  return (
    <>
      <section className="mb-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              {t("title")}
            </h2>

            <p className="mt-1 max-w-2xl text-sm text-muted">
              {t("description")}
            </p>
          </div>

          {canCreateTransfers && !isLoading ? (
            <button
              type="button"
              onClick={() => {
                setMessage("");
                setShowCreateModal(true);
              }}
              className="mb-btn mb-btn-primary"
            >
              {t("newTransfer")}
            </button>
          ) : null}
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-danger-line bg-danger-soft p-4 text-sm text-danger"
          >
            {error.kind === "assignments"
              ? t("assignmentsError", { error: error.message })
              : error.message}
          </div>
        ) : null}

        {message ? (
          <div
            role="status"
            className="mt-5 rounded-xl border border-success-line bg-success-soft p-4 text-sm text-success"
          >
            {message}
          </div>
        ) : null}

        {canShipOrReceive &&
        !isSuperuser &&
        warehouseIds.length === 0 &&
        !isLoading &&
        !error ? (
          <p className="mt-5 rounded-xl border border-warning-line bg-warning-soft p-4 text-sm text-warning">
            {t("noAssignment")}
          </p>
        ) : null}

        <div className="mt-6 grid gap-3 md:grid-cols-[1fr_220px]">
          <input
            type="search"
            aria-label={t("searchLabel")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("searchPlaceholder")}
            className="mb-control"
          />

          <select
            aria-label={t("statusFilter")}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="mb-control mb-select"
          >
            <option value="all">{t("allStatuses")}</option>

            {STOCK_TRANSFER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {tc(`status.${status}`)}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <p role="status" className="mt-6 text-sm text-muted">{t("loading")}</p>
        ) : filteredTransfers.length === 0 ? (
          <p className="mt-6 rounded-xl border border-line bg-sunken/60 p-5 text-sm text-slate-600">
            {t("empty")}
          </p>
        ) : (
          <div className="mt-6 overflow-x-auto rounded-xl border border-line">
            <table className="mb-table min-w-[64rem]">
              <thead>
                <tr>
                  <th scope="col">
                    {t("columns.product")}
                  </th>

                  <th scope="col">
                    {t("columns.route")}
                  </th>

                  <th scope="col" className="text-end">
                    {t("columns.quantity")}
                  </th>

                  <th scope="col">
                    {t("columns.status")}
                  </th>

                  <th scope="col">
                    {t("columns.requestedBy")}
                  </th>

                  <th scope="col">
                    {t("columns.approvedBy")}
                  </th>

                  <th scope="col">
                    {t("columns.shippingReceiving")}
                  </th>

                  <th scope="col">
                    {t("columns.actions")}
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredTransfers.map((transfer) => {
                  const actions = getTransferActions(transfer, {
                    userId,
                    permissions,
                    warehouseIds,
                    isSuperuser,
                  });

                  const isBusy = actionId === transfer.id;

                  const hasAction =
                    actions.canApprove ||
                    actions.canCancel ||
                    actions.canShip ||
                    actions.canReceive;

                  return (
                    <tr key={transfer.id} className="[&>td]:align-top">
                      <td>
                        <p className="font-semibold text-foreground">
                          {transfer.product_name}
                        </p>

                        <p className="mt-1 text-xs text-muted">
                          <Ltr>{transfer.product_sku}</Ltr>
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          <Ltr>#{transfer.id}</Ltr>
                        </p>

                        {transfer.reason ? (
                          <p className="mt-2 max-w-[220px] text-xs text-muted" dir="auto">
                            {transfer.reason}
                          </p>
                        ) : null}
                      </td>

                      <td className="text-slate-700">
                        <p>{transfer.from_warehouse_name}</p>

                        <p className="my-1 text-xs text-slate-500">↓</p>

                        <p>{transfer.to_warehouse_name}</p>
                      </td>

                      <td className="text-end font-semibold">
                        {format.number(transfer.quantity)}
                      </td>

                      <td>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium leading-5 ${statusClasses[transfer.status]}`}
                        >
                          {isStockTransferStatus(transfer.status)
                            ? tc(`status.${transfer.status}`)
                            : transfer.status_display || transfer.status}
                        </span>
                      </td>

                      <td>
                        <p>{transfer.requested_by_name || "—"}</p>

                        <p className="mt-1 text-xs text-slate-500">
                          {format.dateTime(transfer.created_at)}
                        </p>
                      </td>

                      <td>
                        <p>{transfer.approved_by_name || "—"}</p>

                        <p className="mt-1 text-xs text-slate-500">
                          {transfer.approved_at
                            ? format.dateTime(transfer.approved_at)
                            : transfer.status === "pending"
                              ? t("awaitingApproval")
                              : transfer.status === "cancelled" &&
                                  !transfer.approved_by
                                ? t("cancelledBeforeApproval")
                                : t("approvalTimeUnavailable")}
                        </p>
                      </td>

                      <td className="text-xs text-slate-600">
                        <p>
                          {t.rich("tracking", {
                            tracking: transfer.tracking_number || "—",
                            ltr: (chunks) => <Ltr>{chunks}</Ltr>,
                          })}
                        </p>

                        <p className="mt-2">
                          {t("shippedBy", { name: transfer.shipped_by_name || "—" })}
                        </p>

                        {transfer.shipped_at ? (
                          <p className="mt-1 text-slate-500">
                            {format.dateTime(transfer.shipped_at)}
                          </p>
                        ) : null}

                        <p className="mt-2">
                          {t("receivedBy", { name: transfer.received_by_name || "—" })}
                        </p>

                        {transfer.received_at ? (
                          <p className="mt-1 text-slate-500">
                            {format.dateTime(transfer.received_at)}
                          </p>
                        ) : null}
                      </td>

                      <td>
                        <div className="flex min-w-[120px] flex-wrap gap-2">
                          {actions.canApprove ? (
                            <button
                              type="button"
                              aria-label={t("approveLabel", { id: String(transfer.id) })}
                              disabled={isBusy}
                              onClick={() => void handleApprove(transfer)}
                              className="rounded-xl bg-violet-700 px-3 py-2 text-xs font-medium text-white hover:bg-violet-800 disabled:opacity-50"
                            >
                              {t("approve")}
                            </button>
                          ) : null}

                          {actions.canCancel ? (
                            <button
                              type="button"
                              aria-label={t("cancelLabel", { id: String(transfer.id) })}
                              disabled={isBusy}
                              onClick={() => void handleCancel(transfer)}
                              className="mb-btn mb-btn-secondary text-danger hover:bg-danger-soft mb-btn-sm"
                            >
                              {t("cancel")}
                            </button>
                          ) : null}

                          {actions.canShip ? (
                            <button
                              type="button"
                              aria-label={t("shipLabel", { id: String(transfer.id) })}
                              disabled={isBusy}
                              onClick={() => {
                                setShippingTransfer(transfer);
                                setTrackingNumber(transfer.tracking_number);
                              }}
                              className="mb-btn mb-btn-primary mb-btn-sm"
                            >
                              {t("ship")}
                            </button>
                          ) : null}

                          {actions.canReceive ? (
                            <button
                              type="button"
                              aria-label={t("receiveLabel", { id: String(transfer.id) })}
                              disabled={isBusy}
                              onClick={() => void handleReceive(transfer)}
                              className="rounded-xl bg-green-700 px-3 py-2 text-xs font-medium text-white hover:bg-green-800 disabled:opacity-50"
                            >
                              {t("receive")}
                            </button>
                          ) : null}

                          {!hasAction ? (
                            <span className="text-xs text-slate-500">
                              {transfer.status === "pending"
                                ? t("awaitingIndependentApproval")
                                : transfer.status === "approved"
                                  ? t("awaitingSource")
                                  : transfer.status === "in_transit"
                                    ? t("awaitingDestination")
                                    : t("noActions")}
                            </span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showCreateModal && canCreateTransfers ? (
        <StockTransferModal
          stocks={stocks}
          warehouses={warehouses}
          onClose={() => setShowCreateModal(false)}
          onCreated={handleCreated}
        />
      ) : null}

      {shippingTransfer ? (
        <AccessibleDialog
          onClose={() => { setShippingTransfer(null); setTrackingNumber(""); }}
          dismissible={actionId !== shippingTransfer.id}
          labelledBy="ship-transfer-title"
          overlayClassName="fixed inset-0 z-[60] flex items-end justify-center bg-backdrop/45 backdrop-blur-[2px] sm:items-center sm:p-6"
          className="w-full max-w-lg rounded-3xl bg-surface p-6 shadow-xl"
        >
            <h2
              id="ship-transfer-title"
              className="text-xl font-semibold text-foreground"
            >
              {t("shipDialog.title")}
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              {t("shipDialog.route", {
                id: String(shippingTransfer.id),
                from: shippingTransfer.from_warehouse_name,
                to: shippingTransfer.to_warehouse_name,
              })}
            </p>

            <p className="mt-3 rounded-2xl bg-warning-soft p-3 text-sm text-warning">
              {t("shipDialog.warning", { quantity: shippingTransfer.quantity })}
            </p>

            <label className="mt-6 block">
              <span className="text-sm font-medium text-slate-700">
                {t("shipDialog.tracking")}
              </span>

              <input
                type="text"
                value={trackingNumber}
                onChange={(event) => setTrackingNumber(event.target.value)}
                maxLength={100}
                placeholder={t("shipDialog.trackingPlaceholder")}
                className="mt-2 w-full mb-control"
                data-ltr
              />
            </label>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={actionId === shippingTransfer.id}
                onClick={() => {
                  setShippingTransfer(null);
                  setTrackingNumber("");
                }}
                className="h-11 rounded-xl border border-line px-5 text-sm font-medium text-slate-700 disabled:opacity-50"
              >
                {tc("actions.back")}
              </button>

              <button
                type="button"
                disabled={actionId === shippingTransfer.id}
                onClick={() => void handleShip()}
                className="mb-btn mb-btn-primary"
              >
                {actionId === shippingTransfer.id
                  ? t("shipDialog.shipping")
                  : t("shipDialog.confirm")}
              </button>
            </div>
        </AccessibleDialog>
      ) : null}
    </>
  );
}
