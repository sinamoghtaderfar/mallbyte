"use client";

import { useTranslations } from "next-intl";

import { Badge, type Tone } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/states";
import { useFormat } from "@/i18n/use-format";

import {
  REFUND_EVIDENCE_REASONS,
  type CashflowBucket,
  type FinancialDataQuality,
  type RefundEvidence,
  type RefundEvidenceReasonCounts,
} from "../types";
import { useMoney } from "./insight-kit";

const EVIDENCE_TONE: Record<RefundEvidence, Tone> = {
  none: "neutral",
  verified: "success",
  legacy: "warning",
  mixed: "warning",
  invalid: "danger",
};

/** Refund diagnostics with a dedicated explanation; every other data-quality count falls under `other`. */
export const REFUND_DIAGNOSTICS = [
  "refunded_payments_without_verified_refund",
  "refunded_payments_with_incomplete_verified_refund",
  "payments_with_verified_refunds_exceeding_capture",
  "invalid_confirmed_refund_evidence",
] as const satisfies ReadonlyArray<keyof FinancialDataQuality>;

const OTHER_DIAGNOSTICS = [
  "completed_payments_without_paid_at",
  "refunded_payments_without_refunded_at",
  "payment_order_amount_mismatches",
  "orders_with_multiple_captured_payments",
] as const satisfies ReadonlyArray<keyof FinancialDataQuality>;

/** How the selected currency's refunds in the period are evidenced. */
export function RefundEvidencePanel({ bucket }: { bucket: CashflowBucket }) {
  const t = useTranslations("analytics.admin.evidence");
  const format = useFormat();
  const money = useMoney();
  const rows = [
    {
      id: "verified",
      label: t("verified"),
      value: money(bucket.verified_refunded_amount, bucket.currency),
      detail: t("verifiedDetail", {
        events: bucket.verified_refund_events_count,
        payments: bucket.verified_refunded_payments_count,
      }),
    },
    {
      id: "legacy",
      label: t("legacy"),
      value: money(bucket.legacy_refunded_amount, bucket.currency),
      detail: t("legacyDetail", { payments: bucket.legacy_refunded_payments_count }),
    },
    {
      id: "events",
      label: t("events"),
      value: format.number(bucket.refund_events_count),
      detail: t("eventsDetail"),
    },
    {
      id: "payments",
      label: t("payments"),
      value: format.number(bucket.refunded_payments_count),
      detail: t("paymentsDetail"),
    },
  ];
  // Diagnostic only: recorded values of confirmations that failed validation.
  const invalid = bucket.invalid_refund_events_count > 0 ? {
    label: t("invalid"),
    value: money(bucket.invalid_refund_evidence_amount, bucket.currency),
    detail: t("invalidDetail", {
      events: bucket.invalid_refund_events_count,
      payments: bucket.invalid_refund_payments_count,
    }),
  } : null;
  return (
    <Card aria-labelledby="refund-evidence-title">
      <CardHeader
        title={<span id="refund-evidence-title">{t("title")}</span>}
        description={t("description", { currency: bucket.currency })}
        action={<Badge tone={EVIDENCE_TONE[bucket.refund_evidence]} dot>{t(`class.${bucket.refund_evidence}`)}</Badge>}
      />
      <p className="mt-3 text-sm leading-6 text-muted">{t(`classHint.${bucket.refund_evidence}`)}</p>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.id} className="min-w-0 rounded-xl border border-line bg-sunken/60 p-4">
            <dt className="text-sm text-muted">{row.label}</dt>
            <dd data-numeric className="mt-1 text-xl font-semibold tracking-tight text-foreground [overflow-wrap:anywhere]">{row.value}</dd>
            <dd className="mt-1 text-xs leading-5 text-muted">{row.detail}</dd>
          </div>
        ))}
        {invalid && (
          <div className="min-w-0 rounded-xl border border-danger-line bg-danger-soft/60 p-4 sm:col-span-2">
            <dt className="text-sm text-danger">{invalid.label}</dt>
            <dd data-numeric className="mt-1 text-xl font-semibold tracking-tight text-foreground [overflow-wrap:anywhere]">{invalid.value}</dd>
            <dd className="mt-1 text-xs leading-5 text-muted">{invalid.detail}</dd>
          </div>
        )}
      </dl>
    </Card>
  );
}

/** Named all-time refund diagnostics instead of one generic warning. */
export function FinancialDiagnostics({ quality }: { quality: FinancialDataQuality }) {
  const t = useTranslations("analytics.admin.dataQuality");
  const refundIssues = REFUND_DIAGNOSTICS.filter((key) => (quality[key] ?? 0) > 0);
  const otherIssues = OTHER_DIAGNOSTICS.some((key) => (quality[key] ?? 0) > 0);
  if (!quality.has_warnings && !refundIssues.length && !otherIssues) return null;
  return (
    <Notice tone="warning" title={t("title")}>
      <ul className="list-disc space-y-1 ps-5">
        {refundIssues.map((key) => (
          <li key={key}>
            {t(`refund.${key}`, { count: quality[key] })}
            {key === "invalid_confirmed_refund_evidence" && <InvalidEvidenceReasons reasons={quality.invalid_refund_evidence_reasons} />}
          </li>
        ))}
        {(otherIssues || !refundIssues.length) && <li>{t("body")}</li>}
      </ul>
      <p className="mt-2">{t("scope")}</p>
    </Notice>
  );
}

/** Reasons with at least one confirmation, in backend order; one confirmation can have several. */
export function InvalidEvidenceReasons({ reasons }: { reasons?: Partial<RefundEvidenceReasonCounts> }) {
  const t = useTranslations("analytics.admin.dataQuality");
  const format = useFormat();
  const present = REFUND_EVIDENCE_REASONS.filter((code) => (reasons?.[code] ?? 0) > 0);
  if (!present.length) return null;
  return (
    <div className="mt-1">
      <p className="text-xs">{t("reasonsLabel")}</p>
      <ul className="mt-1 list-[circle] space-y-0.5 ps-5 text-xs">
        {present.map((code) => (
          <li key={code}>
            {t(`reason.${code}`)}: <span data-numeric>{format.number(reasons?.[code] ?? 0)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
