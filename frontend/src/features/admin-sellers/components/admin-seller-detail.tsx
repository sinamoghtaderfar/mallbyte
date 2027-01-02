"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import {
  type AdminSeller,
  getAdminSeller,
  rejectAdminSeller,
  verifyAdminSeller,
} from "@/features/admin-sellers/api";
import { isSellerStatus } from "@/features/admin-sellers/status";
import { Ltr } from "@/components/ui/ltr";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

function getSellerStoreLabel(seller: AdminSeller) {
  return (
    seller.store_name ||
    seller.business_name ||
    seller.business_email ||
    getSellerOwnerLabel(seller)
  );
}

function getSellerOwnerLabel(seller: AdminSeller) {
  if (seller.user_full_name || seller.user_email) {
    return seller.user_full_name || seller.user_email;
  }

  if (typeof seller.user === "object") {
    return seller.user.full_name || seller.user.email;
  }

  return String(seller.user);
}

export function AdminSellerDetail() {
  const t = useTranslations("adminSellers");
  const format = useFormat();
  const params = useParams<{ id: string }>();
  const sellerId = params.id;

  const [seller, setSeller] = useState<AdminSeller | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadSeller() {
      try {
        setIsLoading(true);
        setError("");
        const data = await getAdminSeller(sellerId);

        if (isMounted) {
          setSeller(data);
        }
      } catch (caughtError) {
        if (isMounted) {
          setError(getApiErrorMessage(caughtError));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadSeller();

    return () => {
      isMounted = false;
    };
  }, [sellerId]);

  async function handleVerify() {
    if (!seller) {
      return;
    }

    try {
      setIsWorking(true);
      setError("");
      setActionMessage("");

      const updatedSeller = await verifyAdminSeller(seller.id);
      setSeller(updatedSeller);
      setActionMessage(t("detail.approvedNotice"));
    } catch (caughtError) {
      setError(getApiErrorMessage(caughtError));
    } finally {
      setIsWorking(false);
    }
  }

  async function handleReject() {
    if (!seller) {
      return;
    }

    if (!rejectionReason.trim()) {
      setError(t("detail.reasonRequired"));
      return;
    }

    try {
      setIsWorking(true);
      setError("");
      setActionMessage("");

      const updatedSeller = await rejectAdminSeller(seller.id, {
        reason: rejectionReason.trim(),
      });

      setSeller(updatedSeller);
      setRejectionReason("");
      setActionMessage(t("detail.rejectedNotice"));
    } catch (caughtError) {
      setError(getApiErrorMessage(caughtError));
    } finally {
      setIsWorking(false);
    }
  }

  if (isLoading) {
    return (
      <main className="min-w-0">
        <p className="text-sm text-muted">{t("detail.loading")}</p>
      </main>
    );
  }

  if (error && !seller) {
    return (
      <main className="min-w-0">
        <Link
          href="/admin/sellers"
          className="inline-flex items-center text-sm font-medium text-muted underline-offset-4 hover:text-foreground hover:underline"
        >
          {t("detail.back")}
        </Link>

        <div className="mt-6 rounded-xl border border-danger-line bg-danger-soft p-4 text-sm text-danger">
          {error}
        </div>
      </main>
    );
  }

  if (!seller) {
    return null;
  }

  const canReview = seller.status === "pending";

  return (
    <main className="min-w-0">
      <Link
        href="/admin/sellers"
        className="inline-flex items-center text-sm font-medium text-muted underline-offset-4 hover:text-foreground hover:underline"
      >
        {t("detail.back")}
      </Link>

      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="mb-eyebrow">
            {t("detail.eyebrow")}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-[1.75rem]">
            {getSellerStoreLabel(seller)}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {getSellerOwnerLabel(seller)}
          </p>
        </div>

        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
          {isSellerStatus(seller.status) ? t(`status.${seller.status}`) : <Ltr>{seller.status}</Ltr>}
        </span>
      </div>

      {error ? (
        <div className="mt-6 rounded-xl border border-danger-line bg-danger-soft p-4 text-sm text-danger">
          {error}
        </div>
      ) : null}

      {actionMessage ? (
        <div className="mt-6 rounded-xl border border-success-line bg-success-soft p-4 text-sm text-success">
          {actionMessage}
        </div>
      ) : null}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="mb-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-foreground">
            {t("detail.businessDetails")}
          </h2>

          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">{t("detail.businessEmail")}</dt>
              <dd className="mt-1 font-medium text-foreground">
                <Ltr>{seller.business_email}</Ltr>
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("detail.phone")}</dt>
              <dd className="mt-1 font-medium text-foreground">
                {seller.business_phone || seller.phone ? <Ltr>{seller.business_phone || seller.phone}</Ltr> : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("detail.commission")}</dt>
              <dd className="mt-1 font-medium text-foreground">
                {format.percentPoints(seller.commission_rate, 2)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("detail.balance")}</dt>
              <dd className="mt-1 font-medium text-foreground">
                {seller.balance == null ? t("unavailable") : t("amount", { amount: format.amount(seller.balance) })}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("detail.totalSales")}</dt>
              <dd className="mt-1 font-medium text-foreground">
                {seller.total_sales == null ? t("unavailable") : t("amount", { amount: format.amount(seller.total_sales) })}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("detail.totalOrders")}</dt>
              <dd className="mt-1 font-medium text-foreground">
                {format.number(seller.total_orders)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("detail.created")}</dt>
              <dd className="mt-1 font-medium text-foreground">
                {format.dateTime(seller.created_at || null)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("detail.verified")}</dt>
              <dd className="mt-1 font-medium text-foreground">
                {format.dateTime(seller.verified_at || null)}
              </dd>
            </div>
          </dl>

          {seller.rejection_reason ? (
            <div className="mt-6 rounded-xl border border-danger-line bg-danger-soft p-4 text-sm text-danger">
              <p className="font-medium">{t("detail.rejectionReason")}</p>
              <p className="mt-1" dir="auto">{seller.rejection_reason}</p>
            </div>
          ) : null}
        </section>

        <aside className="mb-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-foreground">{t("detail.adminReview")}</h2>

          {canReview ? (
            <>
              <p className="mt-3 text-sm text-slate-600">
                {t("detail.reviewHint")}
              </p>

              <button
                type="button"
                onClick={handleVerify}
                disabled={isWorking}
                className="mt-5 flex w-full mb-btn mb-btn-primary"
              >
                {t("detail.approve")}
              </button>

              <label className="mt-5 block space-y-2 text-sm">
                <span className="font-medium text-slate-700">
                  {t("detail.rejectionReason")}
                </span>
                <textarea
                  value={rejectionReason}
                  onChange={(event) => setRejectionReason(event.target.value)}
                  disabled={isWorking}
                  rows={4}
                  placeholder={t("detail.reasonPlaceholder")}
                  className="w-full mb-control"
                />
              </label>

              <button
                type="button"
                onClick={handleReject}
                disabled={isWorking}
                className="mt-3 flex w-full mb-btn mb-btn-secondary text-danger hover:bg-danger-soft"
              >
                {t("detail.reject")}
              </button>
            </>
          ) : (
            <p className="mt-3 rounded-xl border border-line bg-sunken/60 p-4 text-sm text-slate-600">
              {t("detail.noAction")}
            </p>
          )}
        </aside>
      </div>
    </main>
  );
}
