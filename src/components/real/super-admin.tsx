"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Building2,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  MoreHorizontal,
  Plus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  api,
  ApiCallError,
  clearStoredToken,
  fmtDate,
  setStoredToken,
} from "@/lib/client";
import { BrandLockup, BrandMark } from "@/components/app/brand";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Plan = "BASIC" | "PRO" | "ENTERPRISE";
type StartAs = "TRIAL" | "ACTIVE";
type SubStatus = "TRIAL" | "ACTIVE" | "EXPIRED" | "SUSPENDED" | "REVOKED";

type Tenant = {
  id: string;
  name: string;
  createdAt: string;
  admin: { id: string; username: string; name: string } | null;
  userCount: number;
  projectCount: number;
  subscription: {
    plan: Plan;
    status: SubStatus;
    startsAt: string | null;
    expiresAt: string | null;
    notes: string | null;
  } | null;
};

type SessionInfo = {
  authenticated: boolean;
  operator?: { id: string; name: string; username: string };
};

type TenantsPayload = { tenants: Tenant[] };

type PatchPayload = {
  ok: boolean;
  subscription: {
    plan: string;
    status: string;
    startsAt: string | null;
    expiresAt: string | null;
  } | null;
};

type CreatePayload = { ok: boolean; tenant: Tenant };

type DialogKind = "extend" | "set-plan" | "reset-password";

type PendingDialog = { kind: DialogKind; tenant: Tenant };

const SESSION_URL = "/api/real/saas/super/session";
const TENANTS_URL = "/api/real/saas/super/tenants";

const STATUS_LABELS: Record<SubStatus, string> = {
  TRIAL: "Trial",
  ACTIVE: "Active",
  EXPIRED: "Expired",
  SUSPENDED: "Suspended",
  REVOKED: "Revoked",
};

const PLAN_LABELS: Record<Plan, string> = {
  BASIC: "Basic",
  PRO: "Pro",
  ENTERPRISE: "Enterprise",
};

const PLAN_ORDER: Plan[] = ["BASIC", "PRO", "ENTERPRISE"];

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function statusBadgeClass(status: SubStatus): string {
  switch (status) {
    case "ACTIVE":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
    case "TRIAL":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    default:
      return "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300";
  }
}

function StatusBadge({ status }: { status: SubStatus }) {
  return (
    <Badge variant="outline" className={statusBadgeClass(status)}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}

function PlanBadge({ plan }: { plan: Plan }) {
  return <Badge variant="outline">{PLAN_LABELS[plan]}</Badge>;
}

function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
}

/** Random 12-char alphanumeric password (no lookalike characters). */
function generatePassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const random = new Uint32Array(12);
  crypto.getRandomValues(random);
  let out = "";
  for (let i = 0; i < random.length; i++) out += alphabet[random[i] % alphabet.length];
  return out;
}

