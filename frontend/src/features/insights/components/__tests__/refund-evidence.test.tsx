import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getAdminInsights } from "../../api";
import { REFUND_EVIDENCE_REASONS, type CashflowBucket, type FinancialDataQuality, type FinancialReport } from "../../types";
import { AdminAnalytics } from "../admin-analytics";
import { FinancialDiagnostics, RefundEvidencePanel } from "../refund-evidence";

vi.mock("next/navigation", () => ({ usePathname: () => "/admin/analytics" }));
vi.mock("../../api", () => ({ getAdminInsights: vi.fn() }));
// Recharts needs layout measurements jsdom does not provide; the chart is not under test here.
vi.mock("../insight-kit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../insight-kit")>()),
  FinancialAreaChart: () => null,
}));

function bucket(overrides: Partial<CashflowBucket> = {}): CashflowBucket {
  return {
    currency: "IRR",
    captured_amount: "300.00",
    refunded_amount: "155.00",
    net_cash_flow: "145.00",
    captured_payments_count: 3,
    refunded_payments_count: 2,
    refund_events_count: 3,
    verified_refunded_amount: "55.00",
    verified_refund_events_count: 2,
    verified_refunded_payments_count: 1,
    legacy_refunded_amount: "100.00",
    legacy_refunded_payments_count: 1,
    invalid_refund_evidence_amount: "0.00",
    invalid_refund_events_count: 0,
    invalid_refund_payments_count: 0,
    refund_evidence: "mixed",
    ...overrides,
  };
}

function quality(overrides: Partial<FinancialDataQuality> = {}): FinancialDataQuality {
  return {
    has_warnings: false,
    scope: "all_time",
    completed_payments_without_paid_at: 0,
    refunded_payments_without_refunded_at: 0,
    payment_order_amount_mismatches: 0,
    orders_with_multiple_captured_payments: 0,
    refunded_payments_without_verified_refund: 0,
    refunded_payments_with_incomplete_verified_refund: 0,
    payments_with_verified_refunds_exceeding_capture: 0,
    invalid_confirmed_refund_evidence: 0,
    invalid_refund_evidence_reasons: Object.fromEntries(REFUND_EVIDENCE_REASONS.map((code) => [code, 0])) as FinancialDataQuality["invalid_refund_evidence_reasons"],
    ...overrides,
  };
}

function term(label: string) {
  const dt = screen.getByText(label, { selector: "dt" });
  return within(dt.parentElement as HTMLElement);
}

describe("refund evidence panel", () => {
  it("separates verified and legacy amounts and explains mixed evidence", () => {
    render(<RefundEvidencePanel bucket={bucket()} />);
    expect(screen.getByRole("heading", { name: "Refund evidence" })).toBeInTheDocument();
    expect(screen.getByText("Mixed evidence")).toBeInTheDocument();
    expect(screen.getByText(/combines verified confirmations with legacy reversals/)).toBeInTheDocument();
    expect(term("Verified refunds").getByText("55.00 IRR")).toBeInTheDocument();
    expect(term("Verified refunds").getByText("2 confirmations · 1 payment")).toBeInTheDocument();
    expect(term("Legacy unverified reversals").getByText("100.00 IRR")).toBeInTheDocument();
  });

  it("shows refund events and distinct refunded payments as different numbers", () => {
    render(<RefundEvidencePanel bucket={bucket()} />);
    expect(term("Refund events").getByText("3")).toBeInTheDocument();
    expect(term("Refunded payments").getByText("2")).toBeInTheDocument();
    expect(term("Refunded payments").getByText(/daily counts can add up to more/)).toBeInTheDocument();
  });

  it("hides the invalid evidence row when every confirmation is valid", () => {
    render(<RefundEvidencePanel bucket={bucket()} />);
    expect(screen.queryByText("Invalid evidence (not counted)", { selector: "dt" })).not.toBeInTheDocument();
  });

  it("reports invalid evidence apart from refunds, as a recorded diagnostic amount", () => {
    render(<RefundEvidencePanel bucket={bucket({
      refund_evidence: "invalid",
      invalid_refund_evidence_amount: "60.00",
      invalid_refund_events_count: 2,
      invalid_refund_payments_count: 1,
    })} />);
    expect(screen.getByText("Invalid evidence")).toBeInTheDocument();
    expect(screen.getByText(/refunded and net amounts are incomplete/)).toBeInTheDocument();
    const invalid = term("Invalid evidence (not counted)");
    expect(invalid.getByText("60.00 IRR")).toBeInTheDocument();
    expect(invalid.getByText(/^2 confirmations · 1 payment; recorded amount, for investigation only$/)).toBeInTheDocument();
    // Verified and legacy figures are unchanged by the invalid evidence.
    expect(term("Verified refunds").getByText("55.00 IRR")).toBeInTheDocument();
  });

  it.each([
    ["verified", "Verified", /has a verified processor confirmation/],
    ["legacy", "Legacy, unverified", /without verified processor evidence/],
    ["none", "No refunds", /No refund was recognized/],
    ["invalid", "Invalid evidence", /failed evidence validation/],
  ] as const)("labels %s evidence in text, not by color alone", (evidence, label, hint) => {
    render(<RefundEvidencePanel bucket={bucket({ refund_evidence: evidence })} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByText(hint)).toBeInTheDocument();
  });
});

