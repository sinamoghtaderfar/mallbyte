"use client";

import { TableScroll } from "@/components/ui/table-scroll";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Activity, AlertTriangle, CheckCircle2, Clock3, FileSearch, Play, ShieldCheck, X } from "lucide-react";

import { Badge, humanize, type Tone } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, Notice } from "@/components/ui/states";
import { getMyPermissions } from "@/features/rbac/api";
import { useAuthStore } from "@/features/auth/auth-store";
import { useFindingLabel } from "@/features/settlements/format";
import { EMPTY_VALUE } from "@/i18n/format";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import { findAuditRunByKey, getAuditHistory, getAuditRunDetail, startManualAudit } from "../api";
import { extractFindings } from "../finance-utils";
import type { AuditRunDetail } from "../types";
import { FinancialNav } from "./financial-nav";
import { DashboardSkeleton, RefreshButton } from "./insight-kit";

const auditTones: Record<string, Tone> = { clean: "success", warnings: "warning", error: "danger", running: "info" };

/** Label for a canonical audit run status; unknown values are humanized, never hidden. */
function useAuditStatusLabel() {
  const t = useTranslations("finance.monitoring.statuses");
  return useCallback((status: string) => (t.has(status as "clean") ? t(status as "clean") : humanize(status)), [t]);
}

function AuditStatus({ status }: { status: string }) {
  const statusLabel = useAuditStatusLabel();
  return <Badge tone={auditTones[status] ?? "neutral"} dot>{statusLabel(status)}</Badge>;
}

type History = Awaited<ReturnType<typeof getAuditHistory>>;
const PAGE_SIZE = 10;

