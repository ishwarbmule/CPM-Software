"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, ApiCallError, ROLE_LABELS, setStoredToken, type Session } from "@/lib/client";
import { BrandMark } from "@/components/app/brand";
import { InstallAppCard, PortalManifest } from "@/components/app/pwa";
import { VendorConsole, type VendorInfo } from "@/components/app/vendor-console";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { LanguageSwitcher, useT } from "@/lib/i18n";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  ClipboardList,
  Download,
  FileArchive,
  FileText,
  FileVideo,
  Gauge,
  HardHat,
  IndianRupee,
  LayoutDashboard,
  LineChart,
  Loader2,
  Lock,
  Plus,
  Presentation,
  ShieldCheck,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

// ---------------------------------------------------------------------------
// PORTAL REGISTRY - every team signs in at its own URL.
//   /?portal=admin            Admin Panel (CEO only, separate console)
//   /?portal=analyst          Reports & Analysis console (CPM Analyst)
//   /?portal=vendor           Vendor Partner App
//   /?login=site-engineer     Site Engineer login (and every other role)
// ---------------------------------------------------------------------------

type PortalDef = {
  key: string;
  kind: "role" | "admin" | "analyst" | "vendor";
  role?: string; // server-enforced requireRole
  title: string;
  tagline: string;
  blurb: string;
  icon: LucideIcon;
};

const SPECIAL_PORTALS: Record<string, PortalDef> = {
  admin: {
    key: "admin",
    kind: "admin",
    role: "CEO",
    title: "Admin Panel",
    tagline: "Separate owner console",
    blurb:
      "The firm owner's control room: team accounts, vendor app access, firm details, project details and password security - kept apart from day-to-day operations.",
    icon: LayoutDashboard,
  },
  analyst: {
    key: "analyst",
    kind: "analyst",
    role: "ANALYST",
    title: "Reports & Analysis",
    tagline: "Monetary analysis portal",
    blurb:
      "Read-only money analysis for one project, several projects or the whole firm: billing, receipts, outstanding, vendor spend, PO commitments and P&L trends.",
    icon: LineChart,
  },
  vendor: {
    key: "vendor",
    kind: "vendor",
    title: "Vendor Partner App",
    tagline: "Suppliers & transporters",
    blurb:
      "Vendors receive material requests, confirm dispatch with vehicle and material photos, and attach invoices. No firm internals, no pricing of others.",
    icon: Truck,
  },
};

const ROLE_PORTALS: PortalDef[] = [
  {
    key: "site-engineer",
    kind: "role",
    role: "SITE_ENGINEER",
    title: "Site Engineer",
    tagline: "Field app",
    blurb: "Tasks, attendance hazri, progress with photos, material receipts at site - no pricing is ever shown.",
    icon: HardHat,
  },
  {
    key: "manager",
    kind: "role",
    role: "MANAGER",
    title: "Project Manager",
    tagline: "Execution console",
    blurb: "Manager view across assigned projects: workbench, approvals, progress, procurement follow-up.",
    icon: ClipboardList,
  },
  {
    key: "supervisor",
    kind: "role",
    role: "SUPERVISOR",
    title: "Supervisor",
    tagline: "Field app",
    blurb: "Supervise daily execution: labor, tasks, site photos and material receipt support.",
    icon: Users,
  },
  {
    key: "operator",
    kind: "role",
    role: "MACHINE_OPERATOR",
    title: "Machine Operator",
    tagline: "Machine app",
    blurb: "Machine logbook: hours run, diesel, idle time - pushed up to the admin panel.",
    icon: Gauge,
  },
  {
    key: "finance",
    kind: "role",
    role: "FINANCE",
    title: "Finance / Accounts",
    tagline: "Money desk",
    blurb: "Client billing, vendor invoices, ledger, payments and tax compliance.",
    icon: IndianRupee,
  },
  {
    key: "auditor",
    kind: "role",
    role: "AUDITOR",
    title: "Auditor",
    tagline: "Read-only review",
    blurb: "Full read access to records and money trail. Nothing can be edited or deleted.",
    icon: ShieldCheck,
  },
];

