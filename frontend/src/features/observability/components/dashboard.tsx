"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations, type Messages } from "next-intl";
import type { FormEvent, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertCircle, AlertTriangle, ArrowRight,
  ClipboardList, Clock3, FileClock, RefreshCw,
  Shield, ShieldAlert, Timer, TrendingUp, Zap,
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";

import { Badge as UiBadge, humanize, type Tone } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SegmentedNav } from "@/components/ui/segmented-nav";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { CHART_COLORS, chartTick, chartTooltipStyle, ToggleGroup } from "@/features/insights/components/insight-kit";
import { EMPTY_VALUE, type Formatters } from "@/i18n/format";
import { useFormat } from "@/i18n/use-format";

import { apiError, observabilityAPI } from "../api";
import type {
  AlertRow, AuditRow, ErrorRow, HealthHistory, HealthSnapshot, ListPage,
  MediaPipeline, Metrics, RequestRow, TaskRow, WindowKey,
} from "../types";
import { useObservabilityAccess } from "./access";

const windows: WindowKey[] = ["1h", "6h", "24h", "7d"];
type Tab = "overview" | "requests" | "errors" | "alerts" | "tasks" | "audit";
type ValueGroup = keyof Messages["observability"]["values"];
type ColumnKey = keyof Messages["observability"]["dashboard"]["columns"];

export function formatCount(format: Formatters, value: number | null | undefined):string {
  return typeof value === "number" && Number.isFinite(value) ? format.number(value) : EMPTY_VALUE;
}
export function metricNumber(format: Formatters, value: number | string | null | undefined, digits=1):string {
  const parsed = Number(value);
  return value !== undefined && value !== null && value !== "" && Number.isFinite(parsed)
    ? format.number(parsed, {minimumFractionDigits:digits,maximumFractionDigits:digits}) : EMPTY_VALUE;
}
export function dateLabel(format: Formatters, value?:string|null):string {
  return value ? format.dateTime(value) : EMPTY_VALUE;
}
function toneFor(value:string): Tone {
  const v = value.toLowerCase();
  if (["healthy","success","succeeded","resolved","closed","acknowledged","200"].includes(v)) return "success";
  if (["unhealthy","critical","error","failed","failure","open"].includes(v)) return "danger";
  if (/^2\d\d$/.test(v)) return "success";
  if (/^5\d\d$/.test(v)) return "danger";
  return "warning";
}
/** Labels canonical API values (health, severity, statuses, audit actions); unknown values are humanized. */
function useValueLabel() {
  const t = useTranslations("observability.values");
  return useCallback((group: ValueGroup, value: string) => {
    const key = `${group}.${value}` as "health.healthy";
    return t.has(key) ? t(key) : humanize(value);
  }, [t]);
}
/** Tone follows the canonical value; the visible label is translated by the caller. */
function ValueBadge({value,label}:{value:string;label:ReactNode}) {
  return <UiBadge tone={toneFor(value)} dot>{label}</UiBadge>;
}
function Empty({message}:{message:string}) {
  return <div className="rounded-xl border border-dashed border-line-strong bg-sunken/40 px-6 py-10 text-center text-sm text-muted">{message}</div>;
}
function TableHead({columns,numeric=[]}:{columns:ColumnKey[];numeric?:ColumnKey[]}) {
  const t = useTranslations("observability.dashboard.columns");
  return <thead><tr>{columns.map(x=><th key={x} scope="col" className={numeric.includes(x)?"text-end":""}>{t(x)}</th>)}</tr></thead>;
}
function ServicePill({label,status,latency}:{label:string;status?:string;latency?:number|string|null}) {
  const format = useFormat();
  const valueLabel = useValueLabel();
  const value = status||"unknown";
  return <li className="flex items-center justify-between gap-3 rounded-xl border border-line bg-sunken/40 px-3.5 py-3">
    <span className="text-sm font-medium text-foreground">{label}</span>
    <span className="flex items-center gap-2.5">
      {latency!=null&&<span className="text-xs text-muted" data-numeric>{format.milliseconds(latency,1)}</span>}
      <ValueBadge value={value} label={valueLabel("health",value)}/>
    </span>
  </li>;
}
function OpsRow({icon:Icon,label,value}:{icon:typeof Activity;label:string;value:string}) {
  return <div className="flex items-center justify-between gap-3 py-3 first:pt-0">
    <span className="flex items-center gap-2.5 text-sm text-muted"><Icon size={16} aria-hidden="true"/>{label}</span>
    <span className="text-lg font-semibold tracking-tight text-foreground" data-numeric>{value}</span>
  </div>;
}

