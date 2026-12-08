/* eslint-disable react-hooks/set-state-in-effect -- notification polling intentionally updates state after mount */
"use client";

import { useCallback, useEffect, useState } from "react";
import { api, fmtDateTime, type Session } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import {
  Bell,
  LogOut,
  Menu,
  MapPin,
  X,
  LayoutDashboard,
  HardDrive,
  FolderKanban,
  ShoppingCart,
  FileText,
  Wallet,
  Landmark,
  ScrollText,
  BarChart3,
  Sparkles,
  FolderOpen,
  Users,
  Settings,
  Building2,
  Layers,
  Truck,
  Receipt,
  PiggyBank,
  Boxes,
  ChevronDown,
  Network,
  BookOpen,
  Megaphone,
  ClipboardCheck,
  CalendarDays,
  CalendarClock,
  Download,
  FilePlus2,
  Recycle,
  UsersRound,
  Presentation,
  PackageSearch,
  UserCog,
} from "lucide-react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ShivAssistant } from "@/components/app/shiv-assistant";
import { BrandMark } from "@/components/app/brand";
import { BottomTabBar } from "@/components/app/bottom-tabs";
import { PortalManifest } from "@/components/app/pwa";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { LanguageSwitcher, useT } from "@/lib/i18n";

/**
 * Every sidebar entry is a leaf SECTION with its own dedicated screen and its
 * own fields. No section mixes another section's UI. AI (Shiv) lives in the
 * header, not the sidebar.
 */
export type SectionId =
  | "dashboard"
  | "approvals-queue"
  | "daily-workbook"
  | "broadcast-tasks"
  | "material-requests"
  | "gate-register"
  | "labor-attendance"
  | "machinery-logbook"
  | "site-petty-cash"
  | "project-hub"
  | "new-project"
  | "site-progress"
  | "milestones"
  | "subcontractors"
  | "project-team"
  | "requirements"
  | "vendor-directory"
  | "purchase-orders"
  | "grn-matching"
  | "vendor-invoices"
  | "vendor-payments"
  | "client-invoices"
  | "receivables-aging"
  | "file-tracker"
  | "client-receipts"
  | "retention-emd"
  | "pnl"
  | "wip-tracker"
  | "advances-emd"
  | "bank-cash"
  | "scrap-income"
  | "payroll"
  | "daybook"
  | "gst-filing"
  | "itc-register"
  | "tds-register"
  | "tax-calendar"
  | "bank-accounts"
  | "loan-management"
  | "emi-calendar"
  | "reports-mis"
  | "reports-financial"
  | "reports-operational"
  | "reports-export"
  | "project-ppt"
  | "document-vault"
  | "alerts-notifications"
  | "accounts"
  | "firm-settings";

export type SidebarItem = {
  section: SectionId;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
};

export type NavGroup = {
  label: string | null;
  items: SidebarItem[];
};

