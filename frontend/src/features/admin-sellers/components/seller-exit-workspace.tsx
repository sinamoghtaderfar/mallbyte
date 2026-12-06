"use client";

import { Link } from "@/i18n/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { useAuthStore } from "@/features/auth/auth-store";
import { mayOpenWorkspace } from "@/features/auth/roles";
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
  operational: Record<string, number>;
  financial?: Record<string, number>;
  finance_current: boolean;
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
const stages: Record<string, string> = {
  requested: "Requested",
  restricted: "Sales restricted",
  completed: "Offboarded",
  cancelled: "Cancelled",
  readmitted: "Readmitted after review",
};
const labels: Record<string, string> = {
  reapply: "Request new seller review",
  readmit: "Readmission approved",
  decline: "Readmission declined",
  request: "Case opened",
  restrict: "Restrict sales",
  operations: "Approve operational readiness",
  finance: "Clear finances",
  cancel: "Cancel case",
  complete: "Finalize offboarding",
};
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
  const user = useAuthStore((s) => s.user);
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
      setNotice("Case updated.");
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
        {personal ? "Seller account status" : "Seller offboarding"}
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
            Refresh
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
              {personal ? "Request store closure" : "Initiate offboarding"}
            </summary>
            <p className="my-3 text-sm text-muted">
              Sales stop once restrictions are approved. Existing orders,
              returns and financial obligations must be resolved. Historical
              records are retained. Final closure requires independent approval.
            </p>
            <form className="grid gap-3" onSubmit={start}>
              {!personal && (
                <label>
                  Seller ID
                  <Input name="seller_id" type="number" min={1} required />
                </label>
              )}
              <label>
                Confirm store slug
                {own?.data && " (" + own.data.store_slug + ")"}
                <Input name="confirmation" required />
              </label>
              <label>
                Reason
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
                    Case reference
                    <Input name="reference" maxLength={100} />
                  </label>
                  <label>
                    Internal notes
                    <Textarea name="notes" maxLength={2000} />
                  </label>
                </>
              )}
              <Button type="submit" disabled={busy}>
                Open case
              </Button>
            </form>
          </details>
        </Card>
      )}
      <Card>
        <CardHeader title="Offboarding cases" />
        <div className="my-3 flex flex-wrap gap-2">
          <Input
            aria-label="Search stores"
            placeholder="Search stores"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Select
            aria-label="Case status"
            value={stage}
            onChange={(e) => {
              setStage(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All stages</option>
            {Object.entries(stages).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        {!list && <p role="status">Loading cases…</p>}
        {list?.data?.results.length === 0 && <p>No matching cases.</p>}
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
            <strong>{row.store_name}</strong> · #{row.id} · {stages[row.stage]}{" "}
            · Updated {new Date(row.updated_at).toLocaleDateString()}
            <span className="block text-sm text-muted">
              {row.open_fulfillments} open fulfillments · Operations{" "}
              {row.operations_reviewed ? "reviewed" : "pending"} · Finance{" "}
              {row.finance_reviewed ? "reviewed" : "pending"}
            </span>
          </button>
        ))}
        <Pagination
          label="Case pages"
          summary={list?.data && list.data.count + " cases"}
          canPrevious={page > 1}
          canNext={Boolean(list?.data?.next)}
          onPrevious={() => setPage(page - 1)}
          onNext={() => setPage(page + 1)}
        />
      </Card>
      {selected && !info && <p role="status">Loading case…</p>}
      {detail && (
        <Card>
          <CardHeader
            title={detail.store_name + " · " + stages[detail.stage]}
            description={
              detail.type +
              " case #" +
              detail.id +
              " · Seller #" +
              detail.seller_id
            }
          />
          {detail.user_id && <p>Account #{detail.user_id}</p>}
          <p className="mt-4">
            Opened {new Date(detail.created_at).toLocaleString()}
            {detail.initiator && " by user #" + detail.initiator}
          </p>
          {detail.completed_at && (
            <p>
              Commercial closure recorded{" "}
              {new Date(detail.completed_at).toLocaleString()}
            </p>
          )}
          {detail.reason && <p>{detail.reason}</p>}
          {detail.reference && <p>Reference {detail.reference}</p>}
          {detail.notes && <p>Internal notes · {detail.notes}</p>}
          {Object.entries({
            Operations: detail.operational,
            Finance: detail.financial,
          }).map(
            ([group, checks]) =>
              checks && (
                <section key={group} className="my-4">
                  <h2 className="font-semibold">{group}</h2>
                  <ul>
                    {Object.entries(checks).map(([name, count]) => {
                      const href = routes[name] || "/admin/finance";
                      return (
                        <li key={name}>
                          {name} · {count ? count + " blocking" : "Clear"}{" "}
                          {count > 0 &&
                            !personal &&
                            mayOpenWorkspace(user, href) && (
                              <Link className="underline" href={href}>
                                Review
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
              aria-label="Existing obligations"
              className="flex flex-wrap gap-3 underline"
            >
              <Link href="/seller/orders">Orders and shipments</Link>
              <Link href="/seller/returns">Returns</Link>
              <Link href="/seller/finance">Seller finances</Link>
            </nav>
          )}
          {detail.next_review && <p>Next review · {detail.next_review}</p>}
          <p>
            Operations review ·{" "}
            {detail.operations_reviewed ? "Recorded" : "Required"}
          </p>
          <p>
            Finance review · {detail.finance_current ? "Current" : "Required"}
          </p>
          <p className="text-sm text-muted">
            Outside automated checks · {detail.unsupported.join(", ")}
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
                  {labels[action]}
                </Button>
              ),
            )}
          </div>
          <h2 className="font-semibold">Case history</h2>
          <ol>
            {detail.events.map((e, i) => (
              <li key={i}>
                {new Date(e.created_at).toLocaleString()} · {labels[e.action]}
                {e.actor_id && " · User #" + e.actor_id}
                {e.reason && " · " + e.reason}
              </li>
            ))}
          </ol>
        </Card>
      )}
      {pending && detail && (
        <ConfirmDialog
          title={labels[pending]}
          description={
            "Confirm this decision for " +
            detail.store_name +
            ". The decision is audited."
          }
          reasonLabel="Decision reason"
          reasonMinLength={5}
          reasonMaxLength={500}
          confirmLabel="Confirm decision"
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
