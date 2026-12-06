"use client";

import { Link } from "@/i18n/navigation";
import { useAuthStore } from "@/features/auth/auth-store";
import { mayOpenWorkspace } from "@/features/auth/roles";
import { useId, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { AccessibleDialog } from "@/components/ui/accessible-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, dialogOverlayClass, dialogPanelClass } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/states";
import { apiClient } from "@/lib/api/client";
import { getApiErrorMessage } from "@/lib/api/errors";

export type ConsoleUser = {
  id: number; email: string; full_name: string; is_active: boolean; is_staff: boolean; is_superuser: boolean;
  is_seller: boolean; email_verified: boolean; date_joined: string; roles: { id: number; name: string }[];
  mfa_status?: string; is_deleted: boolean; deleted_at: string | null; seller_history?: boolean; can_delete: boolean; deletion_reason?: string | null;
};

export function accountType(user: ConsoleUser) {
  return user.is_superuser ? "Superuser" : user.is_staff ? "Staff" : user.is_seller ? "Seller" : "Customer";
}

export function accountStatus(user: ConsoleUser) {
  return user.is_deleted ? "Deleted" : user.is_active ? "Active" : "Suspended";
}

function AccountDetails({ user }: { user: ConsoleUser }) {
  const details = [
    ["User ID", user.id], ["Full name", user.full_name || "Unnamed"], ["Email", user.email],
    ["Account type", accountType(user)], ["Roles", user.roles.map(role => role.name).join(", ") || "None"],
    ["Status", accountStatus(user)],
  ];
  if (user.deleted_at) details.push(["Deleted at", new Date(user.deleted_at).toLocaleString()]);
  if (user.deletion_reason) details.push(["Deletion reason", user.deletion_reason]);
  return <dl className="my-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
    {details.map(([label, value]) => <div key={label} className="contents">
      <dt className="text-muted">{label}</dt><dd className="min-w-0 break-words">{value}</dd>
    </div>)}
  </dl>;
}

export function ViewAccount({ user, close }: { user: ConsoleUser; close: () => void }) {
  const heading = useId();
  const actor = useAuthStore(s => s.user);
  return <AccessibleDialog labelledBy={heading} onClose={close} dismissible closeOnBackdrop overlayClassName={dialogOverlayClass} className={dialogPanelClass}>
    <h2 id={heading} className="text-lg font-semibold">User details</h2>
    <AccountDetails user={user} />
    {user.seller_history && <p className="mb-4 text-sm">Commercial history requires a seller offboarding review. Account deletion is unavailable.{" "}
      {mayOpenWorkspace(actor, "/admin/sellers/offboarding") && <Link href="/admin/sellers/offboarding" className="underline">Open seller offboarding</Link>}</p>}
    <Button variant="secondary" onClick={close}>Close</Button>
  </AccessibleDialog>;
}

function deletionError(error: unknown) {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  switch (status) {
    case 401: return "Your verified session has expired. Sign in again.";
    case 403: return "Your account no longer has permission to delete this user.";
    case 404: return "This user could not be found. Refresh the user list.";
    case 429: return "Too many requests. Wait before trying again.";
    default:
      if (status && status >= 500) return "The server could not confirm deletion. Refresh the user list before retrying.";
      return getApiErrorMessage(error);
  }
}

export function DeleteAccount({ user, close, deleted }: { user: ConsoleUser; close: () => void; deleted: () => void }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef(false);
  const input = useId();
  const matches = email.trim().toLowerCase() === user.email.toLowerCase();
  async function submit(reason: string) {
    if (sending.current || !matches) return;
    sending.current = true;
    setBusy(true);
    setError("");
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
  return <ConfirmDialog title="Delete user account?" confirmLabel="Delete Account" tone="danger"
    description="The user will lose access immediately and their sessions will be revoked. Orders, payments and audit history are retained."
    reasonLabel="Deletion reason" reasonMinLength={5} reasonMaxLength={500} reasonHint="Record the business reason. Leave out passwords and authentication codes."
    confirmDisabled={!matches} busy={busy} onCancel={close} onConfirm={submit}>
    <AccountDetails user={user} />
    <Field label="Confirm the user’s email address" htmlFor={input} required>
      <Input id={input} type="email" autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} />
    </Field>
    {error && <Notice tone="danger" title="Deletion could not be confirmed">{error}</Notice>}
  </ConfirmDialog>;
}
