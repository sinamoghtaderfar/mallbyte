"use client";

import { useTranslations } from "next-intl";
import { ChangeEvent, FormEvent, useEffect, useRef, useState, type ReactNode } from "react";

import { Ltr } from "@/components/ui/ltr";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import {
  createAddress,
  deleteAddress,
  getAddressesPage,
  setDefaultAddress,
} from "../api";
import type { Address, AddressPayload } from "../types";
import { useAddressFormatter } from "../use-address-formatter";
import type { PaginatedResponse } from "@/types/api";

const ltr = (chunks: ReactNode) => <Ltr>{chunks}</Ltr>;

const initialForm: AddressPayload = {
  title: "",
  province: "",
  city: "",
  street: "",
  alley: "",
  building_number: "",
  floor: "",
  unit: "",
  postal_code: "",
  receiver_name: "",
  receiver_phone: "",
  is_default: false,
};

export function AddressManager() {
  const t = useTranslations("shipping.addresses");
  const tPagination = useTranslations("common.pagination");
  const format = useFormat();
  const formatAddressLine = useAddressFormatter();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [pagination, setPagination] = useState<PaginatedResponse<Address>>({
    count: 0,
    next: null,
    previous: null,
    results: [],
  });
  const [form, setForm] = useState<AddressPayload>(initialForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeAddressId, setActiveAddressId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const addressError = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) addressError.current?.focus();
  }, [error]);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    async function loadInitialAddresses() {
      setIsLoading(true);
      setLoadError("");
      try {
        const data = await getAddressesPage(page, controller.signal);

        if (isMounted) {
          const lastPage = Math.max(1, Math.ceil(data.count / 20));
          if (page > lastPage) {
            setPage(lastPage);
            return;
          }
          setAddresses(data.results);
          setPagination(data);
        }
      } catch (loadError) {
        if (isMounted) {
          setLoadError(getApiErrorMessage(loadError));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadInitialAddresses();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [page, refresh]);
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value, type, checked } = event.target;

    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setIsSubmitting(true);

    try {
      await createAddress(form);
      setForm(initialForm);
      setPage(1);
      setRefresh((value) => value + 1);
    } catch (createError) {
      setError(getApiErrorMessage(createError));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(addressId: number) {
    setError("");
    setActiveAddressId(addressId);

    try {
      await deleteAddress(addressId);
      if (addresses.length === 1 && page > 1) setPage(page - 1);
      else setRefresh((value) => value + 1);
    } catch (deleteError) {
      setError(getApiErrorMessage(deleteError));
    } finally {
      setActiveAddressId(null);
    }
  }

  async function handleSetDefault(addressId: number) {
    setError("");
    setActiveAddressId(addressId);

    try {
      await setDefaultAddress(addressId);
      // The backend sorts default addresses first, so the changed record moves.
      setPage(1);
      setRefresh((value) => value + 1);
    } catch (defaultError) {
      setError(getApiErrorMessage(defaultError));
    } finally {
      setActiveAddressId(null);
    }
  }

  return (
    <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <form
        onSubmit={handleSubmit}
        className="mb-card h-fit min-w-0 p-4 sm:p-6"
      >
        <h1 className="text-2xl font-semibold text-slate-950">{t("form.title")}</h1>

        <p className="mt-2 text-sm text-slate-500">
          {t("form.description")}
        </p>

        <a href="#saved-addresses" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-medium underline underline-offset-4 xl:hidden">
          {t("list.title")}
        </a>
        {error ? (
          <div ref={addressError} role="alert" tabIndex={-1} className="mt-5 scroll-mt-40 rounded-2xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
            {error}
          </div>
        ) : null}

        <div className="mt-6 grid gap-4">
          <label>
            <span className="text-sm font-medium text-slate-700">
              {t("fields.title")} <span className="text-danger" aria-hidden="true">*</span>
            </span>
            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              required
              placeholder={t("form.titlePlaceholder")}
              className="mt-2 w-full mb-control"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="text-sm font-medium text-slate-700">
                {t("fields.province")} <span className="text-danger" aria-hidden="true">*</span>
              </span>
              <input
                name="province"
                autoComplete="shipping address-level1"
                value={form.province}
                onChange={handleChange}
                required
                minLength={2}
                maxLength={100}
                pattern="[^0-9]*"
                title={t("form.lettersOnly")}
                className="mt-2 w-full mb-control"
              />
            </label>

            <label>
              <span className="text-sm font-medium text-slate-700">
                {t("fields.city")} <span className="text-danger" aria-hidden="true">*</span>
              </span>
              <input
                name="city"
                autoComplete="shipping address-level2"
                value={form.city}
                onChange={handleChange}
                required
                minLength={2}
                maxLength={100}
                pattern="[^0-9]*"
                title={t("form.lettersOnly")}
                className="mt-2 w-full mb-control"
              />
            </label>
          </div>

          <label>
            <span className="text-sm font-medium text-slate-700">
              {t("fields.street")} <span className="text-danger" aria-hidden="true">*</span>
            </span>
            <input
              name="street"
              autoComplete="shipping address-line1"
              value={form.street}
              onChange={handleChange}
              required
              className="mt-2 w-full mb-control"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="text-sm font-medium text-slate-700">{t("fields.alley")}</span>
              <input
                name="alley"
                value={form.alley}
                onChange={handleChange}
                className="mt-2 w-full mb-control"
              />
            </label>

            <label>
              <span className="text-sm font-medium text-slate-700">
                {t("fields.buildingNumber")} <span className="text-danger" aria-hidden="true">*</span>
              </span>
              <input
                name="building_number"
                value={form.building_number}
                onChange={handleChange}
                required
                className="mt-2 w-full mb-control"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="text-sm font-medium text-slate-700">{t("fields.floor")}</span>
              <input
                name="floor"
                value={form.floor}
                onChange={handleChange}
                className="mt-2 w-full mb-control"
              />
            </label>

            <label>
              <span className="text-sm font-medium text-slate-700">{t("fields.unit")}</span>
              <input
                name="unit"
                value={form.unit}
                onChange={handleChange}
                className="mt-2 w-full mb-control"
              />
            </label>
          </div>

          <label>
            <span className="text-sm font-medium text-slate-700">
              {t("fields.postalCode")} <span className="text-danger" aria-hidden="true">*</span>
            </span>
            <input
              name="postal_code"
              autoComplete="shipping postal-code"
              value={form.postal_code}
              onChange={handleChange}
              required
              inputMode="numeric"
              pattern="[0-9]{4,10}"
              placeholder="1234567890"
              data-ltr
              className="mt-2 w-full mb-control"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="text-sm font-medium text-slate-700">
                {t("fields.receiverName")} <span className="text-danger" aria-hidden="true">*</span>
              </span>
              <input
                name="receiver_name"
                autoComplete="shipping name"
                value={form.receiver_name}
                onChange={handleChange}
                required
                className="mt-2 w-full mb-control"
              />
            </label>

            <label>
              <span className="text-sm font-medium text-slate-700">
                {t("fields.receiverPhone")} <span className="text-danger" aria-hidden="true">*</span>
              </span>
              <input
                name="receiver_phone"
                type="tel"
                autoComplete="shipping tel"
                value={form.receiver_phone}
                onChange={handleChange}
                required
                placeholder="09123456789"
                data-ltr
                className="mt-2 w-full mb-control"
              />
            </label>
          </div>

          <label className="flex items-center gap-3">
            <input
              name="is_default"
              type="checkbox"
              checked={Boolean(form.is_default)}
              onChange={handleChange}
              className="h-4 w-4"
            />
            <span className="text-sm font-medium text-slate-700">
              {t("form.makeDefault")}
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || activeAddressId !== null}
          className="mt-6 w-full mb-btn mb-btn-primary"
        >
          {isSubmitting ? t("form.saving") : t("form.save")}
        </button>
      </form>

      <section className="mb-card min-w-0 p-4 sm:p-6">
        <h2 tabIndex={-1} id="saved-addresses" className="scroll-mt-40 text-2xl font-semibold text-slate-950">{t("list.title")}</h2>

        <p className="mt-2 text-sm text-slate-500">
          {t("list.description")}
        </p>
        <p className="mt-3 text-sm text-slate-600">
          {t("list.count", { count: pagination.count })}
        </p>
        {loadError ? (
          <div role="alert" className="mt-4 text-sm text-danger">
            <p>{loadError}</p>
            <button
              type="button"
              onClick={() => setRefresh((value) => value + 1)}
              className="mt-2 underline"
            >
              {t("list.retry")}
            </button>
          </div>
        ) : null}

        {isLoading ? (
          <p role="status" className="mt-8 text-sm text-slate-500">{t("list.loading")}</p>
        ) : null}

        {!isLoading && !loadError && !addresses.length ? (
          <div className="mt-8 rounded-3xl border border-dashed border-slate-200 p-5 sm:p-8 text-center">
            <h3 className="text-lg font-semibold text-slate-950">
              {t("list.emptyTitle")}
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              {t("list.emptyDescription")}
            </p>
          </div>
        ) : null}

        <div className="mt-6 grid gap-4">
          {!isLoading && !loadError
            ? addresses.map((address) => (
                <article
                  key={address.id}
                  className="min-w-0 rounded-2xl border border-line p-4 [overflow-wrap:anywhere]"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between xl:flex-col">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 id={`address-${address.id}`} dir="auto" className="text-base font-semibold text-slate-950">
                          {address.title}
                        </h3>

                        {address.is_default ? (
                          <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-medium text-on-action">
                            {t("list.default")}
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-3 text-sm leading-6 text-slate-600">
                        {formatAddressLine(address, { withRegion: true })}
                      </p>

                      <p className="mt-2 text-sm text-slate-500">
                        {t.rich("list.postalCode", { code: address.postal_code, ltr })}
                      </p>

                      <p className="mt-2 text-sm text-slate-500">
                        {t.rich("list.receiver", { name: address.receiver_name, phone: address.receiver_phone, ltr })}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {!address.is_default ? (
                        <button
                          type="button"
                          aria-describedby={`address-${address.id}`}
                          onClick={() => handleSetDefault(address.id)}
                          disabled={activeAddressId !== null || isSubmitting}
                          className="mb-btn mb-btn-secondary"
                        >
                          {t("list.setDefault")}
                        </button>
                      ) : null}

                      <button
                        type="button"
                        aria-describedby={`address-${address.id}`}
                        onClick={() => handleDelete(address.id)}
                        disabled={activeAddressId !== null || isSubmitting}
                        className="rounded-2xl border border-slate-200 px-4 py-2 text-sm font-medium text-danger transition hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {t("list.delete")}
                      </button>
                    </div>
                  </div>
                </article>
              ))
            : null}
        </div>
        <nav
          aria-label={t("list.pagesLabel")}
          className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-700"
        >
          <button
            type="button"
            onClick={() => setPage(page - 1)}
            disabled={
              page === 1 ||
              isLoading ||
              isSubmitting ||
              activeAddressId !== null
            }
            className="mb-btn mb-btn-secondary mb-btn-sm"
          >
            {tPagination("previous")}
          </button>
          <span>
            {tPagination("pageOf", {
              page: format.number(page),
              pages: format.number(Math.max(1, Math.ceil(pagination.count / 20))),
            })}
          </span>
          <button
            type="button"
            onClick={() => setPage(page + 1)}
            disabled={
              !pagination.next ||
              isLoading ||
              Boolean(loadError) ||
              isSubmitting ||
              activeAddressId !== null
            }
            className="mb-btn mb-btn-secondary mb-btn-sm"
          >
            {tPagination("next")}
          </button>
        </nav>
      </section>
    </div>
  );
}
