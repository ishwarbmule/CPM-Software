"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, fmtDateTime, type Session } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { BrandMark } from "@/components/app/brand";
import { BottomTabBar } from "@/components/app/bottom-tabs";
import { PortalManifest } from "@/components/app/pwa";
import { TeamManager } from "@/components/app/admin/team-manager";
import { RequirementsSection } from "@/components/app/sections/requirements";
import { ProjectDetailsEditor } from "@/components/app/admin/project-details-editor";
import { FirmSettingsSection } from "@/components/app/sections/firm-settings";
import {
  Activity,
  Building2,
  ExternalLink,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageSearch,
  ShieldCheck,
  Truck,
  UserPlus,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { toast } from "sonner";
import { useT, LanguageSwitcher } from "@/lib/i18n";

type TabId = "overview" | "team" | "vendors" | "firm" | "projects" | "security" | "masters";

type VendorAccountRow = {
  id: string;
  name: string;
  category: string;
  phone: string | null;
  contactPerson: string | null;
  portalUsername: string | null;
  hasPortalAccess: boolean;
};

type ProjectRow = { id: string; name: string; code: string; status: string };

type AuditRow = {
  id: string;
  action: string;
  entityType: string;
  detail: string | null;
  userName: string | null;
  createdAt: string;
};

/**
 * SEPARATE ADMIN PANEL (/login/admin - the workspace marks ?portal=admin)
 * The firm owner's own console, kept apart from day-to-day operations:
 * overview, team accounts, vendor app access, firm details, project details
 * and password security. Only CEO accounts can sign in here.
 */
export function AdminConsole({
  session,
  onSignOut,
  onExitPanel,
}: {
  session: Session;
  onSignOut: () => void;
  onExitPanel: () => void;
}) {
  const [tab, setTab] = useState<TabId>("overview");
  const t = useT();
  const firmName = session.firm?.name ?? "Firm";
  const taxType = session.firm?.taxType ?? "GST";
  const userName = session.user?.name ?? "Admin";

  const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
    { id: "overview", label: t("Overview"), icon: LayoutDashboard },
    { id: "team", label: t("Team Accounts"), icon: UsersRound },
    { id: "vendors", label: t("Vendor Access"), icon: Truck },
    { id: "firm", label: t("Firm Details"), icon: Building2 },
    { id: "projects", label: t("Project Details"), icon: FolderKanban },
    { id: "masters", label: t("Masters & Requirements"), icon: PackageSearch },
    { id: "security", label: t("Security"), icon: ShieldCheck },
  ];

  const [moreOpen, setMoreOpen] = useState(false);
  const MOBILE_TAB_IDS: TabId[] = ["overview", "team", "vendors", "projects"];

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      <PortalManifest portal="admin" />
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark className="h-10 w-10 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold leading-tight truncate">
                {t("Admin Panel")} <span className="text-muted-foreground font-normal">/ {firmName}</span>
              </p>
              <p className="text-[11px] text-muted-foreground">{t("Signed in as ")}{userName} · CEO (Admin)</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageSwitcher className="shrink-0" />
            <Button variant="outline" size="sm" onClick={onExitPanel} className="hidden sm:inline-flex">
              {t("Open Operations")} <ExternalLink className="h-3.5 w-3.5 ml-1.5" />
            </Button>
            <Button variant="outline" size="sm" onClick={onSignOut}>
              <LogOut className="h-3.5 w-3.5 sm:mr-1.5" /> <span className="hidden sm:inline">{t("Sign out")}</span>
            </Button>
          </div>
        </div>
        {/* Tab bar */}
        <nav className="max-w-6xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto scroll-slim" aria-label="Admin panel sections">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2.5 text-sm border-b-2 transition-colors ${
                  active
                    ? "border-blue-800 text-foreground font-medium"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                }`}
              >
                <Icon className="h-4 w-4" /> {t.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Body */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 pb-28 md:pb-6">
        {tab === "overview" && <AdminOverview onGoTab={setTab} />}
        {tab === "team" && <TeamManager session={session} />}
        {tab === "vendors" && <VendorAccessPanel />}
        {tab === "firm" && <FirmSettingsSection session={session} projectId="" taxType={taxType as "GST" | "NON_GST"} />}
        {tab === "projects" && <ProjectDetailsEditor session={session} />}
        {tab === "masters" && (
          <RequirementsSection session={session} projectId="" taxType={taxType as "GST" | "NON_GST"} />
        )}
        {tab === "security" && <SecurityTab userName={userName} onGoTab={setTab} />}
      </main>

      <footer className="border-t border-border bg-card px-6 py-3 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2 mt-auto pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pb-3">
        <span>DE-CPM {t("Admin Panel")} · {firmName} ({taxType === "GST" ? t("GST firm") : t("Non-GST firm")})</span>
        <span>{t("Every change is audit-logged.")}</span>
      </footer>

      {/* Phone app chrome: bottom tabs + More sheet (desktop keeps the top nav) */}
      <BottomTabBar
        className="md:hidden"
        tabs={[
          ...TABS.filter((x) => MOBILE_TAB_IDS.includes(x.id)).map((x) => ({ key: x.id, label: x.label, icon: x.icon })),
          { key: "more", label: t("More"), icon: Menu },
        ]}
        active={MOBILE_TAB_IDS.includes(tab as TabId) ? (tab as string) : "more"}
        onChange={(k) => {
          if (k === "more") setMoreOpen(true);
          else setTab(k as TabId);
        }}
      />
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="p-0">
          <SheetTitle className="px-4 pt-4 pb-1 text-sm font-semibold">{t("All admin sections")}</SheetTitle>
          <div className="px-2 pb-4">
            {TABS.map((x) => {
              const Icon = x.icon;
              return (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => {
                    setTab(x.id);
                    setMoreOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-left transition-colors ${
                    tab === x.id ? "bg-accent font-medium" : "hover:bg-muted"
                  }`}
                >
                  <Icon className="h-4 w-4 text-muted-foreground" /> {x.label}
                </button>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ---------------------------------------------------------------------------
