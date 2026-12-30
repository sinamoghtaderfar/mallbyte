"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Inbox, MessageSquarePlus, MessagesSquare } from "lucide-react";
import { useTranslations } from "next-intl";

import { humanize } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { StatCard } from "@/components/ui/card";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/states";
import { useAuthStore } from "@/features/auth/auth-store";
import { AccessDenied } from "@/features/auth/components/access-denied";
import { getMyPermissions } from "@/features/rbac/api";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";
import { getSessionGeneration, isCurrentSession } from "@/lib/auth/session-storage";
import type { PaginatedResponse } from "@/types/api";

import {
  addSupportTicketTag,
  assignSupportTicket,
  changeSupportTicketPriority,
  closeSupportTicket,
  createSupportTag,
  createSupportTicket,
  deleteSupportTag,
  getSupportAgents,
  getSupportAuditLogs,
  getSupportSummary,
  getSupportTagsPage,
  getSupportTicket,
  getSupportTickets,
  removeSupportTicketTag,
  reopenSupportTicket,
  replyToSupportTicket,
  resolveSupportTicket,
  updateSupportTag,
  uploadSupportAttachment,
  downloadSupportAttachment,
} from "../api";
import {
  SUPPORT_CATEGORIES,
  SUPPORT_PRIORITIES,
  SUPPORT_STATUSES,
} from "../constants";
import {
  getSupportCapabilities,
  type SupportCapabilities,
} from "../permissions";
import type {
  CreateSupportTicketPayload,
  SupportAgent,
  SupportSummary,
  SupportTag,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketFilters,
  SupportTicketPriority,
  SupportTicketStatus,
  TicketAuditLog,
} from "../types";

const EMPTY_SUMMARY: SupportSummary = {
  status: {
    total: 0,
    open: 0,
    pending: 0,
    resolved: 0,
    closed: 0,
  },
  priority: {
    low: 0,
    normal: 0,
    high: 0,
    urgent: 0,
  },
  category: {
    order: 0,
    payment: 0,
    shipping: 0,
    return_ticket: 0,
    product: 0,
    account: 0,
    other: 0,
  },
  assigned_to_me: 0,
  unassigned: 0,
};

/** Labels for canonical ticket enums; unknown API values are humanized, never hidden. */
function useSupportLabels() {
  const t = useTranslations("support");
  const label = (group: "statuses" | "priorities" | "categories" | "auditActions", value: string) => {
    const key = `${group}.${value}` as "statuses.open";
    return t.has(key) ? t(key) : humanize(value);
  };
  return {
    status: (value: string) => label("statuses", value),
    priority: (value: string) => label("priorities", value),
    category: (value: string) => label("categories", value),
    auditAction: (value: string) => label("auditActions", value),
  };
}

function badgeClass(value: string) {
  const base = "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium leading-5 ring-1 ring-inset";

  const classes: Record<string, string> = {
    open: "bg-info-soft text-info ring-info-line",
    pending: "bg-warning-soft text-warning ring-warning-line",
    resolved: "bg-success-soft text-success ring-success-line",
    closed: "bg-slate-100 text-slate-700 ring-slate-200",
    low: "bg-slate-100 text-slate-700 ring-slate-200",
    normal: "bg-surface text-slate-700 ring-line-strong",
    high: "bg-ember-50 text-ember-800 ring-ember-200",
    urgent: "bg-danger-soft text-danger ring-danger-line",
  };

  return `${base} ${classes[value] ?? "bg-slate-100 text-slate-700 ring-slate-200"}`;
}

type CreateTicketFormProps = {
  onCreated: (ticket: SupportTicket) => void;
  onCancel: () => void;
};