function StatCard({ label, value, dot }: { label: string; value: number; dot: string }) {
  return (
    <Card className="gap-0 py-4">
      <CardContent className="flex items-center gap-3 px-4">
        <span className={cn("size-2 shrink-0 rounded-full", dot)} aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-2xl font-semibold leading-none tabular-nums text-foreground">{value}</p>
          <p className="mt-1.5 text-xs font-medium text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof ApiCallError ? err.message : fallback;
}

// ---------------------------------------------------------------------------
// SuperAdminPanel
// ---------------------------------------------------------------------------

/**
 * DE-CPM Cloud operator console. Two states: a centered operator sign-in,
 * then a full-height dashboard with tenant stats, a lifecycle actions table
 * and new-tenant provisioning.
 */
export default function SuperAdminPanel() {
  const [view, setView] = useState<"checking" | "login" | "dashboard">("checking");
  const [operator, setOperator] = useState<SessionInfo["operator"] | null>(null);

  // Login form state
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginPending, setLoginPending] = useState(false);

  // Tenant data state
  const [tenants, setTenants] = useState<Tenant[] | null>(null);
  const [tenantsLoading, setTenantsLoading] = useState(false);
  const [tableError, setTableError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  // Row action dialog state (extend / set-plan / reset-password)
  const [dialog, setDialog] = useState<PendingDialog | null>(null);
  const [dialogMonths, setDialogMonths] = useState("3");
  const [dialogPlan, setDialogPlan] = useState<Plan>("PRO");
  const [dialogPassword, setDialogPassword] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [dialogPending, setDialogPending] = useState(false);

  // New tenant dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [newFirm, setNewFirm] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminUsername, setNewAdminUsername] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [newPlan, setNewPlan] = useState<Plan>("BASIC");
  const [newStart, setNewStart] = useState<StartAs>("TRIAL");
  const [newNotes, setNewNotes] = useState("");
  const [newError, setNewError] = useState<string | null>(null);
  const [newPending, setNewPending] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  // Restore an existing operator session on mount.
  useEffect(() => {
    let cancelled = false;
    api<SessionInfo>(SESSION_URL)
      .then((session) => {
        if (cancelled) return;
        if (session.authenticated && session.operator) {
          setOperator(session.operator);
          setView("dashboard");
        } else {
          setView("login");
        }
      })
      .catch(() => {
        if (!cancelled) setView("login");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadTenants = useCallback(async () => {
    setTenantsLoading(true);
    setTableError(null);
    try {
      const data = await api<TenantsPayload>(TENANTS_URL);
      setTenants(data.tenants);
    } catch (err: unknown) {
      setTableError(errorText(err, "Could not load tenants."));
      setTenants([]);
    } finally {
      setTenantsLoading(false);
    }
  }, []);

  // Load tenants whenever the dashboard becomes visible.
  useEffect(() => {
    if (view === "dashboard") void loadTenants();
  }, [view, loadTenants]);

  // ----- operator session ---------------------------------------------------

  async function submitLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoginPending(true);
    setLoginError(null);
    try {
      const res = await api<SessionInfo & { token?: string }>(SESSION_URL, {
        method: "POST",
        body: JSON.stringify({ username: loginUsername, password: loginPassword }),
      });
      if (res.token) setStoredToken(res.token);
      setOperator(res.operator ?? null);
      setView("dashboard");
    } catch (err: unknown) {
      setLoginError(errorText(err, "Sign in failed. Try again."));
      setLoginPending(false);
    }
  }

  async function signOut() {
    try {
      await api<{ ok: boolean }>(SESSION_URL, { method: "DELETE" });
    } catch {
      /* clearing local state regardless */
    }
    clearStoredToken();
    setOperator(null);
    setTenants(null);
    setTableError(null);
    setLoginUsername("");
    setLoginPassword("");
    setLoginError(null);
    setLoginPending(false);
    setView("login");
  }

  // ----- row actions --------------------------------------------------------

  async function runAction(id: string, body: Record<string, unknown>, success: string) {
    setBusyId(id);
    setTableError(null);
    try {
      await api<PatchPayload>(`${TENANTS_URL}/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      await loadTenants();
      showToast(success);
    } catch (err: unknown) {
      setTableError(errorText(err, "The action failed. Try again."));
    } finally {
      setBusyId(null);
    }
  }

  function openDialog(kind: DialogKind, tenant: Tenant) {
    setDialog({ kind, tenant });
    setDialogError(null);
    setDialogPassword("");
    setDialogMonths("3");
    setDialogPlan(tenant.subscription?.plan ?? "PRO");
  }

  async function submitDialog(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!dialog) return;
    setDialogPending(true);
    setDialogError(null);
    const { kind, tenant } = dialog;
    try {
      if (kind === "extend") {
        const months = Math.floor(Number(dialogMonths));
        if (!Number.isFinite(months) || months < 1) {
          setDialogError("Enter the number of months (1-36).");
          setDialogPending(false);
          return;
        }
        await api<PatchPayload>(`${TENANTS_URL}/${tenant.id}`, {
          method: "PATCH",
          body: JSON.stringify({ action: "extend", months }),
        });
        showToast(`Subscription of ${tenant.name} extended by ${months} months.`);
      } else if (kind === "set-plan") {
        await api<PatchPayload>(`${TENANTS_URL}/${tenant.id}`, {
          method: "PATCH",
          body: JSON.stringify({ action: "set-plan", plan: dialogPlan }),
        });
        showToast(`${tenant.name} moved to the ${PLAN_LABELS[dialogPlan]} plan.`);
      } else {
        if (dialogPassword.length < 8) {
          setDialogError("Password needs at least 8 characters.");
          setDialogPending(false);
          return;
        }
        await api<PatchPayload>(`${TENANTS_URL}/${tenant.id}`, {
          method: "PATCH",
          body: JSON.stringify({ action: "reset-password", password: dialogPassword }),
        });
        showToast(`Admin password reset for ${tenant.name}.`);
      }
      setDialog(null);
      await loadTenants();
    } catch (err: unknown) {
      setDialogError(errorText(err, "The action failed. Try again."));
    } finally {
      setDialogPending(false);
    }
  }

  // ----- new tenant ---------------------------------------------------------

  function openCreate() {
    setNewFirm("");
    setNewAdminName("");
    setNewAdminUsername("");
    setNewAdminPassword("");
    setNewPlan("BASIC");
    setNewStart("TRIAL");
    setNewNotes("");
    setNewError(null);
    setCreateOpen(true);
  }

  async function submitCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNewPending(true);
    setNewError(null);
    const firmName = newFirm.trim();
    const body: Record<string, unknown> = {
      firmName,
      adminName: newAdminName.trim(),
      adminUsername: newAdminUsername.trim(),
      adminPassword: newAdminPassword,
      plan: newPlan,
      status: newStart,
      ...(newStart === "TRIAL" ? { trialDays: 14 } : { months: 12 }),
    };
    const notes = newNotes.trim();
    if (notes) body.notes = notes;
    try {
      await api<CreatePayload>(TENANTS_URL, { method: "POST", body: JSON.stringify(body) });
      setCreateOpen(false);
      await loadTenants();
      showToast(`Tenant ${firmName} created.`);
    } catch (err: unknown) {
      setNewError(errorText(err, "Could not create the tenant."));
    } finally {
      setNewPending(false);
    }
  }

  // ----- derived ------------------------------------------------------------

  const total = tenants?.length ?? 0;
  const active = tenants?.filter((t) => t.subscription?.status === "ACTIVE").length ?? 0;
  const trial = tenants?.filter((t) => t.subscription?.status === "TRIAL").length ?? 0;
  const attention =
    tenants?.filter(
      (t) => t.subscription && ["EXPIRED", "SUSPENDED", "REVOKED"].includes(t.subscription.status),
    ).length ?? 0;

  const dialogCopy: { title: string; description: string; submit: string } | null = dialog
    ? dialog.kind === "extend"
      ? {
          title: "Extend subscription",
          description: `Add months to the expiry of ${dialog.tenant.name}.`,
          submit: "Extend",
        }
      : dialog.kind === "set-plan"
        ? {
            title: "Set plan",
            description: `Change the subscription plan for ${dialog.tenant.name}.`,
            submit: "Save plan",
          }
        : {
            title: "Reset admin password",
            description: `Set a new password for the admin account of ${dialog.tenant.name}.`,
            submit: "Reset password",
          }
    : null;

  // ----- render: session check ----------------------------------------------

  if (view === "checking") {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-muted px-4">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Checking session...</p>
        </div>
      </div>
    );
  }

  // ----- render: operator login ----------------------------------------------

  if (view === "login") {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-muted px-4 py-10">
        <div className="flex w-full max-w-md flex-col gap-4">
          <Card>
            <CardContent className="flex flex-col gap-5">
              <div className="flex flex-col items-center gap-2 text-center">
                <BrandMark className="h-12 w-12" />
                <h1 className="text-xl font-semibold tracking-tight text-foreground">DE-CPM</h1>
                <p className="text-sm text-muted-foreground">Cloud Super Admin</p>
              </div>
              {loginError && (
                <div
                  role="alert"
                  className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-700 dark:text-red-300"
                >
                  {loginError}
                </div>
              )}
              <form onSubmit={submitLogin} className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="super-username">Username</Label>
                  <Input
                    id="super-username"
                    name="username"
                    autoComplete="username"
                    required
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    className="h-11"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="super-password">Password</Label>
                  <Input
                    id="super-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="h-11"
                  />
                </div>
                <Button type="submit" disabled={loginPending} className="min-h-11 w-full">
                  {loginPending ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      Signing in...
                    </>
                  ) : (
                    "Sign in to console"
                  )}
                </Button>
              </form>
              <p className="text-center text-xs text-muted-foreground">
                Operator access only. Tenant firms sign in at the DE-CPM Cloud portal.
              </p>
            </CardContent>
          </Card>
          <footer className="text-center text-xs text-muted-foreground">
            A product of Domain Expansion.{" "}
            <a href="/" className="underline underline-offset-4 hover:text-foreground">
              Back to home
            </a>
          </footer>
        </div>
      </div>
    );
  }

  // ----- render: dashboard ---------------------------------------------------

  return (
    <div className="flex min-h-[100dvh] flex-col bg-muted">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4">
          <BrandLockup subtitle="Cloud Super Admin" />
          <div className="flex items-center gap-3">
            {operator && (
              <span className="hidden text-sm text-muted-foreground sm:block">
                Signed in as <span className="font-medium text-foreground">{operator.name}</span>
              </span>
            )}
            <Button variant="outline" className="min-h-11" onClick={() => void signOut()}>
              <LogOut aria-hidden="true" />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
        <h1 className="sr-only">DE-CPM Cloud super admin console</h1>

        <section aria-label="Tenant summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total tenants" value={total} dot="bg-muted-foreground/50" />
          <StatCard label="Active" value={active} dot="bg-emerald-500" />
          <StatCard label="Trial" value={trial} dot="bg-amber-500" />
          <StatCard label="Needs attention" value={attention} dot="bg-red-500" />
        </section>

        {tableError && (
          <div
            role="alert"
            className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-700 dark:text-red-300"
          >
            {tableError}
          </div>
        )}

        <Card className="gap-0 overflow-hidden py-0">
          <CardHeader className="border-b py-5">
            <CardTitle>Tenants</CardTitle>
            <CardDescription>Firms subscribed to DE-CPM Cloud.</CardDescription>
            <CardAction>
              <Button
                type="button"
                onClick={openCreate}
                className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <Plus aria-hidden="true" />
                New tenant
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="px-0">
            {tenantsLoading && !tenants ? (
              <div className="flex items-center justify-center gap-2 py-14 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Loading tenants...
              </div>
            ) : tenants && tenants.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
                <Building2 className="size-8 text-muted-foreground/60" aria-hidden="true" />
                <p className="text-sm font-medium text-foreground">No tenants yet.</p>
                <p className="text-sm text-muted-foreground">
                  Create your first tenant to start selling.
                </p>
                <Button
                  type="button"
                  onClick={openCreate}
                  className="mt-2 min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <Plus aria-hidden="true" />
                  New tenant
                </Button>
              </div>
            ) : tenants ? (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="px-4">Firm</TableHead>
                    <TableHead className="px-3">Admin</TableHead>
                    <TableHead className="px-3">Plan</TableHead>
                    <TableHead className="px-3">Status</TableHead>
                    <TableHead className="px-3">Expires</TableHead>
                    <TableHead className="px-3 text-right">Users</TableHead>
                    <TableHead className="px-3 text-right">Projects</TableHead>
                    <TableHead className="px-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tenants.map((tenant) => {
                    const sub = tenant.subscription;
                    const status = sub?.status ?? null;
                    const busy = busyId === tenant.id;
                    return (
                      <TableRow key={tenant.id}>
                        <TableCell className="px-4">
                          <div className="flex flex-col">
                            <span className="font-medium text-foreground">{tenant.name}</span>
                            <span className="text-xs text-muted-foreground">
                              Joined {fmtDate(tenant.createdAt)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="px-3">
                          {tenant.admin ? (
                            <div className="flex flex-col">
                              <span className="text-foreground">{tenant.admin.name}</span>
                              <span className="text-xs text-muted-foreground">
                                {tenant.admin.username}
                              </span>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="px-3">
                          {sub ? <PlanBadge plan={sub.plan} /> : <span className="text-muted-foreground">-</span>}
                        </TableCell>
                        <TableCell className="px-3">
                          {status ? <StatusBadge status={status} /> : <span className="text-muted-foreground">-</span>}
                        </TableCell>
                        <TableCell className="px-3">
                          {sub?.expiresAt ? (
                            <span
                              className={cn(
                                "tabular-nums",
                                daysUntil(sub.expiresAt) <= 7
                                  ? "font-medium text-red-600 dark:text-red-400"
                                  : "text-foreground",
                              )}
                            >
                              {fmtDate(sub.expiresAt)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="px-3 text-right tabular-nums">{tenant.userCount}</TableCell>
                        <TableCell className="px-3 text-right tabular-nums">{tenant.projectCount}</TableCell>
                        <TableCell className="px-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="size-11"
                                disabled={busyId !== null}
                                aria-label={`Actions for ${tenant.name}`}
                              >
                                {busy ? (
                                  <Loader2 className="animate-spin" aria-hidden="true" />
                                ) : (
                                  <MoreHorizontal aria-hidden="true" />
                                )}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem
                                onSelect={() =>
                                  void runAction(tenant.id, { action: "activate" }, `${tenant.name} activated.`)
                                }
                              >
                                Activate
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => openDialog("extend", tenant)}>
                                Extend
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => openDialog("set-plan", tenant)}>
                                Set plan
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                disabled={status === null || status === "SUSPENDED" || status === "REVOKED"}
                                onSelect={() =>
                                  void runAction(tenant.id, { action: "suspend" }, `${tenant.name} suspended.`)
                                }
                              >
                                Suspend
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={status === null || status !== "SUSPENDED"}
                                onSelect={() =>
                                  void runAction(tenant.id, { action: "resume" }, `${tenant.name} resumed.`)
                                }
                              >
                                Resume
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={status === null || status === "EXPIRED"}
                                onSelect={() =>
                                  void runAction(tenant.id, { action: "expire" }, `${tenant.name} marked expired.`)
                                }
                              >
                                Mark expired
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                disabled={status === null || status === "REVOKED"}
                                onSelect={() =>
                                  void runAction(tenant.id, { action: "revoke" }, `${tenant.name} revoked.`)
                                }
                              >
                                Revoke
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={!tenant.admin}
                                onSelect={() => openDialog("reset-password", tenant)}
                              >
                                Reset password
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : null}
          </CardContent>
        </Card>
      </main>

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 shadow-lg backdrop-blur dark:text-emerald-300"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          {toast}
        </div>
      )}

      {/* Row action dialog: extend / set plan / reset password */}
      <Dialog open={dialog !== null} onOpenChange={(open) => !open && !dialogPending && setDialog(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{dialogCopy?.title}</DialogTitle>
            <DialogDescription>{dialogCopy?.description}</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitDialog} className="flex flex-col gap-4">
            {dialogError && (
              <div
                role="alert"
                className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-700 dark:text-red-300"
              >
                {dialogError}
              </div>
            )}
            {dialog?.kind === "extend" && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="dlg-months">Months to extend</Label>
                <Input
                  id="dlg-months"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={36}
                  step={1}
                  required
                  value={dialogMonths}
                  onChange={(e) => setDialogMonths(e.target.value)}
                  className="h-11"
                />
                <p className="text-xs text-muted-foreground">
                  {dialog.tenant.subscription?.expiresAt
                    ? `Current expiry: ${fmtDate(dialog.tenant.subscription.expiresAt)}.`
                    : "No expiry set yet."}
                </p>
              </div>
            )}
            {dialog?.kind === "set-plan" && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="dlg-plan">Plan</Label>
                <Select value={dialogPlan} onValueChange={(value: string) => setDialogPlan(value as Plan)}>
                  <SelectTrigger id="dlg-plan" className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PLAN_ORDER.map((plan) => (
                      <SelectItem key={plan} value={plan}>
                        {PLAN_LABELS[plan]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {dialog?.kind === "reset-password" && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="dlg-password">New admin password</Label>
                <div className="flex gap-2">
                  <Input
                    id="dlg-password"
                    type="text"
                    autoComplete="off"
                    required
                    minLength={8}
                    maxLength={72}
                    value={dialogPassword}
                    onChange={(e) => setDialogPassword(e.target.value)}
                    className="h-11 font-mono"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 shrink-0"
                    onClick={() => setDialogPassword(generatePassword())}
                  >
                    <KeyRound aria-hidden="true" />
                    Generate
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Minimum 8 characters. Share it with the tenant admin.
                </p>
              </div>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={dialogPending}
                onClick={() => setDialog(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={dialogPending}>
                {dialogPending ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Working...
                  </>
                ) : (
                  dialogCopy?.submit
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New tenant dialog */}
      <Dialog open={createOpen} onOpenChange={(open) => !open && !newPending && setCreateOpen(false)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New tenant</DialogTitle>
            <DialogDescription>
              Provision a firm, its CEO account and a subscription in one step.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitCreate} className="flex flex-col gap-4">
            {newError && (
              <div
                role="alert"
                className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-700 dark:text-red-300"
              >
                {newError}
              </div>
            )}
            <div className="flex flex-col gap-2">
              <Label htmlFor="nt-firm">Firm name</Label>
              <Input
                id="nt-firm"
                required
                minLength={2}
                maxLength={80}
                value={newFirm}
                onChange={(e) => setNewFirm(e.target.value)}
                placeholder="e.g. Meridian Infra Projects"
                className="h-11"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="nt-admin-name">Admin name</Label>
                <Input
                  id="nt-admin-name"
                  required
                  minLength={2}
                  maxLength={60}
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  className="h-11"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="nt-admin-username">Admin username</Label>
                <Input
                  id="nt-admin-username"
                  required
                  minLength={3}
                  maxLength={30}
                  autoComplete="off"
                  value={newAdminUsername}
                  onChange={(e) => setNewAdminUsername(e.target.value)}
                  className="h-11"
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="nt-admin-password">Admin password</Label>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 shrink-0"
                  onClick={() => setNewAdminPassword(generatePassword())}
                >
                  <KeyRound aria-hidden="true" />
                  Generate
                </Button>
              </div>
              <Input
                id="nt-admin-password"
                required
                minLength={8}
                maxLength={72}
                autoComplete="off"
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                className="h-11 font-mono"
              />
              <p className="text-xs text-muted-foreground">
                Minimum 8 characters. Share it with the tenant admin.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="nt-plan">Plan</Label>
                <Select value={newPlan} onValueChange={(value: string) => setNewPlan(value as Plan)}>
                  <SelectTrigger id="nt-plan" className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PLAN_ORDER.map((plan) => (
                      <SelectItem key={plan} value={plan}>
                        {PLAN_LABELS[plan]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="nt-start">Start as</Label>
                <Select
                  value={newStart}
                  onValueChange={(value: string) => setNewStart(value as StartAs)}
                >
                  <SelectTrigger id="nt-start" className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TRIAL">Trial, 14 days</SelectItem>
                    <SelectItem value="ACTIVE">Active, 12 months</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="nt-notes">Notes</Label>
              <Input
                id="nt-notes"
                maxLength={300}
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Optional, e.g. PO number or sales rep"
                className="h-11"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={newPending}
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={newPending}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                {newPending ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Creating...
                  </>
                ) : (
                  "Create tenant"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
