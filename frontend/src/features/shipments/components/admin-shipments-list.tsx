"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  createShipment,
  getEligibleShipmentOrders,
  getShipments,
  SHIPMENT_CARRIERS,
  type EligibleShipmentOrder,
  type ShipmentCarrier,
  type ShipmentListItem,
  type ShipmentStatus,
} from "@/features/shipments/api";
import { Clock3, PackageCheck, Route, Truck } from "lucide-react";

import { StatusBadge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Notice, Skeleton } from "@/components/ui/states";
import { useOrderStatusLabels } from "@/features/orders/labels";
import { useShipmentLabels } from "@/features/shipments/labels";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";
import { getSessionGeneration, isCurrentSession } from "@/lib/auth/session-storage";
import type { PaginatedResponse } from "@/types/api";

type CreatedShipmentMessage = { shipment: string; order: string; seller: string | null };

const ltr = (chunks: ReactNode) => <Ltr>{chunks}</Ltr>;

export function AdminShipmentsList() {
  const t = useTranslations("fulfillment");
  const format = useFormat();
  const shipmentLabels = useShipmentLabels();
  const orderLabels = useOrderStatusLabels();
  const formatMoney = (value: string) => t("amount", { amount: format.amount(value), currency: "IRR" });
  const [shipments, setShipments] = useState<ShipmentListItem[]>([]);
  const [eligiblePagination, setEligiblePagination] = useState<PaginatedResponse<EligibleShipmentOrder> | null>(null);
  const eligibleOrders = eligiblePagination?.results ?? [];
  const [eligibleQuery, setEligibleQuery] = useState({ page: 1, revision: 0 });
  const [eligibleLoading, setEligibleLoading] = useState(true);
  const [eligibleError, setEligibleError] = useState("");
  const eligibleRequest = useRef(0);
  const mounted = useRef(false);

  function refreshEligible(page: number) {
    eligibleRequest.current += 1;
    setEligibleLoading(true);
    setEligibleError("");
    setEligibleQuery((current) => ({ page, revision: current.revision + 1 }));
  }

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    const request = ++eligibleRequest.current;
    const session = getSessionGeneration();
    const controller = new AbortController();
    const current = () => mounted.current && request === eligibleRequest.current && isCurrentSession(session);
    async function load() {
      setEligibleLoading(true);
      setEligibleError("");
      try {
        const data = await getEligibleShipmentOrders(eligibleQuery.page, controller.signal);
        if (current()) setEligiblePagination(data);
      } catch (reason) {
        if (current()) setEligibleError(getApiErrorMessage(reason));
      } finally {
        if (current()) setEligibleLoading(false);
      }
    }
    void load();
    return () => { eligibleRequest.current += 1; controller.abort(); };
  }, [eligibleQuery]);
  const [statusFilter, setStatusFilter] = useState<"all" | ShipmentStatus>(
    "all",
  );
  const [carrier, setCarrier] = useState<ShipmentCarrier>("post");
  const [selectedSeller, setSelectedSeller] = useState<Record<number, string>>(
    {},
  );
  const [isLoading, setIsLoading] = useState(true);
  const [creatingOrderId, setCreatingOrderId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState<CreatedShipmentMessage | null>(null);

  async function loadShippingData() {
    try {
      setIsLoading(true);
      setError("");

      const shipmentData = await getShipments();
      if (mounted.current) setShipments(shipmentData);
    } catch (caughtError) {
      setError(getApiErrorMessage(caughtError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadInitialShippingData() {
      try {
        const shipmentData = await getShipments();
        if (cancelled) return;
        setShipments(shipmentData);
      } catch (caughtError) {
        if (!cancelled) setError(getApiErrorMessage(caughtError));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadInitialShippingData();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCreateShipment(order: EligibleShipmentOrder) {
    const available = order.eligible_sellers ?? [];
    const sellerId =
      available.length === 1
        ? available[0].id
        : Number(selectedSeller[order.id] || 0);

    if (available.length > 1 && !sellerId) {
      setError(t("shipments.eligible.selectSellerError"));
      return;
    }

    const session = getSessionGeneration();
    const current = () => mounted.current && isCurrentSession(session);
    try {
      setCreatingOrderId(order.id);
      setError("");
      setMessage(null);

      const shipment = await createShipment({
        order: order.id,
        carrier,
        ...(sellerId ? { seller: sellerId } : {}),
      });

      if (!current()) return;
      setMessage({
        shipment: shipment.shipment_number,
        order: order.order_number,
        seller: shipment.seller_name || null,
      });

      refreshEligible(1);
      await loadShippingData();
      if (!current()) return;
      setSelectedSeller((previous) => ({ ...previous, [order.id]: "" }));
    } catch (caughtError) {
      if (current()) setError(getApiErrorMessage(caughtError));
    } finally {
      if (current()) setCreatingOrderId(null);
    }
  }

  const filteredShipments = useMemo(() => {
    if (statusFilter === "all") {
      return shipments;
    }

    return shipments.filter((shipment) => shipment.status === statusFilter);
  }, [shipments, statusFilter]);

  const pendingCount = shipments.filter(
    (shipment) => shipment.status === "pending",
  ).length;

  const inTransitCount = shipments.filter((shipment) =>
    ["shipped", "in_transit", "out_for_delivery"].includes(shipment.status),
  ).length;

  const deliveredCount = shipments.filter(
    (shipment) => shipment.status === "delivered",
  ).length;

  const statuses = Array.from(
    new Set(shipments.map((shipment) => shipment.status)),
  );

  return (
    <main className="grid gap-6">
      <PageHeader eyebrow={t("eyebrow")} title={t("shipments.title")}
        description={t("shipments.description")}
        actions={<Link href="/admin" className={buttonStyles({ variant: "secondary" })}>{t("shipments.dashboard")}</Link>} />

      {error ? <Notice tone="danger">{error}</Notice> : null}
      {message ? (
        <Notice tone="success">
          {message.seller
            ? t.rich("shipments.eligible.createdWithSeller", { ...message, seller: message.seller, ltr })
            : t.rich("shipments.eligible.created", { shipment: message.shipment, order: message.order, ltr })}
        </Notice>
      ) : null}

      <section aria-label={t("shipments.summaryLabel")} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label={t("shipments.stats.total")} value={format.number(shipments.length)} icon={<Truck size={16} />} />
        <StatCard label={t("shipments.stats.pending")} value={format.number(pendingCount)} icon={<Clock3 size={16} />} tone={pendingCount ? "brand" : "default"} />
        <StatCard label={t("shipments.stats.inTransit")} value={format.number(inTransitCount)} icon={<Route size={16} />} />
        <StatCard label={t("shipments.stats.delivered")} value={format.number(deliveredCount)} icon={<PackageCheck size={16} />} />
      </section>

      <Card padded={false} className="overflow-hidden">
        <div className="grid gap-4 p-5 sm:p-6">
          <CardHeader title={t("shipments.eligible.title")}
            description={t("shipments.eligible.description")}
            action={<label className="flex items-center gap-2 text-sm">
              <span className="font-medium text-foreground">{t("shipments.eligible.carrier")}</span>
              <select value={carrier} onChange={(event) => setCarrier(event.target.value as ShipmentCarrier)} className="mb-control mb-select w-40">
                {SHIPMENT_CARRIERS.map((value) => <option key={value} value={value}>{shipmentLabels.carrier(value)}</option>)}
              </select>
            </label>} />
        </div>

        {eligibleLoading ? (
          <div role="status" className="grid gap-2 border-t border-line p-5">
            <span className="sr-only">{t("shipments.eligible.loading")}</span>
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
          </div>
        ) : eligibleError ? (
          <div className="border-t border-line p-5">
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
              <p>{eligibleError}</p>
              <Button size="small" variant="secondary" onClick={() => refreshEligible(eligibleQuery.page)}>{t("shipments.eligible.retry")}</Button>
            </div>
          </div>
        ) : eligibleOrders.length === 0 ? (
          <div className="border-t border-line px-5 py-10 text-center">
            <p className="text-sm font-medium text-foreground">{t("shipments.eligible.emptyTitle")}</p>
            <p className="mt-1 text-xs text-muted">{t("shipments.eligible.emptyDescription")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-line">
            <table className="mb-table min-w-[58rem]">
              <thead><tr><th scope="col">{t("shipments.eligible.columns.order")}</th><th scope="col">{t("shipments.eligible.columns.customer")}</th><th scope="col" className="text-end">{t("shipments.eligible.columns.total")}</th><th scope="col">{t("shipments.eligible.columns.destination")}</th><th scope="col">{t("shipments.eligible.columns.paid")}</th><th scope="col"><span className="sr-only">{t("shipments.eligible.columns.action")}</span></th></tr></thead>
              <tbody>
                {eligibleOrders.map((order) => {
                  const isCreating = creatingOrderId === order.id;
                  const availableSellers = order.eligible_sellers ?? [];
                  const needsChoice = availableSellers.length > 1;
                  const sellerChosen = !needsChoice || Boolean(selectedSeller[order.id]);
                  return (
                    <tr key={order.id} className="[&>td]:align-top">
                      <td>
                        <p className="font-mono text-[0.8125rem] font-semibold text-foreground"><Ltr>{order.order_number}</Ltr></p>
                        <p className="mt-0.5 text-xs text-muted">{t.rich("shipments.eligible.orderId", { id: String(order.id), ltr })}</p>
                        {needsChoice ? (
                          <label className="mt-2.5 block text-xs font-medium text-slate-700">
                            {t.rich("shipments.eligible.sellerFor", { order: order.order_number, ltr })}
                            <select value={selectedSeller[order.id] ?? ""} disabled={creatingOrderId !== null}
                              onChange={(event) => setSelectedSeller((previous) => ({ ...previous, [order.id]: event.target.value }))}
                              className="mb-control mb-select mt-1 w-56">
                              <option value="">{t("shipments.eligible.selectSeller")}</option>
                              {availableSellers.map((seller) => <option key={seller.id} value={seller.id}>{t("shipments.eligible.sellerOption", { name: seller.name, status: orderLabels.status(seller.status) })}</option>)}
                            </select>
                          </label>
                        ) : availableSellers.length === 1 ? (
                          <p className="mt-1.5 text-xs text-slate-700">{t("shipments.eligible.seller", { name: availableSellers[0].name })}</p>
                        ) : null}
                      </td>
                      <td>
                        <p className="font-medium text-slate-800">{order.user_full_name || order.receiver_name}</p>
                        <p className="mt-0.5 text-xs text-muted"><Ltr>{order.user_email}</Ltr></p>
                      </td>
                      <td className="text-end">
                        <p className="font-medium text-foreground">{formatMoney(order.total_amount)}</p>
                        <p className="mt-0.5 text-xs text-muted">{t("shipments.eligible.shippingCost", { amount: formatMoney(order.shipping_cost) })}</p>
                      </td>
                      <td className="text-slate-700">{t("shipments.eligible.destination", { city: order.city, province: order.province })}</td>
                      <td className="whitespace-nowrap text-muted">{format.date(order.paid_at)}</td>
                      <td className="text-end">
                        <Button size="small" disabled={creatingOrderId !== null || !sellerChosen} loading={isCreating}
                          onClick={() => void handleCreateShipment(order)}>
                          {isCreating ? t("shipments.eligible.creating") : t("shipments.eligible.create", { carrier: shipmentLabels.carrier(carrier) })}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination className="border-t border-line px-5 py-3" label={t("shipments.eligible.pagesLabel")}
          summary={eligiblePagination ? t("shipments.eligible.pageSummary", {
            count: eligiblePagination.count,
            page: format.number(eligibleQuery.page),
            pages: format.number(Math.max(1, Math.ceil(eligiblePagination.count / 20))),
          }) : t("shipments.eligible.pagesLabel")}
          canPrevious={eligibleQuery.page > 1 && creatingOrderId === null}
          canNext={Boolean(eligiblePagination?.next) && !eligibleLoading && !eligibleError && creatingOrderId === null}
          previousLabel={t("shipments.eligible.previous")} nextLabel={t("shipments.eligible.next")}
          onPrevious={() => refreshEligible(eligibleQuery.page - 1)} onNext={() => refreshEligible(eligibleQuery.page + 1)} />
      </Card>

      <Card padded={false} className="overflow-hidden">
        <div className="p-5 sm:p-6">
          <CardHeader title={t("shipments.list.title")} description={t("shipments.list.description")}
            action={<select aria-label={t("shipments.list.statusFilter")} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | ShipmentStatus)} className="mb-control mb-select w-44">
              <option value="all">{t("shipments.list.allStatuses")}</option>
              {statuses.map((status) => <option key={status} value={status}>{shipmentLabels.status(status)}</option>)}
            </select>} />
        </div>

        {isLoading ? (
          <div role="status" className="grid gap-2 border-t border-line p-5">
            <span className="sr-only">{t("shipments.list.loading")}</span>
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
          </div>
        ) : filteredShipments.length === 0 ? (
          <p className="border-t border-line px-5 py-10 text-center text-sm text-muted">{t("shipments.list.empty")}</p>
        ) : (
          <div className="overflow-x-auto border-t border-line">
            <table className="mb-table min-w-[54rem]">
              <thead><tr><th scope="col">{t("shipments.list.columns.shipment")}</th><th scope="col">{t("shipments.list.columns.order")}</th><th scope="col">{t("shipments.list.columns.status")}</th><th scope="col">{t("shipments.list.columns.carrier")}</th><th scope="col">{t("shipments.list.columns.created")}</th><th scope="col"><span className="sr-only">{t("shipments.list.columns.action")}</span></th></tr></thead>
              <tbody>
                {filteredShipments.map((shipment) => (
                  <tr key={shipment.id}>
                    <td>
                      <Link href={`/admin/shipments/${shipment.id}`} className="font-mono text-[0.8125rem] font-semibold text-foreground underline-offset-4 hover:underline"><Ltr>{shipment.shipment_number}</Ltr></Link>
                      <p className="mt-0.5 text-xs text-muted"><Ltr>{shipment.user_email}</Ltr></p>
                    </td>
                    <td>
                      <p className="font-mono text-[0.8125rem] text-slate-700"><Ltr>{shipment.order_number}</Ltr></p>
                      <p className="mt-0.5 text-xs text-muted">{shipment.seller_name ?? t("legacyShipment")}</p>
                    </td>
                    <td><StatusBadge status={shipment.status} label={shipmentLabels.status(shipment.status)} /></td>
                    <td>
                      <p className="text-slate-700">{shipmentLabels.carrier(shipment.carrier)}</p>
                      <p className="mt-0.5 text-xs text-muted" data-numeric>{formatMoney(shipment.shipping_cost)}</p>
                    </td>
                    <td className="whitespace-nowrap text-muted">{format.date(shipment.created_at)}</td>
                    <td className="text-end">
                      <Link href={`/admin/shipments/${shipment.id}`} className={buttonStyles({ variant: "secondary", size: "small" })}>{t("shipments.list.manage")}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </main>
  );
}
