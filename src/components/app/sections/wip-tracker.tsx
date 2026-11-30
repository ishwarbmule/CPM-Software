/* eslint-disable react-hooks/set-state-in-effect -- data loads asynchronously on mount and on project switch; setFailed only fires from the async catch continuation */
"use client";

import { useCallback, useEffect, useState } from "react";
import { api, compactMoney, money } from "@/lib/client";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/app/shell";
import { FileText, Info } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { isManagerOf, type SectionProps } from "./workbench";

type ProjectRow = {
  id: string;
  name: string;
  code: string;
  status: string;
  contractValue?: number;
  summary: { spent: number; revenue: number; progressPercent: number; health: string; pendingApprovals: number; openRequests: number };
};

type ReceivableRow = {
  id: string;
  invoiceNo: string;
  received: number;
  retention: number;
  status: string;
};

type Receivables = { invoices: ReceivableRow[]; totalOutstanding: number };

/** SECTION: Work-In-Progress tracker. Single view: contract vs billed vs received, with the unbilled work value. */
export function WipTrackerSection({ session, projectId }: SectionProps) {
  const t = useT();
  const [project, setProject] = useState<ProjectRow | null | undefined>(undefined); // undefined = loading
  const [rec, setRec] = useState<Receivables | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const [pr, r] = await Promise.all([
        api<{ projects: ProjectRow[] }>("/api/projects"),
        api<Receivables>(`/api/finance/receivables?projectId=${projectId}`).catch(() => null),
      ]);
      setProject(pr.projects.find((p) => p.id === projectId) ?? null);
      setRec(r);
    } catch {
      setFailed(true);
      toast.error(t("Could not load work-in-progress data"));
    }
  }, [projectId, t]);

  useEffect(() => {
    load();
  }, [load]);

  if (isManagerOf(session)) {
    return (
      <p className="text-sm text-muted-foreground bg-card rounded-xl border border-border px-4 py-6 text-center">
        {t("The finance module is not part of the manager permission set.")}
      </p>
    );
  }

  if (failed && project === undefined) {
    return (
      <div className="bg-card rounded-xl border border-border px-4 py-8 text-center text-sm text-muted-foreground">
        {t("Work-in-progress data could not be loaded. Try refreshing the page.")}
      </div>
    );
  }
  if (project === undefined) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const contractValue = project?.contractValue ?? 0;
  const billed = project?.summary.revenue ?? 0;
  const spent = project?.summary.spent ?? 0;
  const received = rec ? rec.invoices.reduce((a, i) => a + i.received, 0) : null;
  const retention = rec ? rec.invoices.reduce((a, i) => a + i.retention, 0) : null;
  const wip = Math.max(0, contractValue - billed);
  const progress = project?.summary.progressPercent ?? 0;

  const rows: Array<{ label: string; value: string; tone?: "neutral" | "positive" | "accent" }> = [
    { label: t("Contract value"), value: money(contractValue) },
    { label: t("Revenue billed so far"), value: money(billed) },
    { label: t("Received from client"), value: received === null ? "-" : money(received), tone: "positive" },
    ...(retention !== null && retention > 0 ? [{ label: t("Retention held on invoices"), value: money(retention) }] : []),
    { label: t("Expenses booked"), value: money(spent) },
    { label: t("Unbilled work value (WIP)"), value: money(wip), tone: "accent" },
  ];

  return (
    <div className="space-y-5">
      {!project ? (
        <div className="bg-card rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          {t("This project is not on record yet, so WIP cannot be computed.")}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-lg border border-border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">{t("Contract value")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{compactMoney(contractValue)}</p>
            </div>
            <div className="rounded-lg border border-border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">{t("Revenue billed")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{compactMoney(billed)}</p>
            </div>
            <div className="rounded-lg border border-border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">{t("Received to date")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{received === null ? "-" : compactMoney(received)}</p>
            </div>
            <div className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-4 py-3">
              <p className="text-xs text-blue-800 dark:text-blue-200/70">{t("Unbilled work value")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-blue-800 dark:text-blue-200">{compactMoney(wip)}</p>
              <p className="mt-0.5 text-[11px] text-blue-800 dark:text-blue-200/60">{t("WIP = contract value − revenue billed")}</p>
            </div>
          </div>

          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-border/60 bg-muted/60 flex items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-800" />
                {t("Work-in-progress")} — {project.name} ({project.code})
              </p>
              <StatusBadge status={project.summary.health} />
            </div>
            <div className="px-4 py-3 border-b border-border/60">
              <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
                <span>{t("Physical progress (milestone weighted)")}</span>
                <span className="font-semibold tabular-nums text-foreground">{progress}%</span>
              </div>
              <div className="h-2 rounded-full bg-muted" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-2 rounded-full bg-blue-800" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
              </div>
            </div>
            <table className="w-full text-sm tabular-nums">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="text-left font-medium px-4 py-2.5">{t("Component")}</th>
                  <th className="text-right font-medium px-4 py-2.5">{t("Amount")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {rows.map((r) => (
                  <tr key={r.label} className="hover:bg-muted">
                    <td className="px-4 py-2.5 text-foreground">{r.label}</td>
                    <td
                      className={`px-4 py-2.5 text-right font-medium ${
                        r.tone === "positive" ? "text-emerald-700 dark:text-emerald-300" : r.tone === "accent" ? "text-blue-800 dark:text-blue-200" : "text-foreground"
                      }`}
                    >
                      {r.value}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-muted/50 border-t border-border font-semibold">
                  <td className="px-4 py-2.5 text-muted-foreground">{t("WIP position")}</td>
                  <td className="px-4 py-2.5 text-right text-blue-800 dark:text-blue-200">
                    {compactMoney(wip)} {t("unbilled")} &middot; {progress}% {t("complete")}
                  </td>
                </tr>
              </tfoot>
            </table>
            <p className="px-4 py-2.5 border-t border-border/60 text-xs text-muted-foreground/70 flex items-start gap-1.5">
              <FileText className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              {wip > 0
                ? `${money(wip)} ${t("unbilled work is ready to be converted into billed revenue with the next RA bill.")}`
                : t("Everything completed so far has been billed. Raise the next RA bill as site work progresses.")}
            </p>
          </div>

          <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 flex items-start gap-2.5 text-sm text-blue-800 dark:text-blue-200">
            <Info className="h-4 w-4 mt-0.5 shrink-0" />
            <p>
              <span className="font-semibold">{t("WIP accounting, simply.")}</span> {t("Work completed on site but not yet billed to the client is your WIP value: contract value minus revenue billed so far.")} {t("Expenses booked")} ({compactMoney(spent)}) {t("are tracked in parallel to watch margin health.")}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
