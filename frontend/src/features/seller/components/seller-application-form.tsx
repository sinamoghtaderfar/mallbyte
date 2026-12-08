"use client";

import { useTranslations } from "next-intl";
import { ChangeEvent, FormEvent, useState } from "react";

import { useAuthStore } from "@/features/auth/auth-store";
import { Link, useRouter } from "@/i18n/navigation";
import { getApiErrorMessage } from "@/lib/api/errors";

import { applyAsSeller } from "../api";
import type { SellerApplicationPayload } from "../types";

const nextSteps = ["created", "review", "approved"] as const;

const initialForm: SellerApplicationPayload = {
  store_name: "",
  description: "",
  business_phone: "",
  business_email: "",
  website: "",
  bank_info: {
    account_holder: "",
    iban: "",
  },
  documents: [],
};

export function SellerApplicationForm() {
  const router = useRouter();
  const t = useTranslations("sellerOnboarding.application");
  const user = useAuthStore((state) => state.user);

  const [form, setForm] = useState<SellerApplicationPayload>(initialForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const businessEmailValue = form.business_email || user?.email || "";

  function handleChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function handleBankInfoChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;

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
    setIsSubmitting(true);

    try {
      await applyAsSeller({
        ...form,
        business_email: businessEmailValue,
        website: form.website.trim(),
        documents: [],
      });

      router.push("/seller/status");
    } catch (applyError) {
      setError(getApiErrorMessage(applyError));
    } finally {
      setIsSubmitting(false);
    }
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

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="text-sm font-medium text-slate-700">
              {t("fields.storeName")}
            </span>
            <input
              name="store_name"
              value={form.store_name}
              onChange={handleChange}
              required
              maxLength={100}
              dir="auto"
              placeholder={t("fields.storeNamePlaceholder")}
              className="mt-2 w-full mb-control"
            />
          </label>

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
              placeholder={t("fields.descriptionPlaceholder")}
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
              placeholder={t("fields.businessPhonePlaceholder")}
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
              value={businessEmailValue}
              onChange={handleChange}
              required
              placeholder="store@example.com"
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
              placeholder={t("fields.accountHolderPlaceholder")}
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
              placeholder={t("fields.ibanPlaceholder")}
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
            {isSubmitting ? t("submitting") : t("submit")}
          </button>

          <Link
            href="/seller/status"
            className="mb-btn mb-btn-secondary"
          >
            {t("checkStatus")}
          </Link>
        </div>
      </form>

      <aside className="h-fit rounded-3xl border border-slate-200 bg-surface p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-950">
          {t("nextTitle")}
        </h2>

        <div className="mt-5 space-y-4 text-sm leading-6 text-slate-600">
          {nextSteps.map((step) => <p key={step}>{t(`nextSteps.${step}`)}</p>)}
        </div>
      </aside>
    </div>
  );
}
