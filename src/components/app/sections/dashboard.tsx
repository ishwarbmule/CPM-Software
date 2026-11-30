"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api, compactMoney, fmtDate, fmtDateTime } from "@/lib/client";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/app/shell";
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  ClipboardCheck,
  Clock,
  Flame,
  Landmark,
  ListChecks,
  RefreshCw,
  Tractor,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import type { SectionProps } from "./workbench";

type DeadlineType = "MILESTONE" | "INVOICE" | "EMI" | "DOCUMENT";

type DashPayload = {
  kpis: Record<string, number>;
  projects: Array<{
    id: string;
    name: string;
    code: string;
    status: string;
    progress: number;
    milestonesDone: number;
    milestonesTotal: number;
    atRisk: boolean;
    contractValue?: number;
  }>;
  alerts: {
    overdueInvoices: Array<{
      invoiceNo: string;
      project: string;
      dueDate: string | null;
      daysOverdue: number;
      outstanding?: number;
    }>;
    docsExpiring: Array<{ name: string; project: string; expiryDate: string }>;
  };
  cashFlow?: { bankBalance: number; receivables: number; payables: number; freeCash: number };
  machineStatus?: { running: number; idle: number; maintenance: number; varianceFlags: number; inTransit?: number };
  deadlines?: Array<{ label: string; date: string; type: DeadlineType }>;
};

type ApprovalRow = {
  id: string;
  type: string;
  title: string;
  amount: number | null;
  status: string;
  projectId: string | null;
  projectName: string | null;
  requestedBy: string;
  requestedAt: string;
  decidedAt: string | null;
};

type LoadedDash = { projectId: string; data: DashPayload };

const TYPE_LABELS: Record<string, string> = {
  MATERIAL_REQUEST: "Material request",
  PURCHASE_ORDER: "Purchase order",
  PETTY_CASH_REFILL: "Petty cash refill",
  FUEL_REQUEST: "Fuel request",
  GATE_PASS_OUT: "Gate pass (out)",
  SUBCONTRACTOR_BILL: "Subcontractor bill",
  SCRAP_SALE: "Scrap sale",
  VENDOR_PAYMENT: "Vendor payment",
  EXPENSE: "Expense",
  OTHER: "Request",
};

const TYPE_CHIP: Record<string, string> = {
  MATERIAL_REQUEST: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30",
  PURCHASE_ORDER: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30",
  PETTY_CASH_REFILL: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  FUEL_REQUEST: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30",
  GATE_PASS_OUT: "bg-muted text-muted-foreground border-border",
  SUBCONTRACTOR_BILL: "bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/30",
  SCRAP_SALE: "bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/30",
  VENDOR_PAYMENT: "bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-500/30",
  EXPENSE: "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30",
  OTHER: "bg-muted text-muted-foreground border-border",
};

const DEADLINE_CHIP: Record<DeadlineType, string> = {
  MILESTONE: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
  INVOICE: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  EMI: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
  DOCUMENT: "bg-muted text-muted-foreground border-border",
};

function typeLabel(type: string): string {
  return TYPE_LABELS[type] ?? type.charAt(0) + type.slice(1).replace(/_/g, " ").toLowerCase();
}

function typeChip(type: string): string {
  return TYPE_CHIP[type] ?? "bg-muted text-muted-foreground border-border";
}

function deadlineChipLabel(type: DeadlineType): string {
  if (type === "EMI") return "EMI";
  return type.charAt(0) + type.slice(1).toLowerCase();
}

function daysLeftBadge(date: string, t: (en: string) => string) {
  const d = Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
  const label = d <= 0 ? t("Today") : d === 1 ? t("Tomorrow") : t("${n}d left").replace("${n}", String(d));
  const cls =
    d <= 1
      ? "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30"
      : d <= 3
        ? "bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/30"
        : d <= 7
          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
          : "bg-muted text-muted-foreground border border-border";
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${cls}`}>{label}</span>;
}

function KpiTile({ label, value, icon, tone }: { label: string; value: string; icon: ReactNode; tone?: string }) {
  return (
    <div className="bg-card rounded-xl border border-border px-4 py-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        {label}
      </p>
      <p className={`mt-1.5 text-xl font-bold tabular-nums tracking-tight ${tone ?? "text-foreground"}`}>{value}</p>
    </div>
  );
}

function CountChip({ label, count, cls, icon }: { label: string; count: number; cls: string; icon?: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${cls}`}>
      {icon}
      {label}
      <span className="font-bold tabular-nums">{count}</span>
    </span>
  );
}

