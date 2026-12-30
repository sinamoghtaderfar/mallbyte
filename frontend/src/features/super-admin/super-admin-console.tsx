"use client";

import { getApiErrorMessage } from "@/lib/api/errors";
import { Link } from "@/i18n/navigation";
import { useTranslations, type Messages } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertTriangle, ArrowRight, BarChart3, BookOpen, Boxes, ClipboardList, CreditCard, HeartHandshake, History,
  KeyRound, LayoutDashboard, LoaderCircle, Lock, Package, RefreshCcw, Search, Settings, Shield, ShieldCheck,
  Store, UserCog, Users, X,
} from "lucide-react";

import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TableFrame } from "@/components/ui/data-display";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Ltr } from "@/components/ui/ltr";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SegmentedNav, type SegmentItem } from "@/components/ui/segmented-nav";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { useAuthStore } from "@/features/auth/auth-store";
import { AccessDenied } from "@/features/auth/components/access-denied";
import { useRoleLabels } from "@/features/rbac/labels";
import { useFormat } from "@/i18n/use-format";
import { apiClient } from "@/lib/api/client";

import { accountStatus, accountType, DeleteAccount, ViewAccount, type ConsoleUser as User } from "./account-dialog";
import { AuditLogCollection } from "./audit-log-collection";
import { ProductModerationCollection } from "./product-moderation-collection";

type Paginated<T> = { count: number; results: T[]; next: string | null; previous: string | null };
type Overview = {
  users: number; active_users: number; sellers: number; pending_sellers: number; products: number;
  pending_products: number; orders: number; open_tickets: number; roles: number; recent_admin_actions: number;
};
type Permission = { id: number; name: string; codename: string; module: string };
type Role = {
  id: number; name: string; description: string; level: number; is_system_role: boolean;
  permissions: string[]; permissions_count: number;
};
type Tab = "overview" | "users" | "roles" | "products" | "audit" | "settings";
type PendingAction =
  | { kind: "assign"; userId: number; role: Role }
  | { kind: "view" | "delete"; user: User }
  | { kind: "approve"; user: User }
  | { kind: "status"; user: User }
  | { kind: "remove-role"; user: User; role: { id: number; name: string } };

const base = "/api/rbac";
const USERS_PAGE_SIZE = 20;

const sections: { id: Tab; icon: SegmentItem<Tab>["icon"] }[] = [
  { id: "overview", icon: LayoutDashboard },
  { id: "users", icon: Users },
  { id: "roles", icon: Shield },
  { id: "products", icon: Package },
  { id: "audit", icon: History },
  { id: "settings", icon: Settings },
];

type WorkspaceKey = keyof Messages["superAdmin"]["workspaces"];
const integrations: { href: string; key: WorkspaceKey; Icon: typeof Boxes }[] = [
  { href: "/admin/categories", key: "categories", Icon: Boxes },
  { href: "/admin/sellers", key: "sellers", Icon: Store },
  { href: "/support", key: "support", Icon: HeartHandshake },
  { href: "/admin/orders", key: "orders", Icon: ClipboardList },
  { href: "/admin/returns", key: "returns", Icon: RefreshCcw },
  { href: "/admin/shipments", key: "shipments", Icon: Boxes },
  { href: "/admin/financial", key: "financial", Icon: CreditCard },
  { href: "/admin/analytics", key: "analytics", Icon: BarChart3 },
  { href: "/admin/content", key: "content", Icon: BookOpen },
  { href: "/admin/observability", key: "observability", Icon: AlertTriangle },
  { href: "/admin/inventory", key: "inventory", Icon: Boxes },
];

// The API reports MFA state as fixed English phrases; they are matched here only to pick a label.
const MFA_STATUS = new Map<string, keyof Messages["superAdmin"]["mfa"]>([
  ["Authenticator enrolled · Privileged session active", "privilegedSession"],
  ["Authenticator enrolled", "enrolled"],
  ["Enrollment pending", "enrollmentPending"],
  ["Enrollment required", "enrollmentRequired"],
  ["Standard account", "standard"],
]);
const USER_STATUSES = ["all", "active", "suspended", "deleted"] as const;