export function resolvePortal(portal?: string | null): PortalDef | null {
  if (!portal) return null;
  const special = SPECIAL_PORTALS[portal];
  if (special) return special;
  return ROLE_PORTALS.find((p) => p.key === portal) ?? null;
}

function portalUrl(p: PortalDef): string {
  // Every portal has its own sign-in URL under /login/...
  return `/login/${p.key}`;
}

const DEMO_ACCOUNTS = [
  { username: "ishwar", password: "1234", firm: "Domain Expansion (GST)", role: "CEO" },
  { username: "rajesh", password: "1234", firm: "Domain Expansion (GST)", role: "MANAGER" },
  { username: "rahul", password: "1234", firm: "Domain Expansion (GST)", role: "SITE_ENGINEER" },
  { username: "suresh", password: "1234", firm: "Domain Expansion (GST)", role: "MACHINE_OPERATOR" },
  { username: "neha", password: "1234", firm: "Domain Expansion (GST)", role: "FINANCE" },
  { username: "mehta", password: "1234", firm: "Domain Expansion (GST)", role: "AUDITOR" },
  { username: "ishwar2", password: "0987", firm: "Domain Expansion 2 (Non-GST)", role: "CEO" },
  { username: "prakash", password: "0987", firm: "Domain Expansion 2 (Non-GST)", role: "SITE_ENGINEER" },
];

const DEMO_VENDORS = [
  { username: "sharma", password: "1234", firm: "Shree TMT Steel Traders (GST)" },
  { username: "patil2", password: "0987", firm: "Kolhapur Build Mart (Non-GST)" },
];

const DEMO_ANALYSTS = [
  { username: "CPM Analyst", password: "1234", firm: "Domain Expansion (GST)" },
  { username: "CPM Analyst 2", password: "0987", firm: "Domain Expansion 2 (Non-GST)" },
];

