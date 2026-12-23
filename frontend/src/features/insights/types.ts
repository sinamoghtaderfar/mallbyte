/** Types mirror mallbyte-api's existing analytics and monitoring contracts. */
export type Period = "today" | "week" | "month" | "year";

/**
 * How the refunds of one row are evidenced: valid verified confirmations, legacy header-only
 * reversals, both or none. `invalid` takes precedence: the row has confirmations that failed
 * evidence validation, so its refunded and net amounts are incomplete.
 */
export type RefundEvidence = "none" | "verified" | "legacy" | "mixed" | "invalid";

/** Stable reason codes of `apps.settlements.refund_evidence`, in backend order. */
export const REFUND_EVIDENCE_REASONS = [
  "payment_not_captured",
  "confirmed_before_capture",
  "currency_mismatch",
  "order_mismatch",
  "return_not_eligible",
  "exceeds_captured_amount",
  "exceeds_approved_return_amount",
  "missing_allocations",
  "allocation_total_mismatch",
  "allocation_component_mismatch",
  "allocation_outside_order",
  "allocation_outside_return",
  "allocation_exceeds_charged_component",
  "seller_reversal_mismatch",
] as const;
export type RefundEvidenceReason = (typeof REFUND_EVIDENCE_REASONS)[number];
/** Confirmations per reason; one confirmation can have several reasons. */
export type RefundEvidenceReasonCounts = Record<RefundEvidenceReason, number>;

/**
 * One currency, day or provider row. Amounts and event counts add up across rows; payment
 * counts are distinct within the row only (a payment refunded on two days is one payment per day
 * and one payment for the period).
 */
export type CashflowBucket = {
  currency: string;
  captured_amount: string;
  refunded_amount: string;
  net_cash_flow: string;
  captured_payments_count: number;
  /** Distinct payments with refund evidence in this row. */
  refunded_payments_count: number;
  /** Valid verified confirmations plus legacy reversals in this row. */
  refund_events_count: number;
  verified_refunded_amount: string;
  verified_refund_events_count: number;
  verified_refunded_payments_count: number;
  /** Full reversals recorded only on the payment header, without verified evidence. */
  legacy_refunded_amount: string;
  legacy_refunded_payments_count: number;
  /** Recorded amount of confirmations that failed validation; diagnostic, never part of refunded or net amounts. */
  invalid_refund_evidence_amount: string;
  invalid_refund_events_count: number;
  invalid_refund_payments_count: number;
  refund_evidence: RefundEvidence;
};

export type FinancialSeries = {
  currency: string;
  points: Array<Omit<CashflowBucket, "currency"> & { date: string }>;
};

/** All-time operational diagnostics; not an independent financial certification. */
export type FinancialDataQuality = {
  has_warnings: boolean;
  scope: string;
  completed_payments_without_paid_at: number;
  refunded_payments_without_refunded_at: number;
  payment_order_amount_mismatches: number;
  orders_with_multiple_captured_payments: number;
  refunded_payments_without_verified_refund: number;
  refunded_payments_with_incomplete_verified_refund: number;
  payments_with_verified_refunds_exceeding_capture: number;
  invalid_confirmed_refund_evidence: number;
  invalid_refund_evidence_reasons: RefundEvidenceReasonCounts;
};

export type FinancialReport = {
  /** Platform cash-flow contract; 2 since refund counts became distinct payments for every evidence source. */
  metric_contract_version: 2;
  data_quality: FinancialDataQuality;
  currencies: CashflowBucket[];
  series?: FinancialSeries[];
  accounting_notes: {
    metric_type: string;
    legacy_refunds_verified: boolean;
    /** Database consistency checks only; never bank, processor or accounting certification. */
    independently_certified?: false;
    partial_refunds_supported?: boolean;
    platform_profit_calculated?: boolean;
  };
};

export type AdminDashboardResponse = {
  orders: { total_orders: number };
  products: Record<string, unknown>;
  customers: Record<string, unknown>;
  financial: FinancialReport;
};

export type AdminTimeSeriesResponse = {
  financial: FinancialReport;
};

export type SellerCurrencyMetrics = {
  currency: string;
  gross_merchandise_value: string;
  fully_refunded_merchandise_value: string; // legacy alias: now includes partial refunds
  refunded_merchandise_value?: string;
  discount_amount?: string;
  merchandise_after_discount?: string;
  net_merchandise_value: string;
  units_sold: number;
  fully_refunded_units: number;
};

export type SellerDashboardResponse = {
  scope: { type: "seller"; seller_id: number };
  currencies: SellerCurrencyMetrics[];
  catalog?: { total_products: number; active_products: number };
  accounting_notes: {
    metric_type: string;
    partial_refunds_supported: boolean;
    seller_payout_or_profit: boolean;
    seller_ownership_source: string;
    legacy_records_note: string;
    financial_coverage: "allocated" | "limited" | "unavailable";
    refund_evidence: "validated" | "incomplete" | "unavailable";
  };
};

export type SellerSeriesResponse = Pick<SellerDashboardResponse, "scope" | "accounting_notes"> & {
  series: Array<{
    currency: string;
    points: Array<SellerCurrencyMetrics & { date: string }>;
  }>;
};

export type SellerTopProduct = {
  product_id: number;
  name: string;
  sku: string;
  gross_merchandise_value: string;
  net_merchandise_value: string;
  units_sold: number;
};

export type SellerProductsResponse = Pick<SellerDashboardResponse, "scope" | "accounting_notes"> & {
  products_by_currency: Array<{
    currency: string;
    products: SellerTopProduct[];
  }>;
};

export type AuditRun = {
  id: number;
  run_key: string;
  source: "manual" | "scheduled";
  status: "running" | "clean" | "warnings" | "error";
  findings_count: number;
  created_at: string;
  finished_at: string | null;
};

export type AuditRunDetail = AuditRun & {
  summary: Record<string, unknown>;
  error: string;
};

export type AuditAlert = {
  code: string;
  findings_count: number;
  sample: Record<string, unknown>;
  first_seen_at: string;
  last_seen_at: string;
  last_run_id: number;
};

export type PageResult<T> = {
  count: number;
  page: number;
  page_size: number;
  results: T[];
};

export type AuditQueuedResponse = {
  queued: true;
  run_key: string;
  task_id: string;
  status: "queued";
};

/** Older deployments respond with a completed AuditRun (201); new ones enqueue (202). */
export type AuditStartResponse = AuditQueuedResponse | AuditRun;