function CardShell({ title, icon, children, className = "" }: { title: string; icon: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`bg-card rounded-xl border border-border shadow-sm overflow-hidden ${className}`}>
      <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
        <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
          {icon}
          {title}
        </p>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

/** SECTION: project-scoped command center. One scrollable view: KPI strip, cash flow, machines, deadlines, site activity, recent approvals. */
export function DashboardSection({ projectId }: SectionProps) {
  const [dash, setDash] = useState<LoadedDash | null>(null);
  const [dashError, setDashError] = useState<string | null>(null); // projectId of the last failed fetch
  const [reloadKey, setReloadKey] = useState(0);
  const [approvals, setApprovals] = useState<ApprovalRow[] | null>(null);
  const t = useT();

  // Command-center payload for the open project. setState stays inside promise callbacks (never in the effect body).
  useEffect(() => {
    let alive = true;
    api<DashPayload>(`/api/dashboard?projectId=${projectId}`)
      .then((d) => {
        if (alive) {
          setDash({ projectId, data: d });
          setDashError(null);
        }
      })
      .catch(() => {
        if (alive) {
          setDashError(projectId);
          toast.error(t("Could not load the dashboard"));
        }
      });
    return () => {
      alive = false;
    };
  }, [projectId, reloadKey]);

  // Recent approval feed for this project (plus firm-level requests). Optional: failures stay silent.
  useEffect(() => {
    let alive = true;
    api<{ approvals: ApprovalRow[] }>("/api/approvals")
      .then((d) => {
        if (alive) setApprovals(d.approvals);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  function retry() {
    setDashError(null);
    setReloadKey((k) => k + 1);
  }

  const failed = dashError === projectId;

  if (!dash || dash.projectId !== projectId) {
    if (failed) {
      return (
        <div className="bg-card rounded-xl border border-dashed border-border p-10 text-center">
          <AlertTriangle className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-4">{t("The command center could not be loaded.")}</p>
          <button
            onClick={retry}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm hover:bg-muted"
          >
            <RefreshCw className="h-3.5 w-3.5" /> {t("Retry")}
          </button>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-36 rounded-xl lg:col-span-2" />
          <Skeleton className="h-36 rounded-xl" />
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const k = dash.data.kpis;
  // Blind payload (operational roles) carries no money fields; hide every money card in that case.
  const showMoney = typeof k.portfolioValue === "number";
  const cf = dash.data.cashFlow;
  const ms = dash.data.machineStatus;
  const deadlines = dash.data.deadlines ?? [];

  const pending = (approvals ?? []).filter((r) => r.status === "PENDING" && (r.projectId === projectId || r.projectId === null));
  const decided = (approvals ?? [])
    .filter((r) => r.status !== "PENDING" && (r.projectId === projectId || r.projectId === null))
    .sort((a, b) => new Date(b.decidedAt ?? b.requestedAt).getTime() - new Date(a.decidedAt ?? a.requestedAt).getTime());
  const recentApprovals = [...pending, ...decided.slice(0, Math.max(0, 6 - pending.length))];

  const activityRows: Array<{ label: string; value: string }> = [];
  if (typeof k.workersToday === "number") activityRows.push({ label: t("Workers on site today"), value: String(k.workersToday) });
  if (typeof k.hoursToday === "number") activityRows.push({ label: t("Machine hours logged today"), value: `${k.hoursToday} h` });
  if (typeof k.varianceFlags === "number") activityRows.push({ label: t("Fuel variance flags today"), value: String(k.varianceFlags) });
  if (typeof k.requestsPending === "number") activityRows.push({ label: t("Material requests pending"), value: String(k.requestsPending) });

  return (
    <div className="space-y-4">
      {/* KPI strip */}
      <section aria-label="Key numbers" className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {showMoney ? (
          <>
            <KpiTile label={t("Contract value")} value={compactMoney(k.portfolioValue)} icon={<Landmark className="h-4 w-4" />} />
            <KpiTile label={t("Spent (last 7 days)")} value={compactMoney(k.outflow7)} icon={<TrendingDown className="h-4 w-4" />} tone="text-red-700 dark:text-red-300" />
            <KpiTile label={t("Received (last 7 days)")} value={compactMoney(k.inflow7)} icon={<TrendingUp className="h-4 w-4" />} tone="text-emerald-700 dark:text-emerald-300" />
            <KpiTile
              label={t("Pending approvals")}
              value={String(k.pendingApprovals ?? 0)}
              icon={<ClipboardCheck className="h-4 w-4" />}
              tone={(k.pendingApprovals ?? 0) > 0 ? "text-amber-700 dark:text-amber-300" : "text-foreground"}
            />
          </>
        ) : (
          <>
            <KpiTile label={t("Workers on site today")} value={String(k.workersToday ?? 0)} icon={<Users className="h-4 w-4" />} />
            <KpiTile label={t("Machine hours today")} value={`${k.hoursToday ?? 0} h`} icon={<Clock className="h-4 w-4" />} />
            <KpiTile
              label={t("Fuel flags today")}
              value={String(k.varianceFlags ?? 0)}
              icon={<Flame className="h-4 w-4" />}
              tone={(k.varianceFlags ?? 0) > 0 ? "text-red-700 dark:text-red-300" : "text-foreground"}
            />
            <KpiTile label={t("Pending approvals")} value={String(k.pendingApprovals ?? 0)} icon={<ClipboardCheck className="h-4 w-4" />} />
          </>
        )}
      </section>

      {/* Cash flow + machine status */}
      <section aria-label="Cash and machines" className="grid gap-4 lg:grid-cols-3 items-start">
        {showMoney && cf && (
          <CardShell title={t("Cash position")} icon={<Wallet className="h-4 w-4 text-blue-700 dark:text-blue-300" />} className="lg:col-span-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg border border-border px-3 py-2.5">
                <p className="text-xs text-muted-foreground">{t("Bank balance")}</p>
                <p className="mt-1 text-base font-bold tabular-nums text-foreground">{compactMoney(cf.bankBalance)}</p>
              </div>
              <div className="rounded-lg border border-border px-3 py-2.5">
                <p className="text-xs text-muted-foreground">{t("Receivables")}</p>
                <p className="mt-1 text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{compactMoney(cf.receivables)}</p>
              </div>
              <div className="rounded-lg border border-border px-3 py-2.5">
                <p className="text-xs text-muted-foreground">{t("Payables")}</p>
                <p className="mt-1 text-base font-bold tabular-nums text-red-700 dark:text-red-300">{compactMoney(cf.payables)}</p>
              </div>
              <div className="rounded-lg border border-border px-3 py-2.5">
                <p className="text-xs text-muted-foreground">{t("Free cash")}</p>
                <p className={`mt-1 text-base font-bold tabular-nums ${cf.freeCash < 0 ? "text-red-700 dark:text-red-300" : "text-foreground"}`}>
                  {compactMoney(cf.freeCash)}
                </p>
              </div>
            </div>
          </CardShell>
        )}
        <CardShell
          title={t("Machine status")}
          icon={<Tractor className="h-4 w-4 text-blue-700 dark:text-blue-300" />}
          className={showMoney && cf ? "" : "lg:col-span-3"}
        >
          {ms ? (
            <div className="flex flex-wrap gap-2">
              <CountChip label={t("Running")} count={ms.running} cls="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" />
              <CountChip label={t("Idle")} count={ms.idle} cls="bg-muted/50 text-muted-foreground border-border" />
              <CountChip label={t("Maintenance")} count={ms.maintenance} cls="bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30" />
              {ms.inTransit != null && ms.inTransit > 0 && (
                <CountChip label={t("In transit")} count={ms.inTransit} cls="bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30" />
              )}
              <CountChip
                icon={<Flame className="h-3.5 w-3.5" />}
                label={t("Fuel flags (7d)")}
                count={ms.varianceFlags}
                cls={ms.varianceFlags > 0 ? "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30" : "bg-muted/50 text-muted-foreground border-border"}
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("No machine data yet.")}</p>
          )}
        </CardShell>
      </section>

      {/* Deadlines + today's site activity */}
      <section aria-label="Deadlines and site activity" className="grid gap-4 lg:grid-cols-3 items-start">
        <CardShell title={t("Upcoming deadlines (30 days)")} icon={<CalendarClock className="h-4 w-4 text-blue-700 dark:text-blue-300" />} className="lg:col-span-2">
          {deadlines.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">{t("No deadlines in the next 30 days")}</p>
          ) : (
            <div className="divide-y divide-border/60 -mx-4">
              {deadlines.map((d) => (
                <div key={`${d.type}-${d.label}-${d.date}`} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide shrink-0 ${DEADLINE_CHIP[d.type]}`}
                    >
                      {t(deadlineChipLabel(d.type))}
                    </span>
                    <p className="text-sm font-medium text-foreground truncate">{d.label}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <p className="text-xs text-muted-foreground tabular-nums">{fmtDate(d.date)}</p>
                    {daysLeftBadge(d.date, t)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardShell>

        <CardShell title={t("Today at the site")} icon={<Activity className="h-4 w-4 text-blue-700 dark:text-blue-300" />}>
          {activityRows.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">{t("No site activity recorded yet today.")}</p>
          ) : (
            <ul className="divide-y divide-border/60 -mx-4">
              {activityRows.map((row) => (
                <li key={row.label} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span className="text-muted-foreground">{row.label}</span>
                  <span className="font-bold tabular-nums text-foreground">{row.value}</span>
                </li>
              ))}
            </ul>
          )}
        </CardShell>
      </section>

      {/* Recent approvals */}
      <CardShell title={t("Recent approvals")} icon={<ListChecks className="h-4 w-4 text-blue-700 dark:text-blue-300" />}>
        {recentApprovals.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            {t("No approval activity for this project yet. Material, fuel and refill requests land here once raised.")}
          </p>
        ) : (
          <ul className="divide-y divide-border/60 -mx-4">
            {recentApprovals.map((r) => (
              <li key={r.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide shrink-0 mt-0.5 ${typeChip(r.type)}`}
                >
                  {t(typeLabel(r.type))}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-foreground truncate">{r.title}</p>
                    {r.amount != null && (
                      <p className="text-sm font-semibold tabular-nums text-foreground shrink-0">{compactMoney(r.amount)}</p>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
                    <span>
                      {t("By")} <span className="font-medium text-foreground">{r.requestedBy}</span>
                    </span>
                    <span className="text-muted-foreground/50">&bull;</span>
                    <span>{r.projectName ?? t("Firm level")}</span>
                    <span className="text-muted-foreground/50">&bull;</span>
                    <span>{fmtDateTime(r.requestedAt)}</span>
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </li>
            ))}
          </ul>
        )}
      </CardShell>
    </div>
  );
}
