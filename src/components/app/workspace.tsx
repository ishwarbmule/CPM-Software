"use client";

/**
 * DE-CPM workspace (shared by all commercial editions).
 * The page route owns the edition: /app (demo), /real/one-time/app, /real/saas/app.
 * Everything else - session, sections, consoles - is edition-agnostic; the API
 * layer routes each request to the edition database via the session token.
 */

import { Suspense, useCallback, useEffect, useState } from "react";
import { BrandMark } from "@/components/app/brand";
import { Boxes, ClipboardCheck, LayoutDashboard, Users } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, clearStoredToken, type Session } from "@/lib/client";
import { AppShell, SECTION_TITLES, sectionsForRole, type SectionId, type ProjectRef } from "@/components/app/shell";
import { ProjectHub } from "@/components/app/admin/project-hub";
import { WorkbenchSectionPlaceholder } from "@/components/app/sections/placeholder";
import { SitePettyCashSection } from "@/components/app/sections/site-petty-cash";
import { DailyWorkbookSection } from "@/components/app/sections/daily-workbook";
import { BroadcastTasksSection } from "@/components/app/sections/broadcast-tasks";
import { MaterialRequestsSection } from "@/components/app/sections/material-requests";
import { GateRegisterSection } from "@/components/app/sections/gate-register";
import { LaborAttendanceSection } from "@/components/app/sections/labor-attendance";
import { MachineryLogbookSection } from "@/components/app/sections/machinery-logbook";
import { DashboardSection } from "@/components/app/sections/dashboard";
import { ApprovalsQueueSection } from "@/components/app/sections/approvals-queue";
import { NewProjectSection } from "@/components/app/sections/new-project";
import { SiteProgressSection } from "@/components/app/sections/site-progress";
import { MilestonesSection } from "@/components/app/sections/milestones";
import { SubcontractorsSection } from "@/components/app/sections/subcontractors";
import { ProjectTeamSection } from "@/components/app/sections/project-team";
import { VendorDirectorySection } from "@/components/app/sections/vendor-directory";
import { PurchaseOrdersSection } from "@/components/app/sections/purchase-orders";
import { GrnMatchingSection } from "@/components/app/sections/grn-matching";
import { VendorInvoicesSection } from "@/components/app/sections/vendor-invoices";
import { VendorPaymentsSection } from "@/components/app/sections/vendor-payments";
import { ClientInvoicesSection } from "@/components/app/sections/client-invoices";
import { ReceivablesAgingSection } from "@/components/app/sections/receivables-aging";
import { FileTrackerSection } from "@/components/app/sections/file-tracker";
import { ClientReceiptsSection } from "@/components/app/sections/client-receipts";
import { RetentionEmdSection } from "@/components/app/sections/retention-emd";
import { DocumentVaultSection } from "@/components/app/sections/document-vault";
import { AlertsNotificationsSection } from "@/components/app/sections/alerts-notifications";
import { PnlSection } from "@/components/app/sections/pnl";
import { WipTrackerSection } from "@/components/app/sections/wip-tracker";
import { AdvancesEmdSection } from "@/components/app/sections/advances-emd";
import { BankCashSection } from "@/components/app/sections/bank-cash";
import { ScrapIncomeSection } from "@/components/app/sections/scrap-income";
import { PayrollSection } from "@/components/app/sections/payroll";
import { DaybookSection } from "@/components/app/sections/daybook";
import { GstFilingSection } from "@/components/app/sections/gst-filing";
import { ItcRegisterSection } from "@/components/app/sections/itc-register";
import { TdsRegisterSection } from "@/components/app/sections/tds-register";
import { TaxCalendarSection } from "@/components/app/sections/tax-calendar";
import { BankAccountsSection } from "@/components/app/sections/bank-accounts";
import { LoanManagementSection } from "@/components/app/sections/loan-management";
import { EmiCalendarSection } from "@/components/app/sections/emi-calendar";
import { ReportsCenterSection } from "@/components/app/sections/reports-center";
import { ProjectPptSection } from "@/components/app/sections/project-ppt";
import { RequirementsSection } from "@/components/app/sections/requirements";
import { AccountsSection } from "@/components/app/sections/accounts";
import { FirmSettingsSection } from "@/components/app/sections/firm-settings";
import { AdminConsole } from "@/components/app/admin-console";
import { AnalystConsole } from "@/components/app/analyst-console";
import { ManagerView } from "@/components/app/manager-view";
import { EngineerView } from "@/components/app/engineer-view";
import { OperatorView } from "@/components/app/operator-view";
import { useT } from "@/lib/i18n";

