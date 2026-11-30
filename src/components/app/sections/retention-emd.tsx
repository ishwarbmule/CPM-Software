"use client";

import { useCallback, useEffect, useState } from "react";
import { api, compactMoney, fmtDate, money } from "@/lib/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Landmark, PiggyBank, Unlock } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Workbench, type SectionProps } from "./workbench";

type InvoiceRow = {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  retentionAmount: number;
  status: string;
};

type ProjectRow = {
  id: string;
  name: string;
  endDate: string;
};

type InvoicesResponse = { invoices: InvoiceRow[] };

const DAY_MS = 86400000;

/** DLP (defect liability period) is assumed to run 12 months from project completion — mirrors the billing module. */
function dlpEndDate(endDate: string | null | undefined): Date | null {
  if (!endDate) return null;
  const d = new Date(endDate);
  d.setFullYear(d.getFullYear() + 1);
  return d;
}

function retentionStatus(dlpEnd: Date | null): { label: string; cls: string } {
  if (!dlpEnd) return { label: "Held", cls: "bg-muted text-muted-foreground border border-border" };
  return dlpEnd.getTime() <= Date.now()
    ? { label: "Release due", cls: "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30" }
    : { label: "Held · DLP running", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30" };
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="bg-card rounded-xl border border-border px-4 py-3 flex items-center gap-3 min-w-44">
      <div className="h-9 w-9 rounded-lg bg-blue-950 text-white flex items-center justify-center shrink-0">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground truncate">{label}</p>
        <p className="text-lg font-bold tabular-nums text-foreground">{value}</p>
        {sub && <p className="text-[11px] text-muted-foreground/70 truncate">{sub}</p>}
      </div>
    </div>
  );
}

/** SECTION: Retention Money & EMD Vault. The old billing tab had no write path for retention/EMD, so the
 *  left column explains the policy instead of inventing endpoints; the right column lists the retention
 *  ledger derived from bills that carry retention. */
export function RetentionEmdSection({ projectId }: SectionProps) {
  const t = useT();
  const [invoices, setInvoices] = useState<InvoiceRow[] | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [inv, prj] = await Promise.all([
        api<InvoicesResponse>(`/api/invoices?projectId=${projectId}`),
        api<{ projects: ProjectRow[] }>("/api/projects"),
      ]);
      setInvoices(inv.invoices);
      setEndDate(prj.projects.find((p) => p.id === projectId)?.endDate ?? null);
    } catch {
      toast.error(t("Could not load retention data"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!invoices) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const dlpEnd = dlpEndDate(endDate);
  const withRetention = invoices.filter((i) => i.retentionAmount > 0);
  const held = withRetention.reduce((a, r) => a + r.retentionAmount, 0);
  // Releases are not recorded anywhere yet — shown as 0 until the system tracks them.
  const released = 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <StatCard icon={PiggyBank} label={t("Total retention held")} value={compactMoney(held)} sub={t("{n} bills carrying retention").replace("{n}", String(withRetention.length))} />
        <StatCard icon={Unlock} label={t("Released to date")} value={compactMoney(released)} sub={t("Releases are not tracked in the system yet")} />
        <StatCard icon={Landmark} label={t("DLP ends")} value={dlpEnd ? fmtDate(dlpEnd) : "-"} sub={t("12 months from project completion")} />
      </div>

      <Workbench
        formTitle={t("Retention & EMD policy")}
        historyTitle={t("Retention ledger")}
        historyCount={withRetention.length}
        form={
          <div className="space-y-3 text-sm text-muted-foreground">
            <div className="rounded-lg bg-muted/50 border border-border px-3 py-3 space-y-1.5">
              <p className="text-xs font-semibold text-foreground uppercase tracking-wide flex items-center gap-1.5">
                <PiggyBank className="h-3.5 w-3.5" /> {t("Retention money")}
              </p>
              <p className="text-xs leading-relaxed">
                {t("Clients hold back a slice of every running account bill (commonly 5-10%). It stays with them until the defect liability period ends — in this firm that is assumed to be 12 months from project completion.")}
              </p>
              <p className="text-xs leading-relaxed">
                {dlpEnd ? (
                  <>
                    {t("This project's DLP runs to {x}.").replace("{x}", fmtDate(dlpEnd))}{" "}
                    {t("Follow up with the client once it ends.")}
                  </>
                ) : (
                  t("Set a completion date on the project to see when retention should come back.")
                )}
              </p>
            </div>
            <div className="rounded-lg bg-muted/50 border border-border px-3 py-3 space-y-1.5">
              <p className="text-xs font-semibold text-foreground uppercase tracking-wide flex items-center gap-1.5">
                <Landmark className="h-3.5 w-3.5" /> {t("EMD & security deposits")}
              </p>
              <p className="text-xs leading-relaxed">
                {t("Earnest money deposits and security deposits are tracked via project financials — no separate refund ledger exists in the system yet, so releases are not recorded here.")}
              </p>
            </div>
            <p className="text-[11px] text-muted-foreground/70">
              {t("Retention is captured at billing time on each RA bill; no manual release entries are recorded by this section.")}
            </p>
          </div>
        }
        history={
          withRetention.length === 0 ? (
            <div className="p-10 text-center">
              <PiggyBank className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                {t("No bills carry retention in this project yet. Retention appears here once clients deduct it at billing.")}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="tabular-nums min-w-[640px]">
                <TableHeader className="bg-muted/50 sticky top-0 z-10">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-muted-foreground font-medium">{t("Invoice no")}</TableHead>
                    <TableHead className="text-muted-foreground font-medium text-right">{t("Retention held")}</TableHead>
                    <TableHead className="text-muted-foreground font-medium">{t("Bill date")}</TableHead>
                    <TableHead className="text-muted-foreground font-medium">{t("Expected release")}</TableHead>
                    <TableHead className="text-muted-foreground font-medium">{t("Status")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {withRetention.map((i) => {
                    const st = retentionStatus(dlpEnd);
                    const overdue = dlpEnd != null && dlpEnd.getTime() <= Date.now();
                    return (
                      <TableRow key={i.id} className={overdue ? "bg-red-500/10/50" : undefined}>
                        <TableCell className="font-medium text-foreground">{i.invoiceNo}</TableCell>
                        <TableCell className="text-right font-medium text-foreground">{money(i.retentionAmount)}</TableCell>
                        <TableCell className="text-muted-foreground whitespace-nowrap">{fmtDate(i.invoiceDate)}</TableCell>
                        <TableCell className="text-muted-foreground whitespace-nowrap">
                          {dlpEnd ? fmtDate(dlpEnd) : t("Completion date not set")}
                        </TableCell>
                        <TableCell>
                          <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${st.cls}`}>
                            {t(st.label)}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )
        }
      />
      <p className="text-xs text-muted-foreground/70">
        {t("Expected release assumes a 12-month defect liability period from the project's completion date. Bills past DLP are highlighted — pursue the client for the refund.")}
      </p>
    </div>
  );
}
