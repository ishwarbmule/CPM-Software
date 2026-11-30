/* eslint-disable react-hooks/set-state-in-effect -- data loads asynchronously on mount and on project switch; setFailed only fires from the async catch continuation */
"use client";

import { useCallback, useEffect, useState } from "react";
import { api, compactMoney, fmtDate, fmtDateTime, money, ROLE_LABELS } from "@/lib/client";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/app/shell";
import { Info, Users, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { isManagerOf, type SectionProps } from "./workbench";

type StaffUser = { id: string; username: string; name: string; role: string; active: boolean };
type StaffAssignment = { userId: string; projectId: string; projectName: string };
type StaffAttendance = { id: string; mode: string; checkInAt: string | null; checkOutAt: string | null };

type LedgerRow = {
  id: string;
  date: string;
  accountHead: string;
  type: string; // INFLOW | OUTFLOW
  category: string;
  amount: number;
  narration: string | null;
  voucherNo: string | null;
};

function ModeChip({ mode }: { mode: string }) {
  const cls =
    mode === "OFFICE" ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30"
      : mode === "SITE" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
        : mode === "WFH" ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
          : "bg-muted text-muted-foreground border-border";
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{mode.replace(/_/g, " ")}</span>;
}

/** SECTION: Staff Payroll. Single view: attendance basis, live check-in, team on record, wage payments from the daybook. */
export function PayrollSection({ session, projectId }: SectionProps) {
  const t = useT();
  const [users, setUsers] = useState<StaffUser[] | null>(null);
  const [assignments, setAssignments] = useState<StaffAssignment[]>([]);
  const [usersDenied, setUsersDenied] = useState(false);
  const [self, setSelf] = useState<StaffAttendance | null | undefined>(undefined); // undefined = still loading
  const [wages, setWages] = useState<LedgerRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const l = await api<{ entries: LedgerRow[] }>(`/api/ledger?projectId=${projectId}`);
      setWages(l.entries.filter((e) => e.type === "OUTFLOW" && e.category === "LABOR"));
    } catch {
      setFailed(true);
      toast.error(t("Could not load payroll data"));
    }
  }, [projectId, t]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api<{ users: StaffUser[]; assignments: StaffAssignment[] }>("/api/users")
      .then((d) => {
        setUsers(d.users);
        setAssignments(d.assignments);
      })
      .catch(() => setUsersDenied(true));
    api<{ today: StaffAttendance | null }>("/api/attendance/staff")
      .then((d) => setSelf(d.today))
      .catch(() => setSelf(null));
  }, []);

  if (isManagerOf(session)) {
    return (
      <p className="text-sm text-muted-foreground bg-card rounded-xl border border-border px-4 py-6 text-center">
        {t("The finance module is not part of the manager permission set.")}
      </p>
    );
  }

  if (failed && !wages) {
    return (
      <div className="bg-card rounded-xl border border-border px-4 py-8 text-center text-sm text-muted-foreground">
        {t("Payroll data could not be loaded. Try refreshing the page.")}
      </div>
    );
  }

  const wagesTotal = (wages ?? []).reduce((a, w) => a + w.amount, 0);
  const staffOnRecord = users?.length ?? null;
  const activeStaff = users ? users.filter((u) => u.active).length : null;
  const projectsCovered = new Set(assignments.map((a) => a.projectName)).size;

  const projectsByUser = new Map<string, string[]>();
  for (const a of assignments) {
    const list = projectsByUser.get(a.userId) ?? [];
    list.push(a.projectName);
    projectsByUser.set(a.userId, list);
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 flex items-start gap-2.5 text-sm text-blue-800 dark:text-blue-200">
        <Info className="h-4 w-4 mt-0.5 shrink-0" />
        <p>
          <span className="font-semibold">{t("Payroll runs on live attendance.")}</span> {t("Every staff member records their own check-in (OFFICE / SITE / WFH) and those records feed the payroll cycle. Wages actually paid are journaled in the daybook under the Labor head; there is no separate monthly payroll entry to mark here.")}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Wages paid (this project)")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{compactMoney(wagesTotal)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground/70">{t("Daybook Labor head payments")}</p>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">{t("Wage entries")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{wages ? wages.length : "-"}</p>
        </div>
        {staffOnRecord !== null ? (
          <>
            <div className="rounded-lg border border-border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">{t("Staff on record")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{staffOnRecord}</p>
            </div>
            <div className="rounded-lg border border-border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">{t("Active staff")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{activeStaff}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground/70">{projectsCovered} {projectsCovered === 1 ? t("project covered") : t("projects covered")}</p>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-lg border border-border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">{t("Attendance mode legend")}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <ModeChip mode="OFFICE" />
                <ModeChip mode="SITE" />
                <ModeChip mode="WFH" />
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">{t("Team directory")}</p>
              <p className="mt-1 text-sm font-medium text-muted-foreground">{t("CEO login only")}</p>
            </div>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
            <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-800" />
              {t("Live attendance — this login, today")}
            </p>
          </div>
          <div className="px-4 py-3 text-sm flex flex-wrap items-center gap-3">
            {self === undefined ? (
              <Skeleton className="h-6 w-56" />
            ) : self ? (
              <>
                <ModeChip mode={self.mode} />
                <span className="text-muted-foreground">
                  {t("Checked in")} {self.checkInAt ? fmtDateTime(self.checkInAt) : "-"}
                  {self.checkOutAt ? ` · ${t("Checked out")} ${fmtDateTime(self.checkOutAt)}` : ` · ${t("Not checked out yet")}`}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">{t("No check-in recorded today for this login.")}</span>
            )}
          </div>
          <div className="px-4 py-2.5 border-t border-border/60 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{t("Attendance modes tracked live:")}</span>
            <ModeChip mode="OFFICE" />
            <ModeChip mode="SITE" />
            <ModeChip mode="WFH" />
          </div>
          <p className="px-4 py-2.5 border-t border-border/60 text-xs text-muted-foreground/70">
            {t("Attendance records feed the payroll cycle; full salary structures (PF/ESI/PT, slips) attach to the payroll cycle outside this view.")}
          </p>
        </div>

        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 bg-muted/60 flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
              {t("Wage payments — daybook Labor head")}
              <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">{wages ? wages.length : 0}</span>
            </p>
          </div>
          {wages && wages.length > 0 ? (
            <div className="max-h-80 overflow-y-auto scroll-slim">
              <table className="w-full text-sm tabular-nums">
                <thead className="bg-muted/50 text-muted-foreground sticky top-0">
                  <tr>
                    <th className="text-left font-medium px-4 py-2">{t("Date")}</th>
                    <th className="text-left font-medium px-4 py-2">{t("Paid for")}</th>
                    <th className="text-right font-medium px-4 py-2">{t("Amount")}</th>
                    <th className="text-left font-medium px-4 py-2 hidden sm:table-cell">{t("Status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {wages.map((w) => (
                    <tr key={w.id} className="hover:bg-muted">
                      <td className="px-4 py-2.5 text-muted-foreground">{fmtDate(w.date)}</td>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-foreground max-w-[220px] truncate">{w.accountHead}</p>
                        {w.voucherNo && <p className="text-[11px] text-muted-foreground/70">{w.voucherNo}</p>}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-foreground">{money(w.amount)}</td>
                      <td className="px-4 py-2.5 hidden sm:table-cell"><StatusBadge status="RECORDED" /></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-muted/50 border-t border-border font-semibold">
                    <td colSpan={2} className="px-4 py-2.5 text-right text-muted-foreground">{t("Total wages paid")}</td>
                    <td className="px-4 py-2.5 text-right">{money(wagesTotal)}</td>
                    <td className="hidden sm:table-cell" />
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              {t("No wage payments recorded yet for this project. Record them in the Daybook under the Labor head.")}
            </p>
          )}
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            {t("Team on record")}
          </p>
        </div>
        {usersDenied ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            {t("The team directory is available on the CEO login. Attendance modes (OFFICE / SITE / WFH) are captured live by each staff member through the staff check-in.")}
          </p>
        ) : !users ? (
          <div className="p-4 space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-8 rounded-md" />)}</div>
        ) : users.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">{t("No staff users yet. Add team members under Team & User Management.")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="text-left font-medium px-4 py-2">{t("Staff")}</th>
                  <th className="text-left font-medium px-4 py-2">{t("Role")}</th>
                  <th className="text-left font-medium px-4 py-2 hidden md:table-cell">{t("Assigned projects")}</th>
                  <th className="text-left font-medium px-4 py-2">{t("Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-muted">
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-foreground">{u.name}</p>
                      <p className="text-xs text-muted-foreground">@{u.username}</p>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{t(ROLE_LABELS[u.role] ?? u.role.replace(/_/g, " "))}</td>
                    <td className="px-4 py-2.5 hidden md:table-cell text-muted-foreground">
                      {(projectsByUser.get(u.id) ?? []).join(", ") || <span className="text-muted-foreground/70">-</span>}
                    </td>
                    <td className="px-4 py-2.5">
                      {u.active ? <StatusBadge status="ACTIVE" /> : <span className="text-xs text-muted-foreground">{t("Inactive")}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="px-4 py-2.5 border-t border-border/60 text-xs text-muted-foreground/70 flex items-start gap-1.5">
          <Users className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          {t("Project assignments are live; the wage payments above cover this project only.")}
        </p>
      </div>

      <p className="text-xs text-muted-foreground/70 flex items-start gap-1.5">
        <Wallet className="h-3.5 w-3.5 mt-0.5 shrink-0" />
        {t("Wage payments are immutable daybook entries; corrections are made with reversal entries, never edits.")}
      </p>
    </div>
  );
}