// OVERVIEW
// ---------------------------------------------------------------------------

function AdminOverview({ onGoTab }: { onGoTab: (t: TabId) => void }) {
  const t = useT();
  const [users, setUsers] = useState<{ active: number; total: number; roles: [string, number][] } | null>(null);
  const [projects, setProjects] = useState<ProjectRow[] | null>(null);
  const [vendors, setVendors] = useState<VendorAccountRow[] | null>(null);
  const [logs, setLogs] = useState<AuditRow[] | null>(null);

  useEffect(() => {
    Promise.all([
      api<{ users: { id: string; role: string; active: boolean }[] }>("/api/users").catch(() => null),
      api<{ projects: ProjectRow[] }>("/api/projects").catch(() => null),
      api<{ vendors: VendorAccountRow[] }>("/api/vendors/portal-accounts").catch(() => null),
      api<{ logs: AuditRow[] }>("/api/audit").catch(() => null),
    ]).then(([u, p, v, a]) => {
      if (u) {
        const roles = new Map<string, number>();
        for (const x of u.users) roles.set(x.role, (roles.get(x.role) ?? 0) + 1);
        setUsers({
          active: u.users.filter((x) => x.active).length,
          total: u.users.length,
          roles: [...roles.entries()].sort((x, y) => y[1] - x[1]),
        });
      }
      if (p) setProjects(p.projects);
      if (v) setVendors(v.vendors);
      if (a) setLogs(a.logs.slice(0, 10));
    });
  }, []);

  const stat = (label: string, value: string, sub: string) => (
    <div className="bg-card rounded-xl border border-border p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold mt-1 tabular-nums">{value}</p>
      <p className="text-[11px] text-muted-foreground mt-0.5">{sub}</p>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stat(
          t("Team accounts"),
          users ? `${users.active}/${users.total}` : "-",
          users ? t("active / total in this firm") : t("loading"),
        )}
        {stat(
          t("Projects"),
          projects ? String(projects.length) : "-",
          projects ? `${projects.filter((p) => p.status === "ACTIVE").length} ${t("active")}, ${projects.filter((p) => p.status === "COMPLETED").length} ${t("completed")}` : t("loading"),
        )}
        {stat(
          t("Vendor app access"),
          vendors ? `${vendors.filter((v) => v.hasPortalAccess).length}/${vendors.length}` : "-",
          vendors ? t("vendors with a Vendor App login") : t("loading"),
        )}
        {stat(
          t("Audit entries"),
          logs ? `${logs.length}+` : "-",
          t("recent actions in this firm"),
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2 items-start">
        {/* Quick actions */}
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
            <p className="text-[13px] font-semibold">{t("Admin actions")}</p>
          </div>
          <div className="divide-y divide-border/60">
            {[
              { id: "team" as TabId, icon: UserPlus, title: t("Create, edit or remove team accounts"), sub: t("Roles, passwords and project access") },
              { id: "vendors" as TabId, icon: Truck, title: t("Give a vendor their Vendor App login"), sub: t("Suppliers receive material requests on their app") },
              { id: "firm" as TabId, icon: Building2, title: t("Change firm details"), sub: t("Name, GSTIN/PAN, state, address") },
              { id: "projects" as TabId, icon: FolderKanban, title: t("Change project details"), sub: t("Client, contract value, dates, status") },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => onGoTab(row.id)}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted transition-colors text-left"
                >
                  <span className="h-9 w-9 rounded-lg bg-blue-950 dark:bg-blue-900 text-white flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium truncate">{row.title}</span>
                    <span className="block text-xs text-muted-foreground">{row.sub}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recent activity */}
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 bg-muted/60 flex items-center gap-2">
            <Activity className="h-4 w-4 text-blue-800" />
            <p className="text-[13px] font-semibold">{t("Recent firm activity")}</p>
          </div>
          {logs === null ? (
            <div className="p-4 space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-10 rounded-lg" />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground text-center">{t("No activity recorded yet.")}</p>
          ) : (
            <div className="max-h-80 overflow-y-auto scroll-slim divide-y divide-border/60">
              {logs.map((l) => (
                <div key={l.id} className="px-4 py-2.5 flex items-start gap-3">
                  <Badge className="bg-muted text-muted-foreground border border-border text-[10px] shrink-0 mt-0.5">
                    {l.action}
                  </Badge>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm truncate">{l.detail ?? `${l.action} on ${l.entityType}`}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {l.userName ?? t("system")} · {fmtDateTime(l.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Role distribution */}
      {users && (
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
            <p className="text-[13px] font-semibold">{t("Access levels in this firm")}</p>
          </div>
          <div className="p-4 flex flex-wrap gap-2">
            {users.roles.map(([role, count]) => (
              <span key={role} className="rounded-lg border border-border bg-muted/60 px-3 py-1.5 text-sm">
                <span className="font-medium">{count} ×</span> <span className="text-muted-foreground">{role.replace("_", " ")}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// VENDOR APP ACCESS
// ---------------------------------------------------------------------------

function VendorAccessPanel() {
  const t = useT();
  const [vendors, setVendors] = useState<VendorAccountRow[] | null>(null);
  const [granting, setGranting] = useState<VendorAccountRow | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [revoking, setRevoking] = useState<VendorAccountRow | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<{ vendors: VendorAccountRow[] }>("/api/vendors/portal-accounts");
      setVendors(d.vendors);
    } catch {
      toast.error(t("Could not load the vendor list"));
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  function openGrant(v: VendorAccountRow) {
    setGranting(v);
    setUsername(v.portalUsername ?? "");
    setPassword("");
  }

  async function saveGrant() {
    if (!granting) return;
    setBusy(true);
    try {
      await api("/api/vendors/portal-accounts", {
        method: "POST",
        body: JSON.stringify({ vendorId: granting.id, username: username.trim(), password }),
      });
      toast.success(`${granting.name} ${t("can now sign in to the Vendor App")}`);
      setGranting(null);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not save the vendor credentials"));
    } finally {
      setBusy(false);
    }
  }

  async function confirmRevoke() {
    if (!revoking) return;
    setBusy(true);
    try {
      await api(`/api/vendors/portal-accounts?vendorId=${revoking.id}`, { method: "DELETE" });
      toast.success(`${revoking.name}${t("'s Vendor App access revoked")}`);
      setRevoking(null);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not revoke the access"));
    } finally {
      setBusy(false);
    }
  }

  if (vendors === null) {
    return <Skeleton className="h-96 rounded-xl" />;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-start gap-3">
        <Truck className="h-5 w-5 text-blue-800 mt-0.5 shrink-0" />
        <div className="text-sm">
          <p className="font-medium">{t("Vendor Partner App access")}</p>
          <p className="text-muted-foreground text-[13px] mt-0.5">
            {t("Grant a vendor their login; they sign in at")} <code className="rounded bg-muted px-1.5 py-0.5 text-xs">/login/vendor</code> {t("and receive material requests with notifications, dispatch vehicles with photos and invoices, and track delivery status.")}
          </p>
        </div>
      </div>

      {vendors.length === 0 ? (
        <div className="bg-card rounded-xl border border-border p-10 text-center">
          <Truck className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">
            {t("No vendors yet. Create vendors in the main app under Vendors & Procurement first.")}
          </p>
        </div>
      ) : (
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="text-left font-medium px-4 py-2.5 whitespace-nowrap">{t("Vendor")}</th>
                  <th className="text-left font-medium px-4 py-2.5 whitespace-nowrap">{t("Category")}</th>
                  <th className="text-left font-medium px-4 py-2.5 whitespace-nowrap">{t("App username")}</th>
                  <th className="text-left font-medium px-4 py-2.5 whitespace-nowrap">{t("Status")}</th>
                  <th className="text-right font-medium px-4 py-2.5 whitespace-nowrap">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {vendors.map((v) => (
                  <tr key={v.id} className="hover:bg-muted">
                    <td className="px-4 py-3">
                      <p className="font-medium">{v.name}</p>
                      {v.contactPerson && <p className="text-xs text-muted-foreground">{v.contactPerson}{v.phone ? ` · ${v.phone}` : ""}</p>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{v.category}</td>
                    <td className="px-4 py-3">
                      {v.portalUsername ? <code className="rounded bg-muted px-1.5 py-0.5 text-xs">@{v.portalUsername}</code> : <span className="text-muted-foreground">-</span>}
                    </td>
                    <td className="px-4 py-3">
                      {v.hasPortalAccess ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium text-xs">
                          <span className="h-2 w-2 rounded-full bg-emerald-500" /> {t("App access on")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground text-xs">
                          <span className="h-2 w-2 rounded-full bg-stone-400" /> {t("No app access")}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Button size="sm" variant="outline" className="h-8" onClick={() => openGrant(v)}>
                          {v.hasPortalAccess ? t("Reset login") : t("Grant access")}
                        </Button>
                        {v.hasPortalAccess && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300"
                            onClick={() => setRevoking(v)}
                          >
                            {t("Revoke")}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Grant / reset dialog */}
      <Dialog open={!!granting} onOpenChange={(o) => !o && setGranting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" /> {granting?.hasPortalAccess ? t("Reset Vendor App login") : t("Grant Vendor App access")}
            </DialogTitle>
            <DialogDescription>
              {granting?.name} · {granting?.category}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <div className="space-y-1.5">
              <Label htmlFor="va-username">{t("App username")}</Label>
              <Input
                id="va-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={t("e.g. sharma")}
                autoComplete="off"
              />
              <p className="text-[11px] text-muted-foreground">{t("Globally unique across the Vendor App.")}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="va-password">{granting?.hasPortalAccess ? t("New password") : t("Password")}</Label>
              <Input
                id="va-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("Min 4 characters")}
                autoComplete="new-password"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setGranting(null)}>{t("Cancel")}</Button>
              <Button onClick={saveGrant} disabled={busy || username.trim().length < 3 || password.length < 4} className="bg-blue-800 hover:bg-blue-900">
                {busy ? t("Saving...") : t("Save credentials")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Revoke confirm */}
      <Dialog open={!!revoking} onOpenChange={(o) => !o && setRevoking(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Revoke Vendor App access?")}</DialogTitle>
            <DialogDescription>
              {revoking?.name} {t("will no longer be able to sign in at the Vendor App. Their delivery history stays intact.")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRevoking(null)}>{t("Cancel")}</Button>
            <Button onClick={confirmRevoke} disabled={busy} className="bg-red-600 hover:bg-red-700 text-white">
              {busy ? t("Revoking...") : t("Revoke access")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SECURITY
// ---------------------------------------------------------------------------

function SecurityTab({ userName, onGoTab }: { userName: string; onGoTab: (t: TabId) => void }) {
  const t = useT();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (next !== confirm) {
      toast.error(t("The new password and its confirmation do not match"));
      return;
    }
    setBusy(true);
    try {
      await api("/api/auth/password", {
        method: "PATCH",
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      toast.success(t("Password changed"));
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not change the password"));
    } finally {
      setBusy(false);
    }
  }

  const valid = current.length > 0 && next.length >= 4 && next === confirm;

  return (
    <div className="grid gap-5 lg:grid-cols-2 items-start">
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-blue-800" />
          <p className="text-[13px] font-semibold">{t("Change my password")}</p>
        </div>
        <div className="p-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="sec-current">{t("Current password")}</Label>
            <Input id="sec-current" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sec-next">{t("New password")}</Label>
            <Input id="sec-next" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
            <p className="text-[11px] text-muted-foreground">{t("At least 4 characters.")}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sec-confirm">{t("Confirm new password")}</Label>
            <Input id="sec-confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </div>
          {next && confirm && next !== confirm && (
            <p className="text-xs text-destructive">{t("The two new passwords do not match.")}</p>
          )}
          <Button onClick={submit} disabled={busy || !valid} className="w-full h-11 bg-blue-800 hover:bg-blue-900">
            {busy ? t("Changing...") : t("Change password")}
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
            <p className="text-[13px] font-semibold">{t("Security posture")}</p>
          </div>
          <div className="p-4 space-y-2.5 text-sm text-muted-foreground">
            <p className="flex items-start gap-2"><ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" /> {t("Passwords are salted and hashed (scrypt); plain text is never stored.")}</p>
            <p className="flex items-start gap-2"><ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" /> {t("Sessions are HMAC-signed and expire after 12 hours.")}</p>
            <p className="flex items-start gap-2"><ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" /> {t("5 wrong password attempts lock the account for 15 minutes.")}</p>
            <p className="flex items-start gap-2"><ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" /> {t("Every admin change (accounts, firm, projects, vendor access) is written to the immutable audit trail.")}</p>
          </div>
        </div>

        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
            <p className="text-[13px] font-semibold">{t("Password resets for the team")}</p>
          </div>
          <div className="p-4 text-sm text-muted-foreground space-y-2">
            <p>
              {t("To reset a team member's password, open")} <button type="button" className="text-primary font-medium underline underline-offset-4" onClick={() => onGoTab("team")}>{t("Team Accounts")}</button>
              {t(", press the pencil icon on their row and set a new password.")}
            </p>
            <p>{t("Members can also change their own password from the main app under Settings.")}</p>
            <p className="text-xs">{t("Signed in as ")}<span className="font-medium text-foreground">{userName}</span> (CEO).</p>
          </div>
        </div>
      </div>
    </div>
  );
}