export function LoginView({
  onSignedIn,
  portal,
  onVendorSignedIn,
}: {
  onSignedIn: (s: Session) => void;
  portal?: string | null;
  onVendorSignedIn?: (v: VendorInfo) => void;
}) {
  const t = useT();
  const focused = useMemo(() => resolvePortal(portal), [portal]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showDemo, setShowDemo] = useState(false);

  // Vendor partner session (the Vendor App can render standalone from login).
  const [vendorSession, setVendorSession] = useState<VendorInfo | null>(null);
  const [vendorError, setVendorError] = useState<string | null>(null);
  const [vendorBusy, setVendorBusy] = useState(false);

  async function submit(e: React.FormEvent, requireRole?: string) {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password.trim()) {
      setError(t("Enter both username and password to sign in."));
      return;
    }
    setBusy(true);
    try {
      const login = await api<{ token?: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: username.trim(), password, ...(requireRole ? { requireRole } : {}) }),
      });
      if (login?.token) setStoredToken(login.token);
      const me = await api<Session>("/api/auth/me");
      onSignedIn(me);
    } catch (e) {
      setError(e instanceof ApiCallError ? e.message : t("Could not sign in. Check your connection and retry."));
    } finally {
      setBusy(false);
    }
  }

  async function submitVendor(e: React.FormEvent) {
    e.preventDefault();
    setVendorError(null);
    if (!username.trim() || !password.trim()) {
      setVendorError(t("Enter both vendor username and password to sign in."));
      return;
    }
    setVendorBusy(true);
    try {
      const res = await fetch("/api/vendor-portal/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json().catch(() => null)) as
        | { vendor: VendorInfo; token: string }
        | { error?: { message?: string } }
        | null;
      if (!res.ok || !data || !("vendor" in data)) {
        const e = data as { error?: { message?: string } } | null;
        throw new Error(e?.error?.message ?? t("Invalid vendor username or password"));
      }
      try {
        window.localStorage.setItem("decpm_vendor_token", data.token);
      } catch {
        /* cookie flow still applies */
      }
      if (onVendorSignedIn) {
        onVendorSignedIn(data.vendor);
      } else {
        setVendorSession(data.vendor);
      }
    } catch (e) {
      setVendorError(e instanceof Error ? e.message : t("Could not sign in to the Vendor App. Retry."));
    } finally {
      setVendorBusy(false);
    }
  }

  if (vendorSession) {
    return <VendorConsole vendor={vendorSession} onSignOut={() => setVendorSession(null)} />;
  }

  // ---- Focused portal (its own URL, only that team's accounts are accepted) ----
  if (focused) {
    const Icon = focused.icon;
    const demo =
      focused.kind === "vendor"
        ? DEMO_VENDORS
        : focused.kind === "analyst"
          ? DEMO_ANALYSTS
          : DEMO_ACCOUNTS.filter((d) => d.role === focused.role);

    return (
      <div className="min-h-[100dvh] flex flex-col bg-background">
        <PortalManifest portal={focused.key} />
        <div className="flex-1 grid lg:grid-cols-[1fr_460px]">
          <div className="hidden lg:flex flex-col justify-between bg-blue-950 text-white p-12">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/10">
                <Icon className="h-6 w-6" />
              </div>
              <div>
                <p className="font-semibold text-lg tracking-tight">{t(focused.title)}</p>
                <p className="text-xs text-white/60">{t(focused.tagline)}</p>
              </div>
            </div>
            <div className="max-w-xl space-y-6">
              <h1 className="text-4xl font-bold leading-tight tracking-tight">{t(focused.blurb)}</h1>
              {focused.role && (
                <p className="text-sm text-white/60 inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2">
                  <Lock className="h-3.5 w-3.5" /> {t("This URL only accepts")} {ROLE_LABELS[focused.role] ?? focused.role} {t("accounts.")}
                </p>
              )}
            </div>
            <a href="/login" className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white transition-colors">
              <ArrowLeft className="h-4 w-4" /> {t("All DE-CPM logins")}
            </a>
          </div>

          <div className="flex flex-col justify-center px-6 py-12 sm:px-12 bg-card lg:border-l border-border relative">
            <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
            <div className="w-full max-w-sm mx-auto space-y-8">
              <div className="lg:hidden flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-950 text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold">{t(focused.title)}</p>
                  <p className="text-xs text-muted-foreground">{t(focused.tagline)}</p>
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="text-2xl font-semibold tracking-tight">
                  {focused.kind === "vendor" ? t("Vendor sign in") : `${t(focused.title)} ${t("sign in")}`}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {focused.kind === "analyst"
                    ? t("Enter the analyst credentials issued by the firm owner.")
                    : focused.kind === "admin"
                      ? t("Owner credentials only - this is the separate admin panel.")
                      : focused.kind === "vendor"
                        ? t("Vendor partners see only their delivery requests - no firm data, no pricing.")
                        : `${t("Only")} ${ROLE_LABELS[focused.role!] ?? focused.role} ${t("accounts can sign in here.")}`}
                </p>
              </div>

              {focused.kind === "vendor" ? (
                <form onSubmit={submitVendor} className="space-y-4" noValidate>
                  <div className="space-y-2">
                    <Label htmlFor="vendor-username">{t("Vendor username")}</Label>
                    <Input
                      id="vendor-username"
                      name="username"
                      autoComplete="username"
                      className="h-12"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={t("e.g. sharma")}
                      aria-invalid={!!vendorError}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="vendor-password">{t("Vendor password")}</Label>
                    <Input
                      id="vendor-password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      className="h-12"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("Vendor portal password")}
                      aria-invalid={!!vendorError}
                    />
                  </div>
                  {vendorError && (
                    <p role="alert" className="text-sm rounded-lg border border-destructive/30 bg-destructive/10 text-destructive px-3 py-2">
                      {vendorError}
                    </p>
                  )}
                  <Button type="submit" className="w-full h-12 bg-blue-800 hover:bg-blue-900 text-white" disabled={vendorBusy}>
                    {vendorBusy ? t("Signing in...") : t("Open Vendor App")}
                    {!vendorBusy && <Truck className="ml-2 h-4 w-4" />}
                  </Button>
                </form>
              ) : (
                <form onSubmit={(e) => submit(e, focused.role)} className="space-y-4" noValidate>
                  <div className="space-y-2">
                    <Label htmlFor="username">{t("Username")}</Label>
                    <Input
                      id="username"
                      name="username"
                      autoComplete="username"
                      className="h-12"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={focused.kind === "analyst" ? "CPM Analyst" : t("e.g. ishwar")}
                      aria-invalid={!!error}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">{t("Password")}</Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      className="h-12"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("Password")}
                      aria-invalid={!!error}
                    />
                  </div>
                  {error && (
                    <p role="alert" className="text-sm rounded-lg border border-destructive/30 bg-destructive/10 text-destructive px-3 py-2">
                      {error}
                    </p>
                  )}
                  <Button type="submit" className="w-full h-12 bg-blue-800 hover:bg-blue-900 text-white" disabled={busy}>
                    {busy ? t("Signing in...") : t("Sign in")}
                    {!busy && <ArrowRight className="ml-2 h-4 w-4" />}
                  </Button>
                </form>
              )}

              {demo.length > 0 && (
                <div className="rounded-lg border border-border divide-y divide-border">
                  <div className="px-4 py-2.5 text-xs font-medium text-muted-foreground flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5" /> {t("Demo credentials for this portal")}
                  </div>
                  {demo.map((d) => (
                    <button
                      key={d.username}
                      type="button"
                      className="w-full flex items-center justify-between gap-2 rounded-md px-3 py-2 text-left hover:bg-accent"
                      onClick={() => {
                        setUsername(d.username);
                        setPassword(d.password);
                      }}
                    >
                      <span className="text-sm font-medium">{d.username}</span>
                      <span className="text-xs text-muted-foreground text-right">
                        {d.password}
                        <br />
                        {d.firm}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <InstallAppCard portalTitle={t(focused.title)} compact />

              <a href="/login" className="block text-center text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline lg:hidden">
                {t("All DE-CPM logins")}
              </a>
            </div>
          </div>
        </div>
        <LoginFooter />
      </div>
    );
  }

  // ---- Main login: team tab + vendor tab + the full portal directory ----
  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      <div className="flex-1 grid lg:grid-cols-[1fr_460px]">
        <div className="hidden lg:flex flex-col justify-between bg-blue-950 text-white p-12">
          <div className="flex items-center gap-3">
            <BrandMark className="h-11 w-11" />
            <div>
              <p className="font-semibold text-lg tracking-tight">DE-CPM</p>
              <p className="text-xs text-white/60">{t("Construction Project Management")}</p>
            </div>
          </div>
          <div className="max-w-xl space-y-8">
            <h1 className="text-4xl font-bold leading-tight tracking-tight">
              {t("One system for the site, the ledger and the file.")}
            </h1>
            <p className="text-white/70 leading-relaxed">
              {t("Projects, BOQ, labor hazri, machine hours, diesel, petty cash, approvals, billing and compliance. Two firms, complete isolation, role-specific views.")}
            </p>
            <div className="space-y-3">
              <p className="text-sm font-semibold text-white/80 uppercase tracking-wider">{t("Separate logins")}</p>
              <div className="grid grid-cols-2 gap-2">
                {[...Object.values(SPECIAL_PORTALS), ...ROLE_PORTALS].map((p) => {
                  const PIcon = p.icon;
                  return (
                    <a
                      key={p.key}
                      href={portalUrl(p)}
                      className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors px-3 py-2.5 group"
                    >
                      <PIcon className="h-4 w-4 text-white/70 group-hover:text-white shrink-0" />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-white truncate">{t(p.title)}</span>
                        <span className="block text-[11px] text-white/50 truncate">{t(p.tagline)}</span>
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          </div>
          <p className="text-xs text-white/40">{t("Demo prototype with fictional data. Passwords choose the firm.")}</p>
        </div>

        <div className="flex flex-col justify-center px-6 py-12 sm:px-12 bg-card lg:border-l border-border relative">
          <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
          <div className="w-full max-w-sm mx-auto space-y-8">
            <div className="lg:hidden flex items-center gap-3">
              <BrandMark className="h-10 w-10" />
              <div>
                <p className="font-semibold">DE-CPM</p>
                <p className="text-xs text-muted-foreground">{t("Construction Project Management")}</p>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight">{t("Sign in")}</h2>
              <p className="text-sm text-muted-foreground">{t("Your password decides which firm you enter.")}</p>
            </div>

            <Tabs defaultValue="team">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="team">{t("Team login")}</TabsTrigger>
                <TabsTrigger value="vendor">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="h-3.5 w-3.5" /> {t("Vendor partner login")}
                  </span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="team">
                <form onSubmit={(e) => submit(e)} className="space-y-4 pt-4" noValidate>
                  <div className="space-y-2">
                    <Label htmlFor="username">{t("Username")}</Label>
                    <Input
                      id="username"
                      name="username"
                      autoComplete="username"
                      className="h-12"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={t("e.g. ishwar")}
                      aria-invalid={!!error}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">{t("Password")}</Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      className="h-12"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("Firm password")}
                      aria-invalid={!!error}
                    />
                    <p className="text-xs text-muted-foreground">{t("1234 opens the GST firm, 0987 opens the Non-GST firm.")}</p>
                  </div>
                  {error && (
                    <p role="alert" className="text-sm rounded-lg border border-destructive/30 bg-destructive/10 text-destructive px-3 py-2">
                      {error}
                    </p>
                  )}
                  <Button type="submit" className="w-full h-12 bg-blue-800 hover:bg-blue-900 text-white" disabled={busy}>
                    {busy ? t("Signing in...") : t("Sign in")}
                    {!busy && <ArrowRight className="ml-2 h-4 w-4" />}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="vendor">
                <form onSubmit={submitVendor} className="space-y-4 pt-4" noValidate>
                  <div className="space-y-2">
                    <Label htmlFor="vendor-username">{t("Vendor username")}</Label>
                    <Input
                      id="vendor-username"
                      name="username"
                      autoComplete="username"
                      className="h-12"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={t("e.g. sharma")}
                      aria-invalid={!!vendorError}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="vendor-password">{t("Vendor password")}</Label>
                    <Input
                      id="vendor-password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      className="h-12"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("Vendor portal password")}
                      aria-invalid={!!vendorError}
                    />
                    <p className="text-xs text-muted-foreground">
                      {t("Vendor partners see only their delivery requests - no firm data, no pricing.")}
                    </p>
                  </div>
                  {vendorError && (
                    <p role="alert" className="text-sm rounded-lg border border-destructive/30 bg-destructive/10 text-destructive px-3 py-2">
                      {vendorError}
                    </p>
                  )}
                  <Button type="submit" className="w-full h-12 bg-blue-800 hover:bg-blue-900 text-white" disabled={vendorBusy}>
                    {vendorBusy ? t("Signing in...") : t("Open Vendor App")}
                    {!vendorBusy && <Truck className="ml-2 h-4 w-4" />}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>

            <div className="rounded-lg border border-border divide-y divide-border">
              <button
                type="button"
                onClick={() => setShowDemo((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-muted"
                aria-expanded={showDemo}
              >
                <span className="flex items-center gap-2 text-muted-foreground">
                  <ShieldCheck className="h-4 w-4" /> {t("Demo accounts")}
                </span>
                <span className="text-xs text-muted-foreground/70">{showDemo ? t("Hide") : t("Show")}</span>
              </button>
              {showDemo && (
                <div className="p-3 space-y-1">
                  {DEMO_ACCOUNTS.map((d) => (
                    <button
                      key={d.username}
                      type="button"
                      className="w-full flex items-center justify-between gap-2 rounded-md px-3 py-2 text-left hover:bg-accent"
                      onClick={() => {
                        setUsername(d.username);
                        setPassword(d.password);
                      }}
                    >
                      <span className="text-sm font-medium">{d.username}</span>
                      <span className="text-xs text-muted-foreground text-right">
                        {ROLE_LABELS[d.role] ?? d.role}
                        <br />
                        {d.firm}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <CreateFirmDialog />
            </div>

            <InstallAppCard portalTitle={focused ? t(focused.title) : t("DE-CPM")} compact />

            <div className="lg:hidden rounded-lg border border-border divide-y divide-border">
              <p className="px-4 py-2.5 text-xs font-medium text-muted-foreground">{t("Separate logins for every team")}</p>
              {[...Object.values(SPECIAL_PORTALS), ...ROLE_PORTALS].map((p) => {
                const PIcon = p.icon;
                return (
                  <a key={p.key} href={portalUrl(p)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-muted">
                    <PIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{t(p.title)}</span>
                    <span className="ml-auto text-xs text-muted-foreground">{t(p.tagline)}</span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <LoginFooter />
    </div>
  );
}

function LoginFooter() {
  const t = useT();
  return (
    <footer className="border-t border-border bg-card px-6 py-3 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-3">
        <span>{t("DE-CPM prototype. Every action is audit-logged.")}</span>
        <DownloadsDialog />
      </span>
      <span className="flex items-center gap-1">
        <Lock className="h-3 w-3" /> {t("Passwords are hashed; sessions are signed and expire in 12 hours.")}
      </span>
    </footer>
  );
}

// ---------------------------------------------------------------------------
// Downloads - user guide (PDF), presentation (PPTX), demo video (MP4) and a
// screenshots pack, served from /api/download out of the project's download folder.
// ---------------------------------------------------------------------------

type DownloadItem = {
  name: string;
  size: number;
  sizeLabel: string;
  type: string;
  description: string;
  modified: string;
};

function iconFor(name: string): LucideIcon {
  if (name.endsWith(".pdf")) return FileText;
  if (name.endsWith(".pptx")) return Presentation;
  if (name.endsWith(".mp4")) return FileVideo;
  if (name.endsWith(".zip")) return FileArchive;
  return FileText;
}

function DownloadsDialog() {
  const t = useT();
  const [items, setItems] = useState<DownloadItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const load = async () => {
    setError(null);
    setItems(null);
    try {
      const res = await fetch("/api/download", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error("Could not list downloads");
      setItems(json.items as DownloadItem[]);
    } catch {
      setError(t("Could not load the download list. Please try again."));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) void load();
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-foreground/80 hover:text-foreground hover:bg-muted transition-colors"
          aria-label="Open downloads"
        >
          <Download className="h-3 w-3" /> Guides, PPT and video
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("Download guides and media")}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto -mx-1 px-1">
          {error ? (
            <p className="text-sm text-destructive py-4">{error}</p>
          ) : items === null ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> {t("Loading downloads…")}
            </div>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">{t("No downloads are available right now.")}</p>
          ) : (
            <ul className="space-y-2 py-1">
              {items.map((it) => {
                const Icon = iconFor(it.name);
                return (
                  <li
                    key={it.name}
                    className="flex items-start gap-3 rounded-lg border border-border bg-card p-3"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-blue-950/5 text-blue-950 dark:bg-white/10 dark:text-foreground">
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-tight">{it.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {it.type} · {it.sizeLabel}
                      </p>
                      {it.description ? (
                        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{it.description}</p>
                      ) : null}
                    </div>
                    <a
                      href={`/api/download?file=${encodeURIComponent(it.name)}`}
                      download={it.name}
                      className="shrink-0"
                      aria-label={`Download ${it.name}`}
                    >
                      <Button size="sm" className="gap-1">
                        <Download className="h-3.5 w-3.5" /> {t("Get")}
                      </Button>
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="rounded-lg border border-border bg-muted/40 p-3">
          <p className="text-xs font-semibold text-foreground">{t("Mobile apps for every team")}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {t("Each team installs its own app from its own sign-in page. Open the page on the phone and tap Install.")}
          </p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {[...Object.values(SPECIAL_PORTALS), ...ROLE_PORTALS].map((p) => (
              <a
                key={p.key}
                href={`/login/${p.key}`}
                className="text-[11px] rounded-full border border-border bg-card px-2.5 py-1 font-medium text-foreground hover:bg-accent transition-colors"
              >
                {t(p.title)}
              </a>
            ))}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("The user guide covers every portal and team app; the presentation and video mirror it with screenshots.")}
        </p>
      </DialogContent>
    </Dialog>
  );
}

function CreateFirmDialog() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    taxType: "GST",
    gstin: "",
    pan: "",
    state: "",
    exemptionReason: "",
    adminUsername: "",
    adminPassword: "",
    adminName: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function create() {
    setError(null);
    setBusy(true);
    try {
      await api("/api/firms", { method: "POST", body: JSON.stringify(form) });
      setDone(true);
    } catch (e) {
      setError(e instanceof ApiCallError ? e.message : t("Could not create the firm. Retry."));
    } finally {
      setBusy(false);
    }
  }

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const isGst = form.taxType === "GST";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="w-full flex items-center gap-2 px-4 py-3 text-sm text-primary hover:bg-muted font-medium">
          <Plus className="h-4 w-4" /> {t("Create new firm")}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" /> {t("Create new firm")}
          </DialogTitle>
        </DialogHeader>
        {done ? (
          <div className="space-y-3 text-sm">
            <p className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 px-3 py-2 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-300">
              {t("Firm created. Sign in with the admin username and password you set.")}
            </p>
            <Button onClick={() => { setOpen(false); setDone(false); }}>{t("Back to sign in")}</Button>
          </div>
        ) : (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("Firm name")}</Label>
                <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Domain Expansion 3" />
              </div>
              <div className="space-y-1.5">
                <Label>{t("Tax type")}</Label>
                <Select value={form.taxType} onValueChange={(v) => set("taxType", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GST">{t("GST firm")}</SelectItem>
                    <SelectItem value="NON_GST">{t("Non-GST firm")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {isGst ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>{t("GSTIN")}</Label>
                  <Input value={form.gstin} onChange={(e) => set("gstin", e.target.value)} placeholder="27ABCDE1234F1Z5" />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("PAN")}</Label>
                  <Input value={form.pan} onChange={(e) => set("pan", e.target.value)} placeholder="ABCDE1234F" />
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>{t("Exemption reason")}</Label>
                <Input
                  value={form.exemptionReason}
                  onChange={(e) => set("exemptionReason", e.target.value)}
                  placeholder={t("Why tax is not applicable to this firm")}
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("State")}</Label>
                <Input value={form.state} onChange={(e) => set("state", e.target.value)} placeholder={t("Maharashtra")} />
              </div>
              <div className="space-y-1.5">
                <Label>{t("Admin name")}</Label>
                <Input value={form.adminName} onChange={(e) => set("adminName", e.target.value)} placeholder={t("Full name")} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("Admin username")}</Label>
                <Input value={form.adminUsername} onChange={(e) => set("adminUsername", e.target.value)} placeholder="owner" />
              </div>
              <div className="space-y-1.5">
                <Label>{t("Admin password")}</Label>
                <Input
                  type="password"
                  value={form.adminPassword}
                  onChange={(e) => set("adminPassword", e.target.value)}
                  placeholder={t("Min 4 characters")}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">{t("The first account becomes the CEO of this firm.")}</p>
            {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 text-destructive px-3 py-2">{error}</p>}
            <Button onClick={create} disabled={busy} className="w-full h-11 bg-blue-800 hover:bg-blue-900 text-white">
              {busy ? t("Creating...") : t("Create firm")}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
