"use client";

import { Link, useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import {
  ChangeEvent,
  FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { ArrowLeft, ChevronLeft, ChevronRight, LockKeyhole, MapPin, ShoppingBag, Tag } from "lucide-react";

import { Button, buttonStyles } from "@/components/ui/button";
import { Ltr } from "@/components/ui/ltr";
import { Skeleton } from "@/components/ui/states";
import { getAddressesPage } from "@/features/addresses/api";
import type { Address } from "@/features/addresses/types";
import { useAddressFormatter } from "@/features/addresses/use-address-formatter";
import { useCartStore } from "@/features/cart/cart-store";
import { validateDiscountCode } from "@/features/discounts/api";
import type { DiscountValidationResult } from "@/features/discounts/types";
import { useFormat } from "@/i18n/use-format";
import { getSessionGeneration, isCurrentSession } from "@/lib/auth/session-storage";
import { getApiErrorMessage } from "@/lib/api/errors";
import type { PaginatedResponse } from "@/types/api";

import { checkout } from "../api";
import type { CheckoutPayload } from "../types";

type Purchase = {
  session: number;
  user: number;
  cart: number;
  lines: string;
  payload: CheckoutPayload;
};

const initialForm: CheckoutPayload = {
  receiver_name: "",
  receiver_phone: "",
  province: "",
  city: "",
  address: "",
  postal_code: "",
  customer_note: "",
  discount_code: "",
  shipping_cost: 0,
};

const ltr = (chunks: ReactNode) => <Ltr>{chunks}</Ltr>;

type AddressLineFormatter = ReturnType<typeof useAddressFormatter>;

function mapAddressToCheckoutForm(
  address: Address,
  currentForm: CheckoutPayload,
  formatAddressLine: AddressLineFormatter,
): CheckoutPayload {
  return {
    ...currentForm,
    receiver_name: address.receiver_name,
    receiver_phone: address.receiver_phone,
    province: address.province,
    city: address.city,
    address: formatAddressLine(address),
    postal_code: address.postal_code,
  };
}

/** The places of the loaded checkout: heading, address and summary. */
function CheckoutPlaceholder({ label }: { label: string }) {
  return (
    <div role="status" className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <span className="sr-only">{label}</span>
      <div className="space-y-4"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-40 rounded-2xl" /><Skeleton className="h-72 rounded-2xl" /></div>
      <Skeleton className="h-80 rounded-2xl" />
    </div>
  );
}

export function CheckoutForm() {
  const t = useTranslations("checkout");
  const format = useFormat();
  const formatAddressLine = useAddressFormatter();
  const router = useRouter();

  const cart = useCartStore((state) => state.cart);
  const loadCart = useCartStore((state) => state.loadCart);
  const pendingMutations = useCartStore((state) => state.pendingMutations);
  const needsReload = useCartStore((state) => state.needsReload);
  const checkoutCart = useCartStore((state) => state.checkoutCart);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [selectedAddress, setSelectedAddress] = useState<Address | null>(null);
  const [addressPage, setAddressPage] = useState(1);
  const [addressPagination, setAddressPagination] = useState<
    PaginatedResponse<Address>
  >({ count: 0, next: null, previous: null, results: [] });
  const [failedAddressPage, setFailedAddressPage] = useState<number | null>(
    null,
  );
  const initialAddressLoadCompleted = useRef(false);
  const [form, setForm] = useState<CheckoutPayload>(initialForm);
  const [discountResult, setDiscountResult] =
    useState<DiscountValidationResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [attempt, setAttempt] = useState<Purchase | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValidatingDiscount, setIsValidatingDiscount] = useState(false);
  const [error, setError] = useState("");
  const orderError = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) orderError.current?.focus();
  }, [error]);
  const [discountError, setDiscountError] = useState("");
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [addressesError, setAddressesError] = useState("");
  const addressRequest = useRef(0);
  const discountRequest = useRef(0);
  const shippingEdited = useRef(false);

  const loadAddresses = useCallback(async (page = 1) => {
    const request = ++addressRequest.current;
    try {
      const data = await getAddressesPage(page);
      if (request !== addressRequest.current) return;
      setAddresses(data.results);
      setAddressPagination(data);
      setAddressPage(page);
      if (!initialAddressLoadCompleted.current && !shippingEdited.current) {
        const defaultAddress = data.results.find(
          (address) => address.is_default,
        );
        if (defaultAddress) {
          setSelectedAddressId(String(defaultAddress.id));
          setSelectedAddress(defaultAddress);
          setForm((current) =>
            mapAddressToCheckoutForm(defaultAddress, current, formatAddressLine),
          );
        }
      }
      initialAddressLoadCompleted.current = true;
    } catch (reason) {
      if (request === addressRequest.current) {
        setAddressesError(getApiErrorMessage(reason));
        setFailedAddressPage(page);
      }
    } finally {
      if (request === addressRequest.current) setAddressesLoading(false);
    }
  }, [formatAddressLine]);

  function handleAddressPage(page: number) {
    setAddressesLoading(true);
    setAddressesError("");
    setFailedAddressPage(null);
    void loadAddresses(page);
  }

  useEffect(() => {
    let current = true;
    void Promise.resolve().then(() => {
      if (current) return loadAddresses();
    });
    return () => {
      current = false;
      addressRequest.current += 1;
    };
  }, [loadAddresses]);

  useEffect(
    () => () => {
      discountRequest.current += 1;
    },
    [],
  );

  useEffect(() => {
    let isMounted = true;

    async function loadCheckoutData() {
      setIsLoading(true);
      setError("");

      try {
        await loadCart();

        if (!isMounted) {
          return;
        }
      } catch (loadError) {
        if (isMounted) {
          setError(getApiErrorMessage(loadError));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadCheckoutData();

    return () => {
      isMounted = false;
    };
  }, [loadCart]);

  const finalTotal = useMemo(() => {
    if (discountResult) {
      return discountResult.total_after_discount;
    }

    return cart?.subtotal ?? "0";
  }, [cart?.subtotal, discountResult]);

  function handleChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

    if (name === "discount_code") {
      discountRequest.current += 1;
      setIsValidatingDiscount(false);
      setDiscountResult(null);
      setDiscountError("");
    } else if (
      [
        "receiver_name",
        "receiver_phone",
        "province",
        "city",
        "address",
        "postal_code",
      ].includes(name)
    ) {
      shippingEdited.current = true;
    }
  }

  function handleAddressSelect(event: ChangeEvent<HTMLSelectElement>) {
    shippingEdited.current = true;
    const addressId = event.target.value;

    setSelectedAddressId(addressId);

    if (!addressId) {
      setSelectedAddress(null);
      return;
    }

    const selectedAddress = addresses.find(
      (address) => String(address.id) === addressId,
    );

    if (!selectedAddress) {
      return;
    }

    setForm((current) => mapAddressToCheckoutForm(selectedAddress, current, formatAddressLine));
    setSelectedAddress(selectedAddress);
  }

  async function handleValidateDiscount() {
    const request = ++discountRequest.current;
    const code = form.discount_code?.trim();

    setDiscountError("");
    setDiscountResult(null);

    if (!code) {
      setDiscountError(t("discount.required"));
      return;
    }

    setIsValidatingDiscount(true);

    try {
      const result = await validateDiscountCode({ code });
      if (request !== discountRequest.current) return;

      setDiscountResult(result);
      setForm((current) => ({
        ...current,
        discount_code: result.code,
      }));
    } catch (validateError) {
      if (request === discountRequest.current)
        setDiscountError(getApiErrorMessage(validateError));
    } finally {
      if (request === discountRequest.current) setIsValidatingDiscount(false);
    }
  }

  function handleRemoveDiscount() {
    discountRequest.current += 1;
    setIsValidatingDiscount(false);
    setDiscountResult(null);
    setDiscountError("");
    setForm((current) => ({
      ...current,
      discount_code: "",
    }));
  }

  async function submitPurchase(purchase: Purchase) {
    discountRequest.current += 1;
    setIsValidatingDiscount(false);
    setError("");
    setIsSubmitting(true);
    setAttempt(purchase);
    try {
      const order = await checkoutCart(() => checkout(purchase.payload));
      setAttempt(null);
      router.push(`/orders/${order.id}`);
    } catch (checkoutError) {
      if (isCurrentSession(purchase.session)) setError(getApiErrorMessage(checkoutError));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = useCartStore.getState();
    const snapshot = current.cart;
    if (isSubmitting || current.pendingMutations || current.needsReload || !snapshot?.items.length) return;

    // Keep the address and random replay key only in this mounted checkout.
    // Reconciliation can return new object identities for the same cart.
    const lines = JSON.stringify(snapshot.items.map(item => [
      item.id, item.product, item.quantity, item.unit_price, item.updated_at,
    ]).sort(([a], [b]) => Number(a) - Number(b)));
    const payload = { ...form, discount_code: form.discount_code?.trim() || "", shipping_cost: 0 };
    const session = getSessionGeneration();
    const same = attempt && attempt.session === session && attempt.user === snapshot.user &&
      attempt.cart === snapshot.id && attempt.lines === lines &&
      JSON.stringify({ ...attempt.payload, idempotency_key: undefined }) === JSON.stringify(payload);
    void submitPurchase(same ? attempt : {
      session, user: snapshot.user, cart: snapshot.id, lines,
      payload: { ...payload, idempotency_key: crypto.randomUUID() },
    });
  }

  function confirmPrevious() {
    const current = useCartStore.getState();
    if (!attempt || isSubmitting || current.pendingMutations || current.needsReload ||
      !isCurrentSession(attempt.session) || current.cart?.user !== attempt.user ||
      current.cart.id !== attempt.cart || current.cart.items.length) return;
    void submitPurchase(attempt);
  }

  if (isLoading) {
    return <CheckoutPlaceholder label={t("loading")} />;
  }

  if (error && !cart) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-danger-line bg-danger-soft p-8 text-center">
        <h1 className="text-xl font-semibold text-danger">
          {t("loadErrorTitle")}
        </h1>
        <p role="alert" className="mt-2 text-sm text-danger">{error}</p>
      </div>
    );
  }

  if (cart && !cart.items.length && attempt && cart.user === attempt.user &&
      cart.id === attempt.cart && isCurrentSession(attempt.session)) {
    return (
      <section className="mx-auto max-w-lg space-y-4 p-8 text-center">
        <h1 className="text-xl font-semibold">{t("uncertain")}</h1>
        {error && <p role="alert" ref={orderError} tabIndex={-1}>{error}</p>}
        <Button type="button" disabled={isSubmitting || pendingMutations > 0 || needsReload} onClick={confirmPrevious}>
          {t("confirmPrevious")}
        </Button>
        <Link className="block underline" href="/orders">{t("viewOrders")}</Link>
      </section>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center py-16 text-center">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 ring-8 ring-slate-50" aria-hidden="true"><ShoppingBag size={26} strokeWidth={1.6} /></span>
        <h1 className="mb-display mt-8 text-[2.5rem] text-ink">
          {t("empty.title")}
        </h1>
        <p className="mt-3 text-[0.9375rem] text-muted">
          {t("empty.description")}
        </p>

        <Link href="/products" className={buttonStyles({ size: "large", className: "mt-8 rounded-full" })}>
          {t("empty.browseProducts")}
        </Link>
      </div>
    );
  }

  const label = "text-sm font-medium text-slate-800";
  const section = "rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6";
  const step = (n: number) => <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-on-action" aria-hidden="true">{format.number(n)}</span>;
  const blocked = isSubmitting || pendingMutations > 0 || needsReload;
  const addressPages = Math.max(1, Math.ceil(addressPagination.count / 20));
  return (
    <form onSubmit={handleSubmit}>
      <div className="border-b border-line pb-6">
        <Link href="/cart" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} aria-hidden="true" />{t("header.back")}</Link>
        <p className="mb-eyebrow mt-4">
          {t("header.step")}
        </p>

        <h1 className="mb-display mt-3 text-[2.5rem] text-ink sm:text-[3rem]">
          {t("header.title")}
        </h1>

        <p className="mt-2 text-sm leading-6 text-muted">
          {t("header.description")}
        </p>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-12">
        <div className="min-w-0 space-y-6">
          {error ? (
            <div role="alert" ref={orderError} tabIndex={-1} className="scroll-mt-40 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
              {error}
            </div>
          ) : null}

          {pendingMutations > 0 || needsReload ? (
            <p role="alert" className="rounded-xl border border-warning-line bg-warning-soft px-4 py-3 text-sm text-warning">
              {needsReload ? t("cart.syncError") : t("cart.pending")}
            </p>
          ) : null}

          <section className={section} aria-labelledby="checkout-saved-heading">
            <div className="flex items-center gap-3">{step(1)}<h2 id="checkout-saved-heading" className="text-base font-semibold text-slate-950">{t("address.title")}</h2></div>
            <div className="mt-5 rounded-xl bg-sunken/70 p-4">
              <label className="block">
                <span className={`${label} flex items-center gap-1.5`}>
                  <MapPin size={15} aria-hidden="true" />{t("address.saved")}
                </span>

                <select
                  value={selectedAddressId}
                  onChange={handleAddressSelect}
                  disabled={addressesLoading || isSubmitting}
                  className="mt-1.5 w-full mb-control mb-select"
                >
                  <option value="">{t("address.manual")}</option>
                  {selectedAddress &&
                  !addresses.some(
                    (address) => address.id === selectedAddress.id,
                  ) ? (
                    <option value={selectedAddress.id}>
                      {t("address.optionSelected", { title: selectedAddress.title, city: selectedAddress.city })}
                    </option>
                  ) : null}

                  {addresses.map((address) => (
                    <option key={address.id} value={address.id}>
                      {address.is_default
                        ? t("address.optionDefault", { title: address.title, city: address.city })
                        : t("address.option", { title: address.title, city: address.city })}
                    </option>
                  ))}
                </select>
              </label>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                {(addressPages > 1 || addressPage > 1 || addressPagination.next) && <nav
                  aria-label={t("address.pagesLabel")}
                  className="flex items-center gap-2 text-xs text-muted"
                >
                  <button
                    type="button"
                    onClick={() => handleAddressPage(addressPage - 1)}
                    disabled={addressPage === 1 || addressesLoading || isSubmitting}
                    className="flex size-8 items-center justify-center rounded-lg border border-line bg-surface disabled:opacity-35"
                  >
                    <ChevronLeft size={14} aria-hidden="true" /><span className="sr-only">{t("address.previous")}</span>
                  </button>
                  <span>
                    {t("address.pageSummary", {
                      page: format.number(addressPage),
                      pages: format.number(addressPages),
                      count: addressPagination.count,
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAddressPage(addressPage + 1)}
                    disabled={
                      !addressPagination.next || addressesLoading || isSubmitting
                    }
                    className="flex size-8 items-center justify-center rounded-lg border border-line bg-surface disabled:opacity-35"
                  >
                    <ChevronRight size={14} aria-hidden="true" /><span className="sr-only">{t("address.next")}</span>
                  </button>
                </nav>}
                <Link
                  href="/addresses"
                  className="text-sm font-medium text-slate-900 underline underline-offset-4"
                >
                  {t("address.manage")}
                </Link>
              </div>
              {addressesLoading ? (
                <p className="mt-3 text-sm text-slate-600">
                  {t("address.loading")}
                </p>
              ) : null}

              {addressesError ? (
                <div role="alert" className="mt-3 text-sm text-warning">
                  <p>{t("address.loadError")}</p>
                  <p>{addressesError}</p>
                  <button
                    type="button"
                    onClick={() =>
                      handleAddressPage(failedAddressPage ?? addressPage)
                    }
                    disabled={addressesLoading || isSubmitting}
                    className="mt-2 font-medium underline"
                  >
                    {t("address.retry")}
                  </button>
                </div>
              ) : null}

              {!addressesLoading && !addressesError && !addresses.length ? (
                <p className="mt-3 text-sm text-muted">
                  {t("address.empty")}
                </p>
              ) : null}
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={label}>
                  {t("fields.receiverName")}
                </span>
                <input
                  name="receiver_name"
                  value={form.receiver_name}
                  onChange={handleChange}
                  required
                  autoComplete="name"
                  className="mt-1.5 w-full mb-control"
                />
              </label>

              <label className="block">
                <span className={label}>
                  {t("fields.receiverPhone")}
                </span>
                <input
                  name="receiver_phone"
                  value={form.receiver_phone}
                  onChange={handleChange}
                  required
                  type="tel"
                  data-ltr
                  autoComplete="tel"
                  placeholder="09123456789"
                  className="mt-1.5 w-full mb-control"
                />
              </label>

              <label className="block">
                <span className={label}>{t("fields.province")}</span>
                <input
                  name="province"
                  value={form.province}
                  onChange={handleChange}
                  required
                  minLength={2}
                  maxLength={100}
                  pattern="[^0-9]*"
                  title={t("fields.lettersOnly")}
                  autoComplete="address-level1"
                  className="mt-1.5 w-full mb-control"
                />
              </label>

              <label className="block">
                <span className={label}>{t("fields.city")}</span>
                <input
                  name="city"
                  value={form.city}
                  onChange={handleChange}
                  required
                  minLength={2}
                  maxLength={100}
                  pattern="[^0-9]*"
                  title={t("fields.lettersOnly")}
                  autoComplete="address-level2"
                  className="mt-1.5 w-full mb-control"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className={label}>{t("fields.address")}</span>
                <textarea
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  required
                  rows={3}
                  dir="auto"
                  autoComplete="street-address"
                  className="mt-1.5 w-full mb-control"
                />
              </label>

              <label className="block">
                <span className={label}>
                  {t("fields.postalCode")}
                </span>
                <input
                  name="postal_code"
                  value={form.postal_code}
                  onChange={handleChange}
                  required
                  inputMode="numeric"
                  data-ltr
                  pattern="[0-9]{4,10}"
                  autoComplete="postal-code"
                  className="mt-1.5 w-full mb-control"
                />
              </label>
            </div>
          </section>

          <section className={section} aria-labelledby="checkout-discount-heading">
            <div className="flex items-center gap-3">{step(2)}<h2 id="checkout-discount-heading" className="text-base font-semibold text-slate-950">{t("discount.title")}</h2></div>
            <div className="mt-5">
              <label htmlFor="checkout-code" className={`${label} flex items-center gap-1.5`}>
                <Tag size={15} aria-hidden="true" />{t("discount.code")}
              </label>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <input
                  id="checkout-code"
                  aria-invalid={Boolean(discountError) || undefined}
                  aria-describedby={discountError ? "checkout-code-error" : undefined}
                  name="discount_code"
                  disabled={isSubmitting}
                  value={form.discount_code}
                  onChange={handleChange}
                  data-ltr
                  placeholder="SAVE10"
                  className="flex-[1_1_9rem] uppercase mb-control"
                />
                <button
                  type="button"
                  onClick={() => void handleValidateDiscount()}
                  disabled={isValidatingDiscount || isSubmitting}
                  className="mb-btn mb-btn-secondary shrink-0"
                >
                  {isValidatingDiscount ? t("discount.checking") : t("discount.apply")}
                </button>
              </div>

              {discountError ? (
                <p role="alert" id="checkout-code-error" className="mt-2 text-sm text-danger">{discountError}</p>
              ) : null}

              {discountResult ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success-line bg-success-soft px-4 py-3 text-sm text-success">
                  <div>
                    <p className="font-medium">{t("discount.applied", { title: discountResult.title })}</p>
                    <p className="mt-0.5">
                      {t("discount.amount", { amount: format.amount(discountResult.discount_amount) })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveDiscount}
                    disabled={isSubmitting}
                    className="mb-btn mb-btn-secondary mb-btn-sm"
                  >
                    {t("discount.remove")}
                  </button>
                </div>
              ) : null}
            </div>
          </section>

          <section className={section} aria-labelledby="checkout-note-heading">
            <div className="flex items-center gap-3">{step(3)}<h2 id="checkout-note-heading" className="text-base font-semibold text-slate-950">{t("note.title")}</h2></div>
            <label className="mt-5 block">
              <span className={label}>
                {t("note.label")}
              </span>
              <textarea
                name="customer_note"
                value={form.customer_note}
                onChange={handleChange}
                rows={3}
                dir="auto"
                className="mt-1.5 w-full mb-control"
              />
            </label>
          </section>
        </div>

        <aside aria-labelledby="checkout-summary-heading" className="h-fit rounded-2xl border border-line bg-surface p-6 shadow-sm lg:sticky lg:top-36">
          <h2 id="checkout-summary-heading" className="text-base font-semibold text-slate-950">{t("summary.title")}</h2>

          <ul className="mt-4 divide-y divide-line">
            {cart.items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-4 py-3.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-950">
                    {item.product_name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {t("summary.quantity", { quantity: format.number(item.quantity) })}
                  </p>
                </div>
                <p data-numeric className="shrink-0 text-sm font-medium text-slate-900">
                  {format.amount(item.total_price)}
                </p>
              </li>
            ))}
          </ul>

          <dl className="mt-2 space-y-3 border-t border-line pt-4 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted">{t("summary.subtotal")}</dt>
              <dd data-numeric className="font-medium text-slate-950">
                {format.amount(cart.subtotal)}
              </dd>
            </div>

            {discountResult ? (
              <div className="flex items-center justify-between">
                <dt className="text-success">
                  {t.rich("summary.discount", { code: discountResult.code, ltr })}
                </dt>
                <dd data-numeric className="font-medium text-success">
                  {format.amount(-Number(discountResult.discount_amount))}
                </dd>
              </div>
            ) : null}

            <div className="flex items-center justify-between border-t border-line pt-4">
              <dt className="font-semibold text-slate-950">{t("summary.total")}</dt>
              <dd data-numeric className="text-2xl font-semibold tracking-tight text-slate-950">
                {format.amount(finalTotal)}
              </dd>
            </div>
          </dl>

          <Button type="submit" size="large" disabled={blocked} className="mt-6 w-full rounded-full">
            {!isSubmitting && <LockKeyhole size={16} aria-hidden="true" />}
            {isSubmitting ? t("summary.placing") : t("summary.placeOrder")}
          </Button>
          <p className="mt-3 text-center text-xs leading-5 text-muted">{t("summary.paymentHint")}</p>

          <Link
            href="/cart"
            className="mt-4 w-full mb-btn mb-btn-secondary rounded-full"
          >
            {t("summary.backToCart")}
          </Link>
        </aside>
      </div>
    </form>
  );
}