/** PRD v10 leaf-section sidebar tree - GST vs Non-GST variants (GST words never appear in Non-GST). */
export function navGroupsFor(taxType: "GST" | "NON_GST"): NavGroup[] {
  const isGst = taxType === "GST";
  return [
    {
      label: null,
      items: [
        { section: "dashboard", label: "Dashboard", icon: LayoutDashboard },
        { section: "approvals-queue", label: "Approvals Queue", icon: ClipboardCheck },
      ],
    },
    {
      label: "Daily Site Operations",
      items: [
        { section: "daily-workbook", label: "Daily Workbook", icon: BookOpen },
        { section: "broadcast-tasks", label: "Task Broadcast", icon: Megaphone },
        { section: "material-requests", label: "Material Receipt & Issue", icon: Boxes },
        { section: "gate-register", label: "Gate & Weighbridge Log", icon: Truck },
        { section: "labor-attendance", label: "Labor & Mistri Hazri", icon: Users },
        { section: "machinery-logbook", label: "Machinery Logbook", icon: HardDrive },
        { section: "site-petty-cash", label: "Site Petty Cash", icon: Wallet },
      ],
    },
    {
      label: "Vendors & Procurement",
      items: [
        { section: "vendor-directory", label: "Vendor Master Directory", icon: Building2 },
        { section: "purchase-orders", label: "Rate Contracts & POs", icon: ShoppingCart },
        { section: "grn-matching", label: "GRN & 3-Way Matching", icon: Boxes },
        { section: "vendor-invoices", label: "Vendor Invoices & Matching", icon: Receipt },
        { section: "vendor-payments", label: "Vendor Payment Management", icon: Receipt },
      ],
    },
    {
      label: "Client Billing & Vasuli",
      items: [
        {
          section: "client-invoices",
          label: isGst ? "RA Bills & Invoices (GST Format)" : "RA Bills & Invoices (Simple Format)",
          icon: FileText,
        },
        { section: "receivables-aging", label: "Receivables Aging", icon: BarChart3 },
        { section: "file-tracker", label: "Govt File Movement Tracker", icon: FolderKanban },
        { section: "client-receipts", label: "Client Receipts & TDS Certificates", icon: Receipt },
        { section: "retention-emd", label: "Retention Money & EMD Vault", icon: PiggyBank },
      ],
    },
    {
      label: "Finance & Accounting",
      items: [
        {
          section: "pnl",
          label: isGst ? "Project-wise P&L (ex-GST)" : "Project-wise P&L (Gross)",
          icon: Wallet,
        },
        { section: "wip-tracker", label: "Work-In-Progress (WIP) Tracker", icon: BarChart3 },
        { section: "advances-emd", label: "Advances, EMD & Deposits", icon: PiggyBank },
        { section: "bank-cash", label: "Bank & Cash Management", icon: Landmark },
        { section: "scrap-income", label: "Scrap & Waste Income", icon: Recycle },
        { section: "payroll", label: "Staff Payroll", icon: Users },
        { section: "daybook", label: "Daybook / Journal Entries", icon: ScrollText },
      ],
    },
    {
      label: "Tax & Compliance",
      items: isGst
        ? [
            { section: "gst-filing", label: "GST Filing (GSTR-1, 3B, 9)", icon: ScrollText },
            { section: "itc-register", label: "ITC Reconciliation Register", icon: Receipt },
            { section: "tds-register", label: "TDS Deducted & Payable", icon: Landmark },
            { section: "tax-calendar", label: "Tax Calendar", icon: CalendarDays },
          ]
        : [
            { section: "tds-register", label: "TDS Deducted & Payable", icon: Landmark },
            { section: "tax-calendar", label: "Tax Calendar", icon: CalendarDays },
          ],
    },
    {
      label: "Banking & Loans",
      items: [
        { section: "bank-accounts", label: "Bank Account Register", icon: Landmark },
        { section: "loan-management", label: "Loan Management", icon: Building2 },
        { section: "emi-calendar", label: "EMI Calendar & Alerts", icon: CalendarClock },
      ],
    },
    {
      label: "Reports & Analytics",
      items: [
        { section: "reports-mis", label: "Executive MIS Reports", icon: BarChart3 },
        { section: "reports-financial", label: "All Financial Reports", icon: FileText },
        { section: "reports-operational", label: "All Operational Reports", icon: HardDrive },
        { section: "reports-export", label: "Export Center", icon: Download },
        { section: "project-ppt", label: "Project Report PPTs", icon: Presentation },
      ],
    },
    {
      label: null,
      items: [
        { section: "document-vault", label: "Document Vault", icon: FolderOpen },
        { section: "alerts-notifications", label: "Alerts & Notifications", icon: Bell },
      ],
    },
    {
      label: "Projects",
      items: [
        { section: "project-hub", label: "Project Hub", icon: FolderKanban },
        { section: "new-project", label: "New Project", icon: FilePlus2 },
        { section: "site-progress", label: "Site Progress & Photos", icon: MapPin },
        { section: "milestones", label: "Custom Milestone Tracker", icon: Layers },
        { section: "subcontractors", label: "Sub-Contractor Management", icon: Network },
        { section: "project-team", label: "Team & Project Assignment", icon: UsersRound },
        { section: "requirements", label: "Requirements & Masters", icon: PackageSearch },
      ],
    },
    {
      label: "Settings",
      items: [
        { section: "accounts", label: "All Accounts & Logins", icon: UserCog },
        { section: "firm-settings", label: "Firm Profile & Preferences", icon: Settings },
      ],
    },
  ];
}

