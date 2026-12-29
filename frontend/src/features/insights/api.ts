import { apiClient } from "@/lib/api/client";
import { inTurn, type Wanted } from "@/lib/api/reports";
import type {
  AdminDashboardResponse,
  AuditStartResponse,
  AdminTimeSeriesResponse,
  AuditAlert,
  AuditRun,
  AuditRunDetail,
  PageResult,
  Period,
  SellerDashboardResponse,
  SellerProductsResponse,
  SellerSeriesResponse,
} from "./types";

export const INSIGHT_ENDPOINTS = {
  adminDashboard: "/api/analytics/dashboard/",
  adminTimeSeries: "/api/analytics/timeseries/",
  sellerDashboard: "/api/analytics/seller/dashboard/",
  sellerTimeSeries: "/api/analytics/seller/timeseries/",
  sellerProducts: "/api/analytics/seller/products/",
  auditRuns: "/api/settlements/admin/monitoring/runs/",
  auditRunDetail: (id: number) => `/api/settlements/admin/monitoring/runs/${id}/`,
  auditAlerts: "/api/settlements/admin/monitoring/alerts/",
  auditRunNow: "/api/settlements/admin/monitoring/run-now/",
} as const;

async function getReport<T>(url: string, params: { period: Period; limit?: number }, wanted?: Wanted) {
  const { data } = await inTurn(() => apiClient.get<T>(url, { params }), wanted);
  return data;
}

export function getAdminDashboard(period: Period, wanted?: Wanted) {
  return getReport<AdminDashboardResponse>(INSIGHT_ENDPOINTS.adminDashboard, { period }, wanted);
}

// A page needs all of its reports. After a refusal the rest is not requested.
export async function getAdminInsights(period: Period, wanted?: Wanted) {
  const dashboard = await getAdminDashboard(period, wanted);
  const timeseries = await getReport<AdminTimeSeriesResponse>(INSIGHT_ENDPOINTS.adminTimeSeries, { period }, wanted);
  return { dashboard, timeseries };
}

export async function getSellerInsights(period: Period, wanted?: Wanted) {
  const dashboard = await getReport<SellerDashboardResponse>(INSIGHT_ENDPOINTS.sellerDashboard, { period }, wanted);
  const timeseries = await getReport<SellerSeriesResponse>(INSIGHT_ENDPOINTS.sellerTimeSeries, { period }, wanted);
  const products = await getReport<SellerProductsResponse>(INSIGHT_ENDPOINTS.sellerProducts, { period, limit: 5 }, wanted);
  return { dashboard, timeseries, products };
}

export async function getAuditHistory(page = 1, pageSize = 10, alertPage = 1) {
  const [runs, alerts] = await Promise.all([
    apiClient.get<PageResult<AuditRun>>(INSIGHT_ENDPOINTS.auditRuns, {
      params: { page, page_size: pageSize },
    }),
    apiClient.get<PageResult<AuditAlert>>(INSIGHT_ENDPOINTS.auditAlerts, {
      params: { page: alertPage, page_size: pageSize },
    }),
  ]);
  return { runs: runs.data, alerts: alerts.data };
}

export async function getAuditRunDetail(id: number) {
  const { data } = await apiClient.get<AuditRunDetail>(INSIGHT_ENDPOINTS.auditRunDetail(id));
  return data;
}

/** Permission: manage_analytics_reports. Never used automatically on page load. */
export async function startManualAudit() {
  const { data } = await apiClient.post<AuditStartResponse>(INSIGHT_ENDPOINTS.auditRunNow, {
    sample_limit: 20,
  });
  return data;
}

/** Returns a saved run as soon as the worker has persisted it. */
export async function findAuditRunByKey(runKey: string) {
  const { data } = await apiClient.get<PageResult<AuditRun>>(
    INSIGHT_ENDPOINTS.auditRuns,
    { params: { run_key: runKey, page: 1, page_size: 1 } },
  );
  // An older API ignores run_key. Never report an unrelated audit as completed.
  return data.results.find((run) => run.run_key === runKey) ?? null;
}
