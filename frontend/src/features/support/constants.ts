import type {
    SupportTicketCategory,
    SupportTicketPriority,
    SupportTicketStatus,
} from "./types";

/*
 * Canonical API values in display order. Labels are translated from
 * `support.statuses.*`, `support.priorities.*` and `support.categories.*`.
 */
export const SUPPORT_STATUSES: readonly SupportTicketStatus[] = [
  "open",
  "pending",
  "resolved",
  "closed",
];

export const SUPPORT_PRIORITIES: readonly SupportTicketPriority[] = [
  "low",
  "normal",
  "high",
  "urgent",
];

export const SUPPORT_CATEGORIES: readonly SupportTicketCategory[] = [
  "order",
  "payment",
  "shipping",
  "return",
  "product",
  "account",
  "other",
];