function MediaStatus({ pipeline }: { pipeline: MediaPipeline }) {
  const t = useTranslations("observability.dashboard.media");
  const format = useFormat();
  const valueLabel = useValueLabel();
  const values = pipeline.enabled ? [
    [t("historicalDiscovery"), pipeline.auto_backfill_enabled ? (pipeline.backlog_paused ? t("pausedAtLimit") : t("enabled")) : t("disabled")],
    [t("outstanding"), t("outstandingValue", {outstanding:formatCount(format,pipeline.outstanding),limit:formatCount(format,pipeline.max_pending)})],
    [t("worker"), valueLabel("health", pipeline.worker)],
    [t("pending"), formatCount(format,pipeline.counts.pending)],
    [t("processing"), formatCount(format,pipeline.counts.processing)],
    [t("retry"), formatCount(format,pipeline.counts.retry)],
    [t("completed"), formatCount(format,pipeline.counts.completed)],
    [t("failed"), formatCount(format,pipeline.counts.failed)],
    [t("lastDiscovery"), pipeline.last_discovery ? dateLabel(format,pipeline.last_discovery) : t("never")],
    [t("lastRegistered"), formatCount(format,pipeline.last_registered)],
  ] : [];
  return <Card>
    <CardHeader title={t("title")} action={<ValueBadge value={pipeline.status} label={valueLabel("media",pipeline.status)}/>}/>
    {pipeline.enabled && <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {values.map(([label, value]) => <div key={label}>
        <dt className="text-sm text-muted">{label}</dt>
        <dd className="font-medium text-foreground">{value}</dd>
      </div>)}
    </dl>}
  </Card>;
}