export function FinancialMonitoring() {
  const t = useTranslations("finance.monitoring");
  const common = useTranslations("common.actions");
  const pagination = useTranslations("common.pagination");
  const format = useFormat();
  const statusLabel = useAuditStatusLabel();
  const findingLabel = useFindingLabel();
  const sourceLabel = (source: string) => (t.has(`sources.${source}` as "sources.manual") ? t(`sources.${source}` as "sources.manual") : humanize(source));
  const userId = useAuthStore((s) => s.user?.id);
  const [page, setPage] = useState(1);
  const [alertPage, setAlertPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [history, setHistory] = useState<History | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [permission, setPermission] = useState<{ userId: number; canRun: boolean } | null>(null);
  const [running, setRunning] = useState(false);
  const [queuedKey, setQueuedKey] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState("");
  const [detail, setDetail] = useState<AuditRunDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [requestedDetail, setRequestedDetail] = useState<{ id: number } | null>(null);

  useEffect(() => {
    let active = true;
    void getAuditHistory(page, PAGE_SIZE, alertPage)
      .then((result) => { if (active) { setHistory(result); setError(""); } })
      .catch((reason: unknown) => { if (active) { setHistory(null); setError(getApiErrorMessage(reason)); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, alertPage, revision]);

  useEffect(() => {
    if (userId == null) return;
    let active = true;
    void getMyPermissions()
      .then((result) => {
        if (active) setPermission({
          userId, canRun: result.user_id === userId && result.permissions.includes("manage_analytics_reports"),
        });
      })
      .catch(() => { if (active) setPermission({ userId, canRun: false }); });
    return () => { active = false; };
  }, [userId]);

  function refresh() {
    setLoading(true);
    setError("");
    setRevision((v) => v + 1);
  }

  const canRun = permission !== null && permission.userId === userId && permission.canRun;
  async function runAudit() {
    if (!canRun || running || queuedKey) return;
    setRunning(true);
    setActionMessage("");
    setError("");
    try {
      const job = await startManualAudit();
      if ("queued" in job && job.queued) {
        setActionMessage(t("messages.queuedTask", { taskId: job.task_id }));
        setQueuedKey(job.run_key);
      } else if ("id" in job) {
        setActionMessage(t("messages.completed", { id: job.id, status: job.status }));
        setPage(1);
        refresh();
      } else {
        setActionMessage(t("messages.unrecognized"));
      }
    } catch (reason) {
      setError(getApiErrorMessage(reason));
    } finally {
      setRunning(false);
    }
  }

  // Poll only the exact queue-generated run key. A missing run is NOT success.
  useEffect(() => {
    if (!queuedKey) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    async function check() {
      try {
        const result = await findAuditRunByKey(queuedKey!);
        if (!active) return;
        if (result && result.status !== "running") {
          setActionMessage(t("messages.finished", { id: result.id, status: result.status }));
          setQueuedKey(null);
          setPage(1);
          setAlertPage(1);
          setLoading(true);
          setRevision((v) => v + 1);
          return;
        }
      } catch (reason) {
        if (!active) return;
        setActionMessage(t("messages.checkFailed", { error: getApiErrorMessage(reason) }));
      }
      attempts += 1;
      if (attempts < 20) {
        timer = setTimeout(() => { void check(); }, 3000);
      } else if (active) {
        setActionMessage(t("messages.timeout"));
        setQueuedKey(null);
      }
    }
    void check();
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [queuedKey, t]);

  useEffect(() => {
    if (requestedDetail == null) return;
    let active = true;
    void getAuditRunDetail(requestedDetail.id)
      .then((result) => { if (active) { setDetail(result); setDetailError(""); } })
      .catch((reason: unknown) => { if (active) { setDetail(null); setDetailError(getApiErrorMessage(reason)); } })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [requestedDetail]);

  function inspectRun(id: number) {
    setDetail(null);
    setDetailError("");
    setDetailLoading(true);
    setRequestedDetail({ id });
  }

  const runs = history?.runs;
  const alerts = history?.alerts;
  const totalPages = Math.max(1, Math.ceil((runs?.count ?? 0) / PAGE_SIZE));
  const alertPages = Math.max(1, Math.ceil((alerts?.count ?? 0) / PAGE_SIZE));
  const findings = detail ? extractFindings(detail.summary) : [];

  function closeDetail() { setRequestedDetail(null); setDetail(null); setDetailError(""); setDetailLoading(false); }

  return (
    <main className="grid gap-6">
      <MonitoringHeader canRun={canRun} running={running} queued={queuedKey !== null} onRun={() => void runAudit()}
        refresh={<RefreshButton onClick={refresh} busy={loading && Boolean(history)} disabled={loading || running} />} />
      <FinancialNav />
      {error && <Notice tone="danger" title={t("historyUnavailable")} action={<Button size="small" variant="secondary" onClick={refresh}>{common("retry")}</Button>}>{error}</Notice>}
      {actionMessage && <p role="status" aria-live="polite" className="flex items-start gap-2.5 rounded-xl border border-info-line bg-info-soft px-4 py-3 text-sm leading-6 text-info"><Clock3 size={17} className="mt-0.5 shrink-0" aria-hidden="true" />{actionMessage}</p>}
      {loading && !history && <DashboardSkeleton label={t("loading")} />}
      {loading && history && <p role="status" className="sr-only">{t("loading")}</p>}
      {history && (
        <>
          <section className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 xl:grid-cols-4" aria-label={t("metricsLabel")}>
            <StatCard label={t("stats.runs")} value={format.number(runs?.count ?? 0)} hint={t("stats.runsHint")} icon={<Activity size={16} />} />
            <StatCard label={t("stats.alerts")} value={format.number(alerts?.count ?? 0)} hint={t("stats.alertsHint")} icon={<AlertTriangle size={16} />} tone={alerts?.count ? "brand" : "default"} />
            <StatCard label={t("stats.latestStatus")} value={runs?.results[0] ? statusLabel(runs.results[0].status) : EMPTY_VALUE} hint={t("stats.latestStatusHint")} icon={<ShieldCheck size={16} />} />
            <StatCard label={t("stats.latestFindings")} value={runs?.results[0] ? format.number(runs.results[0].findings_count) : EMPTY_VALUE} hint={t("stats.latestFindingsHint")} icon={<CheckCircle2 size={16} />} />
          </section>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Card padded={false} className="overflow-hidden">
              <CardHeader className="p-5 sm:p-6" title={t("history.title")} description={t("history.description")} />
              {runs?.results.length ? (
                <TableScroll label={t("history.title")} className="border-t border-line">
                  <table className="mb-table min-w-[34rem]">
                    <thead><tr>
                      <th scope="col">{t("history.columns.date")}</th>
                      <th scope="col">{t("history.columns.source")}</th>
                      <th scope="col">{t("history.columns.status")}</th>
                      <th scope="col" className="text-end">{t("history.columns.findings")}</th>
                      <th scope="col" className="text-end">{t("history.columns.details")}</th>
                    </tr></thead>
                    <tbody>{runs.results.map((run) => (
                      <tr key={run.id} className={requestedDetail?.id === run.id ? "[&>td]:!bg-ember-50/60" : ""}>
                        <td className="whitespace-nowrap text-muted">{format.dateTime(run.created_at)}</td>
                        <td>{sourceLabel(run.source)}</td>
                        <td><AuditStatus status={run.status} /></td>
                        <td className="text-end font-semibold" data-numeric>{format.number(run.findings_count)}</td>
                        <td className="text-end"><Button size="small" variant="quiet" aria-label={t("history.inspectLabel", { id: run.id })} onClick={() => inspectRun(run.id)}>{t("history.inspect")}</Button></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </TableScroll>
              ) : <EmptyState className="mx-5 mb-5 py-10" icon={<FileSearch size={22} />} title={t("history.emptyTitle")} description={t("history.emptyDescription")} />}
              <Pagination className="border-t border-line px-5 py-3" label={t("history.pagesLabel")}
                summary={pagination("pageOf", { page: format.number(page), pages: format.number(totalPages) })}
                canPrevious={page > 1} canNext={page < totalPages} disabled={loading}
                onPrevious={() => { setLoading(true); setPage((p) => p - 1); }} onNext={() => { setLoading(true); setPage((p) => p + 1); }} />
            </Card>

            <Card padded={false} className="overflow-hidden">
              <CardHeader className="p-5 sm:p-6" title={t("alerts.title")} description={t("alerts.description")} />
              <div className="px-5 pb-5 sm:px-6">
                {alerts?.results.length ? (
                  <ul className="grid gap-2.5">
                    {alerts.results.map((alert) => (
                      <li key={alert.code} className="rounded-xl border border-warning-line bg-warning-soft/70 p-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <span className="text-sm font-medium text-warning [overflow-wrap:anywhere]">{findingLabel(alert.code)}</span>
                          <Badge tone="warning">
                            <span data-numeric aria-hidden="true">{format.number(alert.findings_count)}</span>
                            <span className="sr-only">{t("alerts.findingsCount", { count: alert.findings_count })}</span>
                          </Badge>
                        </div>
                        <p className="mt-1.5 text-xs text-warning">{t("alerts.lastSeen", { date: format.dateTime(alert.last_seen_at) })}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex gap-3 rounded-xl border border-success-line bg-success-soft p-4 text-success">
                    <CheckCircle2 size={20} className="shrink-0" aria-hidden="true" />
                    <div><p className="text-sm font-semibold">{t("alerts.noneTitle")}</p><p className="mt-0.5 text-xs">{t("alerts.noneDescription")}</p></div>
                  </div>
                )}
              </div>
              <Pagination className="border-t border-line px-5 py-3" label={t("alerts.pagesLabel")}
                summary={t("alerts.summary", { page: format.number(alertPage), pages: format.number(alertPages) })}
                canPrevious={alertPage > 1} canNext={alertPage < alertPages} disabled={loading}
                onPrevious={() => { setLoading(true); setAlertPage((p) => p - 1); }} onNext={() => { setLoading(true); setAlertPage((p) => p + 1); }} />
            </Card>
          </div>
          <Notice tone="info">{t("notice")}</Notice>
        </>
      )}
      {(detailLoading || detailError || detail) && (
        <Card aria-labelledby="audit-detail-title">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="audit-detail-title" className="text-base font-semibold tracking-tight text-foreground">{t("detail.title")}</h2>
              <p className="mt-1 text-sm text-muted">{t("detail.description")}</p>
            </div>
            <Button size="small" variant="secondary" onClick={closeDetail}><X size={15} aria-hidden="true" />{common("close")}</Button>
          </div>
          <div className="mt-5 grid gap-5">
            {detailLoading && <p role="status" className="text-sm text-muted">{t("detail.loading")}</p>}
            {detailError && <Notice tone="danger" action={<Button size="small" variant="secondary" onClick={() => { if (requestedDetail) inspectRun(requestedDetail.id); }}>{t("detail.retry")}</Button>}>{detailError}</Notice>}
            {detail && <>
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted"><AuditStatus status={detail.status} /><span className="font-medium text-foreground">{t("detail.runTitle", { id: detail.id })}</span><span className="inline-flex items-center gap-1.5"><Clock3 size={14} aria-hidden="true" />{format.dateTime(detail.finished_at)}</span></div>
              {detail.error && <Notice tone="danger">{t("detail.failed", { error: detail.error })}</Notice>}
              {findings.length ? (
                <TableScroll label={t("detail.tableCaption")} className="rounded-xl border border-line"><table className="mb-table min-w-[30rem]"><caption className="sr-only">{t("detail.tableCaption")}</caption>
                  <thead><tr>
                    <th scope="col">{t("detail.columns.check")}</th>
                    <th scope="col" className="text-end">{t("detail.columns.findings")}</th>
                    <th scope="col">{t("detail.columns.samples")}</th>
                  </tr></thead>
                  <tbody>{findings.map((finding) => <tr key={finding.code}>
                    <td>{findingLabel(finding.code)}</td>
                    <td className="text-end font-semibold" data-numeric>{format.number(finding.count)}</td>
                    <td className="font-mono text-xs text-muted">{finding.samples ? <Ltr>{finding.samples}</Ltr> : EMPTY_VALUE}</td>
                  </tr>)}</tbody>
                </table></TableScroll>
              ) : <p className="flex items-center gap-2 text-sm text-muted"><FileSearch size={16} aria-hidden="true" />{t("detail.noFindings")}</p>}
              <details className="rounded-xl border border-line"><summary className="flex min-h-11 items-center px-4 text-sm font-medium text-slate-700 hover:text-foreground">{t("detail.rawJson")}</summary><pre dir="ltr" className="max-h-80 overflow-auto rounded-b-xl border-t border-line bg-ink p-4 font-mono text-xs leading-5 text-slate-100">{JSON.stringify(detail.summary, null, 2)}</pre></details>
            </>}
          </div>
        </Card>
      )}
    </main>
  );
}

function MonitoringHeader({ canRun, running, queued, onRun, refresh }: {
  canRun: boolean; running: boolean; queued: boolean; onRun: () => void; refresh: ReactNode;
}) {
  const t = useTranslations("finance.monitoring");
  return (
    <PageHeader eyebrow={t("eyebrow")} title={t("title")}
      description={t("description")}
      actions={<>
        {refresh}
        <Link href="/admin/finance" className={buttonStyles({ variant: "secondary" })}>{t("currentReconciliation")}</Link>
        {canRun && <Button onClick={onRun} disabled={running || queued} loading={running}>
          {/* Play is a media glyph, not a reading-direction arrow, so it is not mirrored. */}
          {!running && <Play size={15} aria-hidden="true" />}{running ? t("queueing") : queued ? t("queued") : t("run")}
        </Button>}
      </>} />
  );
}