describe("financial diagnostics", () => {
  it("renders nothing when every diagnostic is clean", () => {
    const { container } = render(<FinancialDiagnostics quality={quality()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("names each refund evidence problem with its count", () => {
    render(<FinancialDiagnostics quality={quality({
      has_warnings: true,
      refunded_payments_without_verified_refund: 2,
      refunded_payments_with_incomplete_verified_refund: 1,
      payments_with_verified_refunds_exceeding_capture: 3,
      invalid_confirmed_refund_evidence: 1,
    })} />);
    const notice = screen.getByRole("status");
    expect(within(notice).getByText("Data quality warnings")).toBeInTheDocument();
    expect(within(notice).getByText(/^2 refunded payments have no verified refund evidence/)).toBeInTheDocument();
    expect(within(notice).getByText(/^1 refunded payment has verified evidence for only part/)).toBeInTheDocument();
    expect(within(notice).getByText(/^3 payments have confirmed refunds above the captured amount/)).toBeInTheDocument();
    expect(within(notice).getByText(/^1 confirmed refund fails evidence validation/)).toBeInTheDocument();
    expect(within(notice).queryByText(/possible missing event dates/)).not.toBeInTheDocument();
  });

  it("lists only the reasons that occur, with their counts", () => {
    const reasons = quality().invalid_refund_evidence_reasons;
    render(<FinancialDiagnostics quality={quality({
      has_warnings: true,
      invalid_confirmed_refund_evidence: 3,
      invalid_refund_evidence_reasons: { ...reasons, return_not_eligible: 2, seller_reversal_mismatch: 1, currency_mismatch: 1 },
    })} />);
    const notice = screen.getByRole("status");
    expect(within(notice).getByText(/^3 confirmed refunds fail evidence validation/)).toBeInTheDocument();
    expect(within(notice).getByText("Reasons (one confirmation can have several)")).toBeInTheDocument();
    const items = within(notice).getAllByRole("listitem").map((item) => item.textContent);
    expect(items).toContain("Currency differs from the payment: 1");
    expect(items).toContain("Return was not in a refundable status when the refund was recorded: 2");
    expect(items).toContain("Seller or commission reversal is inconsistent: 1");
    expect(within(notice).queryByText(/No item allocation/)).not.toBeInTheDocument();
  });

  it("states that diagnostics are not certified financial results", () => {
    render(<FinancialDiagnostics quality={quality({ has_warnings: true, payment_order_amount_mismatches: 1 })} />);
    expect(screen.getByText(/possible missing event dates/)).toBeInTheDocument();
    expect(screen.getByText(/not an independent certification of financial results/)).toBeInTheDocument();
  });
});

describe("admin analytics refund reporting", () => {
  const getInsights = vi.mocked(getAdminInsights);

  function report(overrides: Partial<FinancialReport> = {}): FinancialReport {
    return {
      metric_contract_version: 2,
      data_quality: quality({ has_warnings: true, refunded_payments_without_verified_refund: 1 }),
      currencies: [bucket()],
      series: [],
      accounting_notes: { metric_type: "cash_flow", legacy_refunds_verified: false },
      ...overrides,
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    getInsights.mockResolvedValue({
      dashboard: { orders: { total_orders: 4 }, products: {}, customers: {}, financial: report() },
      timeseries: { financial: report() },
    });
  });

  it("shows the selected currency's evidence and the named diagnostics", async () => {
    render(<AdminAnalytics />);
    expect(await screen.findByRole("heading", { name: "Refund evidence" })).toBeInTheDocument();
    expect(screen.getByText("Mixed evidence")).toBeInTheDocument();
    expect(screen.getByText(/^1 refunded payment has no verified refund evidence/)).toBeInTheDocument();
    expect(screen.getByText(/they do not certify financial results/)).toBeInTheDocument();
  });
});