/** Sections that require a selected project (one firm, one project context at a time). */
export const PROJECT_SECTIONS: ReadonlySet<string> = new Set([
  "dashboard",
  "daily-workbook",
  "broadcast-tasks",
  "material-requests",
  "gate-register",
  "labor-attendance",
  "machinery-logbook",
  "site-petty-cash",
  "site-progress",
  "milestones",
  "subcontractors",
  "project-team",
  "requirements",
  "purchase-orders",
  "grn-matching",
  "vendor-invoices",
  "vendor-payments",
  "client-invoices",
  "receivables-aging",
  "file-tracker",
  "client-receipts",
  "retention-emd",
  "pnl",
  "wip-tracker",
  "advances-emd",
  "scrap-income",
  "daybook",
  "document-vault",
  "reports-mis",
  "reports-financial",
  "reports-operational",
  "reports-export",
  "project-ppt",
]);

/** Which sidebar sections each admin-side role can open (PRD permission matrix). */
export function sectionsForRole(role: string): SectionId[] {
  const all = navGroupsFor("GST").flatMap((g) => g.items.map((i) => i.section));
  if (role === "CEO") return all;
  if (role === "FINANCE" || role === "AUDITOR") {
    return all.filter((s) => s !== "accounts");
  }
  if (role === "MANAGER") {
    return [
      "dashboard",
      "daily-workbook",
      "broadcast-tasks",
      "material-requests",
      "gate-register",
      "labor-attendance",
      "machinery-logbook",
      "site-petty-cash",
      "project-hub",
      "new-project",
      "site-progress",
      "milestones",
      "subcontractors",
      "project-team",
      "requirements",
      "vendor-directory",
      "purchase-orders",
      "grn-matching",
      "vendor-invoices",
      "project-ppt",
    ];
  }
  return ["dashboard"];
}

export const SECTION_TITLES: Record<SectionId, string> = {
  dashboard: "Dashboard",
  "approvals-queue": "Approvals Queue",
  "daily-workbook": "Daily Workbook",
  "broadcast-tasks": "Task Broadcast",
  "material-requests": "Material Receipt & Issue",
  "gate-register": "Gate & Weighbridge Log",
  "labor-attendance": "Labor & Mistri Hazri",
  "machinery-logbook": "Machinery Logbook",
  "site-petty-cash": "Site Petty Cash",
  "project-hub": "Project Hub",
  "new-project": "New Project",
  "site-progress": "Site Progress & Photos",
  milestones: "Custom Milestone Tracker",
  subcontractors: "Sub-Contractor Management",
  "project-team": "Team & Project Assignment",
  requirements: "Requirements & Masters",
  "vendor-directory": "Vendor Master Directory",
  "purchase-orders": "Rate Contracts & POs",
  "grn-matching": "GRN & 3-Way Matching",
  "vendor-invoices": "Vendor Invoices & Matching",
  "vendor-payments": "Vendor Payment Management",
  "client-invoices": "RA Bills & Invoices",
  "receivables-aging": "Receivables Aging",
  "file-tracker": "Govt File Movement Tracker",
  "client-receipts": "Client Receipts & TDS Certificates",
  "retention-emd": "Retention Money & EMD Vault",
  pnl: "Project-wise P&L",
  "wip-tracker": "Work-In-Progress (WIP) Tracker",
  "advances-emd": "Advances, EMD & Deposits",
  "bank-cash": "Bank & Cash Management",
  "scrap-income": "Scrap & Waste Income",
  payroll: "Staff Payroll",
  daybook: "Daybook / Journal Entries",
  "gst-filing": "GST Filing (GSTR-1, 3B, 9)",
  "itc-register": "ITC Reconciliation Register",
  "tds-register": "TDS Deducted & Payable",
  "tax-calendar": "Tax Calendar",
  "bank-accounts": "Bank Account Register",
  "loan-management": "Loan Management",
  "emi-calendar": "EMI Calendar & Alerts",
  "reports-mis": "Executive MIS Reports",
  "reports-financial": "All Financial Reports",
  "reports-operational": "All Operational Reports",
  "reports-export": "Export Center",
  "project-ppt": "Project Report PPTs",
  "document-vault": "Document Vault",
  "alerts-notifications": "Alerts & Notifications",
  accounts: "All Accounts & Logins",
  "firm-settings": "Firm Profile & Preferences",
};