export type WorkspacePaths = {
  /** Where unauthenticated users are sent (this edition's sign-in screen). */
  loginPath?: string;
  /** This edition's workspace root (used when exiting the admin panel). */
  appPath?: string;
};

export function AppWorkspace({ loginPath = "/login", appPath = "/app" }: WorkspacePaths) {
  const t = useT();
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [current, setCurrent] = useState<SectionId>("project-hub");
  const [projects, setProjects] = useState<ProjectRef[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [hubRefresh, setHubRefresh] = useState(0);
  // Dedicated portal URL the visitor arrived on (/app?portal=admin). Drives the
  // separate admin console; analyst accounts always land in their own console.
  // Reactive: read from the router so soft navigations (sign-in redirects) work.
  const searchParams = useSearchParams();
  const portal = searchParams.get("portal") ?? searchParams.get("login");

  const refreshSession = useCallback(async () => {
    try {
      const me = await api<Session>("/api/auth/me");
      setSession(me);
    } catch {
      setSession({ authenticated: false });
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  // Projects list for the top-bar selector and the hub (admin-side roles only).
  const loadProjects = useCallback(async () => {
    if (!session?.authenticated || !session.user) return;
    const role = session.user.role;
    if (["SITE_ENGINEER", "SUPERVISOR", "MACHINE_OPERATOR"].includes(role)) return;
    try {
      const data = await api<{ projects: ProjectRef[] }>("/api/projects");
      setProjects(
        data.projects.map((p: ProjectRef & { isMirror?: boolean }) => ({
          id: p.id,
          name: p.name,
          code: p.code,
          isMirror: p.isMirror ?? false,
        }))
      );
    } catch {
      /* silent */
    }
  }, [session?.authenticated, session?.user?.id, session?.user?.role]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  // Reset the active section whenever the signed-in user changes (no state leaks across sessions).
  useEffect(() => {
    setCurrent("project-hub");
    setSelectedProjectId(null);
  }, [session?.user?.id]);

  async function signOut() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      /* clearing locally regardless */
    }
    clearStoredToken();
    setSession({ authenticated: false });
    router.replace(loginPath);
  }

  if (checking) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-muted">
        <div className="animate-pulse flex flex-col items-center gap-3">
          <BrandMark className="h-12 w-12" />
          <p className="text-sm text-muted-foreground">{t("Loading DE-CPM...")}</p>
        </div>
      </div>
    );
  }

  if (!session?.authenticated || !session.user || !session.firm) {
    // Not signed in: back to this edition's sign-in screen.
    if (!checking) {
      router.replace(loginPath);
    }
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-muted">
        <div className="animate-pulse flex flex-col items-center gap-3">
          <BrandMark className="h-12 w-12" />
          <p className="text-sm text-muted-foreground">{t("Loading DE-CPM...")}</p>
        </div>
      </div>
    );
  }

  const role = session.user.role;
  const taxType = session.firm.taxType;

  // Reports & Analysis portal: the analyst account always lands in its own
  // read-only console (whether it arrived via /login/analyst or not).
  if (role === "ANALYST") {
    return <AnalystConsole session={session} onSignOut={signOut} />;
  }

  // Separate admin panel: only reachable when the owner signed in on /login/admin
  // (the workspace URL keeps the ?portal=admin marker).
  if (portal === "admin" && role === "CEO") {
    return (
      <AdminConsole
        session={session}
        onSignOut={signOut}
        onExitPanel={() => {
          router.replace(appPath);
          setCurrent("project-hub");
        }}
      />
    );
  }

  // Field-role single-screen apps (each team's application pushes data up to the admin panel)
  if (role === "SITE_ENGINEER" || role === "SUPERVISOR") {
    return (
      <AppShell
        session={session}
        current={"dashboard" as SectionId}
        onNavChange={() => {}}
        onSignOut={signOut}
        title={t("Site Engineer App")}
        projects={[]}
        selectedProjectId={null}
        onProjectChange={() => {}}
        taxType={taxType}
        hideSidebar
      >
        <EngineerView userId={session.user.id} isSupervisor={role === "SUPERVISOR"} />
      </AppShell>
    );
  }
  if (role === "MACHINE_OPERATOR") {
    return (
      <AppShell
        session={session}
        current={"dashboard" as SectionId}
        onNavChange={() => {}}
        onSignOut={signOut}
        title={t("Operator App")}
        projects={[]}
        selectedProjectId={null}
        onProjectChange={() => {}}
        taxType={taxType}
        hideSidebar
      >
        <OperatorView userName={session.user.name} />
      </AppShell>
    );
  }

  // Admin software: CEO / MANAGER / FINANCE / AUDITOR
  const allowed = sectionsForRole(role);
  const userName = session.user.name;

  // Prevent opening a section the role cannot access (e.g. after a role-scoped nav reset).
  const safeCurrent: SectionId = allowed.includes(current) ? current : "project-hub";

  // Mandatory project-selection gate: until a project is entered, the whole screen is the
  // project selector (one firm - one project - its own data, nothing mixed up).
  const gate = !selectedProjectId;

  // The open project may be a one-way mirror from the GST firm (non-GST firms only):
  // mirrored copies are read-only, so write forms switch to a clear notice.
  const selectedIsMirror = projects.find((p) => p.id === selectedProjectId)?.isMirror ?? false;

  const shared = {
    session,
    projectId: selectedProjectId ?? "",
    taxType,
    isMirror: selectedIsMirror,
  };

  function renderSection(): React.ReactNode {
    if (gate) {
      if (safeCurrent === "new-project") {
        return (
          <NewProjectSection
            {...shared}
            onCreated={() => {
              setHubRefresh((k) => k + 1);
              loadProjects();
              setCurrent("project-hub");
            }}
          />
        );
      }
      return (
        <ProjectHub
          userName={userName}
          taxType={taxType}
          notice={
            safeCurrent !== "project-hub"
              ? `${t("Select a project to open")} ${SECTION_TITLES[safeCurrent]}. ${t("All its data will follow that project only.")}`
              : undefined
          }
          refreshKey={hubRefresh}
          onEnterProject={(id) => {
            setSelectedProjectId(id);
            setCurrent("dashboard");
          }}
          onCreateProject={() => setCurrent("new-project")}
        />
      );
    }

    switch (safeCurrent) {
      case "project-hub":
        return (
          <ProjectHub
            userName={userName}
            taxType={taxType}
            refreshKey={hubRefresh}
            onEnterProject={(id) => {
              setSelectedProjectId(id);
              setCurrent("dashboard");
            }}
            onCreateProject={() => setCurrent("new-project")}
          />
        );
      case "new-project":
        return (
          <NewProjectSection
            {...shared}
            onCreated={() => {
              setHubRefresh((k) => k + 1);
              loadProjects();
            }}
          />
        );
      case "dashboard":
        return role === "MANAGER" ? (
          <ManagerView userName={userName} projectId={selectedProjectId} />
        ) : (
          <DashboardSection {...shared} />
        );
      case "approvals-queue":
        return <ApprovalsQueueSection {...shared} />;
      // Daily Site Operations
      case "daily-workbook":
        return <DailyWorkbookSection {...shared} />;
      case "broadcast-tasks":
        return <BroadcastTasksSection {...shared} />;
      case "material-requests":
        return <MaterialRequestsSection {...shared} />;
      case "gate-register":
        return <GateRegisterSection {...shared} />;
      case "labor-attendance":
        return <LaborAttendanceSection {...shared} />;
      case "machinery-logbook":
        return <MachineryLogbookSection {...shared} />;
      case "site-petty-cash":
        return <SitePettyCashSection {...shared} />;
      // Projects
      case "site-progress":
        return <SiteProgressSection {...shared} />;
      case "milestones":
        return <MilestonesSection {...shared} />;
      case "subcontractors":
        return <SubcontractorsSection {...shared} />;
      case "project-team":
        return <ProjectTeamSection {...shared} />;
      case "requirements":
        return <RequirementsSection {...shared} />;
      // Procurement
      case "vendor-directory":
        return <VendorDirectorySection {...shared} />;
      case "purchase-orders":
        return <PurchaseOrdersSection {...shared} />;
      case "grn-matching":
        return <GrnMatchingSection {...shared} />;
      case "vendor-invoices":
        return <VendorInvoicesSection {...shared} />;
      case "vendor-payments":
        return <VendorPaymentsSection {...shared} />;
      // Billing
      case "client-invoices":
        return <ClientInvoicesSection {...shared} />;
      case "receivables-aging":
        return <ReceivablesAgingSection {...shared} />;
      case "file-tracker":
        return <FileTrackerSection {...shared} />;
      case "client-receipts":
        return <ClientReceiptsSection {...shared} />;
      case "retention-emd":
        return <RetentionEmdSection {...shared} />;
      case "document-vault":
        return <DocumentVaultSection {...shared} />;
      // Finance
      case "pnl":
        return <PnlSection {...shared} />;
      case "wip-tracker":
        return <WipTrackerSection {...shared} />;
      case "advances-emd":
        return <AdvancesEmdSection {...shared} />;
      case "bank-cash":
        return <BankCashSection {...shared} />;
      case "scrap-income":
        return <ScrapIncomeSection {...shared} />;
      case "payroll":
        return <PayrollSection {...shared} />;
      case "daybook":
        return <DaybookSection {...shared} />;
      // Tax
      case "gst-filing":
        return <GstFilingSection {...shared} />;
      case "itc-register":
        return <ItcRegisterSection {...shared} />;
      case "tds-register":
        return <TdsRegisterSection {...shared} />;
      case "tax-calendar":
        return <TaxCalendarSection {...shared} />;
      // Banking
      case "bank-accounts":
        return <BankAccountsSection {...shared} />;
      case "loan-management":
        return <LoanManagementSection {...shared} />;
      case "emi-calendar":
        return <EmiCalendarSection {...shared} />;
      // Reports
      case "reports-mis":
        return <ReportsCenterSection {...shared} category="MIS" />;
      case "reports-financial":
        return <ReportsCenterSection {...shared} category="FINANCIAL" />;
      case "reports-operational":
        return <ReportsCenterSection {...shared} category="OPERATIONAL" />;
      case "reports-export":
        return <ReportsCenterSection {...shared} category="EXPORT" />;
      case "project-ppt":
        return <ProjectPptSection {...shared} />;
      // Top-level
      case "alerts-notifications":
        return <AlertsNotificationsSection {...shared} />;
      case "accounts":
        return role === "CEO" ? (
          <AccountsSection {...shared} />
        ) : (
          <p className="text-sm text-muted-foreground bg-card rounded-lg border border-border px-4 py-6 text-center">
            {t("Account management is available to the CEO only.")}
          </p>
        );
      case "firm-settings":
        return <FirmSettingsSection {...shared} />;
      default:
        return <WorkbenchSectionPlaceholder title={SECTION_TITLES[safeCurrent]} />;
    }
  }

  const title = gate
    ? t("Select Project")
    : safeCurrent === "project-hub"
      ? t("Project Hub")
      : SECTION_TITLES[safeCurrent];

  return (
    <AppShell
      session={session}
      current={safeCurrent}
      onNavChange={setCurrent}
      onSignOut={signOut}
      title={title}
      projects={projects}
      selectedProjectId={selectedProjectId}
      onProjectChange={(id) => {
        setSelectedProjectId(id);
        if (gate || safeCurrent === "project-hub") {
          setCurrent("dashboard");
        }
      }}
      taxType={taxType}
      allowedSections={allowed}
      gate={gate}
      mobileTabs={
        role === "MANAGER"
          ? [
              { section: "dashboard" as const, label: "Home", icon: LayoutDashboard },
              { section: "approvals-queue" as const, label: "Approvals", icon: ClipboardCheck },
              { section: "material-requests" as const, label: "Materials", icon: Boxes },
              { section: "labor-attendance" as const, label: "Attendance", icon: Users },
            ]
          : undefined
      }
      portalKey={role === "MANAGER" ? "manager" : undefined}
      onExitProject={() => {
        setSelectedProjectId(null);
        setCurrent("project-hub");
      }}
    >
      {renderSection()}
    </AppShell>
  );
}