export function ObservabilityDashboard() {
  const t = useTranslations("observability");
  const tCommon = useTranslations("common");
  const format = useFormat();
  const valueLabel = useValueLabel();
  const access = useObservabilityAccess();
  const [tab,setTab] = useState<Tab>("overview");
  const [windowKey,setWindowKey] = useState<WindowKey>("24h");
  const [tick,setTick] = useState(0);
  const [overviewLoading,setOverviewLoading] = useState(true);
  const [overviewError,setOverviewError] = useState("");
  const [health,setHealth] = useState<HealthSnapshot|null>(null);
  const [metrics,setMetrics] = useState<Metrics|null>(null);
  const [history,setHistory] = useState<HealthHistory[]>([]);
  const [page,setPage] = useState(1);
  const [listLoading,setListLoading] = useState(false);
  const [listError,setListError] = useState("");
  const [mutationError,setMutationError] = useState("");
  const [notice,setNotice] = useState("");
  const [mutating,setMutating] = useState<string|null>(null);
  const [alerts,setAlerts] = useState<ListPage<AlertRow>|null>(null);
  const [requests,setRequests] = useState<ListPage<RequestRow>|null>(null);
  const [errors,setErrors] = useState<ListPage<ErrorRow>|null>(null);
  const [tasks,setTasks] = useState<ListPage<TaskRow>|null>(null);
  const [audits,setAudits] = useState<ListPage<AuditRow>|null>(null);
  const [pathInput,setPathInput] = useState("");
  const [pathFilter,setPathFilter] = useState("");
  const [method,setMethod] = useState("");
  const [severity,setSeverity] = useState("");
  const [unresolvedOnly,setUnresolvedOnly] = useState(true);
  const [alertStatus,setAlertStatus] = useState("");
  const [taskStatus,setTaskStatus] = useState("");

  const tabOptions = useMemo(() => [
    {id:"overview" as Tab,label:t("dashboard.tabs.overview"),icon:Activity,allowed:true},
    {id:"requests" as Tab,label:t("dashboard.tabs.requests"),icon:TrendingUp,allowed:access.viewLogs},
    {id:"errors" as Tab,label:t("dashboard.tabs.errors"),icon:AlertCircle,allowed:access.viewLogs},
    {id:"alerts" as Tab,label:t("dashboard.tabs.alerts"),icon:ShieldAlert,allowed:true},
    {id:"tasks" as Tab,label:t("dashboard.tabs.tasks"),icon:Zap,allowed:access.viewLogs},
    {id:"audit" as Tab,label:t("dashboard.tabs.audit"),icon:FileClock,allowed:access.viewAudit},
  ].filter(x=>x.allowed), [access.viewLogs,access.viewAudit,t]);
  const openTab=(value:Tab) => {setTab(value);setPage(1);setListError("");setMutationError("");setNotice("");};
  const refresh=()=>setTick(n=>n+1);

  useEffect(()=>{
    let active=true;
    const load=async()=>{
      const result=await Promise.allSettled([
        observabilityAPI.health(),observabilityAPI.metrics(windowKey),observabilityAPI.history(),
      ]);
      if(!active)return;
      if(result[0].status==="fulfilled") setHealth(result[0].value); else setHealth(null);
      if(result[1].status==="fulfilled") setMetrics(result[1].value); else setMetrics(null);
      if(result[2].status==="fulfilled") setHistory(result[2].value.results); else setHistory([]);
      const failed=result.filter(x=>x.status==="rejected") as PromiseRejectedResult[];
      setOverviewError(failed.length ? failed.map(x=>apiError(x.reason,t)).filter((x,i,a)=>a.indexOf(x)===i).join(" · ") : "");
      setOverviewLoading(false);
    };
    void load();return()=>{active=false;};
  },[tick,windowKey,t]);

  useEffect(()=>{
    let active=true;
    const load=async()=>{
      if(tab==="overview")return;
      setListLoading(true);
      try {
        const response=tab==="alerts" ? await observabilityAPI.alerts(page,alertStatus) :
          tab==="requests" ? await observabilityAPI.requests(page,pathFilter,method) :
          tab==="errors" ? await observabilityAPI.errors(page,severity,unresolvedOnly) :
          tab==="tasks" ? await observabilityAPI.tasks(page,taskStatus) :
          await observabilityAPI.audits(page);
        if(!active)return;
        if(tab==="alerts")setAlerts(response as ListPage<AlertRow>);
        if(tab==="requests")setRequests(response as ListPage<RequestRow>);
        if(tab==="errors")setErrors(response as ListPage<ErrorRow>);
        if(tab==="tasks")setTasks(response as ListPage<TaskRow>);
        if(tab==="audit")setAudits(response as ListPage<AuditRow>);
        setListError("");
      } catch(e:unknown) {if(active)setListError(apiError(e,t));}
      finally{if(active)setListLoading(false);}
    };
    void load();return()=>{active=false;};
  },[tab,page,tick,pathFilter,method,severity,unresolvedOnly,alertStatus,taskStatus,t]);

  // Poll overview and asynchronous task statuses; no timer is scheduled for unauthorized data.
  useEffect(()=>{
    const handle=window.setInterval(()=>setTick(x=>x+1),60000);
    return()=>window.clearInterval(handle);
  },[]);

  const mutate=useCallback(async(id:string,perform:()=>Promise<unknown>,message:string)=>{
    setMutationError("");setNotice("");setMutating(id);
    try{await perform();setNotice(message);setTick(x=>x+1);}catch(e:unknown){setMutationError(apiError(e,t));}
    finally{setMutating(null);}
  },[t]);
  const recordAlertAction=(item:AlertRow,action:"acknowledge"|"resolve")=>{
    if(!window.confirm(t(action === "resolve" ? "dashboard.confirm.resolveAlert" : "dashboard.confirm.acknowledgeAlert",{title:item.title})))return;
    void mutate(item.id,()=>observabilityAPI.alertAction(item.id,action),t(action === "resolve" ? "dashboard.notices.alertResolved" : "dashboard.notices.alertAcknowledged"));
  };
  const recordErrorAction=(item:ErrorRow)=>{
    if(!window.confirm(t("dashboard.confirm.resolveError",{type:item.exception_type})))return;
    void mutate(item.id,()=>observabilityAPI.resolveError(item.id),t("dashboard.notices.errorResolved"));
  };
  const createFromError=(item:ErrorRow)=>void mutate(item.id,()=>observabilityAPI.createIncidentFromError(item),t("dashboard.notices.incidentCreated"));
  const trend = useMemo(()=>metrics?.request_trend.map(item=>({
    time:format.dateTime(item.bucket,"short"),requests:item.requests,average_ms:Number(item.average_ms||0),
  }))??[],[metrics,format]);
  const resourceTrend = useMemo(()=>[...history].reverse().map(item=>({
    time:format.dateParts(item.created_at,{hour:"2-digit",minute:"2-digit"}),
    cpu:Number(item.cpu_percent||0), memory:Number(item.memory_percent||0),disk:Number(item.disk_percent||0),
  })),[history,format]);
  const selectedPage:ListPage<unknown>|null = tab==="requests"?requests:tab==="errors"?errors:tab==="alerts"?alerts:tab==="tasks"?tasks:tab==="audit"?audits:null;

  const healthy = health?.status === "healthy" && !health?.is_stale;
  const unit = (chunks:ReactNode) => <span className="ms-1 text-sm font-medium text-muted">{chunks}</span>;
  const countTick = (value:number) => format.number(value);
  const percentTick = (value:number) => format.percentPoints(value,0);

  return <main className="grid gap-6">
    <PageHeader eyebrow={t("dashboard.eyebrow")} title={t("dashboard.title")}
      description={t("dashboard.description")}
      actions={<>
        <Link href="/admin/observability/workflows" className={buttonStyles({variant:"secondary"})}><ClipboardList size={16} aria-hidden="true"/> {t("dashboard.incidentCenter")} <ArrowRight size={15} aria-hidden="true"/></Link>
        <Button onClick={refresh}><RefreshCw size={16} aria-hidden="true"/> {tCommon("actions.refresh")}</Button>
      </>}/>

    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border px-4 py-3 text-sm ${healthy?"border-success-line bg-success-soft/70 text-success":"border-warning-line bg-warning-soft/70 text-warning"}`}>
      <span className="flex items-center gap-2 font-medium"><span aria-hidden="true" className={`size-2 rounded-full ${healthy?"bg-emerald-500":"bg-amber-500"}`}/>{health?.is_stale?t("dashboard.staleSnapshot"):health?.status?valueLabel("health",health.status):t("dashboard.unknownHealth")}</span>
      <span className="text-xs opacity-80">{t("dashboard.snapshotAt",{time:dateLabel(format,health?.created_at)})}</span>
    </div>

    <SegmentedNav label={t("dashboard.sectionsLabel")} value={tab} onChange={openTab}
      items={tabOptions.map(({id,label,icon})=>({id,label,icon}))}/>

    {mutationError&&<Notice tone="danger">{mutationError}</Notice>}
    {notice&&<Notice tone="success">{notice}</Notice>}

    {tab==="overview"&&<div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-base font-semibold tracking-tight text-foreground">{t("dashboard.overview.title")}</h2><p className="mt-1 text-sm text-muted">{t("dashboard.overview.description")}</p></div>
        <ToggleGroup label={t("dashboard.overview.windowLabel")} value={windowKey} onChange={setWindowKey} options={windows.map(w=>({id:w,label:t(`dashboard.windows.${w}`)}))}/>
      </div>
      {overviewError&&<div role="alert" className="flex gap-3 rounded-xl border border-warning-line bg-warning-soft px-4 py-3 text-sm leading-6 text-warning"><AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true"/><p>{t("dashboard.overview.unavailable",{errors:overviewError})}</p></div>}
      {overviewLoading&&<p role="status" className="sr-only">{t("dashboard.overview.loading")}</p>}
      <section aria-label={t("dashboard.overview.keyMetrics")} className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {overviewLoading&&!metrics ? [0,1,2,3].map(i=><Skeleton key={i} className="h-[7.5rem] rounded-2xl"/>) : <>
          <StatCard label={t("dashboard.stats.requests")} value={metrics?formatCount(format,metrics.requests_count):EMPTY_VALUE} icon={<Activity size={16}/>}/>
          <StatCard label={t("dashboard.stats.errorRate")} value={t.rich("dashboard.units.percent",{value:metrics?metricNumber(format,metrics.error_rate_percent,2):EMPTY_VALUE,unit})} icon={<AlertTriangle size={16}/>}/>
          <StatCard label={t("dashboard.stats.averageResponse")} value={t.rich("dashboard.units.milliseconds",{value:metrics?metricNumber(format,metrics.average_duration_ms):EMPTY_VALUE,unit})} icon={<Clock3 size={16}/>}/>
          <StatCard label={t("dashboard.stats.p95Response")} value={t.rich("dashboard.units.milliseconds",{value:metrics?metricNumber(format,metrics.p95_duration_ms,0):EMPTY_VALUE,unit})} icon={<Timer size={16}/>}/>
        </>}
      </section>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card><CardHeader title={t("dashboard.traffic.title")} description={t("dashboard.traffic.description")}/>
          <div className="mt-5">{trend.length?<div className="h-64 min-w-0" dir="ltr" role="img" aria-label={t("dashboard.traffic.chartLabel")}><ResponsiveContainer width="100%" height="100%" minHeight={220}><AreaChart data={trend} margin={{top:8,right:8,left:0,bottom:0}}><CartesianGrid strokeDasharray="3 4" vertical={false} stroke={CHART_COLORS.grid}/><XAxis dataKey="time" tick={chartTick} tickLine={false} axisLine={{stroke:CHART_COLORS.grid}} minTickGap={40}/><YAxis allowDecimals={false} tick={chartTick} tickLine={false} axisLine={false} width={44} tickFormatter={countTick}/><Tooltip contentStyle={chartTooltipStyle} formatter={(value)=>format.number(value)}/><Area name={t("dashboard.traffic.series")} type="monotone" dataKey="requests" stroke={CHART_COLORS.ember} fill={CHART_COLORS.emberSoft} fillOpacity={0.45} strokeWidth={2} isAnimationActive={false}/></AreaChart></ResponsiveContainer></div>:<Empty message={t("dashboard.traffic.empty")}/>}</div>
        </Card>
        <Card><CardHeader title={t("dashboard.services.title")} description={health?.is_stale?t("dashboard.services.stale"):t("dashboard.services.latest")}/>
          <div className="mt-5">{health?<><ul className="grid gap-2"><ServicePill label="PostgreSQL" status={health.database_status} latency={health.database_latency_ms}/><ServicePill label="Redis" status={health.redis_status} latency={health.redis_latency_ms}/><ServicePill label="Celery Worker" status={health.celery_status}/><ServicePill label="Celery Beat" status={health.celery_beat_status}/></ul><p className="mt-4 border-t border-line pt-3 text-xs text-muted">{t.rich("dashboard.services.host",{host:health.hostname||EMPTY_VALUE,time:dateLabel(format,health.created_at),code:(chunks)=><Ltr className="font-mono">{chunks}</Ltr>})}</p></>:<Empty message={t("dashboard.services.empty")}/>}</div>
        </Card>
      </div>
      {metrics?.media_pipeline && <MediaStatus pipeline={metrics.media_pipeline}/>}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card><CardHeader title={t("dashboard.host.title")} description={t("dashboard.host.description")}/>
          <div className="mt-5">{resourceTrend.length?<div className="h-64 min-w-0" dir="ltr" role="img" aria-label={t("dashboard.host.chartLabel")}><ResponsiveContainer width="100%" height="100%" minHeight={220}><AreaChart data={resourceTrend} margin={{top:8,right:8,left:0,bottom:0}}><CartesianGrid strokeDasharray="3 4" vertical={false} stroke={CHART_COLORS.grid}/><XAxis dataKey="time" tick={chartTick} tickLine={false} axisLine={{stroke:CHART_COLORS.grid}}/><YAxis domain={[0,100]} tickFormatter={percentTick} tick={chartTick} tickLine={false} axisLine={false} width={44}/><Tooltip contentStyle={chartTooltipStyle} formatter={(value)=>format.percentPoints(value,1)}/><Legend iconType="plainline" wrapperStyle={{fontSize:12}}/><Area name={t("dashboard.host.cpu")} type="monotone" dataKey="cpu" stroke={CHART_COLORS.ember} fill={CHART_COLORS.emberSoft} fillOpacity={0.3} isAnimationActive={false}/><Area name={t("dashboard.host.memory")} type="monotone" dataKey="memory" stroke={CHART_COLORS.ink} strokeDasharray="5 4" fill="transparent" isAnimationActive={false}/><Area name={t("dashboard.host.disk")} type="monotone" dataKey="disk" stroke={CHART_COLORS.neutral} strokeDasharray="2 3" fill="transparent" isAnimationActive={false}/></AreaChart></ResponsiveContainer></div>:<Empty message={t("dashboard.host.empty")}/>}</div>
        </Card>
        <Card><CardHeader title={t("dashboard.operations.title")} description={t("dashboard.operations.description")}/>
          <div className="mt-5 divide-y divide-line">
            <OpsRow icon={AlertTriangle} label={t("dashboard.operations.openAlerts")} value={metrics?formatCount(format,metrics.open_alerts_count):EMPTY_VALUE}/>
            <OpsRow icon={AlertCircle} label={t("dashboard.operations.errorLogs")} value={metrics?formatCount(format,metrics.error_logs_count):EMPTY_VALUE}/>
            <OpsRow icon={Clock3} label={t("dashboard.operations.slowRequests")} value={metrics?formatCount(format,metrics.slow_requests_count):EMPTY_VALUE}/>
          </div>
          <Button variant="secondary" className="mt-4 w-full" onClick={()=>openTab("alerts")}>{t("dashboard.operations.reviewAlerts")} <ArrowRight size={14} aria-hidden="true"/></Button>
        </Card>
      </div>
      <Card><CardHeader title={t("dashboard.paths.title")} description={t("dashboard.paths.description")}/>
        <div className="mt-5">{metrics?.top_paths.length?<div className="h-72 min-w-0" dir="ltr"><ResponsiveContainer width="100%" height="100%" minHeight={240}><BarChart data={metrics.top_paths.slice(0,8)} layout="vertical" margin={{left:8,right:24}}><CartesianGrid strokeDasharray="3 4" horizontal={false} stroke={CHART_COLORS.grid}/><XAxis type="number" allowDecimals={false} tick={chartTick} tickLine={false} axisLine={false} tickFormatter={countTick}/><YAxis dataKey="path" type="category" width={180} tick={{...chartTick,fontSize:10}} tickLine={false} axisLine={false}/><Tooltip contentStyle={chartTooltipStyle} cursor={{fill:"rgb(18 18 17 / 0.04)"}} formatter={(value)=>format.number(value)}/><Bar name={t("dashboard.paths.series")} dataKey="count" fill={CHART_COLORS.ember} radius={[0,4,4,0]} isAnimationActive={false}/></BarChart></ResponsiveContainer></div>:<Empty message={t("dashboard.paths.empty")}/>}</div>
      </Card>
    </div>}

    {tab!=="overview"&&<Card padded={false} className="overflow-hidden">
      <div className="grid gap-4 p-5 sm:p-6">
        <CardHeader title={t(`dashboard.lists.titles.${tab}`)} description={t("dashboard.lists.description")}
          action={<Button size="small" variant="secondary" onClick={refresh}><RefreshCw size={15} aria-hidden="true"/> {tCommon("actions.refresh")}</Button>}/>
        {tab==="requests"&&<form onSubmit={(e:FormEvent)=>{e.preventDefault();setPage(1);setPathFilter(pathInput.trim());}} className="flex flex-col gap-2 sm:flex-row"><Input className="min-w-0 flex-1 font-mono" dir="ltr" value={pathInput} onChange={e=>setPathInput(e.target.value)} placeholder={t("dashboard.filters.pathPlaceholder")} aria-label={t("dashboard.filters.pathLabel")}/><Select aria-label={t("dashboard.filters.methodLabel")} className="sm:w-40" value={method} onChange={e=>{setPage(1);setMethod(e.target.value);}}><option value="">{t("dashboard.filters.allMethods")}</option>{["GET","POST","PUT","PATCH","DELETE"].map(x=><option key={x} value={x}>{x}</option>)}</Select><Button type="submit">{t("dashboard.filters.apply")}</Button></form>}
        {tab==="errors"&&<div className="flex flex-wrap items-center gap-3"><Select className="w-48" aria-label={t("dashboard.filters.severityLabel")} value={severity} onChange={e=>{setPage(1);setSeverity(e.target.value);}}><option value="">{t("dashboard.filters.allSeverities")}</option>{["info","warning","error","critical"].map(x=><option key={x} value={x}>{valueLabel("severity",x)}</option>)}</Select><label className="flex min-h-11 items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="size-4" checked={unresolvedOnly} onChange={e=>{setPage(1);setUnresolvedOnly(e.target.checked);}}/>{t("dashboard.filters.unresolvedOnly")}</label></div>}
        {tab==="alerts"&&<Select className="w-48" aria-label={t("dashboard.filters.alertStatusLabel")} value={alertStatus} onChange={e=>{setPage(1);setAlertStatus(e.target.value);}}><option value="">{t("dashboard.filters.allAlerts")}</option>{["open","acknowledged","resolved"].map(x=><option key={x} value={x}>{valueLabel("alertStatus",x)}</option>)}</Select>}
        {tab==="tasks"&&<Select className="w-48" aria-label={t("dashboard.filters.taskStatusLabel")} value={taskStatus} onChange={e=>{setPage(1);setTaskStatus(e.target.value);}}><option value="">{t("dashboard.filters.allTasks")}</option>{["started","success","failure","retry","revoked","unknown"].map(x=><option key={x} value={x}>{valueLabel("taskStatus",x)}</option>)}</Select>}
        {listError&&<Notice tone="danger">{listError}</Notice>}
        {listLoading&&<p role="status" className="text-sm text-muted">{t("dashboard.lists.loading")}</p>}
      </div>
      <div className="overflow-x-auto border-t border-line">
        {tab==="requests"&&<table className="mb-table min-w-[44rem]"><TableHead columns={["time","method","path","status","latency"]} numeric={["latency"]}/><tbody>{requests?.results.map(x=><tr key={x.id}><td className="whitespace-nowrap text-xs text-muted">{dateLabel(format,x.created_at)}</td><td><span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-700">{x.method}</span></td><td className="max-w-sm font-mono text-xs break-all"><Ltr>{x.path}</Ltr></td><td><ValueBadge value={String(x.status_code)} label={<Ltr>{x.status_code}</Ltr>}/></td><td className="text-end whitespace-nowrap" data-numeric>{format.milliseconds(x.duration_ms)}</td></tr>)}</tbody></table>}
        {tab==="errors"&&<table className="mb-table min-w-[48rem]"><TableHead columns={["time","exception","severity","state","action"]}/><tbody>{errors?.results.map(x=><tr key={x.id}><td className="whitespace-nowrap text-xs text-muted">{dateLabel(format,x.created_at)}</td><td className="max-w-sm"><div className="font-medium text-foreground"><Ltr>{x.exception_type}</Ltr></div><p className="mt-1 font-mono text-xs break-all text-muted"><Ltr>{x.status_code} · {x.path}</Ltr></p>{access.viewSensitive&&x.message&&<p dir="auto" className="mt-2 text-xs break-words text-slate-600">{x.message.slice(0,200)}</p>}</td><td><ValueBadge value={x.severity} label={valueLabel("severity",x.severity)}/></td><td><ValueBadge value={x.is_resolved?"resolved":"open"} label={valueLabel("alertStatus",x.is_resolved?"resolved":"open")}/></td><td><div className="flex flex-col items-start gap-2">{access.createIncidents&&<Button size="small" variant="secondary" disabled={!!mutating} onClick={()=>createFromError(x)}>{t("dashboard.actions.createIncident")}</Button>}{access.resolveErrors&&!x.is_resolved&&<Button size="small" variant="secondary" disabled={!!mutating} onClick={()=>recordErrorAction(x)}>{t("dashboard.actions.resolveError")}</Button>}</div></td></tr>)}</tbody></table>}
        {tab==="alerts"&&<table className="mb-table min-w-[48rem]"><TableHead columns={["time","alert","severity","status","action"]}/><tbody>{alerts?.results.map(x=><tr key={x.id}><td className="whitespace-nowrap text-xs text-muted">{dateLabel(format,x.created_at)}</td><td className="max-w-md"><div dir="auto" className="font-medium text-foreground">{x.title}</div><p dir="auto" className="mt-1 text-xs text-muted">{x.message.slice(0,240)}</p></td><td><ValueBadge value={x.severity} label={valueLabel("severity",x.severity)}/></td><td><ValueBadge value={x.status} label={valueLabel("alertStatus",x.status)}/></td><td><div className="flex flex-wrap gap-2">{access.manageAlerts&&x.status==="open"&&<Button size="small" variant="secondary" disabled={!!mutating} onClick={()=>recordAlertAction(x,"acknowledge")}>{t("dashboard.actions.acknowledge")}</Button>}{access.manageAlerts&&x.status!=="resolved"&&<Button size="small" variant="secondary" disabled={!!mutating} onClick={()=>recordAlertAction(x,"resolve")}>{t("dashboard.actions.resolve")}</Button>}</div></td></tr>)}</tbody></table>}
        {tab==="tasks"&&<table className="mb-table min-w-[44rem]"><TableHead columns={["created","task","status","duration"]} numeric={["duration"]}/><tbody>{tasks?.results.map(x=><tr key={x.id}><td className="whitespace-nowrap text-xs text-muted">{dateLabel(format,x.created_at)}</td><td className="max-w-lg font-mono text-xs break-all"><Ltr>{x.task_name}</Ltr>{x.error_message&&access.viewSensitive&&<p dir="auto" className="mt-1 text-danger">{x.error_message.slice(0,200)}</p>}</td><td><ValueBadge value={x.status} label={valueLabel("taskStatus",x.status)}/></td><td className="text-end whitespace-nowrap" data-numeric>{format.milliseconds(x.duration_ms)}</td></tr>)}</tbody></table>}
        {tab==="audit"&&<table className="mb-table min-w-[44rem]"><TableHead columns={["time","actor","action","object"]}/><tbody>{audits?.results.map(x=><tr key={x.id}><td className="whitespace-nowrap text-xs text-muted">{dateLabel(format,x.created_at)}</td><td>{x.actor_display?<bdi>{x.actor_display}</bdi>:t("dashboard.systemActor")}</td><td><ValueBadge value={x.action} label={valueLabel("auditAction",x.action)}/></td><td className="max-w-md"><div className="text-xs font-medium text-foreground"><Ltr>{x.object_type} {x.object_id}</Ltr></div><p dir="auto" className="mt-1 text-xs text-muted">{x.description}</p></td></tr>)}</tbody></table>}
      </div>
      {!selectedPage?.results.length&&!listLoading&&!listError&&<div className="p-5 pt-0"><EmptyState className="py-10" title={t("dashboard.lists.emptyTitle")} description={t("dashboard.lists.emptyDescription")}/></div>}
      {selectedPage&&<Pagination className="border-t border-line px-5 py-3" label={t(`dashboard.lists.pagination.${tab}`)} summary={t("dashboard.lists.summary",{count:selectedPage.count,total:formatCount(format,selectedPage.count),page:format.number(page)})}
        canPrevious={Boolean(selectedPage.previous)} canNext={Boolean(selectedPage.next)}
        onPrevious={()=>setPage(Math.max(1,page-1))} onNext={()=>setPage(page+1)}/>}
    </Card>}

    <p className="flex items-start gap-2 text-xs leading-5 text-muted"><Shield size={15} className="mt-0.5 shrink-0" aria-hidden="true"/> {t("dashboard.footer")}</p>
  </main>;
}
