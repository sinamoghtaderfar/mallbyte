"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations, type Messages } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Ltr } from "@/components/ui/ltr";
import { Pagination } from "@/components/ui/pagination";
import { useAuthStore } from "@/features/auth/auth-store";
import { mayOpenWorkspace } from "@/features/auth/roles";
import { useFormat } from "@/i18n/use-format";
import { apiClient } from "@/lib/api/client";
import { getApiErrorMessage } from "@/lib/api/errors";

type Summary = {
  open_fulfillments?: number;
  operations_reviewed: boolean;
  finance_reviewed: boolean;
  id: number;
  seller_id: number;
  store_name: string;
  type: string;
  stage: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};
type Detail = Summary & {
  next_review?: string;
  can_reapply?: boolean;
  user_id?: number;
  operational?: Record<string, number>;
  financial?: Record<string, number>;
  finance_current?: boolean;
  operations_reviewed: boolean;
  actions: string[];
  reason?: string;
  reference?: string;
  notes?: string;
  initiator?: number;
  events: {
    action: string;
    created_at: string;
    actor_id?: number;
    reason?: string;
  }[];
  unsupported: string[];
};
type Page = { results: Summary[]; count: number; next: string | null };
type ExitMessages = Messages["adminSellers"]["exit"];
// Canonical API values; only their labels are translated.
const STAGES = ["requested", "restricted", "completed", "cancelled", "readmitted"] as const satisfies readonly (keyof ExitMessages["stages"])[];
const ACTIONS = ["reapply", "readmit", "decline", "request", "restrict", "operations", "finance", "cancel", "complete"] as const satisfies readonly (keyof ExitMessages["actions"])[];
type Stage = (typeof STAGES)[number];
type Action = (typeof ACTIONS)[number];
const isStage = (value: string): value is Stage => (STAGES as readonly string[]).includes(value);
const isAction = (value: string): value is Action => (ACTIONS as readonly string[]).includes(value);
// The API reports readiness checks, review teams and unsupported areas by their English names.
const CHECKS = new Map<string, keyof ExitMessages["checks"]>([
  ["Open fulfillment", "openFulfillment"],
  ["Open shipments", "openShipments"],
  ["Reserved stock rows", "reservedStockRows"],
  ["Open returns", "openReturns"],
  ["Open support tickets", "openSupportTickets"],
  ["Customer protection period", "customerProtectionPeriod"],
  ["Active or pending listings", "activeOrPendingListings"],
  ["Pending refund decisions", "pendingRefundDecisions"],
  ["Unsettled currencies", "unsettledCurrencies"],
  ["Legacy seller balance", "legacySellerBalance"],
  ["Reconciliation findings", "reconciliationFindings"],
  ["Unconfirmed payments", "unconfirmedPayments"],
  ["Sales lacking capture evidence", "salesLackingCaptureEvidence"],
]);
const REVIEW_TEAMS = new Map<string, keyof ExitMessages["reviewTeams"]>([
  ["Operations and support", "operationsAndSupport"],
  ["Finance", "finance"],
  ["Final Super Admin approval", "finalApproval"],
]);
const UNSUPPORTED = new Map<string, keyof ExitMessages["unsupported"]>([
  ["External chargebacks and bank disputes", "chargebacks"],
  ["Seller-owned promotions", "promotions"],
]);
const routes: Record<string, string> = {
  "Open fulfillment": "/admin/orders",
  "Open shipments": "/admin/shipments",
  "Reserved stock rows": "/admin/inventory",
  "Open returns": "/admin/returns",
  "Pending refund decisions": "/admin/returns",
  "Open support tickets": "/support",
  "Customer protection period": "/admin/returns",
  "Active or pending listings": "/admin/super",
};

function useResult<T>(url: string | null, revision: number) {
  const [result, setResult] = useState<{
    key: string;
    data?: T;
    error?: string;
  }>();
  const key = url + ":" + revision;
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    apiClient
      .get<T>(url, { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) setResult({ key, data: response.data });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({ key, error: getApiErrorMessage(error) });
      });
    return () => controller.abort();
  }, [url, revision, key]);
  return result?.key === key ? result : undefined;
}

export function SellerExitWorkspace({
  personal = false,
}: {
  personal?: boolean;
}) {
  const user = useAuthStore((s) => s.user);
  return <Workspace key={user?.id} personal={personal} />;
}

