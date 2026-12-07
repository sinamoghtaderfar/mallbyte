"use client";

import { AccessibleDialog } from "@/components/ui/accessible-dialog";
import { Ltr } from "@/components/ui/ltr";

import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { useMemo, useState } from "react";

import {
  createStockMovement,
  type StockListItem,
  type StockMovementDetail,
  type StockMovementType,
} from "@/features/inventory/api";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

type AdjustableMovementType = "purchase" | "return" | "damaged" | "adjustment";

type AdjustmentDirection = "increase" | "decrease";

type StockAdjustmentModalProps = {
  stock: StockListItem;
  onClose: () => void;
  onCreated: (movement: StockMovementDetail) => void | Promise<void>;
};

const MOVEMENT_OPTIONS = [
  "purchase",
  "return",
  "damaged",
  "adjustment",
] as const satisfies readonly AdjustableMovementType[];

export function StockAdjustmentModal({
  stock,
  onClose,
  onCreated,
}: StockAdjustmentModalProps) {
  const t = useTranslations("inventory");
  const tc = useTranslations("common");
  const format = useFormat();
  const [movementType, setMovementType] =
    useState<AdjustableMovementType>("purchase");

  const [direction, setDirection] = useState<AdjustmentDirection>("increase");

  const [quantity, setQuantity] = useState("1");
  const [referenceId, setReferenceId] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const numericQuantity = Number(quantity);

  const signedQuantity = useMemo(() => {
    if (!Number.isFinite(numericQuantity) || numericQuantity <= 0) {
      return 0;
    }

    if (movementType === "damaged") {
      return -numericQuantity;
    }

    if (movementType === "adjustment" && direction === "decrease") {
      return -numericQuantity;
    }

    return numericQuantity;
  }, [numericQuantity, movementType, direction]);

  const previewQuantity = stock.quantity + signedQuantity;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!Number.isInteger(numericQuantity) || numericQuantity <= 0) {
      setError(t("positiveWholeNumber"));
      return;
    }

    if (!reason.trim()) {
      setError(t("adjustment.reasonRequired"));
      return;
    }

    if (signedQuantity < 0 && numericQuantity > stock.available_quantity) {
      setError(
        t("adjustment.insufficient", {
          available: stock.available_quantity,
          reserved: stock.reserved_quantity,
        }),
      );
      return;
    }

    try {
      setIsSubmitting(true);
      setError("");

      const movement = await createStockMovement({
        product: stock.product,
        warehouse: stock.warehouse,
        movement_type: movementType as StockMovementType,
        quantity: signedQuantity,
        reference_id: referenceId.trim(),
        reason: reason.trim(),
        notes: notes.trim(),
      });

      await onCreated(movement);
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
      labelledBy="stock-adjustment-title"
      overlayClassName="fixed inset-0 z-[60] flex items-end justify-center bg-backdrop/45 backdrop-blur-[2px] sm:items-center sm:p-6"
      className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 shadow-2xl outline-none sm:rounded-3xl sm:p-6"
    >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="mb-eyebrow">
              {t("eyebrow")}
            </p>

            <h2
              id="stock-adjustment-title"
              className="mt-1 text-2xl font-semibold text-foreground"
            >
              {t("adjustment.title")}
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              {stock.product_name} · {stock.warehouse_name}
            </p>

            <p className="mt-1 text-xs text-muted">
              {t.rich("sku", {
                sku: stock.product_sku,
                ltr: (chunks) => <Ltr>{chunks}</Ltr>,
              })}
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

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-sunken/60 p-4">
            <p className="text-xs font-medium text-muted">
              {t("quantities.total")}
            </p>
            <p className="mt-1 text-xl font-semibold text-foreground">
              {format.number(stock.quantity)}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-sunken/60 p-4">
            <p className="text-xs font-medium text-muted">
              {t("quantities.reserved")}
            </p>
            <p className="mt-1 text-xl font-semibold text-foreground">
              {format.number(stock.reserved_quantity)}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-sunken/60 p-4">
            <p className="text-xs font-medium text-muted">
              {t("quantities.available")}
            </p>
            <p className="mt-1 text-xl font-semibold text-foreground">
              {format.number(stock.available_quantity)}
            </p>
          </div>
        </div>

        {error ? (
          <div className="mt-5 rounded-xl border border-danger-line bg-danger-soft p-4 text-sm text-danger">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              {t("adjustment.movementType")}
            </span>

            <select
              value={movementType}
              onChange={(event) =>
                setMovementType(event.target.value as AdjustableMovementType)
              }
              className="mt-2 w-full mb-control mb-select"
            >
              {MOVEMENT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {t(`adjustment.types.${option}`)}
                </option>
              ))}
            </select>
          </label>

          {movementType === "adjustment" ? (
            <label className="block">
              <span className="text-sm font-medium text-slate-700">
                {t("adjustment.direction")}
              </span>

              <select
                value={direction}
                onChange={(event) =>
                  setDirection(event.target.value as AdjustmentDirection)
                }
                className="mt-2 w-full mb-control mb-select"
              >
                <option value="increase">{t("adjustment.increase")}</option>
                <option value="decrease">{t("adjustment.decrease")}</option>
              </select>
            </label>
          ) : null}

          <label className="block">
            <span className="text-sm font-medium text-slate-700">{t("adjustment.quantity")}</span>

            <input
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              className="mt-2 w-full mb-control"
              required
            />
          </label>

          <div className="rounded-xl border border-line bg-sunken/60 p-4">
            <p className="text-xs font-medium text-muted">
              {t("adjustment.preview")}
            </p>

            <div className="mt-2 flex items-center gap-2 text-sm">
              {t.rich("adjustment.previewChange", {
                before: format.number(stock.quantity),
                after: format.number(previewQuantity),
                from: (chunks) => (
                  <span className="font-medium text-slate-700">{chunks}</span>
                ),
                arrow: (chunks) => (
                  <span className="text-slate-500" aria-hidden="true">{chunks}</span>
                ),
                to: (chunks) => (
                  <span className="font-semibold text-foreground">{chunks}</span>
                ),
              })}

              {signedQuantity !== 0 ? (
                <span
                  className={
                    signedQuantity > 0 ? "text-success" : "text-danger"
                  }
                >
                  ({format.number(signedQuantity, { signDisplay: "exceptZero" })})
                </span>
              ) : null}
            </div>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              {t("adjustment.referenceId")}
            </span>

            <input
              type="text"
              value={referenceId}
              onChange={(event) => setReferenceId(event.target.value)}
              placeholder={t("adjustment.referencePlaceholder")}
              className="mt-2 w-full mb-control"
              data-ltr
            />

            <span className="mt-1 block text-xs text-muted">
              {t("adjustment.referenceHint")}
            </span>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">{t("adjustment.reason")}</span>

            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              placeholder={t("adjustment.reasonPlaceholder")}
              className="mt-2 w-full mb-control"
              required
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">{t("adjustment.notes")}</span>

            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              placeholder={t("adjustment.notesPlaceholder")}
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
              {isSubmitting ? t("adjustment.saving") : t("adjustment.save")}
            </button>
          </div>
        </form>
    </AccessibleDialog>
  );
}
