"use client";

import { useAuthStore } from "@/features/auth/auth-store";
import { Activity, AlertTriangle, Bot, CheckCircle2, ClipboardList, RefreshCw, ServerCog, ShieldCheck } from "lucide-react";
import { useTranslations, type Messages } from "next-intl";
import type { FormEvent, ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";

import { Badge, humanize, type Tone } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { StatCard } from "@/components/ui/card";
import { controlStyles } from "@/components/ui/input";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedNav } from "@/components/ui/segmented-nav";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { EMPTY_VALUE } from "@/i18n/format";
import { useFormat } from "@/i18n/use-format";
import { errorText, workflowAPI } from "../api";
import type { AIDiagnosis, Incident, IncidentEvent, InfrastructureOperation } from "../types";
import { useWorkflowAccess } from "./route";

const field = controlStyles;
const primary = buttonStyles();
const secondary = buttonStyles({ variant: "secondary", size: "small" });
const panel = "mb-card min-w-0 p-5 sm:p-6";
type ValueGroup = keyof Messages["observability"]["workflows"]["values"];

/** Tone follows the canonical value; the label is translated by the caller. */
function chip(value: string, label: ReactNode) {
  const tone: Tone = value === "critical" || value === "failed" || value === "rejected" ? "danger"
    : value === "approved" || value === "resolved" || value === "closed" || value === "succeeded" ? "success"
    : "warning";
  return <Badge tone={tone} dot>{label}</Badge>;
}