function Workspace({ personal }: { personal: boolean }) {
  const t = useTranslations("adminSellers.exit");
  const tc = useTranslations("common");
  const format = useFormat();
  const user = useAuthStore((s) => s.user);
  const stageLabel = (value: string) => (isStage(value) ? t(`stages.${value}`) : value);
  const actionLabel = (value: string) => (isAction(value) ? t(`actions.${value}`) : value);
  const checkLabel = (name: string) => {
    const key = CHECKS.get(name);
    return key ? t(`checks.${key}`) : name;
  };
  const reviewLabel = (name: string) => {
    const key = REVIEW_TEAMS.get(name);
    return key ? t(`reviewTeams.${key}`) : name;
  };
  const unsupportedLabel = (name: string) => {
    const key = UNSUPPORTED.get(name);
    return key ? t(`unsupported.${key}`) : name;
  };
  const base = personal
    ? "/api/auth/seller/exits/"
    : "/api/auth/admin/seller-exits/";
  const [revision, refresh] = useState(0),
    [page, setPage] = useState(1),
    [stage, setStage] = useState(""),
    [search, setSearch] = useState("");
  const [selected, select] = useState<number>(),
    [pending, confirm] = useState(""),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const inFlight = useRef(false);
  const list = useResult<Page>(
    base + "?" + new URLSearchParams({ page: String(page), stage, search }),
    revision,
  );
  const info = useResult<Detail>(
    selected ? base + selected + "/" : null,
    revision,
  );
  const own = useResult<{ id: number; store_slug: string; status: string }>(
    personal ? "/api/auth/seller/status/" : null,
    revision,
  );
  const detail = info?.data;
  async function send(url: string, data: object) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiClient.post<Summary>(url, data);
      select(result.data.id);
      refresh((n) => n + 1);
      setNotice(t("updated"));
      confirm("");
    } catch (e) {
      setError(getApiErrorMessage(e));
      confirm("");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    void send(base, {
      ...fields,
      seller_id: personal ? own?.data?.id : Number(fields.seller_id),
    });
  }
  const problem = error || list?.error || info?.error || own?.error;
  return (
    <main className="mx-auto grid w-full max-w-5xl gap-5 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold">
        {personal ? t("titlePersonal") : t("titleAdmin")}
      </h1>
      {problem && (
        <div role="alert">
          {problem}{" "}
          <Button
            variant="secondary"
            onClick={() => {
              setError("");
              refresh((n) => n + 1);
            }}
          >
            {tc("actions.refresh")}
          </Button>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {(personal
        ? own?.data?.status === "approved"
        : user?.is_superuser ||
          user?.capabilities?.includes("manage_seller_exit")) && (
        <Card>
          <details>
            <summary className="cursor-pointer font-semibold">
              {personal ? t("requestClosure") : t("initiate")}
            </summary>
            <p className="my-3 text-sm text-muted">
              {t("policy")}
            </p>
            <form className="grid gap-3" onSubmit={start}>
              {!personal && (
                <label>
                  {t("sellerId")}
                  <Input name="seller_id" type="number" min={1} required />
                </label>
              )}
              <label>
                {own?.data
                  ? t.rich("confirmSlugNamed", {
                      slug: own.data.store_slug,
                      ltr: (chunks) => <Ltr>{chunks}</Ltr>,
                    })
                  : t("confirmSlug")}
                <Input name="confirmation" required />
              </label>
              <label>
                {t("reason")}
                <Textarea
                  name="reason"
                  minLength={5}
                  maxLength={500}
                  required
                />
              </label>
              {!personal && (
                <>
                  <label>
                    {t("reference")}
                    <Input name="reference" maxLength={100} />
                  </label>
                  <label>
                    {t("notes")}
                    <Textarea name="notes" maxLength={2000} />
                  </label>
                </>
              )}
              <Button type="submit" disabled={busy}>
                {t("openCase")}
              </Button>
            </form>
          </details>
        </Card>
      )}
      <Card>
        <CardHeader title={t("casesTitle")} />
        <div className="my-3 flex flex-wrap gap-2">
          <Input
            aria-label={t("searchStores")}
            placeholder={t("searchStores")}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Select
            aria-label={t("stageFilter")}
            value={stage}
            onChange={(e) => {
              setStage(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{t("allStages")}</option>
            {STAGES.map((v) => (
              <option key={v} value={v}>
                {t(`stages.${v}`)}
              </option>
            ))}
          </Select>
        </div>
        {!list && <p role="status">{t("loadingCases")}</p>}
        {list?.data?.results.length === 0 && <p>{t("noCases")}</p>}
        {list?.data?.results.map((row) => (
          <button
            type="button"
            className="block w-full border-b py-3 text-start"
            key={row.id}
            onClick={() => {
              select(row.id);
              setError("");
            }}
          >
            {t.rich("row", {
              strong: (chunks) => <strong>{chunks}</strong>,
              store: row.store_name,
              id: String(row.id),
              stage: stageLabel(row.stage),
              date: format.date(row.updated_at),
            })}
            {row.open_fulfillments !== undefined && <span className="block text-sm text-muted">
              {t("rowReviews", {
                count: row.open_fulfillments,
                operations: row.operations_reviewed ? "reviewed" : "pending",
                finance: row.finance_reviewed ? "reviewed" : "pending",
              })}
            </span>}
          </button>
        ))}
        <Pagination
          label={t("pagination")}
          summary={list?.data && t("caseCount", { count: list.data.count })}
          canPrevious={page > 1}
          canNext={Boolean(list?.data?.next)}
          onPrevious={() => setPage(page - 1)}
          onNext={() => setPage(page + 1)}
        />
      </Card>
      {selected && !info && <p role="status">{t("loadingCase")}</p>}
      {detail && (
        <Card>
          <CardHeader
            title={t("detailTitle", {
              store: detail.store_name,
              stage: stageLabel(detail.stage),
            })}
            description={t("detailDescription", {
              type: detail.type,
              id: String(detail.id),
              sellerId: String(detail.seller_id),
            })}
          />
          {detail.user_id && (
            <p>{t("account", { id: String(detail.user_id) })}</p>
          )}
          <p className="mt-4">
            {detail.initiator
              ? t("openedBy", {
                  date: format.dateTime(detail.created_at),
                  userId: String(detail.initiator),
                })
              : t("opened", { date: format.dateTime(detail.created_at) })}
          </p>
          {detail.completed_at && (
            <p>
              {t("closureRecorded", {
                date: format.dateTime(detail.completed_at),
              })}
            </p>
          )}
          {detail.reason && <p dir="auto">{detail.reason}</p>}
          {detail.reference && (
            <p>
              {t.rich("caseReference", {
                reference: detail.reference,
                ltr: (chunks) => <Ltr>{chunks}</Ltr>,
              })}
            </p>
          )}
          {detail.notes && (
            <p>
              {t.rich("internalNotes", {
                notes: detail.notes,
                note: (chunks) => <span dir="auto">{chunks}</span>,
              })}
            </p>
          )}
          {(
            [
              ["operations", detail.operational],
              ["finance", detail.financial],
            ] as const
          ).map(
            ([group, checks]) =>
              checks && (
                <section key={group} className="my-4">
                  <h2 className="font-semibold">{t(`groups.${group}`)}</h2>
                  <ul>
                    {Object.entries(checks).map(([name, count]) => {
                      const href = routes[name] || "/admin/finance";
                      return (
                        <li key={name}>
                          {count
                            ? t("checkBlocking", { check: checkLabel(name), count })
                            : t("checkClear", { check: checkLabel(name) })}{" "}
                          {count > 0 &&
                            !personal &&
                            mayOpenWorkspace(user, href) && (
                              <Link className="underline" href={href}>
                                {t("review")}
                              </Link>
                            )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ),
          )}
          {personal && own?.data?.status === "approved" && (
            <nav
              aria-label={t("obligations")}
              className="flex flex-wrap gap-3 underline"
            >
              <Link href="/seller/orders">{t("ordersAndShipments")}</Link>
              <Link href="/seller/returns">{t("returns")}</Link>
              <Link href="/seller/finance">{t("sellerFinances")}</Link>
            </nav>
          )}
          {detail.next_review && (
            <p>{t("nextReview", { review: reviewLabel(detail.next_review) })}</p>
          )}
          <p>
            {t("operationsReview", {
              state: detail.operations_reviewed ? "recorded" : "required",
            })}
          </p>
          {detail.finance_current !== undefined && <p>
            {t("financeReview", {
              state: detail.finance_current ? "current" : "required",
            })}
          </p>}
          <p className="text-sm text-muted">
            {t("outsideChecks", {
              items: format.list(detail.unsupported.map(unsupportedLabel)),
            })}
          </p>
          <div className="my-4 flex flex-wrap gap-2">
            {(detail.can_reapply ? ["reapply"] : detail.actions).map(
              (action) => (
                <Button
                  variant="secondary"
                  disabled={busy}
                  key={action}
                  onClick={() => confirm(action)}
                >
                  {actionLabel(action)}
                </Button>
              ),
            )}
          </div>
          <h2 className="font-semibold">{t("history")}</h2>
          <ol>
            {detail.events.map((e, i) => (
              <li key={i}>
                {format.dateTime(e.created_at)} · {actionLabel(e.action)}
                {e.actor_id && " · " + t("eventActor", { id: String(e.actor_id) })}
                {e.reason && (
                  <>
                    {" · "}
                    <span dir="auto">{e.reason}</span>
                  </>
                )}
              </li>
            ))}
          </ol>
        </Card>
      )}
      {pending && detail && (
        <ConfirmDialog
          title={actionLabel(pending)}
          description={t("confirmDescription", { store: detail.store_name })}
          reasonLabel={t("decisionReason")}
          reasonMinLength={5}
          reasonMaxLength={500}
          confirmLabel={t("confirmDecision")}
          busy={busy}
          onCancel={() => confirm("")}
          onConfirm={(reason) =>
            void send(base + detail.id + "/", { action: pending, reason })
          }
        />
      )}
    </main>
  );
}