function unwrap<T>(data: T[] | Paginated<T>): T[] { return Array.isArray(data) ? data : data.results; }
function initials(user: User) {
  const source = user.full_name?.trim() || user.email;
  return source.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
}

export function SuperAdminConsole({ usersOnly = false }: { usersOnly?: boolean } = {}) {
  const actor = useAuthStore(state => state.user);
  // Never carry a previous operator's rows, dialogs or audit data into a new session.
  return <Console key={`${actor?.id}:${Boolean(actor?.is_superuser)}:${usersOnly}`} usersOnly={usersOnly} />;
}

function Console({ usersOnly }: { usersOnly: boolean }) {
  const t = useTranslations("superAdmin");
  const roleLabels = useRoleLabels();
  const user = useAuthStore((s) => s.user), authenticated = useAuthStore((s) => s.isAuthenticated);
  const bootstrapped = useAuthStore((s) => s.isBootstrapped), loading = useAuthStore((s) => s.isLoading);
  const [tab, setTab] = useState<Tab>(usersOnly ? "users" : "overview");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [userCount, setUserCount] = useState(0);
  const [userPage, setUserPage] = useState(1);
  const [userSearch, setUserSearch] = useState("");
  const [userStatus, setUserStatus] = useState("all");
  const [userQuery, setUserQuery] = useState("");
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [rolesLoaded, setRolesLoaded] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [version, setVersion] = useState(0);
  const [roleName, setRoleName] = useState(""), [roleDescription, setRoleDescription] = useState("");
  const [assignedUser, setAssignedUser] = useState(""), [assignedRole, setAssignedRole] = useState("");
  const [roleEdit, setRoleEdit] = useState(""), [permissionEdit, setPermissionEdit] = useState("");
  const [permissionEnabled, setPermissionEnabled] = useState(true);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const allowed = Boolean(authenticated && (user?.is_superuser || (usersOnly && user?.capabilities?.includes("delete_user"))));
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!bootstrapped || !allowed) return;
    let active = true;
    const calls: Record<Tab, () => Promise<void>> = {
      overview: async () => {
        const r = await apiClient.get<Overview>(`${base}/console/overview/`);
        if (active) setOverview(r.data);
      },
      users: async () => {
        const r = await apiClient.get<Paginated<User>>(`${base}/console/users/`, { params: { page: userPage, search: userQuery, status: userStatus } });
        if (active) { setUsers(unwrap(r.data)); setUserCount(r.data.count); setUsersLoaded(true); }
      },
      roles: async () => {
        const r = await apiClient.get<{ roles: Role[]; permissions: Permission[] }>(`${base}/console/role-catalog/`);
        if (active) { setRoles(r.data.roles); setPermissions(r.data.permissions); setRolesLoaded(true); }
      },
      products: async () => {},
      audit: async () => {},
      settings: async () => {},
    };
    void calls[tab]().catch((e) => { if (active) setError(getApiErrorMessage(e)); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [bootstrapped, allowed, tab, version, userPage, userQuery, userStatus, user?.id]);

  async function run(fn: () => Promise<unknown>, success: string) {
    setBusy(true); setError(""); setNotice("");
    try { await fn(); setNotice(success); refresh(); return true; }
    catch (e) { setError(getApiErrorMessage(e)); return false; }
    finally { setBusy(false); }
  }

  function selectTab(next: Tab) { setTab(next); setError(""); setNotice(""); }

  if (!bootstrapped || loading) {
    return <main className="grid gap-6" aria-busy="true">
      <p role="status" className="sr-only">{t("console.checkingAccess")}</p>
      <Skeleton className="h-24 max-w-xl" />
      <Skeleton className="h-11 max-w-2xl" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>
    </main>;
  }
  if (!allowed) return <AccessDenied title={t("console.deniedTitle")} description={t("console.deniedDescription")} />;

  return <main className="grid gap-6 sm:gap-7">
    <PageHeader eyebrow={t("console.eyebrow")} title={usersOnly ? t("console.usersTitle") : t("console.title")}
      description={usersOnly ? t("console.usersDescription") : t("console.description")}
      actions={<span className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs">
        <ShieldCheck size={15} className="shrink-0 text-success" aria-hidden="true" />
        <span className="truncate">{t.rich("console.signedInAs", { email: user?.email ?? "", ltr: (chunks) => <Ltr>{chunks}</Ltr> })}</span>
      </span>} />

    {(!usersOnly || user?.is_superuser) && <SegmentedNav label={t("sections.label")} items={sections.map(({ id, icon }) => ({ id, icon, label: t(`sections.${id}`) }))} value={tab} onChange={selectTab} />}

    <div className="grid gap-3 empty:hidden">
      {error && <Notice tone="danger" title={t("console.errorTitle")} action={<Button size="small" variant="secondary" onClick={refresh}>{t("console.retry")}</Button>}>{error}</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}
      {busy && <p role="status" className="flex items-center gap-2 text-sm text-muted"><LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> {t("console.saving")}</p>}
    </div>

    {tab === "overview" && <OverviewPanel overview={overview} failed={Boolean(error)} onReview={() => selectTab("products")} />}

    {tab === "users" && <UsersPanel
      users={users} loaded={usersLoaded} count={userCount} page={userPage} busy={busy} currentUserId={user?.id}
      status={userStatus} onStatus={(value) => { setUserStatus(value); setUserPage(1); }}
      manageRoles={Boolean(user?.is_superuser)} onView={target => setPending({kind: "view", user: target})}
      onDelete={target => setPending({kind: "delete", user: target})}
      search={userSearch} onSearchChange={setUserSearch}
      onSearch={(event) => {
        event.preventDefault();
        setUserPage(1);
        setUserQuery(userSearch);
        refresh();
      }}
      onPage={(next) => setUserPage(next)}
      onAssign={(target) => { setAssignedUser(String(target.id)); selectTab("roles"); }}
      onApprove={(target) => setPending({ kind: "approve", user: target })}
      onManage={(target) => setPending({ kind: "status", user: target })}
      onRemoveRole={(target, role) => setPending({ kind: "remove-role", user: target, role })} />}

    {tab === "roles" && <section aria-labelledby="roles-heading" className="grid gap-5">
      <h2 id="roles-heading" className="sr-only">{t("sections.roles")}</h2>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title={t("roles.createTitle")} description={t("roles.createDescription")} />
          <form className="mt-5 grid gap-4" onSubmit={(e) => {
            e.preventDefault();
            void run(() => apiClient.post(`${base}/roles/`, { name: roleName, description: roleDescription, level: 10 }), t("roles.created"));
            setRoleName(""); setRoleDescription("");
          }}>
            <Field label={t("roles.code")} htmlFor="sa-role-name" required hint={t("roles.codeHint")} hintId="sa-role-name-hint">
              <Input id="sa-role-name" required placeholder={t("roles.codePlaceholder")} aria-describedby="sa-role-name-hint" value={roleName} onChange={(e) => setRoleName(e.target.value)} data-ltr />
            </Field>
            <Field label={t("roles.description")} htmlFor="sa-role-desc">
              <Textarea id="sa-role-desc" rows={3} placeholder={t("roles.descriptionPlaceholder")} value={roleDescription} onChange={(e) => setRoleDescription(e.target.value)} />
            </Field>
            <div><Button type="submit" disabled={busy}>{t("roles.create")}</Button></div>
          </form>
        </Card>
        <Card>
          <CardHeader title={t("roles.assignTitle")} description={t("roles.assignDescription")} />
          <form className="mt-5 grid gap-4" onSubmit={(e) => {
            e.preventDefault();
            const role = roles.find(r => r.id === Number(assignedRole));
            if (role) setPending({ kind: "assign", userId: Number(assignedUser), role });
          }}>
            <Field label={t("roles.userId")} htmlFor="sa-assign-user" required>
              <Input id="sa-assign-user" required min={1} type="number" inputMode="numeric" placeholder={t("roles.userId")} value={assignedUser} onChange={(e) => setAssignedUser(e.target.value)} />
            </Field>
            <Field label={t("roles.role")} htmlFor="sa-assign-role" required>
              <Select id="sa-assign-role" required value={assignedRole} onChange={(e) => setAssignedRole(e.target.value)}>
                <option value="">{t("roles.selectRole")}</option>
                {roles.map((r) => <option key={r.id} value={r.id}>{roleLabels.option(r.name)}</option>)}
              </Select>
            </Field>
            <div><Button type="submit" disabled={busy}>{t("roles.assign")}</Button></div>
          </form>
        </Card>
      </div>
      <Card>
        <CardHeader title={t("roles.editTitle")} description={t("roles.editDescription")} />
        <form className="mt-5 grid gap-4" onSubmit={(e) => {
          e.preventDefault();
          void run(() => apiClient.post(`${base}/console/roles/${roleEdit}/permissions/`, { permission_id: Number(permissionEdit), enabled: permissionEnabled }), t("roles.permissionUpdated"));
        }}>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label={t("roles.role")} htmlFor="sa-edit-role" required>
              <Select id="sa-edit-role" required value={roleEdit} onChange={(e) => setRoleEdit(e.target.value)}>
                <option value="">{t("roles.chooseRole")}</option>
                {roles.filter((r) => !r.is_system_role).map((r) => <option key={r.id} value={r.id}>{roleLabels.option(r.name)}</option>)}
              </Select>
            </Field>
            <Field label={t("roles.permission")} htmlFor="sa-edit-permission" required>
              <Select id="sa-edit-permission" required value={permissionEdit} onChange={(e) => setPermissionEdit(e.target.value)}>
                <option value="">{t("roles.choosePermission")}</option>
                {permissions.map((p) => <option key={p.id} value={p.id}>{p.module} / {p.codename}</option>)}
              </Select>
            </Field>
            <Field label={t("roles.change")} htmlFor="sa-edit-mode">
              <Select id="sa-edit-mode" value={permissionEnabled ? "add" : "remove"} onChange={(e) => setPermissionEnabled(e.target.value === "add")}>
                <option value="add">{t("roles.grant")}</option>
                <option value="remove">{t("roles.revoke")}</option>
              </Select>
            </Field>
          </div>
          <div><Button type="submit" disabled={busy}>{t("roles.update")}</Button></div>
        </form>
      </Card>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">{t("roles.catalog")}</h2>
          <p className="mt-1 text-sm text-muted">{rolesLoaded ? t("roles.catalogSummary", { roles: roles.length, permissions: permissions.length }) : t("roles.loading")}</p>
        </div>
      </div>
      {!rolesLoaded && !error
        ? <div className="grid gap-4 md:grid-cols-2" aria-hidden="true">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-36" />)}</div>
        : roles.length === 0
          ? <EmptyState icon={<KeyRound size={24} />} title={t("roles.emptyTitle")} description={t("roles.emptyDescription")} />
          : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{roles.map((r) => <RoleCard key={r.id} role={r} />)}</div>}
    </section>}

    {tab === "products" && <ProductModerationCollection key={user?.id} />}
    {tab === "audit" && <AuditLogCollection key={user?.id} />}

    {tab === "settings" && <section aria-labelledby="ops-heading" className="grid gap-5">
      <h2 id="ops-heading" className="sr-only">{t("operations.title")}</h2>
      <Notice tone="info" title={t("operations.title")}>
        {t("operations.body")}
      </Notice>
      <WorkspaceLinks />
    </section>}

    {pending?.kind === "assign" && <ConfirmDialog title={t.rich("roles.assignConfirmTitle", { role: pending.role.name, userId: String(pending.userId), ltr: (chunks) => <Ltr>{chunks}</Ltr> })}
      description={t("roles.assignConfirmDescription")}
      confirmLabel={t("roles.assignConfirm")} busy={busy} onCancel={() => setPending(null)}
      onConfirm={() => { void run(() => apiClient.post(`${base}/assign-role/`, { user_id: pending.userId, role_id: pending.role.id }), t("roles.assigned"))
        .then(ok => { if (ok) setAssignedUser(""); setPending(null); }); }} />}
    {pending?.kind === "approve" && <ConfirmDialog title={t.rich("enrollment.title", { email: pending.user.email, ltr: (chunks) => <Ltr>{chunks}</Ltr> })}
      description={t("enrollment.description")}
      reasonLabel={t("enrollment.reference")} reasonMinLength={36}
      confirmLabel={t("enrollment.confirm")} busy={busy} onCancel={() => setPending(null)}
      onConfirm={(reference) => { void run(() => apiClient.post(`${base}/console/users/${pending.user.id}/approve-enrollment/`, { reference: reference.trim(), identity_verified: true }), t("enrollment.approved"))
        .then(() => setPending(null)); }} />}
    {pending?.kind === "view" && <ViewAccount user={pending.user} close={() => setPending(null)} />}
    {pending?.kind === "delete" && <DeleteAccount user={pending.user} close={() => setPending(null)} deleted={() => {
      setPending(null); setOverview(null); setUserPage(1); setNotice(t("account.deleted")); refresh();
    }} />}
    {pending?.kind === "status" && <ConfirmDialog
      title={t.rich("status.title", { action: pending.user.is_active ? "suspend" : "activate", email: pending.user.email, ltr: (chunks) => <Ltr>{chunks}</Ltr> })}
      description={t("status.description")}
      reasonLabel={t("status.reason")} reasonMinLength={5}
      confirmLabel={pending.user.is_active ? t("status.suspend") : t("status.activate")}
      tone={pending.user.is_active ? "danger" : "primary"} busy={busy}
      onCancel={() => setPending(null)}
      onConfirm={(reason) => {
        const target = pending.user;
        void run(() => apiClient.post(`${base}/console/users/${target.id}/set-status/`, { is_active: !target.is_active, reason }), t("status.updated"))
          .then(() => setPending(null));
      }} />}
    {pending?.kind === "remove-role" && <ConfirmDialog
      title={t.rich("roles.removeTitle", { role: pending.role.name, ltr: (chunks) => <Ltr>{chunks}</Ltr> })}
      description={t.rich("roles.removeDescription", { email: pending.user.email, strong: (chunks) => <strong className="font-medium text-foreground"><Ltr>{chunks}</Ltr></strong> })}
      confirmLabel={t("roles.remove")} tone="danger" busy={busy}
      onCancel={() => setPending(null)}
      onConfirm={() => {
        const { user: target, role } = pending;
        void run(() => apiClient.delete(`${base}/remove-role/${target.id}/${role.id}/`), t("roles.removed")).then(() => setPending(null));
      }} />}
  </main>;
}

