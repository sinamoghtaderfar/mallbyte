"use client";

import { useTranslations } from "next-intl";
import { ResponsiveImage } from "@/lib/media/responsive-image";
import { getImageUrl } from "@/lib/media/image-url";
import { Link } from "@/i18n/navigation";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";

import { getApiErrorMessage } from "@/lib/api/errors";
import { TranslationsPanel } from "@/features/translations/components/translations-panel";
import { translatable } from "@/features/translations/resources";

import { getSellerStore, updateSellerStore } from "../api";
import type { SellerStore, SellerStorePayload } from "../types";

const initialForm: SellerStorePayload = {
  description: "",
  business_phone: "",
  business_email: "",
  website: "",
  bank_info: {
    account_holder: "",
    iban: "",
  },
};

export function SellerStoreSettings() {
  const t = useTranslations("seller.store");
  const [art, setArt] = useState<Pick<SellerStore, "logo" | "banner" | "logo_variants" | "banner_variants">>();
  const [form, setForm] = useState<SellerStorePayload>(initialForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  // Saved (original) store description, shown beside its translations.
  const [originalDescription, setOriginalDescription] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadStore() {
      setIsLoading(true);
      setError("");

      try {
        const data = await getSellerStore();
        const bankInfo = data.bank_info ?? {};

        if (isMounted) {
          setArt(data);
          setOriginalDescription(data.description ?? "");
          setForm({
            description: data.description ?? "",
            business_phone: data.business_phone ?? "",
            business_email: data.business_email ?? "",
            website: data.website ?? "",
            bank_info: {
              account_holder: bankInfo.account_holder ?? "",
              iban: bankInfo.iban ?? "",
            },
          });
        }
      } catch (storeError) {
        if (isMounted) {
          setError(getApiErrorMessage(storeError));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadStore();

    return () => {
      isMounted = false;
    };
  }, []);

  function handleChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = event.target;

    setSaved(false);

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function handleBankInfoChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;

    setSaved(false);

    setForm((current) => ({
      ...current,
      bank_info: {
        ...current.bank_info,
        [name]: value,
      },
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSaved(false);
    setIsSubmitting(true);

    try {
      const updatedStore = await updateSellerStore(form);
      const bankInfo = updatedStore.bank_info ?? {};

      setForm({
        description: updatedStore.description ?? "",
        business_phone: updatedStore.business_phone ?? "",
        business_email: updatedStore.business_email ?? "",
        website: updatedStore.website ?? "",
        bank_info: {
          account_holder:
            bankInfo.account_holder ?? form.bank_info.account_holder,
          iban: bankInfo.iban ?? form.bank_info.iban,
        },
      });

      setOriginalDescription(updatedStore.description ?? "");
      setSaved(true);
    } catch (storeError) {
      setError(getApiErrorMessage(storeError));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm">
        <p className="text-sm text-slate-500">{t("loading")}</p>
      </div>
    );
  }

  if (error && !form.business_email) {
    return (
      <div className="rounded-3xl border border-danger-line bg-danger-soft p-5 sm:p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-danger">
          {t("unavailableTitle")}
        </h1>

        <p className="mt-2 text-sm text-danger">{error}</p>

        <Link
          href="/seller/status"
          className="mt-6 mb-btn mb-btn-primary"
        >
          {t("checkStatus")}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 shadow-sm"
      >
        <div>
          <p className="mb-eyebrow">
            {t("eyebrow")}
          </p>

          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
            {t("title")}
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            {t("description")}
          </p>
        </div>

        {error ? (
          <div className="mt-6 rounded-2xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
            {error}
          </div>
        ) : null}

        {saved ? (
          <div className="mt-6 rounded-2xl border border-success-line bg-success-soft px-4 py-3 text-sm text-success">
            {t("updated")}
          </div>
        ) : null}

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="text-sm font-medium text-slate-700">
              {t("fields.description")}
            </span>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={4}
              maxLength={500}
              dir="auto"
              className="mt-2 w-full mb-control"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              {t("fields.businessPhone")}
            </span>
            <input
              name="business_phone"
              value={form.business_phone}
              onChange={handleChange}
              required
              maxLength={15}
              data-ltr
              className="mt-2 w-full mb-control"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              {t("fields.businessEmail")}
            </span>
            <input
              name="business_email"
              type="email"
              value={form.business_email}
              onChange={handleChange}
              required
              className="mt-2 w-full mb-control"
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="text-sm font-medium text-slate-700">{t("fields.website")}</span>
            <input
              name="website"
              type="url"
              value={form.website}
              onChange={handleChange}
              placeholder="https://example.com"
              className="mt-2 w-full mb-control"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              {t("fields.accountHolder")}
            </span>
            <input
              name="account_holder"
              value={form.bank_info.account_holder}
              onChange={handleBankInfoChange}
              required
              dir="auto"
              className="mt-2 w-full mb-control"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">{t("fields.iban")}</span>
            <input
              name="iban"
              value={form.bank_info.iban}
              onChange={handleBankInfoChange}
              required
              data-ltr
              className="mt-2 w-full mb-control"
            />
          </label>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="mb-btn mb-btn-primary"
          >
            {isSubmitting ? t("saving") : t("save")}
          </button>

          <Link
            href="/seller/dashboard"
            className="mb-btn mb-btn-secondary"
          >
            {t("backToDashboard")}
          </Link>
        </div>
      </form>

      <aside className="h-fit rounded-3xl border border-slate-200 bg-surface p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-950">{t("noteTitle")}</h2>

        <div className="mt-5 space-y-4 text-sm leading-6 text-slate-600">
          <p>{t("approvedOnly")}</p>
          {art?.logo && <ResponsiveImage src={getImageUrl(art.logo) ?? undefined} variants={art.logo_variants} sizes="80px" alt={t("logoAlt")} className="size-20 object-contain" />}
          {art?.banner && <ResponsiveImage src={getImageUrl(art.banner) ?? undefined} variants={art.banner_variants} sizes="320px" alt={t("bannerAlt")} className="aspect-[3/1] w-full object-contain" />}
          <p>{t("scope")}</p>
        </div>
      </aside>

      <TranslationsPanel className="lg:col-start-1" resource={translatable.sellerStore()}
        original={{ description: originalDescription }} />
    </div>
  );
}