function CreateTicketForm({
  onCreated,
  onCancel,
}: CreateTicketFormProps) {
  const t = useTranslations("support.create");
  const tc = useTranslations("common.actions");
  const labels = useSupportLabels();
  const [subject, setSubject] = useState("");
  const [category, setCategory] =
    useState<SupportTicketCategory>("other");
  const [message, setMessage] = useState("");
  const [orderId, setOrderId] = useState("");
  const [productId, setProductId] = useState("");
  const [returnRequestId, setReturnRequestId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!subject.trim() || !message.trim()) {
      setError(t("required"));
      return;
    }

    setSubmitting(true);
    setError("");

    const payload: CreateSupportTicketPayload = {
      subject: subject.trim(),
      category,
      initial_message: message.trim(),
    };

    if (orderId) {
      payload.order = Number(orderId);
    }

    if (productId) {
      payload.product = Number(productId);
    }

    if (returnRequestId) {
      payload.return_request = Number(returnRequestId);
    }

    try {
      const ticket = await createSupportTicket(payload);
      onCreated(ticket);
    } catch (caughtError) {
      setError(getApiErrorMessage(caughtError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mb-card p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-foreground">
            {t("title")}
          </h2>

          <p className="mt-1 text-sm text-muted">
            {t("description")}
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="mb-btn mb-btn-secondary mb-btn-sm"
        >
          {tc("cancel")}
        </button>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <label className="md:col-span-2">
          <span className="text-sm font-medium text-slate-700">
            {t("subject")}
          </span>

          <input
            aria-label={t("subjectLabel")}
            value={subject}
            onChange={(event) =>
              setSubject(event.target.value)
            }
            className="mt-1.5 w-full mb-control"
            placeholder={t("subjectPlaceholder")}
          />
        </label>

        <label>
          <span className="text-sm font-medium text-slate-700">
            {t("category")}
          </span>

          <select
            aria-label={t("categoryLabel")}
            value={category}
            onChange={(event) =>
              setCategory(
                event.target.value as SupportTicketCategory,
              )
            }
            className="mt-1.5 w-full mb-control mb-select"
          >
            {SUPPORT_CATEGORIES.map((value) => (
              <option
                key={value}
                value={value}
              >
                {labels.category(value)}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-3 gap-2">
          <label>
            <span className="text-xs font-medium text-slate-600">
              {t("orderId")}
            </span>

            <input
              aria-label={t("orderId")}
              type="number"
              min="1"
              value={orderId}
              onChange={(event) =>
                setOrderId(event.target.value)
              }
              className="mt-1.5 mb-control"
            />
          </label>

          <label>
            <span className="text-xs font-medium text-slate-600">
              {t("productId")}
            </span>

            <input
              aria-label={t("productId")}
              type="number"
              min="1"
              value={productId}
              onChange={(event) =>
                setProductId(event.target.value)
              }
              className="mt-1.5 mb-control"
            />
          </label>

          <label>
            <span className="text-xs font-medium text-slate-600">
              {t("returnId")}
            </span>

            <input
              aria-label={t("returnIdLabel")}
              type="number"
              min="1"
              value={returnRequestId}
              onChange={(event) =>
                setReturnRequestId(event.target.value)
              }
              className="mt-1.5 mb-control"
            />
          </label>
        </div>

        <label className="md:col-span-2">
          <span className="text-sm font-medium text-slate-700">
            {t("message")}
          </span>

          <textarea
            aria-label={t("messageLabel")}
            value={message}
            onChange={(event) =>
              setMessage(event.target.value)
            }
            rows={6}
            className="mt-1.5 w-full resize-y mb-control"
            placeholder={t("messagePlaceholder")}
          />
        </label>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="mb-btn mb-btn-primary"
        >
          {submitting ? t("submitting") : t("submit")}
        </button>
      </div>
    </form>
  );
}

type TagChange = { page: number; created?: boolean; removedLast?: boolean };

type TagManagerProps = {
  tags: SupportTag[];
  page: number;
  onChanged: (change: TagChange) => Promise<void>;
};

function TagManager({
  tags,
  page,
  onChanged,
}: TagManagerProps) {
  const t = useTranslations("support.tags");
  const [name, setName] = useState("");
  const [color, setColor] = useState("#6b675f");
  const [busyId, setBusyId] =
    useState<number | "new" | null>(null);
  const [error, setError] = useState("");

  async function handleCreate(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!name.trim()) {
      return;
    }

    setBusyId("new");
    setError("");

    try {
      await createSupportTag({
        name: name.trim(),
        color,
      });

      setName("");
      await onChanged({ page, created: true });
    } catch (caughtError) {
      setError(getApiErrorMessage(caughtError));
    } finally {
      setBusyId(null);
    }
  }

  async function toggleActive(tag: SupportTag) {
    setBusyId(tag.id);
    setError("");

    try {
      await updateSupportTag(tag.id, {
        is_active: !tag.is_active,
      });

      await onChanged({ page });
    } catch (caughtError) {
      setError(getApiErrorMessage(caughtError));
    } finally {
      setBusyId(null);
    }
  }

  async function removeTag(tag: SupportTag) {
    if (
      !window.confirm(
        t("deleteConfirm", { name: tag.name }),
      )
    ) {
      return;
    }

    setBusyId(tag.id);
    setError("");

    try {
      await deleteSupportTag(tag.id);
      await onChanged({ page, removedLast: tags.length === 1 });
    } catch (caughtError) {
      setError(getApiErrorMessage(caughtError));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="support-tag-management-heading" className="mb-card p-5 sm:p-6">
      <h2 id="support-tag-management-heading" className="text-lg font-semibold text-foreground">
        {t("title")}
      </h2>

      <p className="mt-1 text-sm text-muted">
        {t("description")}
      </p>

      {error ? (
        <p
          role="alert"
          className="mt-3 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}

      <form
        onSubmit={handleCreate}
        className="mt-4 flex flex-wrap gap-2"
      >
        <input
          aria-label={t("nameLabel")}
          value={name}
          onChange={(event) =>
            setName(event.target.value)
          }
          placeholder={t("namePlaceholder")}
          className="mb-control min-w-48 flex-1"
        />

        <input
          aria-label={t("colorLabel")}
          type="color"
          value={color}
          onChange={(event) =>
            setColor(event.target.value)
          }
          className="h-11 w-14 rounded-xl border border-line-strong bg-surface p-1"
        />

        <button
          type="submit"
          disabled={busyId === "new"}
          className="mb-btn mb-btn-primary"
        >
          {t("add")}
        </button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        {tags.map((tag) => (
          <div
            key={tag.id}
            className="flex items-center gap-2 rounded-xl border border-line px-3 py-2"
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{
                backgroundColor:
                  tag.color || "#6b675f",
              }}
            />

            <span className="text-sm font-medium text-slate-700">
              {tag.name}
            </span>

            {!tag.is_active ? (
              <span className="text-xs text-muted">
                {t("inactive")}
              </span>
            ) : null}

            <button
              type="button"
              disabled={busyId === tag.id}
              onClick={() =>
                void toggleActive(tag)
              }
              className="text-xs font-medium text-muted hover:text-foreground"
            >
              {tag.is_active ? t("disable") : t("enable")}
            </button>

            <button
              type="button"
              disabled={busyId === tag.id}
              onClick={() =>
                void removeTag(tag)
              }
              className="text-xs font-medium text-danger hover:text-danger"
            >
              {t("delete")}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

type TicketDetailProps = {
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  ticket: SupportTicket;
  currentUserId: number;
  capabilities: SupportCapabilities;
  tags: SupportTag[];
  tagRequest: number;
  tagsReady: boolean;
  agents: SupportAgent[];
  onChanged: (ticketId: number) => Promise<void>;
  onClose: () => void;
};

function TicketDetail({
  headingRef,
  ticket,
  currentUserId,
  capabilities,
  tags,
  tagRequest,
  tagsReady,
  agents,
  onChanged,
  onClose,
}: TicketDetailProps) {
  const t = useTranslations("support");
  const tc = useTranslations("common.actions");
  const format = useFormat();
  const labels = useSupportLabels();
  const isCustomer =
    ticket.customer === currentUserId;

  const canPublicReply =
    isCustomer || capabilities.canReplyAsStaff;

  const canAccessAttachments =
    isCustomer || capabilities.isSupportStaff;

  const canUpload =
    ticket.status !== "closed" &&
    (isCustomer || capabilities.canReplyAsStaff);

  const canReopenTicket =
    capabilities.canReopen ||
    (
      capabilities.isSupportStaff &&
      capabilities.canReplyAsStaff &&
      ticket.assigned_to === currentUserId
    );

  const [reply, setReply] = useState("");
  const [internalNote, setInternalNote] =
    useState(false);

  const [assignee, setAssignee] = useState(
    ticket.assigned_to
      ? String(ticket.assigned_to)
      : "",
  );

  const [priority, setPriority] =
    useState<SupportTicketPriority>(
      ticket.priority,
    );

  const [tagSelection, setTagSelection] = useState({
    request: tagRequest,
    id: "",
  });
  const [file, setFile] =
    useState<File | null>(null);

  const [auditLogs, setAuditLogs] =
    useState<TicketAuditLog[] | null>(null);

  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function run(
    key: string,
    operation: () => Promise<unknown>,
    refresh = true,
  ) {
    setBusy(key);
    setError("");

    try {
      await operation();

      if (refresh) {
        await onChanged(ticket.id);
      }
    } catch (caughtError) {
      setError(
        getApiErrorMessage(caughtError),
      );
    } finally {
      setBusy("");
    }
  }

  async function submitReply(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!reply.trim()) {
      return;
    }

    if (
      internalNote &&
      !capabilities.canAddInternalNote
    ) {
      setError(
        t("detail.errors.internalNotePermission"),
      );
      return;
    }

    if (
      !internalNote &&
      !canPublicReply
    ) {
      setError(
        t("detail.errors.replyPermission"),
      );
      return;
    }

    await run(
      "reply",
      async () => {
        await replyToSupportTicket(
          ticket.id,
          reply.trim(),
          internalNote,
        );

        setReply("");
        setInternalNote(false);
      },
    );
  }

  const activeTags = tags.filter(
    (tag) => tag.is_active,
  );

  const assignedTagIds = new Set(
    ticket.tags,
  );

  const availableTags =
    activeTags.filter(
      (tag) =>
        !assignedTagIds.has(tag.id),
    );
  const tagId =
    tagSelection.request === tagRequest &&
    availableTags.some((tag) => String(tag.id) === tagSelection.id)
      ? tagSelection.id
      : "";

  return (
    <section className="mb-card min-w-0 overflow-hidden">
      <div className="border-b border-line p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-eyebrow">
              <Ltr>{ticket.ticket_number}</Ltr>
            </p>

            <h2 ref={headingRef} tabIndex={-1} dir="auto" className="mt-1 scroll-mt-40 text-xl font-semibold tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-2xl">
              {ticket.subject}
            </h2>

            <p className="mt-2 text-sm text-muted">
              {t("detail.openedLine", {
                category: labels.category(ticket.category),
                date: format.dateTime(ticket.created_at),
              })}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="mb-btn mb-btn-secondary mb-btn-sm"
          >
            {t("detail.closePanel")}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <span
            className={badgeClass(
              ticket.status,
            )}
          >
            {labels.status(ticket.status)}
          </span>

          <span
            className={badgeClass(
              ticket.priority,
            )}
          >
            {labels.priority(
              ticket.priority,
            )}
          </span>

          {ticket.tags_detail.map(
            (tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-slate-700"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor:
                      tag.color ||
                      "#6b675f",
                  }}
                />

                {tag.name}
              </span>
            ),
          )}
        </div>

        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted">
              {t("detail.customer")}
            </dt>

            <dd className="mt-1 font-medium text-slate-800">
              {ticket.customer_display
                ? <bdi>{ticket.customer_display}</bdi>
                : <Ltr>{`#${ticket.customer}`}</Ltr>}
            </dd>
          </div>

          <div>
            <dt className="text-muted">
              {t("detail.assignedTo")}
            </dt>

            <dd className="mt-1 font-medium text-slate-800">
              {ticket.assigned_to_display
                ? <bdi>{ticket.assigned_to_display}</bdi>
                : t("unassigned")}
            </dd>
          </div>

          <div>
            <dt className="text-muted">
              {t("detail.lastMessage")}
            </dt>

            <dd className="mt-1 font-medium text-slate-800">
              {format.dateTime(
                ticket.last_message_at,
              )}
            </dd>
          </div>
        </dl>
      </div>

      {error ? (
        <p
          role="alert"
          className="mx-6 mt-5 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}

      {capabilities.isSupportStaff ? (
        <div className="grid gap-4 border-b border-line p-6 md:grid-cols-2 xl:grid-cols-4">
          {capabilities.canAssign ? (
            <div>
              <label className="mb-eyebrow">
                {t("detail.assign")}

                <select
                  aria-label={t("detail.assign")}
                  value={assignee}
                  onChange={(event) =>
                    setAssignee(
                      event.target.value,
                    )
                  }
                  className="mt-1.5 mb-control mb-select"
                >
                  <option value="">
                    {t("detail.selectAgent")}
                  </option>

                  {agents.map((agent) => (
                    <option
                      key={agent.id}
                      value={agent.id}
                    >
                      {agent.full_name ||
                        agent.email}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                disabled={
                  !assignee ||
                  busy === "assign"
                }
                onClick={() =>
                  void run(
                    "assign",
                    () =>
                      assignSupportTicket(
                        ticket.id,
                        Number(assignee),
                      ),
                  )
                }
                className="mt-2 w-full mb-btn mb-btn-primary mb-btn-sm"
              >
                {t("detail.saveAssignee")}
              </button>
            </div>
          ) : null}

          {capabilities.canChangePriority ? (
            <div>
              <label className="mb-eyebrow">
                {t("detail.priority")}

                <select
                  aria-label={t("detail.priorityLabel")}
                  value={priority}
                  onChange={(event) =>
                    setPriority(
                      event.target
                        .value as SupportTicketPriority,
                    )
                  }
                  className="mt-1.5 mb-control mb-select"
                >
                  {SUPPORT_PRIORITIES.map(
                    (value) => (
                      <option
                        key={value}
                        value={value}
                      >
                        {labels.priority(value)}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <button
                type="button"
                disabled={
                  priority ===
                    ticket.priority ||
                  busy === "priority"
                }
                onClick={() =>
                  void run(
                    "priority",
                    () =>
                      changeSupportTicketPriority(
                        ticket.id,
                        priority,
                      ),
                  )
                }
                className="mt-2 w-full mb-btn mb-btn-secondary mb-btn-sm"
              >
                {t("detail.updatePriority")}
              </button>
            </div>
          ) : null}

          {capabilities.canManageTags ? (
            <div>
              <label className="mb-eyebrow">
                {t("detail.addTag")}

                <select
                  aria-label={t("detail.addTagLabel")}
                  value={tagId}
                  disabled={!tagsReady || busy === "add-tag"}
                  onChange={(event) =>
                    setTagSelection({ request: tagRequest, id: event.target.value })
                  }
                  className="mt-1.5 mb-control mb-select"
                >
                  <option value="">
                    {t("detail.selectTag")}
                  </option>

                  {availableTags.map(
                    (tag) => (
                      <option
                        key={tag.id}
                        value={tag.id}
                      >
                        {tag.name}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <button
                type="button"
                disabled={
                  !tagId ||
                  !tagsReady ||
                  busy === "add-tag"
                }
                onClick={() =>
                  void run(
                    "add-tag",
                    async () => {
                      await addSupportTicketTag(
                        ticket.id,
                        Number(tagId),
                      );

                      setTagSelection({ request: tagRequest, id: "" });
                    },
                  )
                }
                className="mt-2 w-full mb-btn mb-btn-secondary mb-btn-sm"
              >
                {t("detail.addTag")}
              </button>
            </div>
          ) : null}

          <div>
            <p className="mb-eyebrow">
              {t("detail.lifecycle")}
            </p>

            <div className="mt-1.5 grid gap-2">
              {capabilities.canResolve &&
              ticket.status !== "resolved" &&
              ticket.status !== "closed" ? (
                <button
                  type="button"
                  disabled={
                    busy === "resolve"
                  }
                  onClick={() =>
                    void run(
                      "resolve",
                      () =>
                        resolveSupportTicket(
                          ticket.id,
                        ),
                    )
                  }
                  className="mb-btn mb-btn-sm border-success-line bg-success-soft text-success hover:bg-success-soft"
                >
                  {t("detail.resolve")}
                </button>
              ) : null}

              {capabilities.canClose &&
              ticket.status !== "closed" ? (
                <button
                  type="button"
                  disabled={
                    busy === "close"
                  }
                  onClick={() =>
                    void run(
                      "close",
                      () =>
                        closeSupportTicket(
                          ticket.id,
                        ),
                    )
                  }
                  className="mb-btn mb-btn-secondary mb-btn-sm"
                >
                  {t("detail.close")}
                </button>
              ) : null}

              {canReopenTicket &&
              (
                ticket.status === "closed" ||
                ticket.status === "resolved"
              ) ? (
                <button
                  type="button"
                  disabled={
                    busy === "reopen"
                  }
                  onClick={() =>
                    void run(
                      "reopen",
                      () =>
                        reopenSupportTicket(
                          ticket.id,
                        ),
                    )
                  }
                  className="mb-btn mb-btn-sm border-info-line bg-info-soft text-info hover:bg-info-soft"
                >
                  {t("detail.reopen")}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {capabilities.canManageTags &&
      ticket.tags_detail.length ? (
        <div className="flex flex-wrap gap-2 border-b border-line px-6 py-4">
          <span className="me-1 mb-eyebrow">
            {t("detail.removeTag")}
          </span>

          {ticket.tags_detail.map(
            (tag) => (
              <button
                key={tag.id}
                type="button"
                disabled={
                  busy ===
                  `remove-tag-${tag.id}`
                }
                onClick={() =>
                  void run(
                    `remove-tag-${tag.id}`,
                    () =>
                      removeSupportTicketTag(
                        ticket.id,
                        tag.id,
                      ),
                  )
                }
                aria-label={t("detail.removeTagLabel", { name: tag.name })}
                className="inline-flex min-h-8 items-center rounded-full border border-line px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-danger-line hover:bg-danger-soft hover:text-danger"
              >
                {tag.name} ×
              </button>
            ),
          )}
        </div>
      ) : null}

      <div className="p-5 sm:p-6">
        <h3 className="mb-eyebrow">
          {t("detail.conversation")}
        </h3>

        <ol className="mt-4 grid gap-3" aria-label={t("detail.messagesLabel")}>
          {ticket.messages.map(
            (message) => (
              <li key={message.id} className={message.sender === currentUserId ? "flex justify-end" : "flex justify-start"}>
              <article
                className={[
                  "w-full max-w-[44rem] rounded-2xl border p-4 sm:w-[88%]",
                  message.is_internal_note
                    ? "border-warning-line bg-warning-soft"
                    : message.sender === currentUserId
                      ? "rounded-ee-md border-ink/10 bg-slate-100"
                      : "rounded-es-md border-line bg-surface shadow-xs",
                ].join(" ")}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-[0.6875rem] font-semibold text-on-action">
                      {(message.sender_display || t("detail.avatarFallback")).trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="text-sm font-medium text-foreground">
                      {message.sender_display
                        ? <bdi>{message.sender_display}</bdi>
                        : t("detail.senderFallback", { id: String(message.sender) })}
                      {message.sender === currentUserId ? <span className="ms-1 font-normal text-muted">{t("detail.you")}</span> : null}
                    </span>

                    {message.is_internal_note ? (
                      <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">
                        {t("detail.internalNote")}
                      </span>
                    ) : null}
                  </div>

                  <time dateTime={message.created_at} className="text-xs text-muted">
                    {format.dateTime(
                      message.created_at,
                    )}
                  </time>
                </div>

                <p dir="auto" className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-800 [overflow-wrap:anywhere]">
                  {message.message}
                </p>
              </article>
              </li>
            ),
          )}

          {!ticket.messages.length ? (
            <li className="text-sm text-muted">
              {t("detail.noMessages")}
            </li>
          ) : null}
        </ol>

        {ticket.status !== "closed" &&
        (
          canPublicReply ||
          capabilities.canAddInternalNote
        ) ? (
          <form
            onSubmit={submitReply}
            className={`mt-6 rounded-2xl border p-3 transition-colors focus-within:border-ink ${internalNote ? "border-warning-line bg-warning-soft/60" : "border-line-strong/80 bg-surface"}`}
          >
            {capabilities.canAddInternalNote ? (
              <label className="mb-2 flex min-h-9 items-center gap-2 px-1 text-sm text-slate-700">
                <input
                  aria-label={t("detail.internalNote")}
                  type="checkbox"
                  checked={internalNote}
                  onChange={(event) =>
                    setInternalNote(
                      event.target.checked,
                    )
                  }
                />

                {t("detail.internalNote")}
              </label>
            ) : null}

            <textarea
              aria-label={t("detail.replyLabel")}
              value={reply}
              onChange={(event) =>
                setReply(
                  event.target.value,
                )
              }
              rows={4}
              placeholder={
                internalNote
                  ? t("detail.notePlaceholder")
                  : t("detail.replyPlaceholder")
              }
              className="block w-full resize-y border-0 bg-transparent px-1 py-1 text-base text-foreground placeholder:text-muted focus:outline-none sm:text-sm"
            />

            <div className="mt-2 flex items-center justify-between gap-3 border-t border-line pt-3">
              <p className="text-xs text-muted">{internalNote ? t("detail.noteHint") : t("detail.replyHint")}</p>
              <button
                type="submit"
                disabled={
                  !reply.trim() ||
                  busy === "reply"
                }
                className="mb-btn mb-btn-primary"
              >
                {internalNote
                  ? t("detail.addNote")
                  : t("detail.sendReply")}
              </button>
            </div>
          </form>
        ) : ticket.status ===
          "closed" ? (
          <p className="mt-6 rounded-xl border border-line bg-sunken/60 p-4 text-sm text-muted">
            {t("detail.closedNotice")}
          </p>
        ) : null}

        {canAccessAttachments ? (
          <div className="mt-6 border-t border-line pt-5">
            <p className="text-sm font-semibold text-slate-700">
              {t("detail.attachments")}
            </p>

            {canUpload ? (
              <div className="mt-2 flex flex-wrap gap-2">
                <input
                  aria-label={t("detail.attachmentLabel")}
                  type="file"
                  onChange={(event) =>
                    setFile(
                      event.target.files?.[0] ??
                        null,
                    )
                  }
                  className="max-w-full text-sm text-slate-600"
                />

                <button
                  type="button"
                  disabled={
                    !file ||
                    busy === "attachment"
                  }
                  onClick={() =>
                    file
                      ? void run(
                          "attachment",
                          async () => {
                            await uploadSupportAttachment(
                              ticket.id,
                              file,
                            );

                            setFile(null);
                          },
                        )
                      : undefined
                  }
                  className="mb-btn mb-btn-secondary mb-btn-sm"
                >
                  {tc("upload")}
                </button>
              </div>
            ) : ticket.status ===
              "closed" ? (
              <p className="mt-2 text-sm text-muted">
                {t("detail.attachmentsClosed")}
              </p>
            ) : null}

            {ticket.attachments.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {ticket.attachments.map(
                  (attachment) => (
                    <button
                      type="button"
                      key={attachment.id}
                      onClick={() => void run("download", () => downloadSupportAttachment(ticket.id, attachment.id, attachment.original_filename), false)}
                      className="mb-btn mb-btn-secondary mb-btn-sm text-xs font-medium text-slate-600 hover:text-foreground"
                    >
                      {attachment.original_filename
                        ? <bdi>{attachment.original_filename}</bdi>
                        : t("detail.attachmentFallback", { id: String(attachment.id) })}
                    </button>
                  ),
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">
                {t("detail.noAttachments")}
              </p>
            )}
          </div>
        ) : null}

        {capabilities.canViewAuditLogs ? (
          <div className="mt-6 border-t border-line pt-5">
            <button
              type="button"
              onClick={() =>
                void run(
                  "audit",
                  async () => {
                    const logs =
                      await getSupportAuditLogs(
                        ticket.id,
                      );

                    setAuditLogs(logs);
                  },
                  false,
                )
              }
              className="mb-btn mb-btn-secondary mb-btn-sm"
            >
              {auditLogs
                ? t("detail.refreshAuditLog")
                : t("detail.loadAuditLog")}
            </button>

            {auditLogs ? (
              <div className="mt-3 space-y-2">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-line px-4 py-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-slate-700">
                        {labels.auditAction(log.action)}
                      </span>

                      <span className="text-xs text-muted">
                        {format.dateTime(
                          log.created_at,
                        )}
                      </span>
                    </div>

                    <p dir="auto" className="mt-1 text-sm text-slate-600">
                      {log.description ||
                        t("detail.noDescription")}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

type SupportCenterProps = {
  initialTicketId?: number;
};

export function SupportCenter({
  initialTicketId,
}: SupportCenterProps) {
  const t = useTranslations("support");
  const tp = useTranslations("common.pagination");
  const format = useFormat();
  const labels = useSupportLabels();
  const user = useAuthStore(
    (state) => state.user,
  );

  const authenticated = useAuthStore(
    (state) => state.isAuthenticated,
  );

  const bootstrapped = useAuthStore(
    (state) => state.isBootstrapped,
  );

  const authLoading = useAuthStore(
    (state) => state.isLoading,
  );

  const userId =
    user?.id ?? null;

  const handledInitialTicketIdRef =
    useRef<number | undefined>(
      undefined,
    );

  const workspaceRequestRef = useRef(0);
  const detailRequestRef = useRef(0);
  const tagsRequestRef = useRef(0);
  const tagsAbortRef = useRef<AbortController | null>(null);
  const tagsPageRef = useRef(1);
  const selectedTicketIdRef = useRef<number | null>(null);
  const selectionRevisionRef = useRef(0);
  const mountedRef = useRef(true);

  const [permissions, setPermissions] =
    useState<string[]>([]);

  const [
    permissionsForUserId,
    setPermissionsForUserId,
  ] = useState<number | null>(null);

  const [filters, setFilters] =
    useState<SupportTicketFilters>({
      ordering: "-updated_at",
    });

  const [page, setPage] =
    useState(1);

  const [ticketPage, setTicketPage] =
    useState<{
      count: number;
      next: string | null;
      previous: string | null;
      results: SupportTicket[];
    }>({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });

  const [summary, setSummary] =
    useState<SupportSummary>(
      EMPTY_SUMMARY,
    );

  const [tagPage, setTagPage] = useState<{
    page: number;
    request: number;
    data: PaginatedResponse<SupportTag>;
    loading: boolean;
    error: string;
  }>({
    page: 1,
    request: 0,
    data: { count: 0, next: null, previous: null, results: [] },
    loading: false,
    error: "",
  });

  const [agents, setAgents] =
    useState<SupportAgent[]>([]);

  const [
    selectedTicket,
    setSelectedTicket,
  ] = useState<SupportTicket | null>(
    null,
  );

  const [selection, setSelection] = useState<{ id: number | null; revision: number }>({ id: null, revision: 0 });
  const selectedTicketId = selection.id;
  const [detailLoading, setDetailLoading] = useState(false);
  const ticketTrigger = useRef<HTMLButtonElement>(null);
  const ticketHeading = useRef<HTMLHeadingElement>(null);
  const focusTicket = useRef<number | null>(null);

  useEffect(() => {
    if (!selectedTicket || focusTicket.current !== selectedTicket.id) return;
    focusTicket.current = null;
    // A reply refresh must never take focus away from the editor.
    if (document.activeElement === ticketTrigger.current) ticketHeading.current?.focus();
  }, [selectedTicket]);

  const [showCreate, setShowCreate] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const permissionReady =
    !authenticated ||
    userId === null ||
    permissionsForUserId === userId;

  const capabilities = useMemo(
    () =>
      getSupportCapabilities(
        permissions,
        Boolean(
          user?.is_superuser,
        ),
      ),
    [
      permissions,
      user?.is_superuser,
    ],
  );

  useEffect(() => {
    if (
      !bootstrapped ||
      authLoading ||
      !authenticated ||
      userId === null
    ) {
      return;
    }

    let cancelled = false;

    void getMyPermissions()
      .then((data) => {
        if (cancelled) {
          return;
        }

        setPermissions(
          data.permissions,
        );

        setPermissionsForUserId(
          userId,
        );

        setError("");
      })
      .catch((caughtError) => {
        if (cancelled) {
          return;
        }

        setPermissions([]);

        setPermissionsForUserId(
          userId,
        );

        setError(
          getApiErrorMessage(
            caughtError,
          ),
        );
      });

    return () => {
      cancelled = true;
    };
  }, [
    authenticated,
    authLoading,
    bootstrapped,
    userId,
  ]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      workspaceRequestRef.current += 1;
      detailRequestRef.current += 1;
      tagsRequestRef.current += 1;
      tagsAbortRef.current?.abort();
      handledInitialTicketIdRef.current = undefined;
    };
  }, []);

  const refreshTags = useCallback(async (requestedPage = tagsPageRef.current) => {
    if (!mountedRef.current) return;
    const request = ++tagsRequestRef.current;
    tagsAbortRef.current?.abort();
    const controller = new AbortController();
    tagsAbortRef.current = controller;
    tagsPageRef.current = requestedPage;
    const session = getSessionGeneration();
    const isCurrent = () =>
      mountedRef.current &&
      request === tagsRequestRef.current &&
      isCurrentSession(session) &&
      useAuthStore.getState().isAuthenticated &&
      useAuthStore.getState().user?.id === userId;
    setTagPage((current) => ({
      ...current,
      page: requestedPage,
      request,
      loading: true,
      error: "",
      data: { ...current.data, results: [] },
    }));
    try {
      const data = await getSupportTagsPage(requestedPage, controller.signal);
      if (isCurrent()) {
        setTagPage({ page: requestedPage, request, data, loading: false, error: "" });
      }
    } catch (caughtError) {
      if (isCurrent()) {
        setTagPage((current) => ({
          ...current,
          loading: false,
          error: getApiErrorMessage(caughtError),
        }));
      }
    }
  }, [userId]);

  function handleTagsChanged(change: TagChange) {
    let nextPage = tagsPageRef.current;
    // A completed mutation refreshes the latest navigation target.
    if (change.page === nextPage) {
      if (change.created) nextPage = 1;
      else if (change.removedLast) nextPage = Math.max(1, nextPage - 1);
    }
    return refreshTags(nextPage);
  }

  useEffect(() => {
    if (
      !permissionReady || !authenticated || userId === null ||
      !bootstrapped || authLoading || !capabilities.canManageTags
    ) return;
    const generation = tagsRequestRef.current;
    void Promise.resolve().then(() => {
      if (generation === tagsRequestRef.current) return refreshTags(1);
    });
    return () => {
      tagsRequestRef.current += 1;
      tagsAbortRef.current?.abort();
    };
  }, [authenticated, authLoading, bootstrapped, capabilities.canManageTags, permissionReady, refreshTags, userId]);

  const refreshWorkspace = useCallback(async () => {
    if (!mountedRef.current) return;
    const request = ++workspaceRequestRef.current;
    const isCurrent = () => request === workspaceRequestRef.current &&
      useAuthStore.getState().isAuthenticated &&
      useAuthStore.getState().user?.id === userId;

    setLoading(true);
    setError("");

    try {
      const [tickets, summaryData] = await Promise.all([
        getSupportTickets(filters, page, 20),
        getSupportSummary(filters),
      ]);
      if (!isCurrent()) return;
      setTicketPage(tickets);
      setSummary(summaryData);
      if (capabilities.canAssign) {
        const agentData = await getSupportAgents();
        if (isCurrent()) setAgents(agentData);
      } else {
        setAgents([]);
      }
    } catch (caughtError) {
      if (isCurrent()) setError(getApiErrorMessage(caughtError));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [capabilities.canAssign, filters, page, userId]);

  // Mutation callbacks can outlive their detail panel. Always refresh the
  // current query, and never reopen a ticket after the user has moved on.
  const refreshWorkspaceRef = useRef(refreshWorkspace);
  useEffect(() => {
    refreshWorkspaceRef.current = refreshWorkspace;
  }, [refreshWorkspace]);

  const loadTicket = useCallback(async (ticketId: number, select: boolean) => {
    if (!mountedRef.current) return;
    if (select) {
      selectedTicketIdRef.current = ticketId;
      setSelection({ id: ticketId, revision: ++selectionRevisionRef.current });
      setSelectedTicket(null);
    } else if (selectedTicketIdRef.current !== ticketId) {
      return;
    }
    const request = ++detailRequestRef.current;
    const isCurrent = () => request === detailRequestRef.current &&
      selectedTicketIdRef.current === ticketId &&
      useAuthStore.getState().isAuthenticated &&
      useAuthStore.getState().user?.id === userId;

    setDetailLoading(true);
    setError("");
    try {
      const ticket = await getSupportTicket(ticketId);
      if (isCurrent()) setSelectedTicket(ticket);
    } catch (caughtError) {
      if (isCurrent()) setError(getApiErrorMessage(caughtError));
    } finally {
      if (isCurrent()) setDetailLoading(false);
    }
  }, [userId]);

  const closeTicket = useCallback(() => {
    focusTicket.current = null;
    ticketTrigger.current?.focus();
    ticketTrigger.current = null;
    detailRequestRef.current += 1;
    selectedTicketIdRef.current = null;
    setSelection({ id: null, revision: ++selectionRevisionRef.current });
    setSelectedTicket(null);
    setDetailLoading(false);
  }, []);

  useEffect(() => {
    if (!permissionReady || !authenticated || userId === null ||
        !bootstrapped || authLoading) return;
    const generation = workspaceRequestRef.current;
    // Cleanup can retire a queued query before it starts (including StrictMode).
    void Promise.resolve().then(() => {
      if (generation === workspaceRequestRef.current) return refreshWorkspace();
    });
    return () => { workspaceRequestRef.current += 1; };
  }, [authenticated, authLoading, bootstrapped, permissionReady, refreshWorkspace, userId]);

  useEffect(() => {
    if (!permissionReady || !authenticated || userId === null ||
        !bootstrapped || authLoading || initialTicketId == null ||
        handledInitialTicketIdRef.current === initialTicketId) return;
    handledInitialTicketIdRef.current = initialTicketId;
    void loadTicket(initialTicketId, true);
  }, [authenticated, authLoading, bootstrapped, initialTicketId, loadTicket, permissionReady, userId]);

  function updateFilter<Key extends keyof SupportTicketFilters>(
    key: Key,
    value: SupportTicketFilters[Key],
  ) {
    // Retire the old query immediately, before the next effect starts.
    workspaceRequestRef.current += 1;
    setPage(1);
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function changePage(nextPage: number) {
    workspaceRequestRef.current += 1;
    setPage(nextPage);
  }

  async function handleChanged(ticketId: number) {
    await Promise.all([
      refreshWorkspaceRef.current(),
      loadTicket(ticketId, false),
    ]);
  }

  async function handleCreated(ticket: SupportTicket, previousSelection: number) {
    if (!mountedRef.current) return;
    setShowCreate(false);
    if (selectionRevisionRef.current === previousSelection) {
      detailRequestRef.current += 1;
      selectedTicketIdRef.current = ticket.id;
      setSelection({ id: ticket.id, revision: ++selectionRevisionRef.current });
      setSelectedTicket(ticket);
      setDetailLoading(false);
    }
    await refreshWorkspaceRef.current();
  }

  if (
    !bootstrapped ||
    authLoading ||
    !permissionReady
  ) {
    return (
      <main className="grid gap-6" aria-busy="true">
        <p role="status" className="text-sm text-muted">
          {t("workspace.loading")}
        </p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]"><Skeleton className="h-96 rounded-2xl" /><Skeleton className="h-96 rounded-2xl" /></div>
      </main>
    );
  }

  if (
    !authenticated ||
    !user
  ) {
    return (
      <AccessDenied
        title={t("workspace.signInTitle")}
        description={t("workspace.signInDescription")}
      />
    );
  }

  return (
    <main className="min-w-0">
      <PageHeader
        eyebrow={capabilities.isSupportStaff ? t("workspace.staffEyebrow") : t("workspace.customerEyebrow")}
        title={capabilities.isSupportStaff ? t("workspace.staffTitle") : t("workspace.customerTitle")}
        description={capabilities.isSupportStaff
          ? t("workspace.staffDescription")
          : t("workspace.customerDescription")}
        actions={!capabilities.isSupportStaff ? (
          <Button variant={showCreate ? "secondary" : "primary"} aria-expanded={showCreate}
            onClick={() => setShowCreate((current) => !current)}>
            {showCreate ? null : <MessageSquarePlus size={16} aria-hidden="true" />}
            {showCreate ? t("workspace.hideForm") : t("workspace.newTicket")}
          </Button>
        ) : null} />

      {error ? (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}

      {showCreate &&
      !capabilities.isSupportStaff ? (
        <div className="mt-6">
          <CreateTicketForm
            onCreated={(ticket) =>
              void handleCreated(
                ticket,
                selection.revision,
              )
            }
            onCancel={() =>
              setShowCreate(false)
            }
          />
        </div>
      ) : null}

      <section aria-label={t("summary.label")} className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          { key: "total", label: t("summary.total"), value: summary.status.total },
          { key: "open", label: t("summary.open"), value: summary.status.open },
          { key: "pending", label: t("summary.pending"), value: summary.status.pending },
          capabilities.isSupportStaff
            ? { key: "unassigned", label: t("unassigned"), value: summary.unassigned }
            : { key: "resolved", label: t("summary.resolved"), value: summary.status.resolved },
        ].map((item) => (
          <StatCard key={item.key} label={item.label} value={format.number(item.value)} />
        ))}
      </section>

      <section aria-label={t("filters.label")} className="mt-6 mb-card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label>
            <span className="mb-eyebrow">
              {t("filters.status")}
            </span>

            <select
              aria-label={t("filters.statusLabel")}
              value={
                filters.status ?? ""
              }
              onChange={(event) =>
                updateFilter(
                  "status",
                  event.target
                    .value as
                    | SupportTicketStatus
                    | "",
                )
              }
              className="mt-1.5 mb-control mb-select"
            >
              <option value="">
                {t("filters.allStatuses")}
              </option>

              {SUPPORT_STATUSES.map(
                (value) => (
                  <option
                    key={value}
                    value={value}
                  >
                    {labels.status(value)}
                  </option>
                ),
              )}
            </select>
          </label>

          {capabilities.isSupportStaff ? (
            <>
              <label>
                <span className="mb-eyebrow">
                  {t("filters.priority")}
                </span>

                <select
                  aria-label={t("filters.priorityLabel")}
                  value={
                    filters.priority ??
                    ""
                  }
                  onChange={(event) =>
                    updateFilter(
                      "priority",
                      event.target
                        .value as
                        | SupportTicketPriority
                        | "",
                    )
                  }
                  className="mt-1.5 mb-control mb-select"
                >
                  <option value="">
                    {t("filters.allPriorities")}
                  </option>

                  {SUPPORT_PRIORITIES.map(
                    (value) => (
                      <option
                        key={value}
                        value={value}
                      >
                        {labels.priority(value)}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <label>
                <span className="mb-eyebrow">
                  {t("filters.category")}
                </span>

                <select
                  aria-label={t("filters.categoryLabel")}
                  value={
                    filters.category ??
                    ""
                  }
                  onChange={(event) =>
                    updateFilter(
                      "category",
                      event.target
                        .value as
                        | SupportTicketCategory
                        | "",
                    )
                  }
                  className="mt-1.5 mb-control mb-select"
                >
                  <option value="">
                    {t("filters.allCategories")}
                  </option>

                  {SUPPORT_CATEGORIES.map(
                    (value) => (
                      <option
                        key={value}
                        value={value}
                      >
                        {labels.category(value)}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <label>
                <span className="mb-eyebrow">
                  {t("filters.assignment")}
                </span>

                <select
                  aria-label={t("filters.assignmentLabel")}
                  value={
                    filters.assigned_to ??
                    ""
                  }
                  onChange={(event) =>
                    updateFilter(
                      "assigned_to",
                      event.target
                        .value ===
                        "me"
                        ? "me"
                        : "",
                    )
                  }
                  className="mt-1.5 mb-control mb-select"
                >
                  <option value="">
                    {t("filters.allAssignments")}
                  </option>

                  <option value="me">
                    {t("filters.assignedToMe")}
                  </option>
                </select>
              </label>
            </>
          ) : null}
        </div>
      </section>

      {capabilities.canManageTags ? (
        <nav
          aria-label={t("tagPages.label")}
          className="mt-6 mb-card p-5 text-sm text-slate-700"
        >
          <p className="font-semibold">{t("tagPages.count", { count: tagPage.data.count })}</p>
          <p className="mt-1 text-muted">
            {t("tagPages.description")}
          </p>
          {tagPage.loading ? (
            <p role="status" className="mt-2">{t("tagPages.loading")}</p>
          ) : null}
          {tagPage.error ? (
            <p role="alert" className="mt-2 text-danger">{tagPage.error}</p>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={tagPage.page <= 1}
              onClick={() => void refreshTags(tagPage.page - 1)}
              className="mb-btn mb-btn-secondary mb-btn-sm"
            >
              {t("tagPages.previous")}
            </button>
            <span>
              {tp("pageOf", {
                page: format.number(tagPage.page),
                pages: format.number(Math.max(1, Math.ceil(tagPage.data.count / 20))),
              })}
            </span>
            <button
              type="button"
              disabled={tagPage.loading || Boolean(tagPage.error) || !tagPage.data.next}
              onClick={() => void refreshTags(tagPage.page + 1)}
              className="mb-btn mb-btn-secondary mb-btn-sm"
            >
              {t("tagPages.next")}
            </button>
            {tagPage.error ? (
              <button
                type="button"
                onClick={() => void refreshTags()}
                className="mb-btn mb-btn-secondary mb-btn-sm"
              >
                {t("tagPages.retry")}
              </button>
            ) : null}
          </div>
        </nav>
      ) : null}

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.4fr)]">
        <section aria-label={t("list.label")} className="mb-card overflow-hidden xl:sticky xl:top-24">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                {t("list.title")}
              </h2>

              <p className="text-xs text-muted">
                {t("list.count", { count: ticketPage.count })}
              </p>
            </div>

            {loading ? (
              <span className="text-xs text-muted">
                {t("list.refreshing")}
              </span>
            ) : null}
          </div>

          <div className="divide-y divide-line">
            {ticketPage.results.map(
              (ticket) => (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={(event) => {
                    ticketTrigger.current = event.currentTarget;
                    focusTicket.current = ticket.id;
                    void loadTicket(ticket.id, true);
                  }}
                  aria-current={selectedTicketId === ticket.id ? "true" : undefined}
                  className={[
                    "relative w-full px-5 py-4 text-start transition-colors hover:bg-slate-50 focus-visible:z-10",
                    selectedTicketId ===
                    ticket.id
                      ? "bg-ember-50/60 before:absolute before:inset-y-0 before:start-0 before:w-[3px] before:bg-brand"
                      : "",
                  ].join(" ")}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p dir="auto" className="truncate text-sm font-medium text-foreground">
                        {
                          ticket.subject
                        }
                      </p>

                      <p className="mt-1 text-xs text-muted">
                        <Ltr className="font-mono">{ticket.ticket_number}</Ltr>
                        {" · "}
                        {labels.category(ticket.category)}
                      </p>
                    </div>

                    <span
                      className={badgeClass(
                        ticket.status,
                      )}
                    >
                      {labels.status(
                        ticket.status,
                      )}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span
                      className={badgeClass(
                        ticket.priority,
                      )}
                    >
                      {labels.priority(
                        ticket.priority,
                      )}
                    </span>

                    {capabilities.isSupportStaff ? (
                      <span className="text-xs text-muted">
                        {ticket.assigned_to_display
                          ? <bdi>{ticket.assigned_to_display}</bdi>
                          : t("unassigned")}
                      </span>
                    ) : null}

                    <span className="ms-auto text-xs text-muted">
                      {format.dateTime(
                        ticket.updated_at,
                      )}
                    </span>
                  </div>
                </button>
              ),
            )}

            {!loading &&
            !ticketPage.results
              .length ? (
              <div className="px-5 py-12 text-center">
                <Inbox size={22} className="mx-auto text-muted" aria-hidden="true" />
                <p className="mt-3 text-sm text-muted">{t("list.empty")}</p>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between border-t border-line px-5 py-3">
            <button
              type="button"
              disabled={
                !ticketPage.previous ||
                page <= 1
              }
              onClick={() =>
                changePage(Math.max(1, page - 1))
              }
              className={buttonStyles({ variant: "secondary", size: "small" })}
            >
              {tp("previous")}
            </button>

            <span className="text-xs text-muted">
              {t("list.page", { page: format.number(page) })}
            </span>

            <button
              type="button"
              disabled={
                !ticketPage.next
              }
              onClick={() =>
                changePage(page + 1)
              }
              className={buttonStyles({ variant: "secondary", size: "small" })}
            >
              {tp("next")}
            </button>
          </div>
        </section>

        {selectedTicket ? (
          <TicketDetail
            headingRef={ticketHeading}
            key={selectedTicket.id}
            ticket={selectedTicket}
            currentUserId={user.id}
            capabilities={
              capabilities
            }
            tags={tagPage.data.results}
            tagRequest={tagPage.request}
            tagsReady={!tagPage.loading && !tagPage.error}
            agents={agents}
            onChanged={handleChanged}
            onClose={closeTicket}
          />
        ) : (
          <section className="flex min-h-96 items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface/60 p-6 text-center sm:p-8">
            <div>
              <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 ring-8 ring-slate-50" aria-hidden="true"><MessagesSquare size={22} /></span>
              <p role={detailLoading ? "status" : undefined} className="font-semibold text-foreground">
                {detailLoading ? t("placeholder.loading") : t("placeholder.title")}
              </p>

              <p className="mt-1 text-sm text-muted">
                {t("placeholder.description")}
              </p>
            </div>
          </section>
        )}
      </div>

      {capabilities.canManageTags ? (
        <div className="mt-6">
          <TagManager
            tags={tagPage.data.results}
            page={tagPage.page}
            onChanged={handleTagsChanged}
          />
        </div>
      ) : null}
    </main>
  );
}
