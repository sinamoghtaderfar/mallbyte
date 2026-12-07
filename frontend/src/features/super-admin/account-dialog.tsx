"use client";

import { Link } from "@/i18n/navigation";
import { useAuthStore } from "@/features/auth/auth-store";
import { mayOpenWorkspace } from "@/features/auth/roles";
import { useRoleLabels } from "@/features/rbac/labels";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type ReactNode } from "react";
import { isAxiosError } from "axios";
import { AccessibleDialog } from "@/components/ui/accessible-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, dialogOverlayClass, dialogPanelClass } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/input";
import { Ltr } from "@/components/ui/ltr";
import { Notice } from "@/components/ui/states";
import { useFormat } from "@/i18n/use-format";
import { apiClient } from "@/lib/api/client";
import { getApiErrorMessage } from "@/lib/api/errors";

export type ConsoleUser = {
  id: number; email: string; full_name: string; is_active: boolean; is_staff: boolean; is_superuser: boolean;
  is_seller: boolean; email_verified: boolean; date_joined: string; roles: { id: number; name: string }[];
  mfa_status?: string; is_deleted: boolean; deleted_at: string | null; seller_history?: boolean; can_delete: boolean; deletion_reason?: string | null;
};

/** Canonical account type; translate with `superAdmin.account.types.*`. */
export function accountType(user: ConsoleUser) {
  return user.is_superuser ? "superuser" : user.is_staff ? "staff" : user.is_seller ? "seller" : "customer";
}

/** Canonical account status; translate with the shared `common.status.*` labels. */
export function accountStatus(user: ConsoleUser) {
  return user.is_deleted ? "deleted" : user.is_active ? "active" : "suspended";
}

function AccountDetails({ user }: { user: ConsoleUser }) {
  const t = useTranslations("superAdmin.account");
  const tc = useTranslations("common");
  const format = useFormat();
  const roleLabels = useRoleLabels();
  const roles = format.list(user.roles.map((role) => roleLabels.label(role.name) ?? role.name));
  const details: [string, ReactNode][] = [
    [t("details.userId"), <Ltr key="id">{String(user.id)}</Ltr>],
    [t("details.fullName"), user.full_name ? <span dir="auto">{user.full_name}</span> : t("unnamed")],
    [t("details.email"), <Ltr key="email">{user.email}</Ltr>],
    [t("details.type"), t(`types.${accountType(user)}`)],
    [t("details.roles"), roles || tc("states.none")],
    [t("details.status"), tc(`status.${accountStatus(user)}`)],
  ];
  if (user.deleted_at) details.push([t("details.deletedAt"), format.dateTime(user.deleted_at)]);
  if (user.deletion_reason) details.push([t("details.deletionReason"), <span key="reason" dir="auto">{user.deletion_reason}</span>]);
  return <dl className="my-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
    {details.map(([label, value]) => <div key={label} className="contents">
      <dt className="text-muted">{label}</dt><dd className="min-w-0 break-words">{value}</dd>
    </div>)}
  </dl>;
}

export function ViewAccount({ user, close }: { user: ConsoleUser; close: () => void }) {
  const t = useTranslations("superAdmin.account");
  const tc = useTranslations("common");
  const heading = useId();
  const actor = useAuthStore(s => s.user);
  return <AccessibleDialog labelledBy={heading} onClose={close} dismissible closeOnBackdrop overlayClassName={dialogOverlayClass} className={dialogPanelClass}>
    <h2 id={heading} className="text-lg font-semibold">{t("viewTitle")}</h2>
    <AccountDetails user={user} />
    {user.seller_history && <p className="mb-4 text-sm">{t("sellerHistory")}{" "}
      {mayOpenWorkspace(actor, "/admin/sellers/offboarding") && <Link href="/admin/sellers/offboarding" className="underline">{t("openOffboarding")}</Link>}</p>}
    <Button variant="secondary" onClick={close}>{tc("actions.close")}</Button>
  </AccessibleDialog>;
}

type DeletionError = { key: "expired" | "forbidden" | "notFound" | "rateLimited" | "server" } | { message: string };

function deletionError(error: unknown): DeletionError {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  switch (status) {
    case 401: return { key: "expired" };
    case 403: return { key: "forbidden" };
    case 404: return { key: "notFound" };
    case 429: return { key: "rateLimited" };
    default:
      if (status && status >= 500) return { key: "server" };
      return { message: getApiErrorMessage(error) };
  }
}

export function DeleteAccount({ user, close, deleted }: { user: ConsoleUser; close: () => void; deleted: () => void }) {
  const t = useTranslations("superAdmin.account");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DeletionError | null>(null);
  const sending = useRef(false);
  const input = useId();
  const matches = email.trim().toLowerCase() === user.email.toLowerCase();
  async function submit(reason: string) {
    if (sending.current || !matches) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      await apiClient.delete(`/api/auth/admin/users/${user.id}/delete/`, { data: { confirm_email: email.trim(), reason } });
      deleted();
    } catch (cause) {
      setError(deletionError(cause));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return <ConfirmDialog title={t("deleteTitle")} confirmLabel={t("deleteConfirm")} tone="danger"
    description={t("deleteDescription")}
    reasonLabel={t("deletionReason")} reasonMinLength={5} reasonMaxLength={500} reasonHint={t("deletionHint")}
    confirmDisabled={!matches} busy={busy} onCancel={close} onConfirm={submit}>
    <AccountDetails user={user} />
    <Field label={t("confirmEmail")} htmlFor={input} required>
      <Input id={input} type="email" autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} data-ltr />
    </Field>
    {error && <Notice tone="danger" title={t("deleteFailed")}>{"key" in error ? t(`errors.${error.key}`) : error.message}</Notice>}
  </ConfirmDialog>;
}