type NotificationRow = {
  id: string;
  title: string;
  message: string;
  type: string;
  readAt: string | null;
  createdAt: string;
};

export type ProjectRef = { id: string; name: string; code: string; isMirror?: boolean };

export function FirmBadge({ firm }: { firm: NonNullable<Session["firm"]> }) {
  const isGst = firm.taxType === "GST";
  return (
    <span className="flex items-center gap-2 min-w-0">
      <span className="truncate text-sm font-semibold text-foreground hidden min-[420px]:inline">{firm.name}</span>
      <Badge
        className={
          isGst
            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 border border-emerald-500/30"
            : "bg-muted text-foreground hover:bg-muted border border-border"
        }
      >
        {isGst ? "GST Firm" : "Non-GST Firm"}
      </Badge>
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const t = useT();
  const map: Record<string, string> = {
    ACTIVE: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30",
    COMPLETED: "bg-muted text-foreground border border-border",
    ON_HOLD: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
    PLANNING: "bg-muted text-muted-foreground border border-border",
    PENDING: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
    APPROVED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30",
    REJECTED: "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30",
    FULFILLED: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30",
    OVERDUE: "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30",
    PAID: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30",
    PART_PAID: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
    ISSUED: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30",
    CRITICAL: "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30",
    URGENT: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
    NORMAL: "bg-muted text-muted-foreground border border-border",
    HIGH: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
    OPEN: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
    RESPONDED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30",
    IN_PROGRESS: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30",
    IDLE: "bg-muted text-muted-foreground border border-border",
    MAINTENANCE: "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30",
    MATCHED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30",
    MISMATCH: "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30",
    SENT: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30",
    DELIVERED: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30",
    SENT_TO_VENDOR: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
    ACCEPTED_BY_VENDOR: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30",
    IN_TRANSIT: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30",
    RECEIVED_AT_SITE: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30",
    REGISTERED: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30",
    RECORDED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30",
    CLOSED: "bg-muted text-foreground border border-border",
    LOW: "bg-muted text-muted-foreground border border-border",
  };
  const cls = map[status] ?? "bg-muted text-muted-foreground border border-border";
  const translated = t(status);
  return <Badge className={`${cls} hover:bg-inherit`}>{translated !== status ? translated : status.replace(/_/g, " ")}</Badge>;
}

export function AppShell({
  session,
  current,
  onNavChange,
  onSignOut,
  title,
  projects,
  selectedProjectId,
  onProjectChange,
  taxType,
  hideSidebar,
  allowedSections,
  gate,
  onExitProject,
  mobileTabs,
  portalKey,
  children,
}: {
  session: Session;
  current: SectionId;
  onNavChange: (s: SectionId) => void;
  onSignOut: () => void;
  title: string;
  projects: ProjectRef[];
  selectedProjectId: string | null;
  onProjectChange: (id: string) => void;
  taxType: "GST" | "NON_GST";
  hideSidebar?: boolean;
  allowedSections?: SectionId[];
  /** Project-selection gate: full screen, no sidebar, no Shiv until a project is entered. */
  gate?: boolean;
  /** Header button that returns to the project-selection screen. */
  onExitProject?: () => void;
  /** Phone app chrome: bottom tabs shown on small screens (desktop keeps the sidebar). */
  mobileTabs?: Array<{ section: SectionId; label: string; icon: React.ComponentType<{ className?: string }> }>;
  /** Portal key for the installed-app manifest (per-team app identity). */
  portalKey?: string;
  children: React.ReactNode;
}) {
  const t = useT();
  const firm = session.firm!;
  const [openNotif, setOpenNotif] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [unread, setUnread] = useState(session.unreadNotifications ?? 0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [shivOpen, setShivOpen] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const data = await api<{ notifications: NotificationRow[] }>("/api/notifications");
      setNotifications(data.notifications);
      setUnread(data.notifications.filter((n) => !n.readAt).length);
    } catch {
      /* silent refresh */
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const t = setInterval(loadNotifications, 30000);
    return () => clearInterval(t);
  }, [loadNotifications]);

  async function markAllRead() {
    try {
      await api("/api/notifications", { method: "POST" });
      setUnread(0);
      loadNotifications();
    } catch {
      toast.error("Could not mark notifications read");
    }
  }

  const allGroups = navGroupsFor(taxType);
  const groups = allowedSections
    ? allGroups
        .map((g) => ({ ...g, items: g.items.filter((i) => allowedSections.includes(i.section)) }))
        .filter((g) => g.items.length > 0)
    : allGroups;
  const selectedProject = projects.find((p) => p.id === selectedProjectId) ?? null;

  const sidebarNav = hideSidebar ? null : (
    <nav aria-label="Main navigation" className="flex flex-col gap-3 p-3 pb-8">
      {groups.map((group, gi) => (
        <div key={gi} className="flex flex-col gap-0.5">
          {group.label && (
            <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70">
              {t(group.label)}
            </p>
          )}
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = current === item.section;
            return (
              <button
                key={item.section}
                onClick={() => {
                  onNavChange(item.section);
                  setMobileOpen(false);
                }}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2 text-left rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-blue-800 text-white"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {Icon && <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-white" : "text-muted-foreground/70"}`} />}
                <span className="leading-snug">{t(item.label)}</span>
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const projectSelector = (
    <Select value={selectedProjectId ?? ""} onValueChange={(v) => { if (v) onProjectChange(v); }}>
      <SelectTrigger
        size="sm"
        className="w-9 sm:w-[240px] justify-center sm:justify-between gap-1.5 bg-muted/50 border-border"
        aria-label="Select project context"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <Building2 className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
          <span className="truncate hidden sm:inline">
            {selectedProject ? selectedProject.name : <span className="text-muted-foreground">{t("Select Project")}</span>}
          </span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 opacity-50 shrink-0 hidden sm:inline" />
      </SelectTrigger>
      <SelectContent>
        {projects.map((p) => (
          <SelectItem key={p.id} value={p.id}>
            {p.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const role = session.user?.role ?? "";

  return (
    <div className="min-h-[100dvh] flex flex-col bg-muted">
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-card border-b border-border">
        <div className="flex items-center gap-3 px-4 sm:px-6 h-14">
          {/* Mobile nav */}
          {!hideSidebar && !gate && (
            <div className="md:hidden">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Open navigation">
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="p-0 w-72 overflow-y-auto">
                  <SheetTitle className="flex items-center gap-2 px-4 pt-4">
                    <BrandMark className="h-6 w-6" /> DE-CPM
                  </SheetTitle>
                  {sidebarNav}
                </SheetContent>
              </Sheet>
            </div>
          )}

          <div className="flex items-center gap-2 min-w-0">
            <BrandMark className="hidden md:block h-8 w-8 shrink-0" />
            <FirmBadge firm={firm} />
          </div>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <div className="hidden min-[420px]:inline-flex shrink-0">
              <LanguageSwitcher />
            </div>
            <ThemeToggle className="shrink-0" />
            {(gate || !hideSidebar) && projectSelector}
            {/* Back to project selection (only when a project is active) */}
            {!gate && !hideSidebar && onExitProject && selectedProjectId && (
              <Button
                variant="outline"
                size="sm"
                onClick={onExitProject}
                aria-label="Change project"
                title="Back to project selection"
                className="gap-1.5 shrink-0"
              >
                <FolderKanban className="h-4 w-4" />
                <span className="hidden lg:inline">{t("Projects")}</span>
              </Button>
            )}
            {/* Shiv AI assistant - header button, opens the right drawer (admin-side only) */}
            {!hideSidebar && !gate && (
              <Button
                size="sm"
                onClick={() => setShivOpen(true)}
                aria-label="Open Shiv AI assistant"
                className="gap-1.5 bg-blue-950 hover:bg-blue-900 text-white shrink-0"
              >
                <Sparkles className="h-4 w-4" />
                <span className="hidden sm:inline">Shiv</span>
              </Button>
            )}
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Notifications, ${unread} unread`}
                onClick={() => setOpenNotif(true)}
              >
                <Bell className="h-5 w-5" />
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold flex items-center justify-center">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Button>
            </div>
            <div className="hidden sm:block text-right leading-tight mr-1">
              <p className="text-sm font-medium text-foreground">{session.user?.name}</p>
              <p className="text-[11px] text-muted-foreground">{role.replace(/_/g, " ")}</p>
            </div>
            <Button variant="outline" size="sm" onClick={onSignOut} className="gap-1.5">
              <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">{t("Sign out")}</span>
            </Button>
          </div>
        </div>
        {selectedProject && (
          <div className="px-4 sm:px-6 pb-1.5 -mt-0.5">
            <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {t("Working in project context")}:{" "}
              <span className="font-medium text-foreground">{selectedProject.name}</span>
              <span className="text-muted-foreground/70">({selectedProject.code})</span>
            </p>
          </div>
        )}
      </header>

      <div className="flex flex-1">
        {/* Desktop sidebar */}
        {!hideSidebar && !gate && (
          <aside className="hidden md:block w-64 shrink-0 border-r border-border bg-card">
            <div className="sticky top-14 max-h-[calc(100dvh-3.5rem)] overflow-y-auto">{sidebarNav}</div>
          </aside>
        )}

        {/* Content */}
        <main className={mobileTabs ? "flex-1 min-w-0 px-4 sm:px-6 py-6 pb-28 md:pb-6" : "flex-1 min-w-0 px-4 sm:px-6 py-6"}>
          <div className="max-w-6xl mx-auto">
            {!gate && (
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">{t(title)}</h1>
                {selectedProject && (
                  <p className="text-xs text-muted-foreground">
                    {t("Showing data for")} <span className="font-medium text-foreground">{selectedProject.name}</span>
                  </p>
                )}
              </div>
            )}
            {children}
          </div>
        </main>
      </div>

      {/* Sticky footer */}
      <footer className="mt-auto border-t border-border bg-card px-4 sm:px-6 py-2.5 text-[11px] text-muted-foreground flex flex-wrap items-center justify-between gap-2 mb-14 md:mb-0">
        <span>{t("DE-CPM — firm login, project selection, one command center. All actions are audit-logged.")}</span>
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <MapPin className="h-3 w-3" /> {t("Photos carry GPS and timestamp where permitted")}
          </span>
        </span>
      </footer>

      {/* Per-portal app identity when this shell hosts a team app */}
      <PortalManifest portal={portalKey ?? "app"} />

      {/* Shiv AI drawer (right side) */}
      <ShivAssistant
        open={shivOpen}
        onOpenChange={setShivOpen}
        projectId={selectedProjectId}
        projectName={selectedProject?.name ?? null}
        canChat={["CEO", "FINANCE", "AUDITOR"].includes(role)}
      />

      {/* Phone bottom tabs (manager pocket app); More opens the full nav sheet */}
      {mobileTabs && (
        <BottomTabBar
          className="md:hidden"
          tabs={[
            ...mobileTabs.map((m) => ({ key: m.section as string, label: m.label, icon: m.icon })),
            { key: "__more", label: t("More"), icon: Menu },
          ]}
          active={mobileTabs.some((m) => m.section === current) ? (current as string) : "__more"}
          onChange={(k) => {
            if (k === "__more") setMobileOpen(true);
            else onNavChange(k as SectionId);
          }}
        />
      )}

      {/* Notifications */}
      {openNotif && (
        <div className="fixed inset-0 z-50 flex justify-end bg-stone-950/50" onClick={() => setOpenNotif(false)}>
          <div
            className="w-full max-w-sm h-full bg-card shadow-xl flex flex-col"
            role="dialog"
            aria-label="Notifications"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <p className="font-semibold text-foreground">{t("Notifications")}</p>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" onClick={markAllRead} disabled={unread === 0}>
                  {t("Mark all read")}
                </Button>
                <Button variant="ghost" size="icon" aria-label="Close notifications" onClick={() => setOpenNotif(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-border/60 max-h-[calc(100dvh-56px)]">
              {notifications.length === 0 && (
                <p className="text-sm text-muted-foreground p-6 text-center">
                  {t("Nothing yet. Alerts from approvals, machines and compliance appear here.")}
                </p>
              )}
              {notifications.map((n) => (
                <div key={n.id} className={`p-4 ${n.readAt ? "opacity-60" : ""}`}>
                  <p className="text-sm font-medium text-foreground">{n.title}</p>
                  <p className="text-sm text-muted-foreground mt-0.5">{n.message}</p>
                  <p className="text-[11px] text-muted-foreground/70 mt-1">{fmtDateTime(n.createdAt)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