export function WorkflowWorkbench() {
  const t = useTranslations("observability");
  const tCommon = useTranslations("common");
  const format = useFormat();
  const date = (iso: string) => format.dateTime(iso);
  const valueLabel = (group: ValueGroup, value: string) => {
    const key = `workflows.values.${group}.${value}` as "workflows.values.severity.low";
    return t.has(key) ? t(key) : humanize(value);
  };
  const access = useWorkflowAccess();
  const currentUserId = useAuthStore(s => s.user?.id);
  const [tab, setTab] = useState<"incidents" | "operations">(access.viewIncidents ? "incidents" : "operations");
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [operations, setOperations] = useState<InfrastructureOperation[]>([]);
  const [incidentPage, setIncidentPage] = useState(1);
  const [operationPage, setOperationPage] = useState(1);
  const [incidentNext, setIncidentNext] = useState(false);
  const [operationNext, setOperationNext] = useState(false);
  const [incidentCount, setIncidentCount] = useState(0);
  const [operationCount, setOperationCount] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [events, setEvents] = useState<IncidentEvent[]>([]);
  const [diagnoses, setDiagnoses] = useState<AIDiagnosis[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState("medium");
  const [sourceError, setSourceError] = useState("");
  const [sourceAlert, setSourceAlert] = useState("");
  const [assignee, setAssignee] = useState("");
  const [nextState, setNextState] = useState("investigating");
  const [note, setNote] = useState("");
  const [includeDescription, setIncludeDescription] = useState(false);
  const [aiConsent, setAIConsent] = useState(false);
  const [opTarget, setOpTarget] = useState("celery_worker");
  const [opReason, setOpReason] = useState("");

  // Keep fetching separate from state updates so the initial effect never invokes
  // a state-setting callback synchronously. The same fetch is reused by Refresh.
  const fetchLists = useCallback(() => Promise.all([
    access.viewIncidents ? workflowAPI.listIncidents(incidentPage) : Promise.resolve(null),
    access.viewOps ? workflowAPI.listOperations(operationPage) : Promise.resolve(null),
  ]), [access.viewIncidents, access.viewOps, incidentPage, operationPage]);

  const applyLists = useCallback((results: Awaited<ReturnType<typeof fetchLists>>) => {
    setIncidents(results[0]?.results ?? []);
    setOperations(results[1]?.results ?? []);
    setIncidentNext(Boolean(results[0]?.next));
    setOperationNext(Boolean(results[1]?.next));
    setIncidentCount(results[0]?.count ?? 0);
    setOperationCount(results[1]?.count ?? 0);
  }, []);

  const refresh = useCallback(async () => {
    applyLists(await fetchLists());
  }, [fetchLists, applyLists]);

  useEffect(() => {
    let live = true;
    void fetchLists()
      .then((results) => { if (live) applyLists(results); })
      .catch((e: unknown) => { if (live) setError(errorText(e, t)); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [fetchLists, applyLists, t]);

  useEffect(() => {
    if (!selectedId) return;
    let live = true;
    if (access.manageIncidents) {
      void workflowAPI.incidentEvents(selectedId)
        .then((items) => { if (live) setEvents(items); }).catch(() => { if (live) setEvents([]); });
    }
    if (access.requestAI) {
      void workflowAPI.diagnoses(selectedId)
        .then((items) => { if (live) setDiagnoses(items); }).catch(() => { if (live) setDiagnoses([]); });
    }
    return () => { live = false; };
  }, [selectedId, access.manageIncidents, access.requestAI, incidents]);

  const run = async (action: () => Promise<unknown>, success: string) => {
    setWorking(true); setError(""); setMessage("");
    try {
      await action(); await refresh(); setMessage(success);
    } catch (e: unknown) { setError(errorText(e, t)); }
    finally { setWorking(false); }
  };

  const selected = incidents.find((item) => item.id === selectedId);
  const transitions:Record<string,string[]> = {
    open: ["investigating", "closed"],
    investigating: ["mitigated", "resolved"],
    mitigated: ["investigating", "resolved"],
    resolved: ["closed", "investigating"],
    closed: ["investigating"],
  };
  const validNext = transitions[selected?.status || "open"] || [];
  const effectiveNext = validNext.includes(nextState) ? nextState : validNext[0];
  const stats = [
    { key: "openIncidents", label: t("workflows.stats.openIncidents"), value: incidents.filter((x) => x.status !== "closed" && x.status !== "resolved").length, icon: AlertTriangle },
    { key: "criticalIncidents", label: t("workflows.stats.criticalIncidents"), value: incidents.filter((x) => x.severity === "critical" && x.status !== "closed").length, icon: Activity },
    { key: "pendingApprovals", label: t("workflows.stats.pendingApprovals"), value: operations.filter((x) => x.status === "pending").length, icon: ShieldCheck },
  ];
  const incidentTitle = (item: Incident) => item.title
    ? <bdi>{item.title}</bdi>
    : t.rich("workflows.list.fallbackTitle", { id: item.id.slice(0, 8), code: (chunks) => <Ltr>{chunks}</Ltr> });
  const userRef = (id: number | null) => id == null ? EMPTY_VALUE : String(id);

  return <main className="grid gap-6">
      <PageHeader eyebrow={t("workflows.eyebrow")} title={t("workflows.title")}
        crumbs={[{ href: "/admin/observability", label: t("workflows.crumbRoot") }, { label: t("workflows.crumbCurrent") }]}
        description={t("workflows.description")}
        actions={<button type="button" onClick={() => void run(refresh, t("workflows.refreshed"))} disabled={working} className={buttonStyles({ variant: "secondary" })}><RefreshCw size={16} aria-hidden="true"/> {tCommon("actions.refresh")}</button>} />
      <section aria-label={t("workflows.summaryLabel")} className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3 sm:gap-4">{stats.map(({ key, label, value, icon: Icon }) =>
        <StatCard key={key} label={label} value={format.number(value)} icon={<Icon size={16}/>} />)}</section>
      {error && <Notice tone="danger">{error}</Notice>}
      {message && <Notice tone="success">{message}</Notice>}
      <SegmentedNav label={t("workflows.sectionsLabel")} value={tab} onChange={setTab} items={[
        ...(access.viewIncidents ? [{ id: "incidents" as const, label: t("workflows.tabs.incidents"), icon: ClipboardList }] : []),
        ...(access.viewOps ? [{ id: "operations" as const, label: t("workflows.tabs.operations"), icon: ServerCog }] : []),
      ]} />
      {loading ? <div role="status" className="grid gap-5 lg:grid-cols-2"><span className="sr-only">{t("workflows.loading")}</span><Skeleton className="h-80 rounded-2xl"/><Skeleton className="h-80 rounded-2xl"/></div> : tab === "incidents" ? <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <section className="space-y-4">
          {access.createIncidents && <form className={`${panel} space-y-3`} onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault(); void run(async () => { await workflowAPI.createIncident({ title, description, severity, ...(sourceError ? { source_error: sourceError } : {}), ...(sourceAlert ? { source_alert: sourceAlert } : {}) }); setTitle(""); setDescription(""); setSourceError(""); setSourceAlert(""); }, t("workflows.create.created"));
          }}>
            <h2 className="text-base font-semibold tracking-tight text-foreground">{t("workflows.create.title")}</h2>
            <input className={field} dir="auto" required minLength={5} maxLength={180} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("workflows.create.titlePlaceholder")} aria-label={t("workflows.create.titleLabel")}/>
            <textarea className={`${field} min-h-24`} dir="auto" value={description} maxLength={2000} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder={t("workflows.create.descriptionPlaceholder")} aria-label={t("workflows.create.descriptionLabel")}/>
            <select className={field} value={severity} onChange={(e) => setSeverity(e.target.value)} aria-label={t("workflows.create.severityLabel")}>{["low","medium","high","critical"].map((x) => <option key={x} value={x}>{valueLabel("severity", x)}</option>)}</select>
            <input className={field} dir="ltr" value={sourceError} onChange={(e) => setSourceError(e.target.value.trim())} placeholder={t("workflows.create.sourceErrorPlaceholder")} aria-label={t("workflows.create.sourceErrorLabel")}/>
            <input className={field} dir="ltr" value={sourceAlert} onChange={(e) => setSourceAlert(e.target.value.trim())} placeholder={t("workflows.create.sourceAlertPlaceholder")} aria-label={t("workflows.create.sourceAlertLabel")}/>
            <button className={primary} disabled={working} type="submit">{t("workflows.create.submit")}</button>
          </form>}
          <div className={panel}>
            <h2 className="mb-4 text-base font-semibold tracking-tight text-foreground">{t("workflows.list.title")}</h2>
            {incidents.length === 0 ? <EmptyState className="py-10" title={t("workflows.list.emptyTitle")} description={t("workflows.list.emptyDescription")} /> :
              <div className="space-y-2">{incidents.map((x) => <button key={x.id} onClick={() => setSelectedId(x.id)}
                aria-pressed={x.id === selectedId} className={`w-full rounded-xl border p-3.5 text-start transition-colors ${x.id === selectedId ? "border-ember-300 bg-ember-50/70 ring-1 ring-ember-200" : "border-line hover:border-line-strong hover:bg-slate-50"}`}>
                <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium text-foreground">{incidentTitle(x)}</span>{chip(x.severity, valueLabel("severity", x.severity))}</div>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted"><span>{valueLabel("incidentStatus", x.status)}</span><span>{date(x.created_at)}</span></div>
              </button>)}</div>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm text-muted"><span data-numeric>{t("workflows.list.summary", { count: incidentCount, total: format.number(incidentCount), page: format.number(incidentPage) })}</span><div className="flex gap-2"><button className={secondary} disabled={working || incidentPage<=1} onClick={()=>{setSelectedId(null);setIncidentPage(n=>n-1);}}>{tCommon("actions.previous")}</button><button className={secondary} disabled={working || !incidentNext} onClick={()=>{setSelectedId(null);setIncidentPage(n=>n+1);}}>{tCommon("actions.next")}</button></div></div>
          </div>
        </section>
        <section aria-label={t("workflows.detail.label")} className={`${panel} space-y-5 lg:sticky lg:top-24`}>
          {!selected ? <EmptyState className="border-0 bg-transparent py-16" icon={<ClipboardList size={24}/>} title={t("workflows.detail.emptyTitle")} description={t("workflows.detail.emptyDescription")} /> : <>
            <div><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold tracking-tight text-foreground">{incidentTitle(selected)}</h2>{chip(selected.status, valueLabel("incidentStatus", selected.status))}</div>
              <p dir={selected.description == null ? undefined : "auto"} className="mt-2 text-sm leading-6 whitespace-pre-wrap text-slate-700">{selected.description ?? t("workflows.detail.restricted")}</p>
              <p className="mt-2 text-xs text-muted">{selected.assigned_to == null ? t("workflows.detail.unassigned") : t("workflows.detail.assignedTo", { id: String(selected.assigned_to) })}</p></div>
            {access.assignIncidents && <form className="flex flex-wrap gap-2" onSubmit={(e) => {
              e.preventDefault(); void run(() => workflowAPI.assign(selected.id, Number(assignee)), t("workflows.detail.assigned"));
            }}><input type="number" min={1} className={`${field} max-w-44 flex-1`} placeholder={t("workflows.detail.assigneePlaceholder")} aria-label={t("workflows.detail.assigneeLabel")} required value={assignee} onChange={(e) => setAssignee(e.target.value)}/>
              <button className={secondary} type="submit" disabled={working}>{t("workflows.detail.assign")}</button></form>}
            {access.manageIncidents && <form className="space-y-2 border-t border-line pt-5" onSubmit={(e) => {
              e.preventDefault(); void run(() => workflowAPI.transition(selected.id, effectiveNext, note), t("workflows.detail.statusUpdated"));
            }}><h3 className="text-sm font-semibold text-foreground">{t("workflows.detail.updateStatus")}</h3><select className={field} value={effectiveNext} onChange={(e) => setNextState(e.target.value)} aria-label={t("workflows.detail.nextStatusLabel")}>
              {validNext.map((s) => <option key={s} value={s}>{valueLabel("incidentStatus", s)}</option>)}
            </select><textarea className={field} dir="auto" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} minLength={effectiveNext === "resolved" ? 10 : undefined} placeholder={t("workflows.detail.notePlaceholder")}/>
              <button className={secondary} type="submit" disabled={working}>{t("workflows.detail.saveStatus")}</button></form>}
            {access.manageIncidents && <div className="border-t border-line pt-5"><h3 className="mb-3 text-sm font-semibold text-foreground">{t("workflows.detail.timeline")}</h3>
              {events.length === 0 ? <p className="text-sm text-muted">{t("workflows.detail.noEvents")}</p> : <ol className="max-h-56 space-y-3 overflow-auto border-s border-line ps-4">{events.map((x) => <li key={x.id} className="relative text-sm"><span aria-hidden="true" className="absolute top-1.5 -start-[1.3rem] size-2 rounded-full bg-slate-300 ring-4 ring-surface"/><p className="text-slate-700"><span className="font-medium text-foreground">{valueLabel("eventType", x.event_type)}</span>{x.note ? <> · <bdi>{x.note}</bdi></> : null}</p><p className="mt-0.5 text-xs text-muted">{date(x.created_at)}</p></li>)}</ol>}
              <button className={`${secondary} mt-3`} disabled={working || note.trim().length < 2} onClick={() => void run(() => workflowAPI.comment(selected.id, note), t("workflows.detail.commentSaved"))}>{t("workflows.detail.addComment")}</button>
            </div>}
            {access.requestAI && <div className="space-y-3 border-t border-line pt-5"><div className="flex items-center gap-2"><Bot size={18} className="text-brand" aria-hidden="true"/><h3 className="text-sm font-semibold text-foreground">{t("workflows.ai.title")}</h3></div>
              <p className="text-xs leading-5 text-muted">{t("workflows.ai.disclaimer")}</p>
              {!selected.source_error && !includeDescription && <p role="note" className="rounded-xl border border-warning-line bg-warning-soft p-3 text-xs leading-5 text-warning">{t("workflows.ai.noEvidence")}</p>}
              <label className="flex items-start gap-2.5 rounded-xl border border-line p-3 text-xs leading-5 text-slate-700"><input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={aiConsent} onChange={(e) => setAIConsent(e.target.checked)}/>
                {t("workflows.ai.consent")}</label>
              <label className="flex items-start gap-2.5 rounded-xl border border-line p-3 text-xs leading-5 text-slate-700"><input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={includeDescription} onChange={(e) => setIncludeDescription(e.target.checked)}/>
                {t("workflows.ai.includeDescription")}</label>
              <button className={primary} disabled={working || !aiConsent || (!selected.source_error && !includeDescription)} onClick={() => void run(async () => {
                await workflowAPI.diagnose(selected.id, includeDescription);
                setDiagnoses(await workflowAPI.diagnoses(selected.id));
              }, t("workflows.ai.queued"))}>{t("workflows.ai.request")}</button>
              {diagnoses.map((x) => <article key={x.id} className="rounded-xl border border-line bg-sunken/50 p-4"><p className="text-xs text-muted">{valueLabel("diagnosisStatus", x.status)} · <Ltr>{x.model_name}</Ltr> · {date(x.created_at)}</p>
                <p dir={x.response ? "auto" : undefined} className="mt-2 text-sm leading-6 whitespace-pre-wrap text-foreground">{x.response || t("workflows.ai.waiting")}</p></article>)}
            </div>}
          </>}
        </section>
      </div> : <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        {access.requestOps && <form className={`${panel} space-y-3`} onSubmit={(e) => {
          e.preventDefault(); void run(async () => { await workflowAPI.requestOperation(opTarget, opReason); setOpReason(""); }, t("workflows.operations.submitted"));
        }}><h2 className="text-base font-semibold tracking-tight text-foreground">{t("workflows.operations.requestTitle")}</h2>
          <p className="text-sm leading-6 text-muted">{t("workflows.operations.requestDescription")}</p>
          <select className={field} aria-label={t("workflows.operations.targetLabel")} value={opTarget} onChange={(e) => setOpTarget(e.target.value)}>
            {["celery_worker", "celery_beat"].map((x) => <option key={x} value={x}>{valueLabel("target", x)}</option>)}
          </select><textarea className={`${field} min-h-28`} dir="auto" rows={4} maxLength={1000} minLength={15} required value={opReason} onChange={(e) => setOpReason(e.target.value)} placeholder={t("workflows.operations.reasonPlaceholder")}/>
          <button className={primary} disabled={working} type="submit">{t("workflows.operations.submit")}</button>
        </form>}
        <section className={`${panel} space-y-3`}>
          <div className="flex items-center gap-2"><ServerCog size={18} className="text-slate-500" aria-hidden="true"/><h2 className="text-base font-semibold tracking-tight text-foreground">{t("workflows.operations.listTitle")}</h2></div>
          {operations.length === 0 ? <EmptyState className="py-10" title={t("workflows.operations.emptyTitle")} description={t("workflows.operations.emptyDescription")} /> : operations.map((op) => <article key={op.id} className="rounded-xl border border-line p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium text-foreground">{valueLabel("target", op.target)}</span>{chip(op.status, valueLabel("operationStatus", op.status))}</div>
            <p dir="auto" className="mt-2 text-sm whitespace-pre-wrap text-slate-700">{op.reason}</p>
            <p className="mt-2 text-xs text-muted">{t("workflows.operations.meta", { requester: userRef(op.requested_by), approver: userRef(op.approved_by), expires: date(op.expires_at) })}</p>
            {op.status === "pending" && access.approveOps && op.requested_by === currentUserId && <p className="mt-2 text-xs text-warning">{t("workflows.operations.separateApprover")}</p>}
            {op.result_message && <p className="mt-2 text-sm text-slate-700"><CheckCircle2 className="me-1 inline" size={14} aria-hidden="true"/><bdi>{op.result_message}</bdi></p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {op.status === "pending" && access.approveOps && op.requested_by !== currentUserId && <>
                <button disabled={working} className={secondary} onClick={() => void run(() => workflowAPI.operationAction(op.id,"approve"), t("workflows.operations.approved"))}>{t("workflows.operations.approve")}</button>
                <button disabled={working} className={secondary} onClick={() => void run(() => workflowAPI.operationAction(op.id,"reject"), t("workflows.operations.rejected"))}>{t("workflows.operations.reject")}</button>
              </>}
              {(op.status === "pending" || op.status === "approved") && (access.approveOps || access.requestOps) && <button disabled={working} className={secondary}
                onClick={() => void run(() => workflowAPI.operationAction(op.id,"cancel"), t("workflows.operations.cancelled"))}>{t("workflows.operations.cancel")}</button>}
            </div>
          </article>)}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-sm text-muted"><span data-numeric>{t("workflows.operations.summary", { count: operationCount, total: format.number(operationCount), page: format.number(operationPage) })}</span><div className="flex gap-2"><button className={secondary} disabled={working || operationPage<=1} onClick={()=>setOperationPage(n=>n-1)}>{tCommon("actions.previous")}</button><button className={secondary} disabled={working || !operationNext} onClick={()=>setOperationPage(n=>n+1)}>{tCommon("actions.next")}</button></div></div><p className="text-xs text-muted">{t("workflows.operations.audited")}</p>
        </section>
      </div>}
      <p className="text-xs leading-5 text-muted">{t("workflows.footer")}</p>
  </main>;
}