function OverviewPanel({ overview, failed, onReview }: { overview: Overview | null; failed: boolean; onReview: () => void }) {
  const t = useTranslations("superAdmin");
  const format = useFormat();
  if (!overview) {
    if (failed) return <EmptyState icon={<LayoutDashboard size={24} />} title={t("overview.emptyTitle")} description={t("overview.emptyDescription")} />;
    return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
      <p role="status" className="sr-only">{t("overview.loading")}</p>
      {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-28" />)}
    </div>;
  }
  type OverviewMessages = Messages["superAdmin"]["overview"];
  type Item = { key: keyof OverviewMessages["items"]; value: number; hint?: string; href?: string; open?: keyof OverviewMessages["openWorkspace"] };
  const groups: { key: keyof OverviewMessages["groups"]; items: Item[] }[] = [
    { key: "people", items: [
      { key: "users", value: overview.users, hint: t("overview.activeHint", { count: format.number(overview.active_users) }) },
      { key: "activeUsers", value: overview.active_users },
      { key: "sellers", value: overview.sellers, href: "/admin/sellers", open: "sellers" },
      { key: "pendingSellers", value: overview.pending_sellers, href: "/admin/sellers", open: "pendingSellers" },
    ] },
    { key: "commerce", items: [
      { key: "products", value: overview.products },
      { key: "pendingProducts", value: overview.pending_products },
      { key: "orders", value: overview.orders, href: "/admin/orders", open: "orders" },
      { key: "openTickets", value: overview.open_tickets, href: "/support", open: "openTickets" },
    ] },
    { key: "access", items: [
      { key: "roles", value: overview.roles },
      { key: "adminActions", value: overview.recent_admin_actions, hint: t("overview.adminActionsHint") },
    ] },
  ];
  const attention = [
    overview.pending_sellers > 0 && { key: "sellers", text: t("overview.pendingSellers", { count: overview.pending_sellers }), action: <Link href="/admin/sellers" className="font-medium text-brand underline-offset-4 hover:underline">{t("overview.reviewSellers")}</Link> },
    overview.pending_products > 0 && { key: "products", text: t("overview.pendingProducts", { count: overview.pending_products }), action: <button type="button" onClick={onReview} className="font-medium text-brand underline-offset-4 hover:underline">{t("overview.openProductReview")}</button> },
    overview.open_tickets > 0 && { key: "tickets", text: t("overview.openTickets", { count: overview.open_tickets }), action: <Link href="/support" className="font-medium text-brand underline-offset-4 hover:underline">{t("overview.openSupport")}</Link> },
  ].filter(Boolean) as { key: string; text: string; action: ReactNode }[];

  return <div className="grid gap-7">
    {attention.length > 0 && <Card className="border-ember-200 bg-ember-50/60">
      <CardHeader eyebrow={t("overview.attentionEyebrow")} title={t("overview.attentionTitle")} />
      <ul className="mt-4 grid gap-2.5">
        {attention.map((item) => <li key={item.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-ember-100 bg-surface px-4 py-3 text-sm">
          <span className="flex items-center gap-2 text-foreground"><AlertTriangle size={16} className="shrink-0 text-brand" aria-hidden="true" />{item.text}</span>
          {item.action}
        </li>)}
      </ul>
    </Card>}
    {groups.map((group) => <section key={group.key} aria-label={t(`overview.groups.${group.key}`)} className="grid gap-3">
      <h2 className="mb-eyebrow">{t(`overview.groups.${group.key}`)}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {group.items.map((item) => <div key={item.key} className="relative">
          <StatCard label={t(`overview.items.${item.key}`)} value={format.number(item.value)} hint={item.hint} />
          {item.href && item.open && <Link href={item.href} className="absolute end-4 bottom-4 inline-flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-foreground" aria-label={t(`overview.openWorkspace.${item.open}`)}>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>}
        </div>)}
      </div>
    </section>)}
    <section aria-labelledby="workspaces-heading" className="grid gap-3">
      <h2 id="workspaces-heading" className="text-base font-semibold tracking-tight text-foreground">{t("overview.existingWorkspaces")}</h2>
      <WorkspaceLinks />
    </section>
  </div>;
}

function WorkspaceLinks() {
  const t = useTranslations("superAdmin.workspaces");
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {integrations.map(({ href, key, Icon }) => <Link key={href + key} href={href}
      className="group flex items-start gap-3.5 rounded-2xl border border-line bg-surface p-4 shadow-xs transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-md sm:p-5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 group-hover:bg-ember-50 group-hover:text-brand" aria-hidden="true"><Icon size={19} /></span>
      <span className="min-w-0 flex-1">
        <strong className="block text-sm font-semibold text-foreground">{t(`${key}.title`)}</strong>
        <span className="mt-0.5 block text-sm leading-6 text-muted">{t(`${key}.description`)}</span>
      </span>
      <ArrowRight size={16} className="mt-1 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 group-hover:text-foreground" aria-hidden="true" />
    </Link>)}
  </div>;
}

function UsersPanel({ status, onStatus, manageRoles, onView, onDelete, users, loaded, count, page, busy, currentUserId, search, onSearchChange, onSearch, onPage, onAssign, onApprove, onManage, onRemoveRole }: {
  status: string; onStatus: (value: string) => void; manageRoles: boolean;
  onView: (user: User) => void; onDelete: (user: User) => void;
  users: User[]; loaded: boolean; count: number; page: number; busy: boolean; currentUserId?: number;
  search: string; onSearchChange: (value: string) => void; onSearch: (event: FormEvent<HTMLFormElement>) => void;
  onAssign: (user: User) => void; onApprove: (user: User) => void; onPage: (page: number) => void; onManage: (user: User) => void; onRemoveRole: (user: User, role: { id: number; name: string }) => void;
}) {
  const t = useTranslations("superAdmin");
  const tc = useTranslations("common");
  const format = useFormat();
  const roleLabels = useRoleLabels();
  const mfaLabel = (value: string) => {
    const key = MFA_STATUS.get(value);
    return key ? t(`mfa.${key}`) : value;
  };
  return <section aria-labelledby="users-heading" className="grid gap-4">
    <h2 id="users-heading" className="sr-only">{t("sections.users")}</h2>
    <Card className="p-4 sm:p-4">
      <form role="search" onSubmit={onSearch} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="sa-user-search" className="sr-only">{t("users.searchLabel")}</label>
        <div className="relative min-w-0 flex-1">
          <Search size={17} className="pointer-events-none absolute top-1/2 start-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input id="sa-user-search" type="search" className="ps-10" placeholder={t("users.searchPlaceholder")} value={search} onChange={(e) => onSearchChange(e.target.value)} />
        </div>
        <Select aria-label={t("users.statusFilter")} value={status} onChange={e => onStatus(e.target.value)} className="sm:w-auto">
          {USER_STATUSES.map(option => <option key={option} value={option}>{t(`users.statuses.${option}`)}</option>)}
        </Select>
        <Button type="submit">{tc("actions.search")}</Button>
      </form>
    </Card>
    {!loaded
      ? <div className="grid gap-2" aria-busy="true"><p role="status" className="sr-only">{t("users.loading")}</p>{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16" />)}</div>
      : users.length === 0
        ? <EmptyState icon={<Users size={24} />} title={t("users.emptyTitle")} description={t("users.emptyDescription")} />
        : <TableFrame label={t("sections.users")}>
          <table className="mb-table min-w-[48rem]">
            <thead><tr><th scope="col">{t("users.columns.user")}</th><th scope="col">{t("users.columns.typeRoles")}</th><th scope="col">{t("users.columns.status")}</th><th scope="col">{t("users.columns.joined")}</th><th scope="col" className="text-end">{t("users.columns.action")}</th></tr></thead>
            <tbody>{users.map((item) => {
              const locked = item.is_staff || item.is_superuser || item.id === currentUserId;
              return <tr key={item.id}>
                <td>
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700" aria-hidden="true">{initials(item)}</span>
                    <div className="min-w-0">
                      <div className="font-medium text-foreground">{item.full_name ? <span dir="auto">{item.full_name}</span> : t("account.unnamed")} <span className="font-mono text-xs font-normal text-slate-500"><Ltr>#{item.id}</Ltr></span></div>
                      <div className="truncate text-muted"><Ltr>{item.email}</Ltr></div>
                    </div>
                  </div>
                </td>
                <td>
                  <Badge tone={item.is_superuser ? "ink" : item.is_staff ? "info" : item.is_seller ? "brand" : "neutral"}>{t(`account.types.${accountType(item)}`)}</Badge>
                  {item.roles.length > 0 && <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t("users.rolesFor", { email: item.email })}>
                    {item.roles.map((r) => <li key={r.id}>
                      {!manageRoles || item.is_deleted ? <Badge>{roleLabels.label(r.name) ?? r.name}</Badge> : <button type="button" title={t("users.removeRoleTitle")} disabled={busy || item.is_superuser}
                        aria-label={t("users.removeRoleLabel", { role: roleLabels.label(r.name) ?? r.name, email: item.email })}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2 text-xs text-slate-700 hover:border-danger-line hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                        onClick={() => onRemoveRole(item, r)}>{roleLabels.label(r.name) ?? r.name}<X size={12} aria-hidden="true" /></button>}
                    </li>)}
                  </ul>}
                </td>
                <td>
                  <div className="flex flex-col items-start gap-1">
                    <StatusBadge status={accountStatus(item)} />
                    {item.deleted_at && <time className="text-xs text-muted" dateTime={item.deleted_at}>{format.dateTime(item.deleted_at)}</time>}
                    <span className="text-xs text-muted">{item.email_verified ? t("users.emailVerified") : t("users.emailUnverified")}</span>
                    <span className="text-xs text-muted">{item.mfa_status ? mfaLabel(item.mfa_status) : null}</span>
                    {manageRoles && item.mfa_status === "Enrollment pending" && item.email_verified && item.id !== currentUserId && item.is_active &&
                      <Button size="small" variant="secondary" onClick={() => onApprove(item)}>{t("users.approveEnrollment")}</Button>}
                  </div>
                </td>
                <td className="whitespace-nowrap text-muted" data-numeric>{format.date(item.date_joined || null)}</td>
                <td className="text-end">
                  <Button size="small" variant="secondary" onClick={() => onView(item)} aria-label={t("users.viewLabel", { email: item.email })}>{t("users.view")}</Button>
                  {item.can_delete && !item.is_deleted && item.id !== currentUserId && <Button size="small" variant="danger" onClick={() => onDelete(item)} aria-label={t("users.deleteLabel", { email: item.email })}>{t("users.delete")}</Button>}
                  {manageRoles && !item.is_deleted && item.is_active && item.email_verified && !item.is_superuser && <Button size="small" variant="secondary"
                    onClick={() => onAssign(item)} aria-label={t("users.assignRoleLabel", { email: item.email })}>{t("users.assignRole")}</Button>}
                  {manageRoles && !item.is_deleted && (locked
                    ? <span className="inline-flex items-center gap-1 text-xs text-muted" title={t("users.protectedTitle")}><Lock size={13} aria-hidden="true" />{t("users.protected")}</span>
                    : <Button size="small" variant="secondary" onClick={() => onManage(item)} aria-label={t("users.statusActionLabel", { action: item.is_active ? "suspend" : "activate", email: item.email })}><UserCog size={15} aria-hidden="true" />{t("users.statusAction", { action: item.is_active ? "suspend" : "activate" })}</Button>)}
                </td>
              </tr>;
            })}</tbody>
          </table>
        </TableFrame>}
    <Pagination label={t("users.pagination")} summary={t("users.summary", { count, page: format.number(page) })}
      canPrevious={page > 1} canNext={page * USERS_PAGE_SIZE < count} disabled={busy}
      onPrevious={() => onPage(page - 1)} onNext={() => onPage(page + 1)} />
  </section>;
}

function RoleCard({ role }: { role: Role }) {
  const t = useTranslations("superAdmin.roles");
  const format = useFormat();
  const roleLabels = useRoleLabels();
  const label = roleLabels.label(role.name);
  const visible = role.permissions.slice(0, 8);
  const rest = role.permissions.slice(8);
  return <article className="mb-card flex min-w-0 flex-col p-5">
    <div className="flex items-start justify-between gap-3">
      {label
        ? <div className="min-w-0"><h3 className="text-sm font-semibold text-foreground">{label}</h3><p className="mt-0.5 font-mono text-xs text-muted [overflow-wrap:anywhere]"><Ltr>{role.name}</Ltr></p></div>
        : <h3 className="min-w-0 font-mono text-sm font-semibold text-foreground [overflow-wrap:anywhere]"><Ltr>{role.name}</Ltr></h3>}
      {role.is_system_role && <Badge tone="neutral"><Lock size={11} aria-hidden="true" />{t("systemRole")}</Badge>}
    </div>
    <p className="mt-1.5 text-sm leading-6 text-muted" dir={role.description ? "auto" : undefined}>{role.description || t("noDescription")}</p>
    <p className="mt-3 text-xs text-muted" data-numeric>{t("cardSummary", { count: role.permissions_count, level: format.number(role.level) })}</p>
    {visible.length > 0 && <ul className="mt-3 flex flex-wrap gap-1.5">
      {visible.map((p) => <li key={p} className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[0.6875rem] text-slate-700"><Ltr>{p}</Ltr></li>)}
    </ul>}
    {rest.length > 0 && <details className="mt-2 text-xs">
      <summary className="inline-flex min-h-8 items-center font-medium text-slate-700 hover:text-foreground">{t("showMore", { count: format.number(rest.length) })}</summary>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {rest.map((p) => <li key={p} className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[0.6875rem] text-slate-700"><Ltr>{p}</Ltr></li>)}
      </ul>
    </details>}
  </article>;
}
