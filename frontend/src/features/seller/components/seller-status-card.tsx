"use client";

import { AxiosError } from "axios";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { ContentText, Ltr } from "@/components/ui/ltr";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import { getSellerStatus } from "../api";
import { useSellerStatusLabel } from "../status-label";
import type { Seller } from "../types";

function getStatusClass(status: Seller["status"]) {
  if (status === "approved") {
    return "bg-success-soft text-success";
  }

  if (status === "rejected") {
    return "bg-danger-soft text-danger";
  }

  if (status === "suspended") {
    return "bg-warning-soft text-warning";
  }

  return "bg-warning-soft text-warning";
}

const meaningStatuses = ["pending", "approved", "rejected"] as const;

export function SellerStatusCard() {
  const t = useTranslations("sellerOnboarding.status");
  const format = useFormat();
  const statusLabel = useSellerStatusLabel();
  const [seller, setSeller] = useState<Seller | null>(null);
  const [hasNoApplication, setHasNoApplication] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadSellerStatus() {
      setIsLoading(true);
      setError("");
      setHasNoApplication(false);

      try {
        const data = await getSellerStatus();

        if (isMounted) {
          setSeller(data);
        }
      } catch (statusError) {
        if (!isMounted) {
          return;
        }

        if (
          statusError instanceof AxiosError &&
          statusError.response?.status === 404
        ) {
          setHasNoApplication(true);
          return;
        }

        setError(getApiErrorMessage(statusError));
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadSellerStatus();

    return () => {
      isMounted = false;
    };
  }, []);

  function formatDate(value: string | null | undefined) {
    return value ? format.dateTime(value) : t("notAvailable");
  }

  if (isLoading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm">
        <p className="text-sm text-slate-500">{t("loading")}</p>
      </div>
    );
  }

  if (hasNoApplication) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-950">
          {t("noApplicationTitle")}
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-500">
          {t("noApplicationDescription")}
        </p>

        <Link
          href="/seller/apply"
          className="mt-6 mb-btn mb-btn-primary"
        >
          {t("apply")}
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-danger-line bg-danger-soft p-5 sm:p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-danger">
          {t("loadError")}
        </h1>
        <p className="mt-2 text-sm text-danger">{error}</p>
      </div>
    );
  }

  if (!seller) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-950">
          {t("notFound")}
        </h1>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <section className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="mb-eyebrow">
              {t("eyebrow")}
            </p>

            <ContentText as="h1" className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
              {seller.store_name}
            </ContentText>

            <p className="mt-3 text-sm leading-6 text-slate-500">
              {seller.description ? <ContentText>{seller.description}</ContentText> : t("noDescription")}
            </p>
          </div>

          <span
            className={[
              "rounded-full px-4 py-2 text-sm font-medium",
              getStatusClass(seller.status),
            ].join(" ")}
          >
            {statusLabel(seller.status)}
          </span>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 p-4">
            <p className="mb-eyebrow">
              {t("businessEmail")}
            </p>
            <p className="mt-2 text-sm font-medium text-slate-950">
              <Ltr>{seller.business_email}</Ltr>
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 p-4">
            <p className="mb-eyebrow">
              {t("businessPhone")}
            </p>
            <p className="mt-2 text-sm font-medium text-slate-950">
              <Ltr>{seller.business_phone}</Ltr>
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 p-4">
            <p className="mb-eyebrow">
              {t("appliedAt")}
            </p>
            <p className="mt-2 text-sm font-medium text-slate-950">
              {formatDate(seller.applied_at)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 p-4">
            <p className="mb-eyebrow">
              {t("verifiedAt")}
            </p>
            <p className="mt-2 text-sm font-medium text-slate-950">
              {formatDate(seller.verified_at)}
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          {seller.status === "approved" ? (
            <Link
              href="/seller/dashboard"
              className="mb-btn mb-btn-primary"
            >
              {t("openDashboard")}
            </Link>
          ) : null}

          <Link
            href="/products"
            className="mb-btn mb-btn-secondary"
          >
            {t("backToProducts")}
          </Link>
        </div>
      </section>

      <aside className="h-fit rounded-3xl border border-slate-200 bg-surface p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-950">{t("meaningTitle")}</h2>

        <div className="mt-5 space-y-4 text-sm leading-6 text-slate-600">
          {meaningStatuses.map((status) => (
            <p key={status}>
              {t.rich(`meaning.${status}`, {
                strong: (chunks) => <span className="font-semibold text-slate-950">{chunks}</span>,
              })}
            </p>
          ))}
        </div>
      </aside>
    </div>
  );
}
